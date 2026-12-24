import numpy as np

from openspotter.pose.base import joint_index
from openspotter.reps import (
    DetectionConfig,
    choose_side,
    detect_reps,
    excursion_signal,
    joint_track,
)
from tests.synthetic import THIGH, sequence, squat_depths


def count(depths: list[float], fps: float = 30.0) -> int:
    seq = sequence(depths, fps)
    hip = joint_track(seq, "hip", choose_side(seq))
    cfg = DetectionConfig()
    return len(detect_reps(excursion_signal(hip[:, 1], THIGH, fps, cfg), fps, cfg))


def test_three_reps_are_counted():
    assert count(squat_depths(3)) == 3


def test_noise_without_travel_counts_zero():
    rng = np.random.default_rng(0)
    assert count(list(rng.normal(0, 0.05, 300))) == 0


def test_shallow_unrack_dip_is_not_a_rep():
    assert count(squat_depths(1, depth=0.3)) == 0


def test_partial_rep_at_video_start_is_ignored():
    assert count(squat_depths(2, start_in_hole=True)) == 2


def test_side_with_better_visibility_is_chosen():
    assert choose_side(sequence(squat_depths(1))) == "right"


def test_side_is_chosen_by_the_given_joints():
    seq = sequence(squat_depths(1))  # legs and torso seen on the right; arms equally hidden
    for f in seq.frames:
        assert f is not None
        f.visibility[joint_index("wrist", "left")] = 0.9
    assert choose_side(seq, ["wrist"]) == "left"


def test_missing_frames_are_interpolated():
    seq = sequence(squat_depths(1))
    seq.frames[40] = None
    hip = joint_track(seq, "hip", "right")
    assert not np.isnan(hip).any()
