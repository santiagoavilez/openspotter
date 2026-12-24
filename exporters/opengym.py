"""Optional exporter: add an analysed set's form summary to a session logged in openGym.

The person logs the session in openGym as usual, films a set, and later runs openspotter on the
video. This adds one note line to that exercise in that session; weights and sets stay as logged.
Outside the core on purpose: it reads the result JSON and never imports openspotter. The video
never leaves the machine: the exporter reads the part of the profile the token may see from the
openGym server you name and writes it back to that same server with the note added.

    uv run --env-file .env python -m exporters.opengym result.json [--date YYYY-MM-DD]

OPENGYM_TOKEN (in .env, see .env.example) needs Workouts at "Change directly"
(openGym: Settings -> Integrations -> API tokens).
"""

import argparse
import http.client
import ipaddress
import json
import os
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


def note_line(result: dict[str, Any]) -> str:
    if not isinstance(result, dict) or result.get("schema") != "openspotter.result.v1":
        raise ExportError("not an openspotter result (schema openspotter.result.v1)")
    if result.get("lift") not in EXERCISES:
        raise ExportError(f"openGym export does not support the lift {result.get('lift')!r}")
    s = result["summary"]
    if s["reps"] < 1:
        raise ExportError("the result has no reps: nothing to export")
    parts = [f"{s['reps']} reps"]
    if "depth_ok" in s:
        parts.append(f"{s['depth_ok']} at depth")
    if s.get("low_confidence"):
        parts.append(f"{s['low_confidence']} not judged (low confidence)")
    if s.get("wrong_view"):
        parts.append(f"{s['wrong_view']} not judged (wrong view)")
    return f"openspotter {result.get('tool_version', '')}: " + ", ".join(parts)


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
) -> tuple[dict[str, Any], bool]:
    """Add the note to the matching session. Returns the session and whether the note is new.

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
    line = note_line(result)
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
    lines = [x for x in str(entry.get("note") or "").split("\n") if x.strip()]
    if line in lines:
        return workout, False  # this summary is already noted
    # Edits the entry in place: the server replaces `workouts` whole, so all of it goes back.
    entry["note"] = "\n".join([*lines, line])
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
    return workout, True


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Add an openspotter result to an openGym session.")
    parser.add_argument("result", type=Path, help="openspotter result JSON")
    parser.add_argument("--date", help="Session date, YYYY-MM-DD. Default: the latest session.")
    parser.add_argument("--exercise", help="openGym exercise id, for a custom exercise.")
    parser.add_argument(
        "--url", default=os.environ.get("OPENGYM_URL", DEFAULT_URL), help="openGym address."
    )
    args = parser.parse_args(argv)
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
        workout, added = export(result, args.url, token, args.date, args.exercise)
    except ExportError as e:
        print(f"error: {e}", file=sys.stderr)
        return 1
    where = f"the session of {workout.get('d')}"
    if added:
        print(f"noted {result['lift']} in {where}")
    else:
        print(f"already noted: {where} has this {result['lift']} summary, nothing changed")
    return 0


if __name__ == "__main__":
    sys.exit(main())
