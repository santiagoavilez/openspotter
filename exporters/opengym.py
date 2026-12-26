"""Optional exporter: put an analysed set's main form fix on that set in openGym.

The person logs the session in openGym as usual, films a set, and later runs openspotter on the
video. This writes one short note on that set (what was flagged, on how many reps, the cue);
weights, reps and every other field stay as logged.
Outside the core on purpose: it reads the result JSON and never imports openspotter. The video
never leaves the machine: the exporter reads the part of the profile the token may see from the
openGym server you name and writes it back to that same server with the note added.

    uv run --env-file .env python -m exporters.opengym result.json [--date YYYY-MM-DD] [--set N]

The set is --set N (counting working sets from 1, warm-ups skipped), else the only working set
with a filmed video, else the only done working set whose reps match the detected ones (among the
filmed ones when several are); when it is still ambiguous it stops and lists the sets. A note of
the person's own is never overwritten: the line goes after it, with the cue shortened or dropped
to fit openGym's 140 characters, and nothing is written when even that does not fit.

OPENGYM_TOKEN (in .env, see .env.example) needs Workouts at "Change directly"
(openGym: Settings -> Integrations -> API tokens).
"""

import argparse
import http.client
import io
import ipaddress
import json
import os
import re
import sys
import urllib.error
import urllib.request
from collections.abc import Callable
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

# openGym catalogue ids (catalogue/exercises/*.json) for the lifts the rules analyse:
# barbell full squat (and its rack and "barbell squat" entries), barbell deadlift (and its views),
# barbell bench press (and its pause, wide and close-grip entries; no incline or decline).
EXERCISES = {
    "squat": ("0043", "0878", "3593"),
    "deadlift": ("0032", "0966", "0967"),
    "bench": ("0025", "5013", "0122", "0030"),
}
DEFAULT_URL = "http://localhost:8080"
SET_NOTE_MAX = 140  # openGym frontend/src/lib/set-notes.js
GATES = ("low_confidence", "wrong_view")
# What each fault means in words: the wording of openspotter's report.py FAULTS (not imported).
FAULTS = {
    "shallow_depth": "hips stayed above the knee",
    "torso_lean": "the torso leaned forward at the bottom",
    "hips_rise_first": "hips rose first",
    "bar_drift": "the bar drifted away from the legs",
    "short_range": "the bar stopped short of the set's usual depth",
    "hips_off_bench": "the hips came off the bench",
}
UNITS = {"deg": "°", "thigh": " thigh", "torso": " torso", "pct": "%"}
CONTROL = re.compile(r"[\x00-\x1f\x7f]")
# A note this exporter wrote, and nothing else: the fault is in lowercase words (FAULTS, or a
# flag name with spaces) and the cue is one sentence ending in "." or "…", neither holding ":".
GENERATED = re.compile(
    r"openspotter: (?:\d+ of \d+ reps judged, no flags \((?:draft|reviewed) limits\)\."
    r"|[a-z' ]+ on \d+ of \d+ reps \(worst [^,():]+, (?:draft )?limit [^,():]+\)\."
    r"(?: Cue: [^.…:]*[.…])?)"
)

Send = Callable[[str, str, str, Any], tuple[int, Any]]


class ExportError(Exception):
    pass


def http_send(method: str, url: str, token: str, body: Any = None) -> tuple[int, Any]:
    data = None if body is None else json.dumps(body).encode()
    req = urllib.request.Request(url, data=data, method=method)
    # Unredirected: a redirect to another host must never carry the token.
    req.add_unredirected_header("Authorization", f"Bearer {token}")
    req.add_header("Content-Type", "application/json")
    unreachable = (OSError, http.client.HTTPException)  # URLError, timeouts, dropped connections
    try:
        resp = urllib.request.urlopen(req, timeout=30)
        status: int = resp.status
    except urllib.error.HTTPError as e:
        resp, status = e, e.code
    except ValueError as e:  # raised while building the request, before anything is sent
        raise ExportError(f"cannot send the request: check OPENGYM_TOKEN ({e})") from e
    except unreachable as e:
        raise ExportError(f"cannot reach openGym at {url}: {e}") from e
    error = isinstance(resp, urllib.error.HTTPError)
    with resp:
        try:
            return status, json.load(resp)
        except ValueError as e:
            if error:
                return status, {}
            raise ExportError(
                f"openGym at {url} did not answer with JSON: check the address"
            ) from e
        except unreachable as e:
            raise ExportError(f"openGym at {url} stopped answering: {e}") from e


def _loopback(host: str) -> bool:
    try:
        return host == "localhost" or ipaddress.ip_address(host).is_loopback
    except ValueError:
        return False


def _clean(text: Any) -> str:
    """One line, as openGym stores it: control characters become spaces."""
    return " ".join(CONTROL.sub(" ", str(text)).split())


