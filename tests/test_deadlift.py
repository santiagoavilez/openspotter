import pytest

from openspotter.analysis import analyze
from openspotter.models import DeadliftResult
from openspotter.rules import DeadliftRules, default_rules_path, load_rules
from tests.synthetic import TORSO_LIFTOFF_DEG, deadlift_sequence

_rules = load_rules(default_rules_path("deadlift"))
assert isinstance(_rules, DeadliftRules)
RULES: DeadliftRules = _rules


def run(**kwargs) -> DeadliftResult:
    result = analyze(deadlift_sequence(**kwargs), RULES)
    assert isinstance(result, DeadliftResult)
    return result


def test_deadlift_rules_load():
    assert RULES.lift == "deadlift"
    assert RULES.status == "draft"


def test_three_pulls_are_counted():
    result = run(reps=3)
    assert result.lift == "deadlift"
    assert result.summary.reps == 3


def test_good_pull_has_no_flags():
    rep = run(reps=1).reps[0]
    assert rep.flags == []
    assert rep.torso_angle_liftoff_deg == pytest.approx(TORSO_LIFTOFF_DEG, abs=3)
    assert rep.torso_angle_change_early_deg < 0  # torso rises with the bar
    assert rep.bar_drift == pytest.approx(0.0, abs=0.01)
    assert rep.pull_s == pytest.approx(1.0, abs=0.2)


def test_hips_rising_first_is_flagged():
    rep = run(reps=1, hips_first=True).reps[0]
    assert rep.torso_angle_change_early_deg > RULES.hips.max_torso_increase_deg
    assert rep.flags == ["hips_rise_first"]


def test_bar_drift_is_flagged():
    rep = run(reps=1, drift=0.5).reps[0]
    assert rep.bar_drift > RULES.bar.max_drift  # measured from liftoff, so below the 0.5 peak
    assert rep.flags == ["bar_drift"]


def test_wrong_view_deadlift_is_not_judged():
    result = run(reps=1, hips_first=True, width=0.5)
    assert result.reps[0].flags == ["wrong_view"]
    assert result.summary.wrong_view == 1


def test_liftoff_skips_the_slow_setup_creep():
    # 0.15 of the bar travel crept over 1 s of setup (after 1 s at rest); the pull starts at 2 s.
    rep = run(reps=1, creep=0.15).reps[0]
    assert rep.start_s == pytest.approx(2.0, abs=0.15)
    assert rep.pull_s == pytest.approx(1.0, abs=0.2)
