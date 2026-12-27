from openspotter.analysis import analyze
from openspotter.models import DeadliftResult
from openspotter.pose.base import PoseSequence
from openspotter.report import text_report
from openspotter.rules import default_rules_path, load_rules
from tests.synthetic import deadlift_sequence, sequence, squat_depths

DEADLIFT = load_rules(default_rules_path("deadlift"))
SQUAT = load_rules(default_rules_path("squat"))


def test_report_leads_with_the_main_fix_and_lists_each_rep() -> None:
    result = analyze(deadlift_sequence(reps=2, hips_first=True), DEADLIFT)
    assert isinstance(result, DeadliftResult)
    change = [r.torso_angle_change_early_deg for r in result.reps]
    lines = text_report(result).splitlines()

    assert lines[0] == "Deadlift, side view: 2 reps (draft limits, not reviewed by coaches)"
    assert lines[1] == (
        f"Main fix: hips rose first on reps 1 and 2 (worst {max(change):g} deg, limit 8)"
    )
    assert lines[2] == "  Cue: Chest and hips up together."
    assert lines[3] == f"Rep 1  hips_rise_first ({change[0]:g} deg)"
    assert lines[4] == f"Rep 2  hips_rise_first ({change[1]:g} deg)"
    assert len(lines) == 5


def test_clean_set_says_no_flags() -> None:
    lines = text_report(analyze(sequence(squat_depths(2)), SQUAT)).splitlines()

    assert lines[0] == "Squat, side view: 2 reps (draft limits, not reviewed by coaches)"
    assert lines[1] == "No flags on the judged reps: 2 reps judged."
    assert lines[2:] == ["Rep 1  ok", "Rep 2  ok"]


def test_unjudged_reps_say_so_and_point_to_the_protocol() -> None:
    result = analyze(deadlift_sequence(reps=1, hips_first=True, width=0.5), DEADLIFT)
    lines = text_report(result).splitlines()

    assert lines[1] == "No rep could be judged."
    assert lines[2] == "Rep 1  not judged: wrong_view"
    assert lines[3] == "Re-record the reps not judged following protocol/deadlift-side.md."


def test_shallow_depth_reports_its_lowest_margin_in_thigh_lengths() -> None:
    result = analyze(sequence(squat_depths(1, depth=0.8)), SQUAT)
    margin = result.reps[0].depth_margin  # type: ignore[union-attr]
    lines = text_report(result).splitlines()

    assert lines[1] == (
        f"Main fix: hips stayed above the knee on rep 1 (worst {margin:g} thigh lengths, limit 0)"
    )
    assert lines[3] == f"Rep 1  shallow_depth ({margin:g} thigh lengths)"


def test_no_reps_detected() -> None:
    from openspotter.pose.base import PoseSequence
    from tests.synthetic import frame

    result = analyze(PoseSequence(fps=30.0, frames=[frame(0.0, 0.95)] * 30), SQUAT)
    lines = text_report(result).splitlines()

    assert lines[0] == "Squat, side view: 0 reps (draft limits, not reviewed by coaches)"
    assert lines[1] == "No reps detected: record following protocol/squat-side.md."


def test_attempts_without_lockout_are_in_the_report() -> None:
    result = analyze(deadlift_sequence(reps=1, failed_at=0.4), DEADLIFT)
    assert isinstance(result, DeadliftResult)
    (attempt,) = result.no_lockout
    lines = text_report(result).splitlines()

    assert lines[0] == "Deadlift, side view: 1 rep (draft limits, not reviewed by coaches)"
    assert lines[1] == (
        f"No lockout from {attempt.start_s:g} to {attempt.end_s:g} s: not counted as a rep."
    )


def test_a_set_with_only_a_failed_attempt_does_not_blame_the_recording() -> None:
    result = analyze(deadlift_sequence(reps=0, failed_at=0.4), DEADLIFT)
    lines = text_report(result).splitlines()

    assert lines[1].startswith("No lockout from ")
    assert len(lines) == 2


def test_a_tip_goes_after_the_main_line_and_the_rep_stays_ok() -> None:
    near, far = (deadlift_sequence(reps=1, drift=d) for d in (0.1, 0.2))
    clip = PoseSequence(near.fps, [*near.frames, *near.frames, *far.frames])
    assert text_report(analyze(clip, DEADLIFT)).splitlines()[1:] == [
        "No flags on the judged reps: 3 reps judged.",
        "Tip: the bar went farther from the legs than in the other reps on rep 3",
        "  Cue: Keep the bar close, as if bending it around your legs, with your lats tight.",
        "Rep 1  ok",
        "Rep 2  ok",
        "Rep 3  ok",
    ]
