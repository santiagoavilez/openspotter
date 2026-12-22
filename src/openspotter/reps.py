"""Rep detection for a side-view squat. Pure functions over landmark arrays."""

from dataclasses import dataclass
from typing import Literal

import numpy as np

from openspotter.pose.base import CORE_JOINTS, PoseSequence, Side, joint_index


@dataclass(frozen=True)
class DetectionConfig:
    """Thresholds in thigh lengths (hip-knee distance), measured from the resting position:
    standing hip height for a squat, bar on the floor for a deadlift."""

    smooth_s: float = 0.2  # moving-average window
    enter: float = 0.25  # leaving the rest position: a rep starts once it moves this far
    top_band: float = 0.10  # back within this band of the rest position: the rep ends
    reverse: float = 0.10  # return from the running peak that switches out -> back
    min_travel: float = 0.5  # shorter excursions are noise or unracking, not reps
    min_duration_s: float = 0.6


@dataclass(frozen=True)
class RepWindow:
    start: int  # last frame at the rest position (standing for a squat, floor for a deadlift)
    peak: int  # farthest point: squat bottom, deadlift lockout
    end: int  # first frame back at the rest position


def choose_side(seq: PoseSequence) -> Side:
    """The side whose shoulder, hip, knee and ankle are most visible on average."""

    def mean_visibility(side: Side) -> float:
        idx = [joint_index(j, side) for j in CORE_JOINTS]
        return float(np.mean([f.visibility[idx].mean() if f else 0.0 for f in seq.frames]))

    return "left" if mean_visibility("left") >= mean_visibility("right") else "right"


def joint_track(seq: PoseSequence, joint: str, side: Side) -> np.ndarray:
    """(N, 2) pixel positions; frames without a person are linearly interpolated."""
    i = joint_index(joint, side)
    xy = np.array([f.xy[i] if f else (np.nan, np.nan) for f in seq.frames], dtype=float)
    valid = ~np.isnan(xy[:, 0])
    t = np.arange(len(xy))
    for axis in (0, 1):
        xy[:, axis] = np.interp(t, t[valid], xy[valid, axis])
    return xy


def visibility_track(seq: PoseSequence, joints: list[str], side: Side) -> np.ndarray:
    """(N,) mean visibility of the given joints per frame; 0 when nobody was detected."""
    idx = [joint_index(j, side) for j in joints]
    return np.array([f.visibility[idx].mean() if f else 0.0 for f in seq.frames])


def thigh_length(hip: np.ndarray, knee: np.ndarray) -> float:
    # Median over the whole video: robust to frames where the thigh is foreshortened.
    return float(np.median(np.linalg.norm(hip - knee, axis=1)))


def moving_average(x: np.ndarray, window: int) -> np.ndarray:
    window = max(1, window) | 1  # odd, so the output stays centered
    padded = np.pad(x, window // 2, mode="edge")
    return np.convolve(padded, np.ones(window) / window, mode="valid")


def excursion_signal(
    y: np.ndarray, thigh: float, fps: float, cfg: DetectionConfig, downward: bool = True
) -> np.ndarray:
    """Distance from the rest position in thigh lengths, positive away from rest.

    `downward=True` for a point that drops during the rep (squat hip; image y grows downward),
    False for one that rises (deadlift bar).
    """
    s = moving_average((y if downward else -y) / thigh, round(cfg.smooth_s * fps))
    return s - np.percentile(s, 5)  # most of a set is spent at or near the rest position


State = Literal["waiting", "up", "descending", "ascending"]


def detect_reps(
    depth: np.ndarray, fps: float, cfg: DetectionConfig | None = None
) -> list[RepWindow]:
    """Hysteresis state machine over an excursion signal: up -> descending -> (peak) ->
    ascending -> up, where "up" is the rest position (named after the squat).

    Starts in `waiting`, so a video that begins mid-rep does not count that partial rep.
    """
    cfg = cfg or DetectionConfig()
    reps: list[RepWindow] = []
    state: State = "waiting"
    last_top = start = peak = 0
    for i, d in enumerate(depth):
        if state in ("waiting", "up"):
            if d <= cfg.top_band:
                state, last_top = "up", i
            elif state == "up" and d > cfg.enter:
                state, start, peak = "descending", last_top, i
        elif state == "descending":
            if d > depth[peak]:
                peak = i
            elif d < depth[peak] - cfg.reverse:
                state = "ascending"
        elif d > depth[peak]:  # ascending, then went lower again
            state, peak = "descending", i
        elif d <= cfg.top_band:
            if depth[peak] >= cfg.min_travel and (i - start) / fps >= cfg.min_duration_s:
                reps.append(RepWindow(start, peak, i))
            state, last_top = "up", i
    return reps
