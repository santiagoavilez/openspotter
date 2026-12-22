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
        xy[joint_index("shoulder", s)] = hip + np.array([80.0 * min(depth, 1.0), -TORSO])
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


FLOOR_WRIST_Y = 900.0
BAR_TRAVEL = 1.6  # thigh lengths from the floor to lockout
TORSO_LIFTOFF_DEG = 60.0


def deadlift_frame(
    p: float, hips_first: bool = False, drift: float = 0.0, width: float = 0.0
) -> FramePose:
    """One frame of a side-view deadlift with the bar at progress `p` (0 floor, 1 lockout)."""
    xy = np.zeros((NUM_LANDMARKS, 2))
    hip_y = KNEE[1] - THIGH * (0.5 + 0.5 * p)
    hip = np.array([KNEE[0] - np.sqrt(THIGH**2 - (KNEE[1] - hip_y) ** 2), hip_y])
    torso = TORSO_LIFTOFF_DEG * (1 - p)
    if hips_first:  # chest drops 30 deg relative to the hips during the first 30% of the pull
        peak = TORSO_LIFTOFF_DEG + 30.0
        torso = TORSO_LIFTOFF_DEG + 30.0 * p / 0.3 if p <= 0.3 else peak * (1 - p) / 0.7
    a = np.radians(torso)
    shoulder = hip + TORSO * np.array([np.sin(a), -np.cos(a)])
    wrist = np.array(
        [600.0 + drift * THIGH * np.sin(np.pi * p), FLOOR_WRIST_Y - p * BAR_TRAVEL * THIGH]
    )
    points = {"hip": hip, "knee": KNEE, "ankle": ANKLE, "shoulder": shoulder, "wrist": wrist}
    points["elbow"] = (shoulder + wrist) / 2
    sides: tuple[Side, Side] = ("left", "right")
    for s in sides:
        for j, pt in points.items():
            xy[joint_index(j, s)] = pt
    for j in points:
        xy[joint_index(j, "left")] += np.array([width * TORSO, 0.0])
    vis = np.full(NUM_LANDMARKS, 0.3)
    for j in points:
        vis[joint_index(j, "right")] = 0.95
    return FramePose(xy=xy, visibility=vis)


def deadlift_sequence(
    reps: int,
    fps: float = 30.0,
    hips_first: bool = False,
    drift: float = 0.0,
    width: float = 0.0,
    creep: float = 0.0,
    failed_at: float | None = None,
    camera_drift: float = 0.0,
) -> PoseSequence:
    """`creep`: slow wrist rise (bar progress) during the setup, over 1 s, before liftoff.
    `failed_at`: one more attempt that stalls at this bar progress and goes back down.
    `camera_drift`: the camera tilts so every point sinks this many thigh lengths, linearly over
    the clip."""
    pull = list(creep + (1 - creep) * (1 - np.cos(np.linspace(0, np.pi, int(fps)))) / 2)
    setup = list(np.linspace(0, creep, int(fps)))
    progress = [0.0] * int(fps)
    for _ in range(reps):
        progress += setup + pull + [1.0] * int(fps / 2) + pull[::-1] + [0.0] * int(fps)
    if failed_at is not None:
        stall = [failed_at * q for q in pull]
        progress += stall + [failed_at] * int(fps / 2) + stall[::-1] + [0.0] * int(fps)
    frames: list[FramePose | None] = []
    for i, p in enumerate(progress):
        f = deadlift_frame(p, hips_first, drift, width)
        sink = camera_drift * THIGH * i / max(1, len(progress) - 1)
        frames.append(FramePose(xy=f.xy + np.array([0.0, sink]), visibility=f.visibility))
    return PoseSequence(fps=fps, frames=frames)
