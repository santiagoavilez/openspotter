from pathlib import Path

import cv2
import numpy as np
import pytest

from openspotter.analysis import analyze
from openspotter.models import SquatResult
from openspotter.overlay import rep_at, write_overlay
from openspotter.rules import default_rules_path, load_rules
from tests.synthetic import sequence, squat_depths

FPS = 30.0


@pytest.fixture
def squat() -> tuple[object, SquatResult]:
    seq = sequence(squat_depths(2), FPS)
    result = analyze(seq, load_rules(default_rules_path("squat")))
    assert isinstance(result, SquatResult)
    return seq, result


def blank_video(path: Path, frames: int, size: tuple[int, int] = (640, 1080)) -> Path:
    """A generated test clip (not a real recording): black frames at the synthetic fps."""
    writer = cv2.VideoWriter(str(path), cv2.VideoWriter.fourcc(*"mp4v"), FPS, size)
    for _ in range(frames):
        writer.write(np.zeros((size[1], size[0], 3), dtype=np.uint8))
    writer.release()
    return path


def test_rep_at_follows_rep_windows(squat):
    _, result = squat
    first, second = result.reps
    assert rep_at(result, first.start_s - 0.5) is None
    assert rep_at(result, (first.start_s + first.end_s) / 2) == 1
    assert rep_at(result, (second.start_s + second.end_s) / 2) == 2
    assert rep_at(result, second.end_s + 0.5) is None


def test_overlay_keeps_every_frame(squat, tmp_path: Path):
    seq, result = squat
    video = blank_video(tmp_path / "in.mp4", len(seq.frames))
    out = write_overlay(video, seq, result, tmp_path / "overlay.mp4")
    cap = cv2.VideoCapture(str(out))
    assert int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) == len(seq.frames)
    ok, frame = cap.read()
    cap.release()
    assert ok and frame.any()  # something was drawn on the black frame


def test_failed_overlay_leaves_no_partial_file(
    squat, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
):
    from openspotter import overlay
    from openspotter.video import VideoError

    seq, result = squat
    video = blank_video(tmp_path / "in.mp4", len(seq.frames))

    def broken(*_args, **_kwargs):
        raise cv2.error("drawing failed")

    monkeypatch.setattr(overlay.cv2, "polylines", broken)
    out = tmp_path / "overlay.mp4"
    with pytest.raises(VideoError, match="drawing failed"):
        write_overlay(video, seq, result, out)
    assert not out.exists()
