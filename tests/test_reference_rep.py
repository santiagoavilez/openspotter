from openspotter.analysis import analyze
from openspotter.lifts.common import reference_rep
from openspotter.models import BenchRep, SquatRep
from openspotter.rules import default_rules_path, load_rules
from tests.synthetic import sequence, squat_depths

SQUAT = load_rules(default_rules_path("squat"))


def squat_rep(
    n: int, confidence: float, flags: list[str] | None = None, at_limit: bool | None = False
) -> SquatRep:
    return SquatRep.model_construct(
        n=n, confidence=confidence, flags=flags or [], depth_at_limit=at_limit
    )


def test_it_is_the_clean_rep_seen_best_and_the_first_one_in_a_tie() -> None:
    reps = [squat_rep(1, 0.8), squat_rep(2, 0.9), squat_rep(3, 0.9)]
    assert reference_rep(reps) == 2


def test_a_rep_with_a_fault_not_judged_or_at_the_depth_limit_is_never_it() -> None:
    reps = [
        squat_rep(1, 0.99, ["torso_lean"]),
        squat_rep(2, 0.98, ["wrong_view"], at_limit=None),
        squat_rep(3, 0.97, at_limit=True),
    ]
    assert reference_rep(reps) is None
    assert reference_rep([*reps, squat_rep(4, 0.7)]) == 4


def test_lifts_without_a_depth_only_need_no_flags() -> None:
    reps = [
        BenchRep.model_construct(n=1, confidence=0.9, flags=["short_range"]),
        BenchRep.model_construct(n=2, confidence=0.8, flags=[]),
    ]
    assert reference_rep(reps) == 2


def test_the_result_carries_it() -> None:
    assert analyze(sequence(squat_depths(2)), SQUAT).reference_rep in (1, 2)
    assert analyze(sequence(squat_depths(2, depth=0.8)), SQUAT).reference_rep is None
