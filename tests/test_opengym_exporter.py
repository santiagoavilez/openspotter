"""The openGym exporter: an analysed set's main fix becomes the note of that set in openGym."""

import io
import json
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

import pytest

from exporters import opengym

HIPS = {
    "flag": "hips_rise_first",
    "reps": [1, 3],
    "worst": 14.2,
    "limit": 10,
    "unit": "deg",
    "cue": "Chest and hips up together.",
}


def result(
    lift: str = "squat",
    reps: int = 5,
    gated: int = 1,
    feedback: list[dict[str, Any]] | None = None,
    status: str = "draft",
) -> dict[str, Any]:
    rep_list = [
        {"n": n, "flags": ["low_confidence"] if n <= gated else []} for n in range(1, reps + 1)
    ]
    return {
        "schema": "openspotter.result.v1",
        "tool_version": "0.1.0",
        "lift": lift,
        "view": "side",
        "rules": {"status": status},
        "summary": {"reps": reps},
        "reps": rep_list,
        "feedback": feedback or [],
    }


NOTE = "openspotter: 4 of 5 reps judged, no flags (draft limits)."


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
                {
                    "id": "0043",
                    "note": "belt on",
                    "sets": [
                        {"w": 60, "r": 5, "done": True, "phase": "warmup"},
                        {"w": 100, "r": 5, "done": True},
                        {"w": 100, "r": 5, "done": True, "media": [{"id": "v1"}]},
                        {"w": 100, "r": 4, "done": True},
                    ],
                },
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

    def squat_sets(self) -> list[dict[str, Any]]:
        return self.sent_workouts()[1]["entries"][1]["sets"]


def test_notes_the_filmed_set_and_changes_nothing_else():
    server = FakeServer()
    workout, n, added = opengym.export(result(), "http://localhost:8080", "ogt_x", send=server)

    get, put = server.calls
    assert get[:3] == ("GET", "http://localhost:8080/api/token/data", "ogt_x")
    assert put[:3] == ("PUT", "http://localhost:8080/api/token/data", "ogt_x")
    assert put[3]["baseRev"] == 7 and put[3]["baseWid"] == "w1"
    assert put[3]["state"]["unit"] == "kg"
    assert workout["id"] == "latest" and n == 2 and added

    expected = history()
    expected[1]["entries"][1]["sets"][2]["note"] = NOTE
    assert server.sent_workouts() == expected


def test_the_note_names_the_main_fix_with_its_numbers_and_cue():
    line = opengym.note_line(result(feedback=[HIPS, {**HIPS, "flag": "bar_drift"}]))
    assert line == (
        "openspotter: hips rose first on 2 of 4 reps (worst 14.2°, draft limit 10°). "
        "Cue: Chest and hips up together."
    )
    reviewed = opengym.note_line(result(feedback=[HIPS], status="reviewed"))
    assert "(worst 14.2°, limit 10°)" in reviewed
    assert opengym.note_line(result(status="reviewed")).endswith("no flags (reviewed limits).")


NOTES = json.loads(Path(__file__).with_name("opengym_notes.json").read_text(encoding="utf-8"))


@pytest.mark.parametrize("case", NOTES, ids=lambda case: case["why"])
def test_the_note_is_the_one_the_review_page_copies(case):
    # web/src/review/copy-result.test.ts reads the same file.
    assert opengym.note_line(case["result"]) == case["note"]


def test_a_long_cue_is_shortened_first_and_numbers_stay_whole():
    long_cue = {**HIPS, "flag": "short_range", "unit": "pct", "worst": 61.25, "limit": 80}
    long_cue["cue"] = "Touch the chest " + "and keep going all the way down " * 5
    line = opengym.note_line(result(lift="bench", reps=10, gated=0, feedback=[long_cue]))
    assert len(line) <= opengym.SET_NOTE_MAX
    assert "(worst 61.25%, draft limit 80%). Cue: Touch the chest" in line
    assert line.endswith("…") and not line.endswith(" …")

    no_room = {**long_cue, "cue": "x" * 200}
    line = opengym.note_line(result(lift="bench", reps=10, gated=0, feedback=[no_room]))
    assert line.endswith("draft limit 80%).")


