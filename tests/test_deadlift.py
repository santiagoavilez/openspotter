import pytest

from openspotter.analysis import analyze
from openspotter.models import DeadliftResult
from openspotter.pose.base import FramePose, PoseSequence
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
    # The synthetic torso rises in step with the bar, so it is within 10 deg of upright at 83% of
    # the bar travel: about 0.6 s into the 1 s pull, counted from liftoff.
    assert rep.pull_s == pytest.approx(0.6, abs=0.1)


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
    assert rep.pull_s == pytest.approx(0.65, abs=0.1)  # lockout as in test_good_pull_has_no_flags


def test_one_frame_clip_has_no_reps():
    from openspotter.pose.base import PoseSequence
    from tests.synthetic import deadlift_frame

    result = analyze(PoseSequence(30.0, [deadlift_frame(0)]), RULES)
    assert result.summary.reps == 0


def test_low_frame_rate_pull_does_not_crash():
    import numpy as np

    from openspotter.pose.base import PoseSequence
    from tests.synthetic import BAR_TRAVEL, deadlift_frame

    # 4 fps: liftoff and lockout land on the same frame, a zero-length pull.
    progress = np.r_[np.arange(0, 1.41, 0.05), [1.2, 1.6, 1.6, 1.4, 0, 0]] / BAR_TRAVEL
    result = analyze(PoseSequence(4.0, [deadlift_frame(p) for p in progress]), RULES)
    assert isinstance(result, DeadliftResult)
    assert all(np.isfinite(r.pull_slowdown_pct) for r in result.reps)


def test_squat_schema_rejects_deadlift_flags():
    from pydantic import ValidationError

    from openspotter.models import RESULT_ADAPTER
    from tests.synthetic import sequence, squat_depths

    squat = analyze(sequence(squat_depths(1)), load_rules(default_rules_path("squat")))
    data = squat.model_dump(mode="json")
    data["reps"][0]["flags"] = ["bar_drift"]
    with pytest.raises(ValidationError):
        RESULT_ADAPTER.validate_python(data)


def test_failed_attempt_without_lockout_is_not_a_rep():
    # The bar rises 0.4 of the way (0.64 thigh lengths, above min_travel) but the torso stays
    # bent: no lockout, so only the two completed pulls count.
    result = run(reps=2, failed_at=0.4)
    assert result.summary.reps == 2
    assert [r.n for r in result.reps] == [1, 2]
    # It is reported apart: it starts after the second pull and ends with the bar on the floor.
    (attempt,) = result.no_lockout
    assert result.reps[-1].end_s < attempt.start_s < attempt.end_s <= result.video.duration_s


def test_completed_pulls_are_not_failed_attempts():
    assert run(reps=2).no_lockout == []


def test_attempt_that_cannot_be_judged_is_not_called_a_failure():
    assert run(reps=2, failed_at=0.4, width=0.5).no_lockout == []


def test_pull_not_seen_at_the_top_is_not_called_a_failure():
    # Nobody is detected while the torso is upright, so the lockout may have happened unseen. The
    # rest is slow enough (each frame 5 times) for the rep to pass the mean confidence.
    fast = deadlift_sequence(reps=1).frames
    upright = range(75, 121)  # torso within about 32 deg of vertical
    frames: list[FramePose | None] = []
    for i, f in enumerate(fast):
        frames += [None] if i in upright else [f] * 5
    result = analyze(PoseSequence(fps=30.0, frames=frames), RULES)
    assert isinstance(result, DeadliftResult)
    assert result.reps == []  # otherwise the gap did not hide the lockout
    assert result.no_lockout == []


def test_slowdown_is_against_the_fastest_pull_that_can_be_judged():
    # The first pull is twice as fast, but its landmarks are poor: counted, not judged.
    fast = deadlift_sequence(reps=1)
    unclear = [FramePose(xy=f.xy, visibility=f.visibility * 0.4) for f in fast.frames[30::2] if f]
    slow = deadlift_sequence(reps=2)
    result = analyze(
        PoseSequence(fps=30.0, frames=[*fast.frames[:30], *unclear, *slow.frames]), RULES
    )
    assert isinstance(result, DeadliftResult)
    assert [r.flags for r in result.reps] == [["low_confidence"], [], []]
    assert result.reps[0].pull_s < result.reps[1].pull_s
    assert [r.pull_slowdown_pct for r in result.reps[1:]] == [0.0, 0.0]


def test_slow_camera_drift_does_not_lose_the_first_pull():
    # The camera sinks 0.3 thigh lengths over the set: the floor of the first pull sits higher
    # in the image than the floor of the last one, but every pull still counts.
    result = run(reps=3, camera_drift=0.3)  # the old whole-video baseline counted 1
    assert result.summary.reps == 3


def test_wrist_jump_when_the_lowering_starts_does_not_move_the_lockout():
    # On real clips the wrist landmark jumps about 0.2 thigh lengths up on the last frame at the
    # top, and how far depends on the CPU. Taking the highest bar frame as lockout followed that
    # jump; the lockout and the pull time measured up to it must not move.
    from openspotter.pose.base import joint_index
    from tests.synthetic import THIGH

    seq = deadlift_sequence(reps=1)
    fps = int(seq.fps)
    last_top = 3 * fps + fps // 2 - 1  # floor, setup and pull take 1 s each, then 0.5 s at the top
    f = seq.frames[last_top]
    assert f is not None
    xy = f.xy.copy()
    for side in ("left", "right"):
        xy[joint_index("wrist", side), 1] -= 0.2 * THIGH
    seq.frames[last_top] = FramePose(xy=xy, visibility=f.visibility)
    jump = analyze(seq, RULES)
    clean = run(reps=1)
    assert isinstance(jump, DeadliftResult)
    assert jump.reps[0].lockout_s == clean.reps[0].lockout_s
    assert jump.reps[0].pull_s == clean.reps[0].pull_s
