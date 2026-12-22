"""Optional exporter: add an analysed set's form summary to a session logged in openGym.

The person logs the session in openGym as usual, films a set, and later runs openspotter on the
video. This adds one note line to that exercise in that session; weights and sets stay as logged.
Outside the core on purpose: it reads the result JSON and never imports openspotter. Only the
summary numbers leave the machine, to the openGym server you name; the video never does.

    uv run --env-file .env python -m exporters.opengym result.json [--date YYYY-MM-DD]

OPENGYM_TOKEN (in .env, see .env.example) needs Workouts at "Change directly"
(openGym: Settings -> Integrations -> API tokens).
"""

import argparse
import json
import os
import sys
import urllib.error
import urllib.request
from collections.abc import Callable
from pathlib import Path
from typing import Any

# openGym catalogue ids (catalogue/exercises/*.json) for the lifts the rules analyse:
# barbell full squat (and its rack and "barbell squat" entries), barbell deadlift (and its views).
EXERCISES = {"squat": ("0043", "0878", "3593"), "deadlift": ("0032", "0966", "0967")}
DEFAULT_URL = "http://localhost:8080"

Send = Callable[[str, str, str, Any], tuple[int, Any]]


class ExportError(Exception):
    pass


def http_send(method: str, url: str, token: str, body: Any = None) -> tuple[int, Any]:
    data = None if body is None else json.dumps(body).encode()
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("Authorization", f"Bearer {token}")
    req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            return resp.status, json.load(resp)
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.load(e)
        except ValueError:
            return e.code, {}
    except (urllib.error.URLError, TimeoutError) as e:
        raise ExportError(f"cannot reach openGym at {url}: {e}") from e


def note_line(result: dict[str, Any]) -> str:
    if result.get("schema") != "openspotter.result.v1":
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
    send: Send = http_send,
) -> dict[str, Any]:
    """Add the note to the matching session and return that session. Raises ExportError."""
    if not base_url.startswith(("http://", "https://")):
        raise ExportError("the openGym URL must start with http:// or https://")
    line = note_line(result)
    ids = (exercise,) if exercise else EXERCISES[result["lift"]]
    url = base_url.rstrip("/") + "/api/token/data"
    status, doc = send("GET", url, token, None)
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
        return workout  # the same video was already exported
    # Edits the entry in place: the server replaces `workouts` whole, so all of it goes back.
    entry["note"] = "\n".join([*lines, line])
    body: dict[str, Any] = {"state": state, "baseRev": doc.get("rev", 0)}
    if "wid" in doc:
        body["baseWid"] = doc["wid"]
    status, reply = send("PUT", url, token, body)
    if status == 409:
        raise ExportError("the profile changed while exporting: run the export again")
    if status != 200:
        detail = reply.get("error", "no detail")
        raise ExportError(f"openGym refused the write ({status}): {detail}")
    return workout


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
        workout = export(result, args.url, token, args.date, args.exercise)
    except (OSError, ValueError, KeyError, TypeError) as e:
        print(f"error: cannot read {args.result}: {e}", file=sys.stderr)
        return 2
    except ExportError as e:
        print(f"error: {e}", file=sys.stderr)
        return 1
    print(f"noted {result['lift']} in the session of {workout.get('d')}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
