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
    p: float,
    hips_first: bool = False,
    drift: float = 0.0,
    width: float = 0.0,
    chest_drop: float = 0.0,
) -> FramePose:
    """One frame of a side-view deadlift with the bar at progress `p` (0 floor, 1 lockout).
    `chest_drop`: degrees the torso is lower than usual there."""
    xy = np.zeros((NUM_LANDMARKS, 2))
    hip_y = KNEE[1] - THIGH * (0.5 + 0.5 * p)
    hip = np.array([KNEE[0] - np.sqrt(THIGH**2 - (KNEE[1] - hip_y) ** 2), hip_y])
    torso = TORSO_LIFTOFF_DEG * (1 - p)
    if hips_first:  # chest drops 30 deg relative to the hips during the first 30% of the pull
        peak = TORSO_LIFTOFF_DEG + 30.0
        torso = TORSO_LIFTOFF_DEG + 30.0 * p / 0.3 if p <= 0.3 else peak * (1 - p) / 0.7
    a = np.radians(torso + chest_drop)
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
    hips_shoot: float = 0.0,
    touch_and_go: bool = False,
    top_s: float = 0.5,
) -> PoseSequence:
    """`hips_shoot`: degrees the torso drops in the last 0.3 s before the bar moves, recovered by
    the first quarter of the pull. `touch_and_go`: no time on the floor between reps.
    `top_s`: how long every rep is held at the top.
    `creep`: slow wrist rise (bar progress) during the setup, over 1 s, before liftoff.
    `failed_at`: one more attempt that stalls at this bar progress and goes back down.
    `camera_drift`: the camera tilts so every point sinks this many thigh lengths, linearly over
    the clip."""
    pull = list(creep + (1 - creep) * (1 - np.cos(np.linspace(0, np.pi, int(fps)))) / 2)
    setup = list(np.linspace(0, creep, int(fps)))
    pulls: list[int] = []
    progress = [0.0] * int(fps)
    for _ in range(reps):
        progress += [] if touch_and_go else setup
        pulls.append(len(progress))
        progress += pull + [1.0] * int(fps * top_s) + pull[::-1]
        progress += [] if touch_and_go else [0.0] * int(fps)
    if failed_at is not None:
        stall = [failed_at * q for q in pull]
        progress += stall + [failed_at] * int(fps / 2) + stall[::-1] + [0.0] * int(fps)
    chest_drop = np.zeros(len(progress))
    if hips_shoot:
        ramp = int(0.3 * fps)
        for start in pulls:
            chest_drop[start - ramp : start] = np.linspace(0, hips_shoot, ramp)
            chest_drop[start : start + len(pull)] = [hips_shoot * max(0, 1 - 4 * p) for p in pull]
    frames: list[FramePose | None] = []
    for i, p in enumerate(progress):
        f = deadlift_frame(p, hips_first, drift, width, chest_drop[i])
        sink = camera_drift * THIGH * i / max(1, len(progress) - 1)
        frames.append(FramePose(xy=f.xy + np.array([0.0, sink]), visibility=f.visibility))
    return PoseSequence(fps=fps, frames=frames)


BENCH_HIP = np.array([500.0, 800.0])
BENCH_TORSO = np.array([150.0, -200.0])  # hip -> shoulder, filmed diagonally from the feet end
BENCH_LOCKOUT = np.array([40.0, -220.0])  # shoulder -> wrist with the arms locked
BENCH_TRAVEL = 0.9  # torso lengths from lockout to the chest
RACK = np.array([-60.0, 0.25 * TORSO])  # lockout -> wrist on the hooks: lower and toward the head


def bench_frame(
    p: float,
    rack: float = 0.0,
    flipped: bool = False,
    hip_up: float = 0.0,
    far_side: float = 0.5,
    wrist_visibility: float = 0.95,
) -> FramePose:
    """Bar at progress `p` (0 lockout, 1 chest), `rack` of the way from lockout to the hooks.

    `flipped` mirrors the skeleton head to feet, as MediaPipe sometimes does on a bench.
    `hip_up`: the hips lifted off the bench this many torso lengths (up in the image).
    `far_side`: how far (torso lengths) the far side shows; near 0 is a side view."""
    xy = np.zeros((NUM_LANDMARKS, 2))
    shoulder = BENCH_HIP + BENCH_TORSO
    wrist = shoulder + BENCH_LOCKOUT + rack * RACK + np.array([0.0, p * BENCH_TRAVEL * TORSO])
    points = {"hip": BENCH_HIP - np.array([0.0, hip_up * TORSO]), "shoulder": shoulder}
    points["wrist"] = wrist
    points["elbow"] = (shoulder + wrist) / 2 + np.array([60.0, 0.0])
    points["knee"] = BENCH_HIP + np.array([-120.0, 150.0])
    points["ankle"] = points["knee"] + np.array([0.0, 200.0])
    if flipped:
        points = {j: 2 * BENCH_HIP - pt for j, pt in points.items()}
    for s in ("left", "right"):
        for j, pt in points.items():
            xy[joint_index(j, s)] = pt
    for j in points:  # a diagonal view: the far side shows half a torso length away
        xy[joint_index(j, "left")] += np.array([far_side * TORSO, 0.0])
    vis = np.full(NUM_LANDMARKS, 0.3)
    for j in points:
        vis[joint_index(j, "right")] = 0.95
    vis[joint_index("wrist", "right")] = wrist_visibility
    return FramePose(xy=xy, visibility=vis)


