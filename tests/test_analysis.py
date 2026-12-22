import pytest

from openspotter.analysis import NoPersonDetectedError, analyze
from openspotter.pose.base import PoseSequence
from openspotter.rules import default_rules_path, load_rules
from tests.synthetic import sequence, squat_depths

RULES = load_rules(default_rules_path("squat"))


def test_deep_reps_pass_depth():
    result = analyze(sequence(squat_depths(3)), RULES)
    assert result.summary.reps == 3
    assert result.summary.depth_ok == 3
    rep = result.reps[0]
    assert rep.depth_margin == pytest.approx(0.2, abs=0.03)  # thigh is a median
    assert rep.depth_ok is True
    assert rep.flags == []
    assert rep.descent_s == pytest.approx(1.0, abs=0.2)  # timed from leaving the top band
    assert result.side_used == "right"


def test_shallow_reps_are_flagged():
    result = analyze(sequence(squat_depths(2, depth=0.8)), RULES)
    assert [r.depth_ok for r in result.reps] == [False, False]
    assert all("shallow_depth" in r.flags for r in result.reps)


def test_low_visibility_gives_low_confidence_and_no_depth_verdict():
    result = analyze(sequence(squat_depths(2), visibility=0.3), RULES)
    assert result.summary.low_confidence == 2
    assert all(r.depth_ok is None and r.flags == ["low_confidence"] for r in result.reps)


def test_same_input_gives_same_json():
    seq = sequence(squat_depths(3))
    assert analyze(seq, RULES).model_dump_json() == analyze(seq, RULES).model_dump_json()


def test_nobody_detected_raises():
    with pytest.raises(NoPersonDetectedError):
        analyze(PoseSequence(fps=30.0, frames=[None] * 60), RULES)
