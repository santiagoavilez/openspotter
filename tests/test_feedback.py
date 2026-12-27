import pytest
from pydantic import ValidationError

from openspotter.analysis import analyze
from openspotter.lifts.common import Measure, feedback
from openspotter.models import DeadliftRep, DeadliftResult, SquatRep, SquatResult
from openspotter.rules import DeadliftRules, SquatRules, default_rules_path, load_rules
from tests.synthetic import deadlift_sequence, sequence, squat_depths

_squat, _deadlift = (
    load_rules(default_rules_path("squat")),
    load_rules(default_rules_path("deadlift")),
)
assert isinstance(_squat, SquatRules) and isinstance(_deadlift, DeadliftRules)
SQUAT: SquatRules = _squat
DEADLIFT: DeadliftRules = _deadlift

MEASURES = [
    Measure("hips_rise_first", "torso_angle_change_early_deg", 10.0, "deg", higher_is_worse=True),
    Measure("bar_drift", "bar_drift", 0.25, "thigh", higher_is_worse=True),
]


def rep(n: int, flags: list[str], change: float = 0.0, drift: float = 0.0) -> DeadliftRep:
    return DeadliftRep.model_construct(
        n=n, flags=flags, torso_angle_change_early_deg=change, bar_drift=drift
    )


def test_the_flag_on_most_reps_comes_first_with_its_worst_value() -> None:
    reps = [
        rep(1, ["bar_drift"], drift=0.3),
        rep(2, ["hips_rise_first"], change=14.0),
        rep(3, ["hips_rise_first", "bar_drift"], change=12.0, drift=0.4),
        rep(4, ["hips_rise_first"], change=11.0),
    ]
    items = feedback(reps, MEASURES, {"bar_drift": "Keep the bar close."})

    assert [(i.flag, i.reps, i.worst, i.limit, i.unit, i.cue) for i in items] == [
        ("hips_rise_first", [2, 3, 4], 14.0, 10.0, "deg", None),
        ("bar_drift", [1, 3], 0.4, 0.25, "thigh", "Keep the bar close."),
    ]


def test_a_tie_keeps_the_lift_order() -> None:
    reps = [rep(1, ["bar_drift"], drift=0.3), rep(2, ["hips_rise_first"], change=11.0)]
    assert [i.flag for i in feedback(reps, MEASURES, {})] == ["hips_rise_first", "bar_drift"]


def test_no_flags_and_unjudged_reps_give_no_feedback() -> None:
    reps = [rep(1, []), rep(2, ["low_confidence"]), rep(3, ["wrong_view"])]
    assert feedback(reps, MEASURES, {}) == []


def test_lower_is_worse_takes_the_minimum() -> None:
    reps = [
        SquatRep.model_construct(n=1, flags=["shallow_depth"], depth_margin=-0.1),
        SquatRep.model_construct(n=2, flags=["shallow_depth"], depth_margin=-0.3),
    ]
    measures = [Measure("shallow_depth", "depth_margin", 0.0, "thigh", higher_is_worse=False)]
    assert feedback(reps, measures, {})[0].worst == -0.3


def test_deadlift_result_carries_feedback_with_the_rules_cue() -> None:
    result = analyze(deadlift_sequence(reps=2, hips_first=True), DEADLIFT)
    assert isinstance(result, DeadliftResult)

    [item] = result.feedback
    assert item.flag == "hips_rise_first"
    assert item.reps == [1, 2]
    assert item.worst == max(r.torso_angle_change_early_deg for r in result.reps)
    assert (item.limit, item.unit) == (DEADLIFT.hips.max_torso_increase_deg, "deg")
    assert item.cue == DEADLIFT.cues["hips_rise_first"]


def test_squat_result_carries_feedback_for_shallow_reps() -> None:
    result = analyze(sequence(squat_depths(2, depth=0.8)), SQUAT)
    assert isinstance(result, SquatResult)

    item = result.feedback[0]
    assert (item.flag, item.reps, item.unit) == ("shallow_depth", [1, 2], "thigh")
    assert item.worst == min(r.depth_margin for r in result.reps)
    assert item.limit == SQUAT.depth.min_margin


def test_clean_set_has_empty_feedback() -> None:
    assert analyze(sequence(squat_depths(2)), SQUAT).feedback == []


def test_every_fault_and_tip_of_the_shipped_rules_has_a_cue() -> None:
    assert set(SQUAT.cues) == {"shallow_depth", "torso_lean"}
    assert set(DEADLIFT.cues) == {"hips_rise_first", "bar_drift", "bar_farther"}


def test_rules_without_cues_still_load_and_unknown_cues_are_rejected() -> None:
    data = SQUAT.model_dump(exclude={"cues"})
    assert SquatRules.model_validate(data).cues == {}
    with pytest.raises(ValidationError):
        SquatRules.model_validate({**data, "cues": {"bar_drift": "Keep the bar close."}})
