import json
from pathlib import Path

import pytest
from typer.testing import CliRunner

from openspotter import cli
from openspotter.models import RESULT_ADAPTER
from openspotter.pose.base import PoseSequence
from tests.synthetic import bench_sequence, deadlift_sequence, sequence, squat_depths

runner = CliRunner()
SCHEMA_FILE = Path(__file__).parents[1] / "schemas" / "result.v1.json"


@pytest.fixture
def video(tmp_path: Path) -> Path:
    path = tmp_path / "set.mp4"
    path.write_bytes(b"")  # load_poses is faked, so the bytes are never decoded
    return path


def fake_poses(seq: PoseSequence):
    return lambda _video: seq


def test_analyze_prints_valid_json(monkeypatch: pytest.MonkeyPatch, video: Path):
    monkeypatch.setattr(cli, "load_poses", fake_poses(sequence(squat_depths(3))))
    result = runner.invoke(cli.app, ["analyze", str(video), "--lift", "squat", "--view", "side"])
    assert result.exit_code == 0, result.output
    parsed = RESULT_ADAPTER.validate_json(result.stdout)
    assert parsed.summary.reps == 3
    assert json.loads(result.stdout)["schema"] == "openspotter.result.v1"


def test_format_text_prints_the_report(monkeypatch: pytest.MonkeyPatch, video: Path):
    monkeypatch.setattr(cli, "load_poses", fake_poses(sequence(squat_depths(2))))
    args = ["analyze", str(video), "--lift", "squat", "--view", "side", "--format", "text"]
    result = runner.invoke(cli.app, args)
    assert result.exit_code == 0, result.output
    assert result.stdout.startswith("Squat, side view: 2 reps")
    assert "Rep 2  ok" in result.stdout


def test_format_text_with_out_prints_the_report_and_writes_the_json(
    monkeypatch: pytest.MonkeyPatch, video: Path, tmp_path: Path
):
    monkeypatch.setattr(cli, "load_poses", fake_poses(sequence(squat_depths(1))))
    out = tmp_path / "result.json"
    args = ["analyze", str(video), "--lift", "squat", "--view", "side"]
    result = runner.invoke(cli.app, [*args, "--format", "text", "--out", str(out)])
    assert result.exit_code == 0, result.output
    assert result.stdout.startswith("Squat, side view: 1 rep (")
    assert RESULT_ADAPTER.validate_json(out.read_text()).summary.reps == 1


def test_unknown_format_is_rejected(monkeypatch: pytest.MonkeyPatch, video: Path):
    monkeypatch.setattr(cli, "load_poses", fake_poses(sequence(squat_depths(1))))
    args = ["analyze", str(video), "--lift", "squat", "--view", "side", "--format", "yaml"]
    result = runner.invoke(cli.app, args)
    assert result.exit_code == cli.EXIT_INVALID_INPUT
    assert "--format yaml is not supported (json, text)" in result.output


def test_analyze_writes_out_file(monkeypatch: pytest.MonkeyPatch, video: Path, tmp_path: Path):
    monkeypatch.setattr(cli, "load_poses", fake_poses(sequence(squat_depths(1))))
    out = tmp_path / "result.json"
    args = ["analyze", str(video), "--lift", "squat", "--view", "side", "--out", str(out)]
    result = runner.invoke(cli.app, args)
    assert result.exit_code == 0
    assert result.stdout == ""
    assert RESULT_ADAPTER.validate_json(out.read_text()).summary.reps == 1


@pytest.mark.parametrize(("lift", "view"), [("bench", "side"), ("squat", "front")])
def test_unsupported_lift_or_view_exits_2(video: Path, lift: str, view: str):
    result = runner.invoke(cli.app, ["analyze", str(video), "--lift", lift, "--view", view])
    assert result.exit_code == 2
    assert "not supported yet" in result.stderr


def test_missing_video_exits_2(tmp_path: Path):
    args = ["analyze", str(tmp_path / "nope.mp4"), "--lift", "squat", "--view", "side"]
    result = runner.invoke(cli.app, args)
    assert result.exit_code == 2
    assert "video not found" in result.stderr


