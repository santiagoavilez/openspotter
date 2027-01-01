"""Rep detection over an excursion signal, for any lift. Pure functions over landmark arrays."""

from dataclasses import dataclass
from typing import Literal

import numpy as np
from numpy.lib.stride_tricks import sliding_window_view

from openspotter.pose.base import CORE_JOINTS, PoseSequence, Side, joint_index


@dataclass(frozen=True)
class DetectionConfig:
    """Thresholds in thigh lengths (hip-knee distance), measured from the resting position:
    standing hip height for a squat, bar on the floor for a deadlift.

    Tuned on the squat hip. They also fit the deadlift bar: it travels about 1.6 thigh lengths
    from the floor to lockout (min_travel 0.5 rejects bar shuffles and setup creep), and a pull
    takes longer than min_duration_s.
    """

    smooth_s: float = 0.2  # moving-average window
    enter: float = 0.25  # leaving the rest position: a rep starts once it moves this far
    top_band: float = 0.10  # back within this band of the rest position: the rep ends
    reverse: float = 0.10  # return from the running peak that switches out -> back
    # Turning back this close to the rest position also ends the rep, once the bar has gone out
    # min_travel again or the video is over: a wobble is not a new rep. 0: only top_band ends one.
    turn_band: float = 0.0
    min_travel: float = 0.5  # shorter excursions are noise or unracking, not reps
    min_duration_s: float = 0.6
    # The rest position is the low point of this centered window, not of the whole video: a
    # handheld camera drifts. Shorter windows fit inside a rep and invent reps (6 s did).
    # shortcut: a steady drift above ~0.02 thigh lengths/s still loses reps; past that, track a
    # fixed point of the scene (the plate) instead.
    rest_window_s: float = 10.0


@dataclass(frozen=True)
class RepWindow:
    start: int  # last frame at the rest position (standing for a squat, floor for a deadlift)
    peak: int  # farthest point: squat bottom, deadlift lockout
    end: int  # first frame back at the rest position
    cut_short: bool = False  # the video ended before full rest: the way back was longer


def choose_side(seq: PoseSequence, joints: list[str] = CORE_JOINTS) -> Side:
    """The side whose `joints` are most visible on average."""

    def mean_visibility(side: Side) -> float:
        return float(visibility_track(seq, joints, side).mean())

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


def segment_length(a: np.ndarray, b: np.ndarray) -> float:
    # Median over the whole video: robust to frames where the segment is foreshortened.
    return float(np.median(np.linalg.norm(a - b, axis=1)))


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
    half = round(cfg.rest_window_s * fps / 2)
    windows = sliding_window_view(np.pad(s, half, mode="edge"), 2 * half + 1)
    return s - np.percentile(windows, 5, axis=1)  # a set is mostly spent near the rest position


State = Literal["waiting", "rest", "out", "back"]


def detect_reps(
    excursion: np.ndarray, fps: float, cfg: DetectionConfig | None = None
) -> list[RepWindow]:
    """Hysteresis state machine over an excursion signal: rest -> out -> (peak) -> back ->
    rest. Squat: out = descending, back = ascending. Deadlift: out = pull, back = lowering.

    Starts in `waiting`, so a video that begins mid-rep does not count that partial rep.
    """
    cfg = cfg or DetectionConfig()
    reps: list[RepWindow] = []
    state: State = "waiting"
    last_top = start = peak = nearest = 0  # nearest: closest to rest since the peak

    def close(end: int, cut_short: bool = False) -> None:
        if excursion[peak] >= cfg.min_travel and (end - start) / fps >= cfg.min_duration_s:
            reps.append(RepWindow(start, peak, end, cut_short))

    for i, d in enumerate(excursion):
        if state in ("waiting", "rest"):
            if d <= cfg.top_band:
                state, last_top = "rest", i
            elif state == "rest" and d > cfg.enter:
                state, start, peak = "out", last_top, i
        elif state == "out":
            if d > excursion[peak]:
                peak = i
            elif d < excursion[peak] - cfg.reverse:
                state, nearest = "back", i
        elif d <= cfg.top_band:
            close(i)
            state, last_top = "rest", i
        elif d < excursion[nearest]:
            nearest = i
        elif excursion[nearest] <= cfg.turn_band and d > excursion[nearest] + cfg.min_travel:
            close(nearest)
            state, start, peak = "out", nearest, i
        elif d > excursion[peak]:  # on the way back, then went farther out again
            state, peak = "out", i
    if state == "back" and excursion[nearest] <= cfg.turn_band:
        close(nearest, cut_short=True)
    return reps
