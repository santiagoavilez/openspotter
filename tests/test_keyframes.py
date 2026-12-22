from pathlib import Path

import cv2
import numpy as np
import pytest

from openspotter import keyframes
from openspotter.analysis import analyze
from openspotter.rules import default_rules_path, load_rules
from openspotter.video import VideoError
from tests.synthetic import sequence, squat_depths

FPS = 30.0


def blank_video(path: Path, frames: int, size: tuple[int, int] = (320, 540)) -> Path:
    """A generated test clip (not a real recording): black frames at the synthetic fps."""
    writer = cv2.VideoWriter(str(path), cv2.VideoWriter.fourcc(*"mp4v"), FPS, size)
    for _ in range(frames):
        writer.write(np.zeros((size[1], size[0], 3), dtype=np.uint8))
    writer.release()
    return path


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
