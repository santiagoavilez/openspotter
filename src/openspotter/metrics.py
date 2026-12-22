"""Joint angles and per-rep metrics. Pure functions over pixel coordinates."""

import numpy as np


def angle_deg(a: np.ndarray, b: np.ndarray, c: np.ndarray) -> float:
    """Angle at `b` formed by the segments b->a and b->c."""
    ba, bc = a - b, c - b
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
    return width / torso