def test_invalid_rules_exits_2(video: Path, tmp_path: Path):
    bad = tmp_path / "bad.yaml"
    bad.write_text("lift: squat\n")
    args = ["analyze", str(video), "--lift", "squat", "--view", "side", "--rules", str(bad)]
    result = runner.invoke(cli.app, args)
    assert result.exit_code == 2
    assert "invalid rules file" in result.stderr


def test_nobody_detected_exits_3(monkeypatch: pytest.MonkeyPatch, video: Path):
    monkeypatch.setattr(cli, "load_poses", fake_poses(PoseSequence(fps=30.0, frames=[None] * 30)))
    result = runner.invoke(cli.app, ["analyze", str(video), "--lift", "squat", "--view", "side"])
    assert result.exit_code == 3


def test_schema_file_is_in_sync_with_the_model():
    assert json.loads(SCHEMA_FILE.read_text()) == RESULT_ADAPTER.json_schema(), (
        "regenerate with: uv run openspotter schema > schemas/result.v1.json"
    )


def test_schema_command_prints_the_schema():
    result = runner.invoke(cli.app, ["schema"])
    assert result.exit_code == 0
    assert json.loads(result.stdout) == RESULT_ADAPTER.json_schema()


def test_analyze_deadlift(monkeypatch: pytest.MonkeyPatch, video: Path):
    monkeypatch.setattr(cli, "load_poses", fake_poses(deadlift_sequence(2)))
    args = ["analyze", str(video), "--lift", "deadlift", "--view", "side"]
    result = runner.invoke(cli.app, args)
    assert result.exit_code == 0, result.output
    parsed = RESULT_ADAPTER.validate_json(result.stdout)
    assert parsed.lift == "deadlift"
    assert parsed.summary.reps == 2


def test_analyze_bench(monkeypatch: pytest.MonkeyPatch, video: Path):
    monkeypatch.setattr(cli, "load_poses", fake_poses(bench_sequence(2)))
    args = ["analyze", str(video), "--lift", "bench", "--view", "diagonal", "--format", "text"]
    result = runner.invoke(cli.app, args)
    assert result.exit_code == 0, result.output
    assert result.stdout.startswith("Bench, diagonal view: 2 reps")


def test_bench_keyframes_and_overlay_skip_the_frames_the_analysis_dropped(
    monkeypatch: pytest.MonkeyPatch, video: Path, tmp_path: Path
):
    from openspotter import keyframes, overlay

    seq = bench_sequence(3, flip=(4.6, 5.4))  # a mirrored skeleton during the second rep
    flipped = [i for i in range(len(seq.frames)) if 4.6 <= i / seq.fps < 5.4]
    drawn: dict[str, list] = {}
    monkeypatch.setattr(cli, "load_poses", fake_poses(seq))
    monkeypatch.setattr(keyframes, "write_keyframes", lambda _v, s, *_: drawn.update(k=s.frames))
    monkeypatch.setattr(overlay, "write_overlay", lambda _v, s, *_: drawn.update(o=s.frames))
    args = ["analyze", str(video), "--lift", "bench", "--view", "diagonal"]
    extra = ["--keyframes", str(tmp_path / "k"), "--overlay", str(tmp_path / "o.mp4")]
    result = runner.invoke(cli.app, [*args, *extra])
    assert result.exit_code == 0, result.output
    for frames in (drawn["k"], drawn["o"]):
        assert all(frames[i] is None for i in flipped)
        assert frames[0] is seq.frames[0]


def test_squat_keyframes_get_the_poses_unchanged(
    monkeypatch: pytest.MonkeyPatch, video: Path, tmp_path: Path
):
    from openspotter import keyframes

    seq = sequence(squat_depths(2))
    drawn: dict[str, list] = {}
    monkeypatch.setattr(cli, "load_poses", fake_poses(seq))
    monkeypatch.setattr(keyframes, "write_keyframes", lambda _v, s, *_: drawn.update(k=s.frames))
    args = ["analyze", str(video), "--lift", "squat", "--view", "side"]
    result = runner.invoke(cli.app, [*args, "--keyframes", str(tmp_path / "k")])
    assert result.exit_code == 0, result.output
    assert drawn["k"] == seq.frames


