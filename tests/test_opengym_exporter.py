"""The openGym exporter: an analysed set becomes a note on that exercise in a logged session."""

import json
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

import pytest

from exporters import opengym


def result(lift: str = "squat", reps: int = 5) -> dict[str, Any]:
    summary: dict[str, Any] = {"reps": reps, "low_confidence": 1, "wrong_view": 0}
    if lift == "squat":
        summary["depth_ok"] = 3
    return {
        "schema": "openspotter.result.v1",
        "tool_version": "0.1.0",
        "lift": lift,
        "summary": summary,
    }


def history() -> list[dict[str, Any]]:
    return [
        {
            "id": "older",
            "d": "2026-12-20",
            "end": 1,
            "entries": [{"id": "0043", "sets": [{"w": 90, "r": 5, "done": True}]}],
        },
        {
            "id": "latest",
            "d": "2026-12-22",
            "end": 2,
            "entries": [
                {"id": "0025", "sets": [{"w": 60, "r": 8, "done": True}]},
                {"id": "0043", "note": "belt on", "sets": [{"w": 100, "r": 5, "done": True}]},
                {"id": "0032", "sets": [{"w": 140, "r": 3, "done": True}]},
            ],
        },
        {"id": "no-entries", "d": "2026-12-23", "end": 3, "entries": []},
    ]


class FakeServer:
    """Answers GET and PUT /api/token/data like openGym, recording every call."""

    def __init__(self, put_status: int = 200) -> None:
        self.state: dict[str, Any] = {"unit": "kg", "workouts": history(), "exWeights": {}}
        self.put_status = put_status
        self.calls: list[tuple[str, str, str, Any]] = []

    def __call__(self, method: str, url: str, token: str, body: Any = None):
        self.calls.append((method, url, token, body))
        if method == "GET":
            return 200, {"state": json.loads(json.dumps(self.state)), "rev": 7, "wid": "w1"}
        return self.put_status, {"ok": True, "rev": 8} if self.put_status == 200 else {}

    def sent_workouts(self) -> list[dict[str, Any]]:
        return self.calls[1][3]["state"]["workouts"]


def test_notes_the_exercise_in_the_latest_session_and_changes_nothing_else():
    server = FakeServer()
    workout, added = opengym.export(result(), "http://localhost:8080", "ogt_x", send=server)

    get, put = server.calls
    assert get[:3] == ("GET", "http://localhost:8080/api/token/data", "ogt_x")
    assert put[:3] == ("PUT", "http://localhost:8080/api/token/data", "ogt_x")
    assert put[3]["baseRev"] == 7 and put[3]["baseWid"] == "w1"
    assert put[3]["state"]["unit"] == "kg"
    assert workout["id"] == "latest" and added

    expected = history()
    squat = expected[1]["entries"][1]
    squat["note"] = "belt on\nopenspotter 0.1.0: 5 reps, 3 at depth, 1 not judged (low confidence)"
    assert server.sent_workouts() == expected


def test_deadlift_goes_to_its_own_entry():
    server = FakeServer()
    opengym.export(result("deadlift", 3), "http://localhost", "t", send=server)
    entry = server.sent_workouts()[1]["entries"][2]
    assert entry["note"] == "openspotter 0.1.0: 3 reps, 1 not judged (low confidence)"


def test_bench_goes_to_the_bench_press_entry():
    server = FakeServer()
    opengym.export(result("bench", 8), "http://localhost", "t", send=server)
    entry = server.sent_workouts()[1]["entries"][0]
    assert entry["id"] == "0025"
    assert entry["note"] == "openspotter 0.1.0: 8 reps, 1 not judged (low confidence)"


def test_date_picks_an_older_session():
    server = FakeServer()
    workout, _ = opengym.export(result(), "http://localhost", "t", date="2026-12-20", send=server)
    assert workout["id"] == "older"
    assert "openspotter" in server.sent_workouts()[0]["entries"][0]["note"]


def test_exercise_overrides_the_catalogue_match():
    server = FakeServer()
    opengym.export(result(), "http://localhost", "t", exercise="0025", send=server)
    assert "openspotter" in server.sent_workouts()[1]["entries"][0]["note"]


