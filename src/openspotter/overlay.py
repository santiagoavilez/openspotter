"""The whole video with the skeleton, the current rep's tracked path and the rep counter."""

from collections import deque
from pathlib import Path

import cv2
import numpy as np

from openspotter.keyframes import BENCH_CHAIN, DEADLIFT_CHAIN, SQUAT_CHAIN
from openspotter.models import BenchResult, Result, SquatResult
from openspotter.pose.base import PoseSequence, joint_index
from openspotter.video import VideoError, iter_bgr_frames

TRAIL_S = 2.0  # how much of the tracked path stays on screen


def rep_at(result: Result, t: float) -> int | None:
    """Number of the rep in progress at time `t`, or None between reps."""
    return next((r.n for r in result.reps if r.start_s <= t <= r.end_s), None)


def write_overlay(video_path: Path, seq: PoseSequence, result: Result, out_path: Path) -> Path:
    """Squat: the hip path. Deadlift and bench: the bar path (the wrist). Writes an MP4 (mp4v)."""
    chain, tracked = (
        (SQUAT_CHAIN, "hip")
        if isinstance(result, SquatResult)
        else (BENCH_CHAIN if isinstance(result, BenchResult) else DEADLIFT_CHAIN, "wrist")
    )
    side = result.side_used
    trail: deque[tuple[int, int]] = deque(maxlen=max(2, round(TRAIL_S * seq.fps)))
    trail_rep: int | None = None
    out_path.parent.mkdir(parents=True, exist_ok=True)
    writer: cv2.VideoWriter | None = None
    completed = False
    try:
        for i, img in enumerate(iter_bgr_frames(video_path)):
            if writer is None:
                h, w = img.shape[:2]
                fourcc = cv2.VideoWriter.fourcc(*"mp4v")
                writer = cv2.VideoWriter(str(out_path), fourcc, seq.fps, (w, h))
                if not writer.isOpened():
                    raise VideoError(f"cannot write video: {out_path}")
            scale = img.shape[0] / 1000
            n = rep_at(result, i / seq.fps)
            if n != trail_rep:  # one path per rep; between reps a resting point only jitters
                trail.clear()
                trail_rep = n
            pose = seq.frames[i] if i < len(seq.frames) else None
            if pose is not None:
                pts = [pose.xy[joint_index(j, side)].astype(int) for j in chain]
                for a, b in zip(pts, pts[1:], strict=False):
                    cv2.line(img, tuple(a), tuple(b), (0, 255, 0), max(2, int(4 * scale)))
                for p in pts:
                    cv2.circle(img, tuple(p), max(3, int(6 * scale)), (0, 0, 255), -1)
                if n:
                    x, y = pose.xy[joint_index(tracked, side)].astype(int)
                    trail.append((int(x), int(y)))
            else:
                trail.clear()  # a gap in detection breaks the path instead of bridging it
            if len(trail) > 1:
                path = np.array(trail, dtype=np.int32).reshape(-1, 1, 2)
                cv2.polylines(img, [path], False, (0, 215, 255), max(2, int(3 * scale)))
            done = sum(r.end_s < i / seq.fps for r in result.reps)
            label = f"rep {n}" if n else f"{done}/{len(result.reps)} reps"
            org = (int(20 * scale), int(60 * scale))
            for color, thickness in (((0, 0, 0), 6), ((255, 255, 255), 2)):
                cv2.putText(
                    img,
                    label,
                    org,
                    cv2.FONT_HERSHEY_SIMPLEX,
                    1.4 * scale,
                    color,
                    max(1, int(thickness * scale)),
                )
            writer.write(img)
        completed = True
    except cv2.error as e:
        raise VideoError(f"cannot write overlay {out_path.name}: {e}") from e
    finally:
        if writer is not None:
            writer.release()
        if writer is not None and not completed:
            out_path.unlink(missing_ok=True)  # ours and truncated; a file we never opened stays
    return out_path