def test_control_characters_in_the_cue_become_spaces():
    line = opengym.note_line(result(feedback=[{**HIPS, "cue": "Chest\nand\thips\x7f up."}]))
    assert line.endswith("Cue: Chest and hips up.")


def test_no_judged_rep_is_not_exported_and_says_why():
    server = FakeServer()
    with pytest.raises(opengym.ExportError, match="no rep could be judged.*protocol/squat-side"):
        opengym.export(result(reps=3, gated=3), "http://localhost", "t", send=server)
    assert server.calls == []


@pytest.mark.parametrize(
    ("set_n", "index"),
    [(1, 1), (3, 3)],
)
def test_set_n_counts_working_sets_only(set_n, index):
    server = FakeServer()
    _, n, _ = opengym.export(result(), "http://localhost", "t", send=server, set_n=set_n)
    assert n == set_n
    assert [i for i, s in enumerate(server.squat_sets()) if "note" in s] == [index]


def test_set_n_out_of_range_writes_nothing():
    server = FakeServer()
    with pytest.raises(opengym.ExportError, match="--set 4: .* 3 working sets"):
        opengym.export(result(), "http://localhost", "t", send=server, set_n=4)
    assert [c[0] for c in server.calls] == ["GET"]


def test_without_a_video_the_only_set_with_the_detected_reps_wins():
    server = FakeServer()
    del server.state["workouts"][1]["entries"][1]["sets"][2]["media"]
    _, n, _ = opengym.export(result(reps=4), "http://localhost", "t", send=server)
    assert n == 3
    assert server.squat_sets()[3]["note"].startswith("openspotter: 3 of 4")


def test_an_ambiguous_set_lists_the_sets_and_asks_for_set():
    server = FakeServer()
    del server.state["workouts"][1]["entries"][1]["sets"][2]["media"]
    with pytest.raises(opengym.ExportError) as e:
        opengym.export(result(), "http://localhost", "t", send=server)
    assert str(e.value) == (
        "cannot tell which set was filmed (1: 100 x 5, done; 2: 100 x 5, done; "
        "3: 100 x 4, done): pass --set N"
    )
    assert [c[0] for c in server.calls] == ["GET"]


@pytest.mark.parametrize(
    ("warmup", "counted"),
    [
        ({"phase": "Warm-up"}, False),
        ({"phase": "warm_up"}, False),
        ({"warmup": True}, False),
        ({"phase": "work", "warmup": True}, True),
        ({"warmup": "yes"}, True),
    ],
)
def test_warmups_follow_openGym(warmup, counted):
    assert opengym.is_warmup(warmup) is not counted


def test_our_note_is_replaced_and_the_persons_note_is_kept():
    server = FakeServer()
    sets = server.state["workouts"][1]["entries"][1]["sets"]
    sets[2]["note"] = opengym.note_line(result(feedback=[HIPS]))
    sets[1]["note"] = "grip slipped"
    opengym.export(result(), "http://localhost", "t", send=server)
    assert server.squat_sets()[2]["note"] == NOTE

    server = FakeServer()
    server.state["workouts"][1]["entries"][1]["sets"][2]["note"] = "grip slipped"
    opengym.export(result(), "http://localhost", "t", send=server)
    assert server.squat_sets()[2]["note"] == f"grip slipped {NOTE}"

    # A second run replaces our part and keeps theirs, instead of stacking lines.
    server.state["workouts"] = server.sent_workouts()
    server.calls.clear()
    opengym.export(result(feedback=[HIPS]), "http://localhost", "t", send=server)
    assert server.squat_sets()[2]["note"].startswith("grip slipped openspotter: hips rose first")
    assert server.squat_sets()[2]["note"].count("openspotter") == 1