def test_running_twice_does_not_repeat_the_note():
    server = FakeServer()
    opengym.export(result(), "http://localhost", "t", send=server)
    server.state["workouts"] = server.sent_workouts()
    server.calls.clear()
    _, added = opengym.export(result(), "http://localhost", "t", send=server)
    assert not added
    assert [c[0] for c in server.calls] == ["GET"]


def test_no_matching_session_writes_nothing():
    server = FakeServer()
    with pytest.raises(opengym.ExportError, match="log the session"):
        opengym.export(result(), "http://localhost", "t", date="2026-12-01", send=server)
    assert [c[0] for c in server.calls] == ["GET"]


@pytest.mark.parametrize(
    ("res", "message"),
    [
        (result(reps=0), "no reps"),
        ({**result(), "schema": "other"}, "not an openspotter result"),
        ({**result(), "lift": "row"}, "row"),
    ],
)
def test_refuses_before_touching_the_profile(res, message):
    server = FakeServer()
    with pytest.raises(opengym.ExportError, match=message):
        opengym.export(res, "http://localhost", "t", send=server)
    assert server.calls == []


def test_conflict_is_reported_and_not_retried():
    server = FakeServer(put_status=409)
    with pytest.raises(opengym.ExportError, match="changed"):
        opengym.export(result(), "http://localhost", "t", send=server)
    assert [c[0] for c in server.calls] == ["GET", "PUT"]


def test_plain_http_only_to_this_machine():
    with pytest.raises(opengym.ExportError, match="https"):
        opengym.export(result(), "http://gym.example.com", "t", send=FakeServer())
    for url in ("http://127.0.0.1:8080", "http://[::1]:8080", "https://gym.example.com"):
        opengym.export(result(), url, "t", send=FakeServer())


def test_a_reply_that_is_not_an_object_is_a_clean_refusal():
    def send(method, url, token, body=None):
        return 502, ["bad gateway"]

    with pytest.raises(opengym.ExportError, match="502"):
        opengym.export(result(), "http://localhost", "t", send=send)


def test_a_result_that_is_not_an_object_is_refused():
    with pytest.raises(opengym.ExportError, match="not an openspotter result"):
        opengym.export([], "http://localhost", "t", send=FakeServer())  # type: ignore[arg-type]


def test_only_http_urls():
    with pytest.raises(opengym.ExportError, match="http"):
        opengym.export(result(), "file:///etc", "t", send=FakeServer())


def test_cli_needs_a_token(tmp_path: Path, monkeypatch, capsys):
    monkeypatch.delenv("OPENGYM_TOKEN", raising=False)
    path = tmp_path / "r.json"
    path.write_text(json.dumps(result()))
    assert opengym.main([str(path)]) == 2
    assert "OPENGYM_TOKEN" in capsys.readouterr().err


def serve(handler: type[BaseHTTPRequestHandler]) -> tuple[ThreadingHTTPServer, str]:
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, f"http://127.0.0.1:{server.server_address[1]}"


def run_cli(tmp_path: Path, monkeypatch, url: str, *args: str) -> int:
    monkeypatch.setenv("OPENGYM_TOKEN", "ogt_secret")
    path = tmp_path / "r.json"
    path.write_text(json.dumps(result()))
    return opengym.main([str(path), "--url", url, *args])


