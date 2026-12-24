"""One annotated JPG per rep: the bottom frame with the skeleton and the angles."""

from pathlib import Path

import cv2

from openspotter.models import BenchRep, DeadliftRep, Result, SquatRep
from openspotter.pose.base import CORE_JOINTS, PoseSequence, joint_index
from openspotter.video import VideoError, read_bgr_frame

SQUAT_CHAIN = CORE_JOINTS
DEADLIFT_CHAIN = ["wrist", "elbow", "shoulder", "hip", "knee", "ankle"]
BENCH_CHAIN = ["wrist", "elbow", "shoulder", "hip"]


def _deg(value: float | None) -> str:
    return "n/a" if value is None else f"{value:.0f} deg"


def _spec(rep: SquatRep | DeadliftRep | BenchRep) -> tuple[float, list[str], list[str]]:
    """(time to capture, joints to draw, text lines) for one rep."""
    if isinstance(rep, BenchRep):
        return (
            rep.bottom_s,
            BENCH_CHAIN,
            [
                f"rep {rep.n} bottom  confidence {rep.confidence:.2f}",
                f"down {rep.descent_s:.1f} s  up {rep.ascent_s:.1f} s",
            ],
        )
    if isinstance(rep, SquatRep):
        return (
            rep.bottom_s,
            SQUAT_CHAIN,
            [
                f"rep {rep.n}  confidence {rep.confidence:.2f}",
                f"knee {_deg(rep.knee_angle_min_deg)}  torso {rep.torso_angle_bottom_deg:.0f} deg",
                f"depth margin {rep.depth_margin:+.2f}  depth_ok {rep.depth_ok}",
            ],
        )
    return (
        rep.start_s,
        DEADLIFT_CHAIN,
        [
            f"rep {rep.n} liftoff  confidence {rep.confidence:.2f}",
            f"torso {rep.torso_angle_liftoff_deg:.0f} deg  "
            f"early {rep.torso_angle_change_early_deg:+.0f}",
            f"bar drift {rep.bar_drift:.2f}",
        ],
    )


def write_keyframes(
    video_path: Path, seq: PoseSequence, result: Result, out_dir: Path
) -> list[Path]:
    """Squat and bench: the bottom of each rep. Deadlift: the liftoff."""
    out_dir.mkdir(parents=True, exist_ok=True)
    try:
        return [_write_one(video_path, seq, result, rep, out_dir) for rep in result.reps]
    except cv2.error as e:
        raise VideoError(str(e)) from e  # the CLI adds "cannot write keyframes"


def _write_one(
    video_path: Path,
    seq: PoseSequence,
    result: Result,
    rep: SquatRep | DeadliftRep | BenchRep,
    out_dir: Path,
) -> Path:
    t, chain, lines = _spec(rep)
    frame = rep._frame if rep._frame is not None else round(t * seq.fps)  # None: loaded from JSON
    index = min(frame, len(seq.frames) - 1)
    img = read_bgr_frame(video_path, index)
    scale = img.shape[0] / 1000
    pose = seq.frames[index]
    if pose is not None:
        pts = [pose.xy[joint_index(j, result.side_used)].astype(int) for j in chain]
        for a, b in zip(pts, pts[1:], strict=False):
            cv2.line(img, tuple(a), tuple(b), (0, 255, 0), max(2, int(4 * scale)))
        for p in pts:
            cv2.circle(img, tuple(p), max(4, int(8 * scale)), (0, 0, 255), -1)
    for i, text in enumerate(lines):
        org = (int(20 * scale), int((40 + 40 * i) * scale))
        for color, thickness in (((0, 0, 0), 5), ((255, 255, 255), 2)):
            cv2.putText(
                img,
                text,
                org,
                cv2.FONT_HERSHEY_SIMPLEX,
                scale,
                color,
                max(1, int(thickness * scale)),  # legible on low-resolution videos
            )
    path = out_dir / f"rep_{rep.n:02d}.jpg"
    # imencode + write_bytes instead of imwrite: imwrite returns False on non-ASCII paths
    # on Windows instead of raising, which would silently write nothing.
    ok, jpg = cv2.imencode(".jpg", img)
    if not ok:
        raise VideoError(f"cannot encode keyframe {path.name}")
    path.write_bytes(jpg.tobytes())
    return path