def test_the_cue_shrinks_to_make_room_for_the_persons_note():
    server = FakeServer()
    server.state["workouts"][1]["entries"][1]["sets"][2]["note"] = "grip slipped"
    opengym.export(result(feedback=[HIPS]), "http://localhost", "t", send=server)
    note = server.squat_sets()[2]["note"]
    assert note.startswith("grip slipped openspotter: hips rose first on 2 of 4 reps (worst 14.2°")
    assert opengym.width(note) <= opengym.SET_NOTE_MAX
    long_cue = {**HIPS, "cue": "Drive chest and hips up together, " * 4}
    assert opengym.note_line(result(feedback=[long_cue])).count("Drive") > 1
    head = opengym.note_line(result(feedback=[{**HIPS, "cue": None}]))
    for own, ending in ((40, "Cue: Drive chest and…"), (138 - len(head), "draft limit 10°).")):
        server.state["workouts"][1]["entries"][1]["sets"][2]["note"] = "x" * own
        server.calls.clear()
        opengym.export(result(feedback=[long_cue]), "http://localhost", "t", send=server)
        note = server.squat_sets()[2]["note"]
        assert note.endswith(ending) and opengym.width(note) <= opengym.SET_NOTE_MAX


def test_lengths_count_like_openGym():
    emoji = {**HIPS, "cue": "Chest up 💪 " * 20}
    line = opengym.note_line(result(feedback=[emoji]))
    assert opengym.width(line) <= opengym.SET_NOTE_MAX < len(line.encode("utf-16-le"))


def test_with_two_filmed_sets_the_reps_decide_among_them_only():
    server = FakeServer()
    sets = server.state["workouts"][1]["entries"][1]["sets"]
    sets[1]["media"] = [{"id": "v0"}]
    with pytest.raises(opengym.ExportError, match="pass --set N"):
        opengym.export(result(reps=4), "http://localhost", "t", send=server)
    sets[1]["r"] = 4
    _, n, _ = opengym.export(result(reps=4), "http://localhost", "t", send=server)
    assert n == 1


@pytest.mark.parametrize(
    "theirs",
    [
        "openspotter flagged my hips, felt fine",
        "openspotter: was wrong here, I hit depth",
        "openspotter: wrong",
        f"{NOTE} felt heavy",
        f"grip slipped {NOTE} felt heavy",
        "openspotter: hips rose first on 2 of 4 reps (worst 14.2°, draft limit 10°). Cue: Up. ok",
    ],
)
def test_text_the_person_wrote_is_never_dropped(theirs):
    server = FakeServer()
    server.state["workouts"][1]["entries"][1]["sets"][2]["note"] = theirs
    try:
        opengym.export(result(feedback=[HIPS]), "http://localhost", "t", send=server)
    except opengym.ExportError:
        assert [c[0] for c in server.calls] == ["GET"]
        return
    assert server.squat_sets()[2]["note"].startswith(f"{theirs} openspotter: hips rose first")
    # The next export, with another result, still keeps their text.
    server.state["workouts"] = server.sent_workouts()
    server.calls.clear()
    opengym.export(result(), "http://localhost", "t", send=server)
    assert server.squat_sets()[2]["note"] == f"{theirs} {NOTE}"


def test_only_our_generated_lines_are_replaced():
    shortened = opengym.note_line(result(feedback=[{**HIPS, "cue": "Drive up " * 20}]))
    assert shortened.endswith("…")
    for ours in (NOTE, opengym.note_line(result(feedback=[HIPS])), shortened):
        assert opengym.merged_note(ours, result()) == NOTE
        assert opengym.merged_note(f"grip slipped {ours}", result()) == f"grip slipped {NOTE}"


