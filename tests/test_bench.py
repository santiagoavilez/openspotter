import pytest

from openspotter.analysis import analyze
from openspotter.models import BenchResult
from openspotter.pose.base import PoseSequence
from openspotter.rules import BenchRules, default_rules_path, load_rules
from tests.synthetic import bench_sequence

_rules = load_rules(default_rules_path("bench"))
assert isinstance(_rules, BenchRules)
RULES: BenchRules = _rules


def run(seq: PoseSequence) -> BenchResult:
    result = analyze(seq, RULES)
    assert isinstance(result, BenchResult)
    return result


def test_bench_rules_load():
    assert RULES.lift == "bench"
    assert RULES.status == "draft"


def test_three_presses_are_counted():
    result = run(bench_sequence(3))
    assert (result.lift, result.view, result.side_used) == ("bench", "diagonal", "right")
    assert result.summary.reps == 3
    assert all(r.flags == [] for r in result.reps)  # a diagonal view is the protocol view
    rep = result.reps[0]
    assert rep.descent_s == pytest.approx(rep.ascent_s, abs=0.05)  # the synthetic rep is symmetric


def test_unrack_and_rerack_are_not_reps():
    assert run(bench_sequence(3, unrack=True)).summary.reps == 3


def test_a_flipped_skeleton_does_not_make_a_rep():
    # A head-to-feet mirror between reps moves the wrist far down and back, like a rep would.
    assert run(bench_sequence(3, flip=(3.1, 3.9))).summary.reps == 3


def test_a_rep_seen_mostly_flipped_is_not_judged():
    result = run(bench_sequence(3, flip=(4.6, 5.4)))  # the second rep runs from 4 to 6 s
    assert result.summary.reps == 3
    assert result.reps[1].flags == ["low_confidence"]
    assert result.summary.low_confidence == 1


def test_a_camera_pan_is_not_a_rep():
    seq = bench_sequence(3)
    assert run(bench_sequence(3, pan_at=seq.duration_s - 2.0)).summary.reps == 3


def test_someone_else_tracked_for_a_moment_does_not_make_a_rep():
    assert run(bench_sequence(3, stranger=(3.1, 3.9))).summary.reps == 3
