import numpy as np

from openspotter.pose.base import NUM_LANDMARKS, FramePose, joint_index, most_lying


def pose(shoulder: tuple[float, float], hip: tuple[float, float]) -> FramePose:
    xy = np.zeros((NUM_LANDMARKS, 2))
    for side in ("left", "right"):
        xy[joint_index("shoulder", side)] = shoulder
        xy[joint_index("hip", side)] = hip
    return FramePose(xy=xy, visibility=np.ones(NUM_LANDMARKS))


def test_picks_the_lying_lifter_over_a_standing_spotter() -> None:
    spotter = pose((500, 100), (510, 400))  # torso near vertical
    lifter = pose((300, 600), (700, 650))  # torso near horizontal
    assert most_lying([spotter, lifter]) is lifter
    assert most_lying([lifter, spotter]) is lifter


def test_a_single_pose_is_kept() -> None:
    only = pose((500, 100), (510, 400))
    assert most_lying([only]) is only