def test_cli_over_real_http(tmp_path: Path, monkeypatch, capsys):
    seen: list[tuple[str, str | None, Any]] = []

    class Handler(BaseHTTPRequestHandler):
        def reply(self, body: Any) -> None:
            data = json.dumps(body).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def do_GET(self):  # noqa: N802
            seen.append(("GET", self.headers["Authorization"], None))
            self.reply({"state": {"unit": "kg", "workouts": history()}, "rev": 3})

        def do_PUT(self):  # noqa: N802
            body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            seen.append(("PUT", self.headers["Authorization"], body))
            self.reply({"ok": True, "rev": 4})

        def log_message(self, format: str, *args: Any) -> None:
            pass

    server, url = serve(Handler)
    try:
        assert run_cli(tmp_path, monkeypatch, url, "--date", "2026-12-20") == 0
        assert run_cli(tmp_path, monkeypatch, url, "--exercise", "0025") == 0
    finally:
        server.shutdown()
    out = capsys.readouterr().out
    assert "noted squat in the session of 2026-12-20" in out
    assert [(m, auth) for m, auth, _ in seen] == [
        ("GET", "Bearer ogt_secret"),
        ("PUT", "Bearer ogt_secret"),
    ] * 2
    assert seen[1][2]["baseRev"] == 3
    assert "openspotter" in seen[1][2]["state"]["workouts"][0]["entries"][0]["note"]
    assert "openspotter" in seen[3][2]["state"]["workouts"][1]["entries"][0]["note"]


def test_cli_says_when_nothing_was_added(tmp_path: Path, monkeypatch, capsys):
    server = FakeServer()
    opengym.export(result(), "http://localhost", "t", send=server)
    server.state["workouts"] = server.sent_workouts()
    monkeypatch.setattr(opengym, "http_send", server)
    assert run_cli(tmp_path, monkeypatch, "http://localhost") == 0
    assert "already" in capsys.readouterr().out


def test_cli_blames_openGym_not_the_file_for_a_non_json_reply(tmp_path: Path, monkeypatch, capsys):
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):  # noqa: N802
            self.send_response(200)
            self.send_header("Content-Type", "text/html")
            self.end_headers()
            self.wfile.write(b"<html>login</html>")

        def log_message(self, format: str, *args: Any) -> None:
            pass

    server, url = serve(Handler)
    try:
        assert run_cli(tmp_path, monkeypatch, url) == 1
    finally:
        server.shutdown()
    err = capsys.readouterr().err
    assert "openGym" in err and "cannot read" not in err


def test_cli_never_sends_the_token_to_a_redirect_target(tmp_path: Path, monkeypatch):
    leaked: list[str | None] = []

    class Elsewhere(BaseHTTPRequestHandler):
        def do_GET(self):  # noqa: N802
            leaked.append(self.headers["Authorization"])
            self.send_response(404)
            self.end_headers()

        def log_message(self, format: str, *args: Any) -> None:
            pass

    other, other_url = serve(Elsewhere)

    class Redirect(BaseHTTPRequestHandler):
        def do_GET(self):  # noqa: N802
            self.send_response(302)
            self.send_header("Location", other_url + "/steal")
            self.end_headers()

        def log_message(self, format: str, *args: Any) -> None:
            pass

    server, url = serve(Redirect)
    try:
        assert run_cli(tmp_path, monkeypatch, url) == 1
    finally:
        server.shutdown()
        other.shutdown()
    assert leaked in ([], [None])


def test_a_malformed_url_is_a_clean_refusal():
    with pytest.raises(opengym.ExportError, match="URL"):
        opengym.export(result(), "http://[::1", "t", send=FakeServer())


def test_cli_reports_an_error_reply_cut_short(tmp_path: Path, monkeypatch, capsys):
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):  # noqa: N802
            self.send_response(500)
            self.send_header("Content-Length", "100")
            self.end_headers()
            self.wfile.write(b'{"err')
            self.close_connection = True

        def log_message(self, format: str, *args: Any) -> None:
            pass

    server, url = serve(Handler)
    try:
        assert run_cli(tmp_path, monkeypatch, url) == 1
    finally:
        server.shutdown()
    assert "openGym" in capsys.readouterr().err


def test_cli_blames_the_token_when_it_cannot_be_sent(tmp_path: Path, monkeypatch, capsys):
    path = tmp_path / "r.json"
    path.write_text(json.dumps(result()))
    monkeypatch.setenv("OPENGYM_TOKEN", "ogt_bad\nX-Injected: 1")
    assert opengym.main([str(path), "--url", "http://127.0.0.1:9"]) == 1
    err = capsys.readouterr().err
    assert "OPENGYM_TOKEN" in err and "JSON" not in err
