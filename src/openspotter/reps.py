"""Rep detection for a side-view squat. Pure functions over landmark arrays."""

from dataclasses import dataclass
from typing import Literal

import numpy as np

from openspotter.pose.base import JOINTS, PoseSequence, Side, joint_index


@dataclass(frozen=True)
class DetectionConfig:
    """Thresholds in thigh lengths (hip-knee distance) below standing hip height."""

    smooth_s: float = 0.2  # moving-average window
    enter: float = 0.25  # leaving the top: a rep starts once the hip drops this far
    top_band: float = 0.10  # back within this band of standing height: the rep ends
    reverse: float = 0.10  # rise from the running bottom that switches descending -> ascending
    min_travel: float = 0.5  # shallower excursions are noise or unracking, not reps
    min_duration_s: float = 0.6


@dataclass(frozen=True)
class RepWindow:
    start: int  # last frame at the top before descending
    bottom: int  # lowest hip position
    end: int  # first frame back at the top


def choose_side(seq: PoseSequence) -> Side:
    """The side whose shoulder, hip, knee and ankle are most visible on average."""

    def mean_visibility(side: Side) -> float:
        idx = [joint_index(j, side) for j in JOINTS]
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


def depth_signal(hip: np.ndarray, thigh: float, fps: float, cfg: DetectionConfig) -> np.ndarray:
    """Hip drop below standing height, in thigh lengths (image y grows downward)."""
    s = moving_average(hip[:, 1] / thigh, round(cfg.smooth_s * fps))
    return s - np.percentile(s, 5)  # the lifter stands for most of a set


State = Literal["waiting", "up", "descending", "ascending"]


def detect_reps(
    depth: np.ndarray, fps: float, cfg: DetectionConfig | None = None
) -> list[RepWindow]:
    """Hysteresis state machine: up -> descending -> (bottom) -> ascending -> up.

    Starts in `waiting`, so a video that begins mid-rep does not count that partial rep.
    """
    cfg = cfg or DetectionConfig()
    reps: list[RepWindow] = []
    state: State = "waiting"
    last_top = start = bottom = 0
    for i, d in enumerate(depth):
        if state in ("waiting", "up"):
            if d <= cfg.top_band:
                state, last_top = "up", i
            elif state == "up" and d > cfg.enter:
                state, start, bottom = "descending", last_top, i
        elif state == "descending":
            if d > depth[bottom]:
                bottom = i
            elif d < depth[bottom] - cfg.reverse:
                state = "ascending"
        elif d > depth[bottom]:  # ascending, then went lower again
            state, bottom = "descending", i
        elif d <= cfg.top_band:
            if depth[bottom] >= cfg.min_travel and (i - start) / fps >= cfg.min_duration_s:
                reps.append(RepWindow(start, bottom, i))
            state, last_top = "up", i
    return reps