def width(text: str) -> int:
    """Length as openGym counts it: JavaScript string length, in UTF-16 code units."""
    # surrogatepass: a note cut in the middle of an emoji holds half of it.
    return len(text.encode("utf-16-le", "surrogatepass")) // 2


def _shorten(text: str, room: int) -> str:
    """`text` cut at a word boundary to fit `room`, or '' when no word fits."""
    if width(text) <= room:
        return text
    words = text.split()
    while words and width(" ".join(words)) + 1 > room:
        words.pop()
    return " ".join(words) + "…" if words else ""


def note_line(result: dict[str, Any], room: int = SET_NOTE_MAX) -> str:
    """The set note: the main fix from `feedback`, at most `room` long (the cue shrinks first)."""
    if not isinstance(result, dict) or result.get("schema") != "openspotter.result.v1":
        raise ExportError("not an openspotter result (schema openspotter.result.v1)")
    lift = result.get("lift")
    if lift not in EXERCISES:
        raise ExportError(f"openGym export does not support the lift {lift!r}")
    reps = result["reps"]
    if not reps:
        raise ExportError("the result has no reps: nothing to export")
    judged = [r for r in reps if not set(r.get("flags") or []) & set(GATES)]
    if not judged:
        raise ExportError(
            "no rep could be judged (low confidence or wrong view): nothing to export; "
            f"record again following protocol/{lift}-{result.get('view')}.md"
        )
    draft = (result.get("rules") or {}).get("status") != "reviewed"
    feedback = result.get("feedback") or []
    if not feedback:
        limits = "draft limits" if draft else "reviewed limits"
        head = f"openspotter: {len(judged)} of {len(reps)} reps judged, no flags ({limits})."
        if width(head) > room:
            raise ExportError(f"the note would pass {room} characters: {head}")
        return head
    main = feedback[0]
    flag = main["flag"]
    unit = UNITS.get(main["unit"], f" {main['unit']}")
    head = _clean(
        f"openspotter: {FAULTS.get(flag, flag.replace('_', ' '))} on {len(main['reps'])} of "
        f"{len(judged)} reps (worst {main['worst']:g}{unit}, "
        f"{'draft ' if draft else ''}limit {main['limit']:g}{unit})."
    )
    if width(head) > room:  # numbers are never cut
        raise ExportError(f"the note would pass {room} characters: {head}")
    cue = _shorten(_clean(main.get("cue") or ""), room - width(head) - len(" Cue: "))
    return f"{head} Cue: {cue}" if cue else head


def is_warmup(s: dict[str, Any]) -> bool:
    """openGym's isWarmupSet (api/coach/core/payload.js): an explicit phase wins, else the flag."""
    phase = s.get("phase")
    if isinstance(phase, str) and phase.strip():
        return phase.strip().lower() in ("warmup", "warm-up", "warm_up")
    return s.get("warmup") is True


def _describe(n: int, s: dict[str, Any]) -> str:
    extra = [x for x, on in (("done", s.get("done")), ("video", s.get("media"))) if on]
    return f"{n}: {s.get('w')} x {s.get('r')}" + "".join(f", {x}" for x in extra)


def pick_set(sets: list[Any], set_n: int | None, reps: int) -> tuple[int, int]:
    """(index in `sets`, working-set number) of the analysed set. Never guesses."""
    working = [i for i, s in enumerate(sets) if isinstance(s, dict) and not is_warmup(s)]
    if not working:
        raise ExportError("this exercise has no working sets in the session")
    if set_n is not None:
        if not 1 <= set_n <= len(working):
            raise ExportError(f"--set {set_n}: the exercise has {len(working)} working sets")
        return working[set_n - 1], set_n
    filmed = [i for i in working if sets[i].get("media")]
    # With several filmed sets, the reps decide among those only, never a set without a video.
    pool = filmed if len(filmed) > 1 else working
    for match in (filmed, [i for i in pool if sets[i].get("done") and sets[i].get("r") == reps]):
        if len(match) == 1:
            return match[0], working.index(match[0]) + 1
    listed = "; ".join(_describe(n, sets[i]) for n, i in enumerate(working, 1))
    raise ExportError(f"cannot tell which set was filmed ({listed}): pass --set N")


def merged_note(old: Any, result: dict[str, Any]) -> str:
    """The set's new note: ours replaces ours, and goes after the person's own when it fits,
    with the cue shortened or dropped to make room; never the person's text cut."""
    old = _clean(old or "")
    if not old or GENERATED.fullmatch(old):
        return note_line(result)
    # Our line after the person's own text is replaced; any other text is theirs and is kept.
    at = old.rfind(" openspotter: ")
    own = old[:at] if at >= 0 and GENERATED.fullmatch(old[at + 1 :]) else old
    try:
        return f"{own} {note_line(result, SET_NOTE_MAX - width(own) - 1)}"
    except ExportError as e:  # note_line already passed its checks: only the room is short
        raise ExportError(
            f"the set already has a note of yours ({own!r}) and both do not fit in "
            f"{SET_NOTE_MAX} characters: nothing written"
        ) from e


