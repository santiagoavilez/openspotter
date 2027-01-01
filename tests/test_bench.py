import numpy as np
import pytest

from openspotter.analysis import analyze
from openspotter.lifts.bench import DETECTION
from openspotter.models import BenchResult
from openspotter.pose.base import FramePose, PoseSequence
from openspotter.report import text_report
from openspotter.reps import detect_reps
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


@pytest.mark.parametrize(
    ("between", "second", "reps"),
    [
        (0.22, 0.85, 2),  # short of the lockout, as in a real set
        (0.45, 0.85, 1),  # stuck halfway up
        (0.27, 0.40, 1),  # a wobble while locking out
    ],
)
def test_a_turn_short_of_the_lockout_splits_two_reps(between: float, second: float, reps: int):
    fps = 30
    heights = [0.0, 0.85, between, second, 0.0]  # one second from each to the next
    excursion = np.interp(np.arange(4 * fps + 1) / fps, range(5), heights)
    assert len(detect_reps(excursion, fps, DETECTION)) == reps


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


def test_a_hidden_wrist_is_not_judged():
    # The wrist is the bar: the other joints being visible does not make its position reliable.
    result = run(bench_sequence(3, depth=[1.0, 0.5, 1.0], wrist_visibility=0.05))
    assert all(r.flags == ["low_confidence"] for r in result.reps)
    assert all(r.confidence < RULES.confidence.min for r in result.reps)
    assert result.feedback == []


def test_range_is_null_when_no_rep_sets_the_reference():
    result = run(bench_sequence(3, wrist_visibility=0.05))
    assert [r.range_pct for r in result.reps] == [None, None, None]


def test_a_side_view_is_not_judged():
    result = run(bench_sequence(3, depth=[1.0, 0.5, 1.0], far_side=0.05))
    assert result.summary.wrong_view == 3
    assert all(r.flags == ["wrong_view"] for r in result.reps)


def test_a_camera_tilt_during_a_rep_does_not_lift_the_hips():
    # The camera moves the scene up half a torso length during the second rep (4 to 6 s).
    result = run(bench_sequence(3, pan_at=4.5, pan_torso=-0.5))
    assert result.summary.reps == 3
    assert result.reps[1].flags == []
    assert result.reps[1].hip_rise < 0.05


def test_a_frame_with_nan_landmarks_is_dropped_not_the_whole_set():
    seq = bench_sequence(3)
    frame = seq.frames[10]
    assert frame is not None
    broken = FramePose(xy=np.full_like(frame.xy, np.nan), visibility=frame.visibility)
    frames = [broken if i == 10 else f for i, f in enumerate(seq.frames)]
    assert run(PoseSequence(seq.fps, frames)).summary.reps == 3


def test_someone_else_tracked_for_a_moment_does_not_make_a_rep():
    assert run(bench_sequence(3, stranger=(3.1, 3.9))).summary.reps == 3


def test_a_rep_made_of_frames_without_the_lifter_is_not_counted():
    # Someone else is tracked over the first two reps and most of the third (7 to 9 s).
    result = run(bench_sequence(6, stranger=(0.0, 8.5)))
    assert [r.n for r in result.reps] == [1, 2, 3]
    assert result.reps[0].start_s >= 9.0
    assert [(s.start_s, s.end_s) for s in result.untracked] == [(0.0, 8.5)]
    assert "Lifter not seen from 0 to 8.5 s: reps in there may be missing." in text_report(result)


def test_a_rep_whose_way_down_was_seen_is_counted():
    result = run(bench_sequence(3, stranger=(8.1, 9.9)))  # the third rep runs from 7 to 9 s
    assert result.summary.reps == 3
    assert [(s.start_s, s.end_s) for s in result.untracked] == [(8.1, 9.9)]


def test_a_set_without_reps_still_says_when_the_lifter_was_not_seen():
    result = run(bench_sequence(3, depth=[0.1, 0.1, 0.1], stranger=(0.5, 4.0)))
    assert result.reps == []
    assert "Lifter not seen from 0.5 to 4 s" in text_report(result)


def test_a_moment_without_the_lifter_is_not_reported():
    result = run(bench_sequence(3, stranger=(3.1, 3.9)))
    assert result.untracked == []
    assert "not seen" not in text_report(result)


