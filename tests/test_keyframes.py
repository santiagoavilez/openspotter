from pathlib import Path

import numpy as np
import pytest

from openspotter import keyframes
from openspotter.analysis import analyze
from openspotter.models import SquatRep
from openspotter.rules import default_rules_path, load_rules
from openspotter.video import VideoError
from tests.clips import blank_video
from tests.synthetic import bench_sequence, deadlift_sequence, sequence, squat_depths

FPS = 30.0


@pytest.fixture
def squat(tmp_path: Path):
    seq = sequence(squat_depths(2), FPS)
    result = analyze(seq, load_rules(default_rules_path("squat")))
    return blank_video(tmp_path / "in.mp4", len(seq.frames)), seq, result


def test_keyframes_are_written_to_a_non_ascii_directory(squat, tmp_path: Path):
    video, seq, result = squat
    out = tmp_path / "Año ñandú"  # cv2.imwrite silently fails on such paths on Windows
    paths = keyframes.write_keyframes(video, seq, result, out)
    assert [p.name for p in paths] == ["rep_01.jpg", "rep_02.jpg"]
    assert all(p.stat().st_size > 0 for p in paths)


def test_encoding_failure_raises(squat, tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    video, seq, result = squat
    monkeypatch.setattr(keyframes.cv2, "imencode", lambda *_: (False, None))
    with pytest.raises(VideoError, match="cannot encode keyframe"):
        keyframes.write_keyframes(video, seq, result, tmp_path / "out")


def test_keyframes_on_a_low_resolution_video(tmp_path: Path):
    seq = sequence(squat_depths(1), FPS)
    result = analyze(seq, load_rules(default_rules_path("squat")))
    video = blank_video(tmp_path / "small.mp4", len(seq.frames), size=(320, 240))
    assert len(keyframes.write_keyframes(video, seq, result, tmp_path / "out")) == 1


def test_deadlift_keyframes_one_per_pull(tmp_path: Path):
    seq = deadlift_sequence(2)
    result = analyze(seq, load_rules(default_rules_path("deadlift")))
    video = blank_video(tmp_path / "dl.mp4", len(seq.frames))
    paths = keyframes.write_keyframes(video, seq, result, tmp_path / "out")
    assert [p.name for p in paths] == ["rep_01.jpg", "rep_02.jpg"]


def test_bench_keyframes_one_per_press(tmp_path: Path):
    seq = bench_sequence(2)
    result = analyze(seq, load_rules(default_rules_path("bench")))
    video = blank_video(tmp_path / "bench.mp4", len(seq.frames))
    paths = keyframes.write_keyframes(video, seq, result, tmp_path / "out")
    assert [p.name for p in paths] == ["rep_01.jpg", "rep_02.jpg"]
    assert all(p.stat().st_size > 0 for p in paths)


def test_keyframe_is_the_measured_frame_at_high_frame_rate(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
):
    # At 240 fps, bottom_s (rounded to 0.01 s) is up to 1.2 frames off the measured frame.
    # A V-shaped rep whose deepest frame (481, t = 2.004 s) is not on a 0.01 s boundary.
    frames = np.arange(4 * 240)
    depths = np.clip(1.1 - np.abs(frames - 481) * 1.1 / 240, 0, None)
    seq = sequence(list(depths), 240.0)
    result = analyze(seq, load_rules(default_rules_path("squat")))
    read: list[int] = []
    real_read = keyframes.read_bgr_frame
    monkeypatch.setattr(keyframes, "read_bgr_frame", lambda v, i: read.append(i) or real_read(v, 0))
    video = blank_video(tmp_path / "hfr.mp4", 1)
    keyframes.write_keyframes(video, seq, result, tmp_path / "out")
    from openspotter.lifts.common import prepare
    from openspotter.metrics import depth_margin
    from openspotter.pose.base import CORE_JOINTS

    t = prepare(seq, CORE_JOINTS)
    i = read[0]
    margin = depth_margin(t.joints["hip"][i], t.joints["knee"][i], t.scale)
    rep = result.reps[0]
    assert isinstance(rep, SquatRep)
    assert round(margin, 3) == rep.depth_margin  # the frame the depth was measured on


def test_drawing_failure_message_is_not_prefixed_twice(
    squat, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
):
    import cv2
    from typer.testing import CliRunner

    from openspotter import cli

    video, seq, _ = squat

    def broken(*_args, **_kwargs):
        raise cv2.error("drawing failed")

    monkeypatch.setattr(keyframes.cv2, "line", broken)
    monkeypatch.setattr(cli, "load_poses", lambda _v: seq)
    args = ["analyze", str(video), "--lift", "squat", "--view", "side"]
    result = CliRunner().invoke(cli.app, [*args, "--keyframes", str(tmp_path / "k")])
    assert result.exit_code == 2
    assert result.stderr.count("cannot write keyframes") == 1
