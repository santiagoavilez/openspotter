"""The curve the review page draws: the same signal the reps were counted on."""

import numpy as np
import pytest

from openspotter.analysis import analyze, movement
from openspotter.pose.base import PoseSequence
from openspotter.rules import default_rules_path, load_rules
from tests.synthetic import (
    BAR_TRAVEL,
    BENCH_TRAVEL,
    bench_sequence,
    deadlift_sequence,
    sequence,
    squat_depths,
)


@pytest.mark.parametrize(
    ("lift", "seq", "travel"),
    [
        ("squat", sequence(squat_depths(2, depth=1.2)), 1.2),
        ("deadlift", deadlift_sequence(reps=2), BAR_TRAVEL),
        ("bench", bench_sequence(reps=2), BENCH_TRAVEL),
    ],
)
def test_the_curve_leaves_rest_and_comes_back_in_every_rep(
    lift: str, seq: PoseSequence, travel: float
):
    rules = load_rules(default_rules_path(lift))
    curve = movement(seq, rules)
    assert len(curve) == len(seq.frames)
    reps = analyze(seq, rules).reps
    assert len(reps) == 2
    for rep in reps:
        start, end = round(rep.start_s * seq.fps), round(rep.end_s * seq.fps)
        assert curve[start : end + 1].max() == pytest.approx(travel, abs=0.05)
        assert max(curve[start], curve[end]) < 0.25 * travel


def test_the_curve_of_a_bench_ignores_the_frames_the_analysis_dropped():
    rules = load_rules(default_rules_path("bench"))
    clean = movement(bench_sequence(reps=2), rules)
    flipped = movement(bench_sequence(reps=2, flip=(0.2, 0.5)), rules)
    assert np.abs(clean - flipped).max() < 0.1