def test_a_short_rep_is_flagged_against_the_rest_of_the_set():
    result = run(bench_sequence(4, depth=[1.0, 0.5, 1.0, 1.0]))
    assert [r.flags for r in result.reps] == [[], ["short_range"], [], []]
    short, full = result.reps[1].range_pct, result.reps[0].range_pct
    assert short is not None and full is not None
    assert short < RULES.range.min_pct < full
    assert result.feedback[0].flag == "short_range"
    assert result.feedback[0].reps == [2]
    assert result.feedback[0].unit == "pct"


def test_hips_lifting_off_the_bench_are_flagged():
    result = run(bench_sequence(3, hip_rise=[0.0, 0.4, 0.0]))
    assert [r.flags for r in result.reps] == [[], ["hips_off_bench"], []]
    assert result.reps[1].hip_rise > RULES.hips.max_rise
    assert result.reps[0].hip_rise < 0.05
    assert result.feedback[0].cue == RULES.cues["hips_off_bench"]


def test_on_a_tie_the_short_range_comes_first():
    result = run(bench_sequence(4, depth=[1.0, 0.5, 1.0, 1.0], hip_rise=[0.0, 0.0, 0.4, 0.0]))
    assert [r.flags for r in result.reps] == [[], ["short_range"], ["hips_off_bench"], []]
    assert [f.flag for f in result.feedback] == ["short_range", "hips_off_bench"]


def test_a_pause_on_the_chest_is_measured_not_flagged():
    paused = run(bench_sequence(2, pause_s=1.0)).reps[0]
    touch_and_go = run(bench_sequence(2)).reps[0]
    assert paused.bottom_pause_s - touch_and_go.bottom_pause_s == pytest.approx(1.0, abs=0.1)
    assert paused.flags == []
    # The pause is reported apart: it is not in the descent, the ascent or the slowdown.
    assert paused.descent_s == pytest.approx(touch_and_go.descent_s, abs=0.05)
    assert paused.ascent_s == pytest.approx(touch_and_go.ascent_s, abs=0.05)
    assert paused.ascent_slowdown_pct == touch_and_go.ascent_slowdown_pct == 0.0


def test_slowdown_is_against_the_fastest_rep_that_can_be_judged():
    # Rep 1 is fast but flipped from the bottom on, so it is counted and not judged.
    result = run(bench_sequence(3, rep_s=[1.0, 2.0, 2.0], flip=(1.45, 1.95)))
    assert [r.flags for r in result.reps] == [["low_confidence"], [], []]
    assert result.reps[0].ascent_s < result.reps[1].ascent_s
    assert [r.ascent_slowdown_pct for r in result.reps[1:]] == [0.0, 0.0]


def test_rules_without_cues_still_load(tmp_path):
    text = default_rules_path("bench").read_text(encoding="utf-8").split("cues:")[0]
    (tmp_path / "bench.yaml").write_text(text, encoding="utf-8")
    rules = load_rules(tmp_path / "bench.yaml")
    assert isinstance(rules, BenchRules)
    assert rules.cues == {}


def test_the_text_report_names_the_bench_fault():
    report = text_report(run(bench_sequence(4, depth=[1.0, 0.5, 1.0, 1.0])))
    assert "Main fix: the bar stopped short of the set's usual depth on rep 2" in report
    assert "Cue: Bring the bar all the way down to your chest." in report


def test_a_press_cut_by_the_end_of_the_video_does_not_make_the_others_look_slow():
    whole = bench_sequence(3)
    end = round(run(whole).reps[2].end_s * whole.fps)
    result = run(PoseSequence(fps=whole.fps, frames=whole.frames[:end]))
    assert len(result.reps) == 3
    assert result.reps[2].ascent_s < result.reps[0].ascent_s
    assert [r.ascent_slowdown_pct for r in result.reps[:2]] == [0.0, 0.0]


def test_an_arm_moving_while_still_sitting_up_is_not_a_rep():
    """Before lying down the torso is at about 45 degrees from where it stays for the set."""
    lying = bench_sequence(3)
    turn = np.radians(45)
    rotate = np.array([[np.cos(turn), -np.sin(turn)], [np.sin(turn), np.cos(turn)]])
    sitting: list[FramePose | None] = []
    for f in bench_sequence(1).frames:
        assert f
        hip = f.xy[[23, 24]].mean(axis=0)
        sitting.append(FramePose(xy=(f.xy - hip) @ rotate.T + hip, visibility=f.visibility))
    result = run(PoseSequence(fps=lying.fps, frames=[*sitting, *lying.frames]))
    assert result.summary.reps == 3
    assert all(r.flags == [] for r in result.reps)
