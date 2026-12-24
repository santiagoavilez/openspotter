from pathlib import Path

import cv2
import pytest

from openspotter.analysis import analyze
from openspotter.models import SquatResult
from openspotter.overlay import rep_at, write_overlay
from openspotter.rules import default_rules_path, load_rules
from tests.clips import blank_video
from tests.synthetic import bench_sequence, deadlift_sequence, sequence, squat_depths

FPS = 30.0


@pytest.fixture
def squat() -> tuple[object, SquatResult]:
    seq = sequence(squat_depths(2), FPS)
    result = analyze(seq, load_rules(default_rules_path("squat")))
    assert isinstance(result, SquatResult)
    return seq, result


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


def test_deadlift_overlay_is_written(tmp_path: Path):
    seq = deadlift_sequence(1)
    result = analyze(seq, load_rules(default_rules_path("deadlift")))
    video = blank_video(tmp_path / "in.mp4", len(seq.frames))
    out = write_overlay(video, seq, result, tmp_path / "dl.mp4")
    assert cv2.VideoCapture(str(out)).get(cv2.CAP_PROP_FRAME_COUNT) == len(seq.frames)


def test_bench_overlay_is_written(tmp_path: Path):
    seq = bench_sequence(1)
    result = analyze(seq, load_rules(default_rules_path("bench")))
    video = blank_video(tmp_path / "in.mp4", len(seq.frames))
    out = write_overlay(video, seq, result, tmp_path / "bench.mp4")
    assert cv2.VideoCapture(str(out)).get(cv2.CAP_PROP_FRAME_COUNT) == len(seq.frames)


def test_writer_that_cannot_open_is_a_video_error(
    squat, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
):
    from openspotter import overlay
    from openspotter.video import VideoError

    seq, result = squat
    video = blank_video(tmp_path / "in.mp4", len(seq.frames))

    class Closed:
        fourcc = staticmethod(cv2.VideoWriter.fourcc)

        def __init__(self, *_args): ...
        def isOpened(self) -> bool:
            return False

        def release(self) -> None: ...

    monkeypatch.setattr(overlay.cv2, "VideoWriter", Closed)
    with pytest.raises(VideoError, match="cannot write video"):
        write_overlay(video, seq, result, tmp_path / "o.mp4")


def record_trails(monkeypatch: pytest.MonkeyPatch) -> list[int]:
    """Point count of every path drawn, in frame order."""
    from openspotter import overlay

    trails: list[int] = []
    real = overlay.cv2.polylines
    monkeypatch.setattr(
        overlay.cv2,
        "polylines",
        lambda img, pts, *a: trails.append(len(pts[0])) or real(img, pts, *a),
    )
    return trails


def rep_frames(seq, result) -> list[list[int]]:
    return [
        [i for i in range(len(seq.frames)) if rep_at(result, i / seq.fps) == r.n]
        for r in result.reps
    ]


def test_path_is_drawn_only_during_a_rep_and_restarts_each_rep(
    squat, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
):
    seq, result = squat
    trails = record_trails(monkeypatch)
    write_overlay(
        blank_video(tmp_path / "in.mp4", len(seq.frames)), seq, result, tmp_path / "o.mp4"
    )
    # Each rep's first frame has one point (nothing to draw), then one path per frame. Between reps
    # nothing is drawn, so the jitter of a resting point never shows up.
    per_rep = [len(f) - 1 for f in rep_frames(seq, result)]
    assert len(trails) == sum(per_rep)
    assert trails[per_rep[0]] == 2  # rep 2 starts from scratch, not from rep 1's points


def test_trail_restarts_after_a_gap_in_detection(
    squat, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
):
    from openspotter.pose.base import PoseSequence

    seq, result = squat
    first = rep_frames(seq, result)[0]
    gap = first[0] + 10
    frames = [f if not gap <= i < gap + 5 else None for i, f in enumerate(seq.frames)]
    trails = record_trails(monkeypatch)
    video = blank_video(tmp_path / "in.mp4", len(frames))
    write_overlay(video, PoseSequence(seq.fps, frames), result, tmp_path / "o.mp4")
    # Frames first[0]+1 .. gap-1 draw before the gap. The gap clears the path, frame gap+5 adds one
    # point, so the next call (frame gap+6) must start from scratch (2 points) instead of joining
    # the points from before the gap.
    assert trails[gap - first[0] - 1] == 2


def test_failure_before_writing_keeps_an_existing_file(
    squat, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
):
    from openspotter import overlay
    from openspotter.video import VideoError

    seq, result = squat

    def unreadable(_path):
        raise VideoError("cannot open video")
        yield  # a generator, like iter_bgr_frames

    monkeypatch.setattr(overlay, "iter_bgr_frames", unreadable)
    out = tmp_path / "mine.mp4"
    out.write_bytes(b"the user's own file")
    with pytest.raises(VideoError):
        write_overlay(tmp_path / "in.mp4", seq, result, out)
    assert out.read_bytes() == b"the user's own file"