def bench_sequence(
    reps: int,
    fps: float = 30.0,
    unrack: bool = False,
    flip: tuple[float, float] | None = None,
    pan_at: float | None = None,
    stranger: tuple[float, float] | None = None,
    depth: list[float] | None = None,
    hip_rise: list[float] | None = None,
    pause_s: float = 0.0,
    pan_torso: float = 2.0,
    far_side: float = 0.5,
    wrist_visibility: float = 0.95,
    rep_s: list[float] | None = None,
) -> PoseSequence:
    """`unrack`: start and end with the bar on the hooks. `flip`: (start, end) seconds with a
    flipped skeleton. `pan_at`: the camera pans down and back for 1 s from this second,
    `pan_torso` torso lengths (negative: up). `far_side`, `wrist_visibility`: as in `bench_frame`.
    `stranger`: (start, end) seconds where someone standing beside the bench is tracked.
    Per rep: `depth` scales the bar travel, `hip_rise` lifts the hips at the bottom (torso
    lengths), `rep_s` its duration (default 2 s). `pause_s`: every rep holds the bar on the
    chest this long."""

    def press(seconds: float) -> list[float]:
        curve = (1 - np.cos(np.linspace(0, 2 * np.pi, int(seconds * fps)))) / 2
        half = len(curve) // 2
        return list(curve[:half]) + [1.0] * int(pause_s * fps) + list(curve[half:])

    move = list(np.linspace(1, 0, int(fps)))
    rest = [0.0] * int(fps)
    racks = [1.0] * int(fps) + move if unrack else []
    progress = [0.0] * len(racks) + rest
    rack = racks + [0.0] * len(rest)
    hips = [0.0] * len(progress)
    for n in range(reps):
        rep = press(rep_s[n] if rep_s else 2.0)
        progress += [p * (depth[n] if depth else 1.0) for p in rep] + rest
        hips += [p * (hip_rise[n] if hip_rise else 0.0) for p in rep] + rest
        rack += [0.0] * (len(rep) + len(rest))
    progress += rest  # 2 s at lockout after the last rep
    rack += [0.0] * len(rest)
    if unrack:
        progress += [0.0] * 2 * int(fps)
        rack += move[::-1] + [1.0] * int(fps)
    hips += [0.0] * (len(progress) - len(hips))
    frames: list[FramePose | None] = []
    for i, (p, r, h) in enumerate(zip(progress, rack, hips, strict=True)):
        t = i / fps
        flipped = flip is not None and flip[0] <= t < flip[1]
        f = bench_frame(p, r, flipped, h, far_side, wrist_visibility)
        if pan_at is not None and pan_at <= t <= pan_at + 1:
            slide = pan_torso * TORSO * np.sin(np.pi * (t - pan_at))
            f = FramePose(xy=f.xy + np.array([0.0, slide]), visibility=f.visibility)
        if stranger is not None and stranger[0] <= t < stranger[1]:
            f = standing_frame()
        frames.append(f)
    return PoseSequence(fps=fps, frames=frames)


def standing_frame() -> FramePose:
    """Someone standing three torso lengths beside the bench, arms hanging."""
    hip = BENCH_HIP + np.array([3 * TORSO, 0.0])
    points = {"hip": hip, "shoulder": hip + np.array([0.0, -TORSO])}
    points["elbow"] = points["shoulder"] + np.array([0.0, 0.5 * TORSO])
    points["wrist"] = hip + np.array([0.0, 0.3 * TORSO])
    points["knee"] = hip + np.array([0.0, THIGH])
    points["ankle"] = points["knee"] + np.array([0.0, THIGH])
    xy = np.zeros((NUM_LANDMARKS, 2))
    for s in ("left", "right"):
        for j, pt in points.items():
            xy[joint_index(j, s)] = pt
    return FramePose(xy=xy, visibility=np.full(NUM_LANDMARKS, 0.95))
