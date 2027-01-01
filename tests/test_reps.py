import numpy as np
import pytest

from openspotter.lifts import squat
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


def rises(*tops: float) -> np.ndarray:
    """Out to 1.0 and back to each of `tops`, one after the other, from the rest position."""
    levels = [0.0, 0.0] + [level for top in tops for level in (1.0, top)]
    return np.interp(np.arange(0, len(levels) - 1, 1 / 30), np.arange(len(levels)), levels)


@pytest.mark.parametrize(("top", "reps"), [(0.2, 2), (0.4, 1)])
def test_a_squat_that_does_not_quite_stand_up_between_reps_counts_both(top: float, reps: int):
    assert len(detect_reps(rises(top, 0.0), 30.0, squat.DETECTION)) == reps


@pytest.mark.parametrize(("top", "reps"), [(0.2, 2), (0.4, 1)])
def test_the_last_rep_counts_when_the_video_ends_almost_at_rest(top: float, reps: int):
    assert len(detect_reps(rises(0.0, top), 30.0, squat.DETECTION)) == reps
