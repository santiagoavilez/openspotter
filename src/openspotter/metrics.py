"""Joint angles and per-rep metrics. Pure functions over pixel coordinates."""

import numpy as np


def angle_deg(a: np.ndarray, b: np.ndarray, c: np.ndarray) -> float:
    """Angle at `b` formed by the segments b->a and b->c."""
    ba, bc = a - b, c - b
    with np.errstate(invalid="ignore", divide="ignore"):  # zero-length segment -> NaN, gated
        cos = np.dot(ba, bc) / (np.linalg.norm(ba) * np.linalg.norm(bc))
    return float(np.degrees(np.arccos(np.clip(cos, -1.0, 1.0))))


def torso_angle_deg(shoulder: np.ndarray, hip: np.ndarray) -> float:
    """Angle of the hip->shoulder vector against the vertical: 0 is upright."""
    dx, dy = shoulder - hip
    return float(np.degrees(np.arctan2(abs(dx), -dy)))


def depth_margin(hip: np.ndarray, knee: np.ndarray, thigh: float) -> float:
    """(hip_y - knee_y) / thigh length. Positive means the hip is below the knee."""
    return float((hip[1] - knee[1]) / thigh)


def ascent_slowdown_pct(ascent_s: float, fastest_ascent_s: float) -> float:
    if fastest_ascent_s <= 0:  # a phase shorter than one frame (very low frame rates)
        return 0.0
    return (ascent_s / fastest_ascent_s - 1.0) * 100.0


def view_width_ratio(
    l_shoulder: np.ndarray, r_shoulder: np.ndarray, l_hip: np.ndarray, r_hip: np.ndarray
) -> np.ndarray:
    """Mean shoulder and hip width over torso length. Near 0 in a side view, where both sides
    overlap; it grows as the camera turns toward the lifter's back or front. Works per frame or
    on (N, 2) tracks."""
    width = (
        np.linalg.norm(l_shoulder - r_shoulder, axis=-1) + np.linalg.norm(l_hip - r_hip, axis=-1)
    ) / 2
    torso = np.linalg.norm((l_shoulder + r_shoulder) / 2 - (l_hip + r_hip) / 2, axis=-1)
    with np.errstate(invalid="ignore", divide="ignore"):  # collapsed torso -> NaN/inf, gated
        return width / torso


def forward_drift(x: np.ndarray, start: int, end: int, facing: float, thigh: float) -> float:
    """The farthest `x` goes from x[start] toward `facing` (1 or -1) within [start, end], in thigh
    lengths; 0 when it only goes the other way."""
    return max(0.0, float(np.max((x[start : end + 1] - x[start]) * facing) / thigh))


def largest_rise(x: np.ndarray) -> float:
    """The most `x` climbs from any point to a later one; 0 when it only goes down."""
    return float(np.max(x - np.minimum.accumulate(x)))


def first_index_reaching(progress: np.ndarray, start: int, end: int, fraction: float) -> int:
    """First index in [start, end] where `progress` has covered `fraction` of its change."""
    target = progress[start] + fraction * (progress[end] - progress[start])
    reached = np.nonzero(progress[start : end + 1] >= target)[0]
    return start + int(reached[0]) if reached.size else end


def first_index_above(x: np.ndarray, start: int, end: int, threshold: float) -> int:
    """First index in [start, end] where x > threshold; `start` if there is none."""
    above = np.nonzero(x[start : end + 1] > threshold)[0]
    return start + int(above[0]) if above.size else start
