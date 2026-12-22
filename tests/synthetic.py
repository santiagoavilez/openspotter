"""Synthetic side-view squat poses: the fake pose backend for tests (no video, no network)."""

import numpy as np

from openspotter.pose.base import NUM_LANDMARKS, FramePose, PoseSequence, Side, joint_index

THIGH = 200.0
KNEE = np.array([540.0, 800.0])
ANKLE = np.array([500.0, 1000.0])
STAND_HIP_Y = KNEE[1] - THIGH
TORSO = 250.0


def frame(
    depth: float, visibility: float = 0.95, side: Side = "right", width: float = 0.0
) -> FramePose:
    """One frame with the hip `depth` thigh lengths below standing height.

    `width` separates the left and right landmarks, in torso lengths: 0 is a pure side view.
    """
    xy = np.zeros((NUM_LANDMARKS, 2))
    hip = np.array([KNEE[0] - 120.0 * min(depth, 1.0), STAND_HIP_Y + depth * THIGH])
    sides: tuple[Side, Side] = ("left", "right")
    for s in sides:
        xy[joint_index("hip", s)] = hip
        xy[joint_index("knee", s)] = KNEE
        xy[joint_index("ankle", s)] = ANKLE
        xy[joint_index("shoulder", s)] = hip + np.array([80.0 * min(depth, 1.0), -250.0])
    for j in ("shoulder", "hip", "knee", "ankle"):
        xy[joint_index(j, "left")] += np.array([width * TORSO, 0.0])
    vis = np.full(NUM_LANDMARKS, 0.3)
    for j in ("shoulder", "hip", "knee", "ankle"):
        vis[joint_index(j, side)] = visibility  # the other side is mostly occluded
    return FramePose(xy=xy, visibility=vis)


def squat_depths(
    reps: int, fps: float = 30.0, depth: float = 1.2, start_in_hole: bool = False
) -> list[float]:
    stand = [0.0] * int(fps)
    rep = list(depth * (1 - np.cos(np.linspace(0, 2 * np.pi, int(2 * fps)))) / 2)
    depths = rep[len(rep) // 2 :] + stand if start_in_hole else list(stand)
    for _ in range(reps):
        depths += rep + stand
    return depths


def sequence(
    depths: list[float], fps: float = 30.0, visibility: float = 0.95, width: float = 0.0
) -> PoseSequence:
    return PoseSequence(fps=fps, frames=[frame(d, visibility, width=width) for d in depths])
