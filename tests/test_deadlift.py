import numpy as np
import pytest

from openspotter.analysis import analyze
from openspotter.models import DeadliftResult
from openspotter.pose.base import FramePose, PoseSequence
from openspotter.rules import DeadliftRules, default_rules_path, load_rules
from tests.synthetic import TORSO_LIFTOFF_DEG, deadlift_frame, deadlift_sequence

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
    assert rep.torso_angle_change_early_deg == pytest.approx(0.0, abs=1)  # it never drops
    assert rep.bar_drift == pytest.approx(0.0, abs=0.01)
    # The synthetic torso rises in step with the bar, so it is within 10 deg of upright at 83% of
    # the bar travel: about 0.6 s into the 1 s pull, counted from liftoff.
    assert rep.pull_s == pytest.approx(0.6, abs=0.1)


def test_hips_rising_first_is_flagged():
    rep = run(reps=1, hips_first=True).reps[0]
    assert rep.torso_angle_change_early_deg > RULES.hips.max_torso_increase_deg
    assert rep.flags == ["hips_rise_first"]


def test_a_quick_hip_shoot_as_the_bar_moves_is_flagged():
    # The chest is back up by 30% of the pull: comparing only that moment misses it.
    rep = run(reps=1, hips_shoot=20.0).reps[0]
    assert rep.torso_angle_change_early_deg > RULES.hips.max_torso_increase_deg
    assert rep.flags == ["hips_rise_first"]


def from_a_posture(settled: list[float]) -> PoseSequence:
    """One rep whose setup holds these torso tilts, in degrees from the usual one, a frame each. The
    torso is back at the usual one by the time the bar moves 0.1 of its travel."""
    seq = deadlift_sequence(reps=1, touch_and_go=True)
    setup = [deadlift_frame(0.0, chest_drop=d) for d in settled]
    going_back = np.linspace(1, 0, 10)
    start = [deadlift_frame(0.1 * (1 - k), chest_drop=settled[-1] * k) for k in going_back]
    pull = [deadlift_frame(p) for p in np.linspace(0.1, 1, 20)]
    top = seq.frames[int(1.5 * seq.fps) + 15 :]
    return PoseSequence(seq.fps, [*setup, *start, *pull, *top, *[deadlift_frame(0.0)] * 30])


def test_dropping_the_hips_and_bringing_them_back_to_settle_is_not_a_fault():
    settling = [0.0] * 45 + [*np.linspace(0, -30, 10)]
    assert analyze(from_a_posture(settling), RULES).reps[0].flags == []


def test_hips_shooting_up_from_the_low_posture_the_lifter_held_are_flagged():
    assert analyze(from_a_posture([-30.0] * 60), RULES).reps[0].flags == ["hips_rise_first"]


def test_setup_frames_seen_badly_do_not_make_a_fault():
    seq = deadlift_sequence(reps=1)
    clean = analyze(seq, RULES).reps[0]
    moved = round(clean.start_s * seq.fps) - 8
    frames = list(seq.frames)
    for i, f in enumerate(deadlift_sequence(reps=1, hips_shoot=90.0).frames[moved : moved + 4]):
        assert f
        frames[moved + i] = FramePose(xy=f.xy, visibility=f.visibility * 0)
    assert analyze(PoseSequence(seq.fps, frames), RULES).reps[0].flags == []


def test_reaching_down_for_the_bar_is_not_a_chest_drop():
    # Hands and torso come down together, and the pull starts at once.
    seq = deadlift_sequence(reps=1, touch_and_go=True)
    pull = seq.frames[int(seq.fps) :]
    reach = [deadlift_frame(p) for p in np.linspace(1, 0, 10)]
    standing = [deadlift_frame(1.0)] * 30
    result = analyze(PoseSequence(seq.fps, [*pull, *standing, *reach, *pull]), RULES)
    assert [r.flags for r in result.reps] == [[] for _ in result.reps]


def test_lowering_the_rep_before_is_not_a_chest_drop():
    result = run(reps=3, touch_and_go=True)
    assert [r.flags for r in result.reps] == [[], [], []]


def test_bar_drift_is_flagged():
    rep = run(reps=1, drift=0.5).reps[0]
    assert rep.bar_drift > RULES.bar.max_drift  # measured from liftoff, so below the 0.5 peak
    assert rep.flags == ["bar_drift"]


def set_of(*drifts: float, last: PoseSequence | None = None) -> DeadliftResult:
    """One rep per drift, then `last`."""
    clips = [deadlift_sequence(reps=1, drift=d) for d in drifts] + ([last] if last else [])
    frames = [f for clip in clips for f in clip.frames]
    result = analyze(PoseSequence(clips[0].fps, frames), RULES)
    assert isinstance(result, DeadliftResult)
    return result


def test_a_clean_rep_with_the_bar_farther_than_in_the_others_gets_a_tip_not_a_flag():
    result = set_of(0.1, 0.1, 0.2)
    assert [r.flags for r in result.reps] == [[], [], []]
    assert result.feedback == []
    tip = result.tips[0]
    assert (tip.tip, tip.reps, tip.cue) == ("bar_farther", [3], RULES.cues["bar_farther"])
    assert len(result.tips) == 1


def test_a_rep_with_a_tip_is_not_the_one_to_compare_against():
    assert set_of(0.2, 0.1, 0.1).reference_rep == 2  # the first one wins a tie in confidence


@pytest.mark.parametrize(
    "drifts",
    [
        (0.15, 0.15, 0.2),  # not enough times farther
        (0.01, 0.01, 0.04),  # many times farther, but by less than the noise
        (0.1, 0.2),  # one other rep is not a usual distance
        (0.1, 0.1, 0.5),  # already a fault
    ],
)
def test_no_tip_about_the_bar(drifts: tuple[float, ...]):
    assert set_of(*drifts).tips == []


def test_reps_not_judged_do_not_count_for_the_tip():
    unseen = deadlift_sequence(reps=1, drift=0.1)
    for f in unseen.frames:
        assert f is not None
        f.visibility[:] = 0.3
    result = set_of(0.1, 0.2, last=unseen)
    assert result.reps[2].flags == ["low_confidence"]
    assert result.tips == []


def test_rules_without_a_tip_still_load_and_give_none():
    data = RULES.model_dump()
    del data["bar"]["tip"]
    seq = deadlift_sequence(reps=1, drift=0.1)
    far = deadlift_sequence(reps=1, drift=0.2)
    clip = PoseSequence(seq.fps, [*seq.frames, *seq.frames, *far.frames])
    result = analyze(clip, DeadliftRules.model_validate(data))
    assert isinstance(result, DeadliftResult)
    assert result.tips == []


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