def test_rules_for_another_lift_exit_2(video: Path):
    squat_rules = Path(__file__).parents[1] / "rules" / "squat.yaml"
    args = ["analyze", str(video), "--lift", "deadlift", "--view", "side"]
    result = runner.invoke(cli.app, [*args, "--rules", str(squat_rules)])
    assert result.exit_code == 2
    assert "rules are for squat" in result.stderr  # message: "these rules are for squat"


def test_keyframe_write_failure_exits_2(
    monkeypatch: pytest.MonkeyPatch, video: Path, tmp_path: Path
):
    from openspotter import keyframes
    from openspotter.video import VideoError

    def broken(*_args):
        raise VideoError("cannot encode keyframe rep_01.jpg")

    monkeypatch.setattr(cli, "load_poses", fake_poses(sequence(squat_depths(1))))
    monkeypatch.setattr(keyframes, "write_keyframes", broken)
    args = [
        "analyze",
        str(video),
        "--lift",
        "squat",
        "--view",
        "side",
        "--keyframes",
        str(tmp_path),
    ]
    result = runner.invoke(cli.app, args)
    assert result.exit_code == 2
    assert "cannot encode keyframe" in result.stderr


@pytest.mark.parametrize("flag", ["--out", "--overlay"])
def test_output_that_is_the_source_video_exits_2(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path, flag: str
):
    video = tmp_path / "Set.mp4"
    video.write_bytes(b"original video bytes")
    monkeypatch.setattr(cli, "load_poses", fake_poses(sequence(squat_depths(1))))
    same = tmp_path / "set.MP4" if Path(str(tmp_path).upper()).exists() else video
    args = ["analyze", str(video), "--lift", "squat", "--view", "side", flag, str(same)]
    result = runner.invoke(cli.app, args)
    assert result.exit_code == 2
    assert "would overwrite the input video" in result.stderr
    assert video.read_bytes() == b"original video bytes"


def test_failed_extra_output_still_emits_the_json(
    monkeypatch: pytest.MonkeyPatch, video: Path, tmp_path: Path
):
    from openspotter import overlay
    from openspotter.video import VideoError

    def broken(*_args):
        raise VideoError("cannot write video: overlay.mp4")

    monkeypatch.setattr(cli, "load_poses", fake_poses(sequence(squat_depths(2))))
    monkeypatch.setattr(overlay, "write_overlay", broken)
    args = ["analyze", str(video), "--lift", "squat", "--view", "side"]
    result = runner.invoke(cli.app, [*args, "--overlay", str(tmp_path / "o.mp4")])
    assert result.exit_code == 2
    assert RESULT_ADAPTER.validate_json(result.stdout).summary.reps == 2
    assert "cannot write video" in result.stderr


def test_out_creates_missing_directories(
    monkeypatch: pytest.MonkeyPatch, video: Path, tmp_path: Path
):
    monkeypatch.setattr(cli, "load_poses", fake_poses(sequence(squat_depths(1))))
    out = tmp_path / "new" / "dir" / "result.json"
    args = ["analyze", str(video), "--lift", "squat", "--view", "side", "--out", str(out)]
    assert runner.invoke(cli.app, args).exit_code == 0
    assert RESULT_ADAPTER.validate_json(out.read_text()).summary.reps == 1


def test_unwritable_out_exits_2(monkeypatch: pytest.MonkeyPatch, video: Path, tmp_path: Path):
    monkeypatch.setattr(cli, "load_poses", fake_poses(sequence(squat_depths(1))))
    args = ["analyze", str(video), "--lift", "squat", "--view", "side", "--out", str(tmp_path)]
    result = runner.invoke(cli.app, args)  # tmp_path is a directory, not a file
    assert result.exit_code == 2
    assert "cannot write" in result.stderr


def test_model_unavailable_exits_4(monkeypatch: pytest.MonkeyPatch, video: Path):
    from openspotter.pose.base import PoseModelUnavailableError

    def offline(_video):
        raise PoseModelUnavailableError("cannot download the pose model: offline")

    monkeypatch.setattr(cli, "load_poses", offline)
    result = runner.invoke(cli.app, ["analyze", str(video), "--lift", "squat", "--view", "side"])
    assert result.exit_code == 4
    assert "cannot download the pose model" in result.stderr