def test_a_persons_note_that_leaves_no_room_is_never_overwritten():
    server = FakeServer()
    server.state["workouts"][1]["entries"][1]["sets"][2]["note"] = "felt heavy " * 9
    with pytest.raises(opengym.ExportError, match="note of yours.*nothing written"):
        opengym.export(result(), "http://localhost", "t", send=server)
    assert [c[0] for c in server.calls] == ["GET"]


def test_deadlift_goes_to_its_own_entry():
    server = FakeServer()
    opengym.export(result("deadlift", 3), "http://localhost", "t", send=server)
    assert server.sent_workouts()[1]["entries"][2]["sets"][0]["note"].startswith("openspotter: 2")


def test_bench_goes_to_the_bench_press_entry():
    server = FakeServer()
    opengym.export(result("bench", 8), "http://localhost", "t", send=server)
    entry = server.sent_workouts()[1]["entries"][0]
    assert entry["id"] == "0025"
    assert entry["sets"][0]["note"] == "openspotter: 7 of 8 reps judged, no flags (draft limits)."
    assert "note" not in entry


def test_date_picks_an_older_session():
    server = FakeServer()
    workout, _, _ = opengym.export(
        result(), "http://localhost", "t", date="2026-12-20", send=server
    )
    assert workout["id"] == "older"
    assert server.sent_workouts()[0]["entries"][0]["sets"][0]["note"] == NOTE


def test_exercise_overrides_the_catalogue_match():
    server = FakeServer()
    opengym.export(result(reps=8), "http://localhost", "t", exercise="0025", send=server)
    assert "openspotter" in server.sent_workouts()[1]["entries"][0]["sets"][0]["note"]


def test_running_twice_does_not_repeat_the_note():
    server = FakeServer()
    opengym.export(result(), "http://localhost", "t", send=server)
    server.state["workouts"] = server.sent_workouts()
    server.calls.clear()
    _, _, added = opengym.export(result(), "http://localhost", "t", send=server)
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
        assert run_cli(tmp_path, monkeypatch, url, "--exercise", "0025", "--set", "1") == 0
    finally:
        server.shutdown()
    out = capsys.readouterr().out
    assert f"noted squat set 1 in the session of 2026-12-20: {NOTE}" in out
    assert [(m, auth) for m, auth, _ in seen] == [
        ("GET", "Bearer ogt_secret"),
        ("PUT", "Bearer ogt_secret"),
    ] * 2
    assert seen[1][2]["baseRev"] == 3
    assert seen[1][2]["state"]["workouts"][0]["entries"][0]["sets"][0]["note"] == NOTE
    assert seen[3][2]["state"]["workouts"][1]["entries"][0]["sets"][0]["note"] == NOTE


def test_cli_says_when_nothing_was_added(tmp_path: Path, monkeypatch, capsys):
    server = FakeServer()
    opengym.export(result(), "http://localhost", "t", send=server)
    server.state["workouts"] = server.sent_workouts()
    monkeypatch.setattr(opengym, "http_send", server)
    assert run_cli(tmp_path, monkeypatch, "http://localhost") == 0
    assert "already" in capsys.readouterr().out


@pytest.mark.parametrize("own", ["felt strong \U0001f4aa", "cut emoji \ud83d"])
def test_cli_handles_a_note_the_console_or_utf_16_cannot_encode(
    tmp_path: Path, monkeypatch, own: str
):
    server = FakeServer()
    server.state["workouts"][1]["entries"][1]["sets"][2]["note"] = own
    monkeypatch.setattr(opengym, "http_send", server)
    out = io.BytesIO()
    monkeypatch.setattr("sys.stdout", io.TextIOWrapper(out, encoding="cp1252", write_through=True))
    assert run_cli(tmp_path, monkeypatch, "http://localhost") == 0
    assert server.squat_sets()[2]["note"] == f"{own} {NOTE}"
    assert NOTE.encode() in out.getvalue()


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