def find_entry(
    workouts: list[Any], ids: tuple[str, ...], date: str | None
) -> tuple[dict[str, Any], dict[str, Any]] | None:
    """The latest session (on `date`, when given) holding one of `ids`, and that entry."""
    sessions = [w for w in workouts if isinstance(w, dict) and (date is None or w.get("d") == date)]
    sessions.sort(key=lambda w: (str(w.get("d", "")), w.get("end") or w.get("start") or 0))
    for workout in reversed(sessions):
        for entry in workout.get("entries") or []:
            if isinstance(entry, dict) and entry.get("id") in ids:
                return workout, entry
    return None


def export(
    result: dict[str, Any],
    base_url: str,
    token: str,
    date: str | None = None,
    exercise: str | None = None,
    send: Send | None = None,
    set_n: int | None = None,
) -> tuple[dict[str, Any], int, str | None]:
    """Note the analysed set. Returns the session, the working-set number and the note written
    (None when the set already had it).

    Raises ExportError on any refusal."""
    try:
        parts = urlsplit(base_url)
        host = parts.hostname or ""
    except ValueError as e:
        raise ExportError(f"the openGym URL is malformed: {e}") from e
    if parts.scheme not in ("http", "https"):
        raise ExportError("the openGym URL must start with http:// or https://")
    if parts.scheme == "http" and not _loopback(host):
        raise ExportError("use https:// for an openGym server that is not on this machine")
    send = send or http_send
    note_line(result)  # refuse a bad result before touching the profile
    ids = (exercise,) if exercise else EXERCISES[result["lift"]]
    url = base_url.rstrip("/") + "/api/token/data"
    status, doc = send("GET", url, token, None)
    doc = doc if isinstance(doc, dict) else {}
    if status != 200:
        raise ExportError(f"openGym refused the read ({status}): {doc.get('error', 'no detail')}")
    state = doc.get("state")
    if not isinstance(state, dict):
        raise ExportError("this openGym profile has not synced from a device yet")
    found = find_entry(state.get("workouts") or [], ids, date)
    if found is None:
        on = f" on {date}" if date else ""
        raise ExportError(f"no openGym session with {result['lift']}{on}: log the session first")
    workout, entry = found
    sets = entry.get("sets")
    sets = sets if isinstance(sets, list) else []
    index, n = pick_set(sets, set_n, len(result["reps"]))
    note = merged_note(sets[index].get("note"), result)
    if note == sets[index].get("note"):
        return workout, n, None  # this note is already there
    # Edits the set in place: the server replaces `workouts` whole, so all of it goes back.
    sets[index]["note"] = note
    body: dict[str, Any] = {"state": state, "baseRev": doc.get("rev", 0)}
    if "wid" in doc:
        body["baseWid"] = doc["wid"]
    status, reply = send("PUT", url, token, body)
    reply = reply if isinstance(reply, dict) else {}
    if status == 409:
        raise ExportError("the profile changed while exporting: run the export again")
    if status != 200:
        detail = reply.get("error", "no detail")
        raise ExportError(f"openGym refused the write ({status}): {detail}")
    return workout, n, note


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Add an openspotter result to an openGym session.")
    parser.add_argument("result", type=Path, help="openspotter result JSON")
    parser.add_argument("--date", help="Session date, YYYY-MM-DD. Default: the latest session.")
    parser.add_argument("--exercise", help="openGym exercise id, for a custom exercise.")
    parser.add_argument(
        "--set", type=int, dest="set_n", help="Working set number, from 1 (warm-ups not counted)."
    )
    parser.add_argument(
        "--url", default=os.environ.get("OPENGYM_URL", DEFAULT_URL), help="openGym address."
    )
    args = parser.parse_args(argv)
    if isinstance(sys.stdout, io.TextIOWrapper):
        # The note is printed after it is saved: a console that lacks a character must not crash.
        sys.stdout.reconfigure(errors="backslashreplace")
    token = os.environ.get("OPENGYM_TOKEN", "")
    if not token:
        print("error: set OPENGYM_TOKEN to an openGym API token", file=sys.stderr)
        return 2
    try:
        result = json.loads(args.result.read_text(encoding="utf-8"))
        note_line(result)
    except (OSError, ValueError, KeyError, TypeError) as e:
        print(f"error: cannot read {args.result}: {e}", file=sys.stderr)
        return 2
    except ExportError as e:
        print(f"error: {args.result}: {e}", file=sys.stderr)
        return 2
    try:
        workout, n, added = export(
            result, args.url, token, args.date, args.exercise, set_n=args.set_n
        )
    except ExportError as e:
        print(f"error: {e}", file=sys.stderr)
        return 1
    where = f"{result['lift']} set {n} in the session of {workout.get('d')}"
    if added:
        print(f"noted {where}: {added}")
    else:
        print(f"already noted: {where} has this note, nothing changed")
    return 0


if __name__ == "__main__":
    sys.exit(main())
