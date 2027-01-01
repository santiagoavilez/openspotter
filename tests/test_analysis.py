import pytest

from openspotter.analysis import NoPersonDetectedError
from openspotter.analysis import analyze as analyze_any
from openspotter.models import SquatResult
from openspotter.pose.base import PoseSequence
from openspotter.rules import SquatRules, default_rules_path, load_rules
from tests.synthetic import sequence, squat_depths

_rules = load_rules(default_rules_path("squat"))
assert isinstance(_rules, SquatRules)
RULES: SquatRules = _rules


def analyze(seq: PoseSequence, rules: SquatRules) -> SquatResult:
    result = analyze_any(seq, rules)
    assert isinstance(result, SquatResult)
    return result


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


@pytest.mark.parametrize(
    ("offset", "ok", "at_limit"),
    [(-0.06, True, False), (-0.04, True, True), (0.04, False, True), (0.06, False, False)],
)
def test_depth_near_the_limit_is_reported_on_both_sides(offset: float, ok: bool, at_limit: bool):
    seq = sequence(squat_depths(1))
    margin = analyze(seq, RULES).reps[0].depth_margin
    depth = RULES.depth.model_copy(update={"min_margin": margin + offset})
    rep = analyze(seq, RULES.model_copy(update={"depth": depth})).reps[0]
    assert (rep.depth_ok, rep.depth_at_limit) == (ok, at_limit)


def test_a_result_from_before_depth_at_limit_still_loads():
    old = analyze(sequence(squat_depths(1)), RULES).model_dump(mode="json")
    del old["reps"][0]["depth_at_limit"]
    assert SquatResult.model_validate(old).reps[0].depth_at_limit is None


def test_low_visibility_gives_low_confidence_and_no_depth_verdict():
    result = analyze(sequence(squat_depths(2), visibility=0.3), RULES)
    assert result.summary.low_confidence == 2
    assert all(r.depth_ok is None and r.flags == ["low_confidence"] for r in result.reps)
    assert all(r.depth_at_limit is None for r in result.reps)


def test_same_input_gives_same_json():
    seq = sequence(squat_depths(3))
    assert analyze(seq, RULES).model_dump_json() == analyze(seq, RULES).model_dump_json()


def test_nobody_detected_raises():
    with pytest.raises(NoPersonDetectedError):
        analyze(PoseSequence(fps=30.0, frames=[None] * 60), RULES)


def test_side_view_has_no_wrong_view():
    result = analyze(sequence(squat_depths(2)), RULES)
    assert all(
        r.view_width_ratio is not None and r.view_width_ratio < 0.1 and "wrong_view" not in r.flags
        for r in result.reps
    )
    assert result.summary.wrong_view == 0


def test_back_view_is_flagged_wrong_view_and_not_judged():
    result = analyze(sequence(squat_depths(2), width=0.5), RULES)
    assert result.summary.reps == 2
    assert result.summary.wrong_view == 2
    assert result.summary.depth_ok == 0
    for rep in result.reps:
        assert rep.flags == ["wrong_view"]
        assert rep.depth_ok is None
        assert rep.view_width_ratio == pytest.approx(0.5, abs=0.05)


def test_wrong_view_and_low_confidence_are_both_reported():
    result = analyze(sequence(squat_depths(1), visibility=0.3, width=0.5), RULES)
    assert result.reps[0].flags == ["low_confidence", "wrong_view"]


def degenerate(seq: PoseSequence, joints: list[tuple[str, str]], at: range) -> PoseSequence:
    """Copy `src` onto `dst` (same side) over the frames `at`: a collapsed segment."""
    from dataclasses import replace

    from openspotter.pose.base import joint_index

    frames = list(seq.frames)
    for i in at:
        f = frames[i]
        assert f is not None
        xy = f.xy.copy()
        for src, dst in joints:
            for side in ("left", "right"):
                xy[joint_index(dst, side)] = xy[joint_index(src, side)]
        frames[i] = replace(f, xy=xy)
    return PoseSequence(fps=seq.fps, frames=frames)


def test_collapsed_knee_segment_is_not_judged_and_json_stays_valid():
    from openspotter.models import RESULT_ADAPTER

    seq = degenerate(
        sequence(squat_depths(1)), [("knee", "ankle")], range(len(sequence(squat_depths(1)).frames))
    )
    result = analyze(seq, RULES)
    rep = result.reps[0]
    assert rep.knee_angle_min_deg is None
    assert rep.flags == ["low_confidence"]
    assert rep.depth_ok is None
    payload = result.model_dump_json()
    assert RESULT_ADAPTER.validate_json(payload).model_dump_json() == payload


def test_collapsed_torso_is_low_confidence_not_judged():
    seq = degenerate(
        sequence(squat_depths(1)),
        [("hip", "shoulder")],
        range(len(sequence(squat_depths(1)).frames)),
    )
    rep = analyze(seq, RULES).reps[0]
    assert rep.view_width_ratio is None
    assert rep.flags == ["low_confidence"]


@pytest.mark.parametrize(("offset", "flagged"), [(0.01, False), (-0.01, True)])
def test_view_limit_from_the_rules_is_honored_at_the_threshold(offset: float, flagged: bool):
    from openspotter.rules import ViewRules

    seq = sequence(squat_depths(1), width=0.2)
    ratio = analyze(seq, RULES).reps[0].view_width_ratio
    assert ratio is not None
    rules = RULES.model_copy(update={"view": ViewRules(max_width_ratio=ratio + offset)})
    rep = analyze(seq, rules).reps[0]
    assert ("wrong_view" in rep.flags) is flagged
    assert (rep.depth_ok is None) is flagged


def test_body_collapsed_for_the_whole_clip_is_not_analyzed():
    seq = sequence(squat_depths(1))
    seq = degenerate(seq, [("hip", "knee")], range(len(seq.frames)))
    with pytest.raises(NoPersonDetectedError, match="collapsed"):
        analyze(seq, RULES)


def test_slowdown_is_against_the_fastest_rep_that_can_be_judged():
    # The first rep is twice as fast, but its landmarks are poor: counted, not judged.
    depths = squat_depths(1)
    unclear = sequence(depths[30:][::2], visibility=0.3).frames
    slow = sequence(squat_depths(2)).frames
    frames = [*sequence(depths[:30]).frames, *unclear, *slow]
    result = analyze_any(PoseSequence(fps=30.0, frames=frames), RULES)
    assert isinstance(result, SquatResult)
    assert [r.flags for r in result.reps] == [["low_confidence"], [], []]
    assert result.reps[0].ascent_s < result.reps[1].ascent_s
    assert [r.ascent_slowdown_pct for r in result.reps[1:]] == [0.0, 0.0]


def test_a_rep_cut_by_the_end_of_the_video_does_not_make_the_others_look_slow():
    depths = squat_depths(3)
    last_bottom = max(i for i, depth in enumerate(depths) if depth == max(depths))
    almost_up = next(i for i in range(last_bottom, len(depths)) if depths[i] < 0.15)
    result = analyze(sequence(depths[:almost_up]), RULES)
    assert len(result.reps) == 3
    assert result.reps[2].ascent_s < result.reps[0].ascent_s
    assert [r.ascent_slowdown_pct for r in result.reps[:2]] == pytest.approx([0, 0], abs=5)
