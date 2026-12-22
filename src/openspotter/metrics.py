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
