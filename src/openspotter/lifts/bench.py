"""Barbell bench press, diagonal view from the feet end. The wrist stands in for the bar.

Lengths are in torso lengths (shoulder to hip): the lifter lies still, so the torso is a steadier
unit than the thigh when the camera looks along the bench.
"""

import numpy as np

from openspotter import __version__
from openspotter.lifts.common import (
    Measure,
    Tracks,
    fastest_judged,
    feedback,
    finite,
    gate_flags,
    prepare,
    reference_rep,
    rep_quality,
    video_info,
)
from openspotter.metrics import ascent_slowdown_pct
from openspotter.models import (
    BenchFlag,
    BenchRep,
    BenchResult,
    BenchSummary,
    RulesInfo,
    TimeSpan,
)
from openspotter.pose.base import JOINTS as LANDMARKS
from openspotter.pose.base import FramePose, PoseSequence
from openspotter.reps import (
    DetectionConfig,
    RepWindow,
    detect_reps,
    excursion_signal,
    moving_average,
    visibility_track,
)
from openspotter.rules import BenchRules

JOINTS = ["shoulder", "elbow", "wrist", "hip"]
# Draft, tuned on four diagonal clips. Between reps the bar often pauses short of the full
# lockout, so a rep ends farther from the rest position than in the squat (top_band 0.10 merged
# reps); enter stays above top_band. One set turned back at 0.20 and merged two reps: turn_band
# splits them without moving where the others start and end. min_travel 0.35 keeps a half rep (full
# reps travel 0.7-1.0 torso lengths) so short_range can judge it.
DETECTION = DetectionConfig(top_band=0.2, turn_band=0.3, enter=0.3, min_travel=0.35)
# A frame whose hips are farther than this (torso lengths) from where they lie for most of the
# set is not the lifter on the bench: someone else in the frame, or the camera moving.
MAX_HIP_SHIFT = 0.75
# A torso turned more than this from where it points for most of the set is not lying on the bench.
# Real reps measured up to 11 degrees; sitting up before the set, 40 to 55.
MAX_TORSO_TURN_DEG = 30.0
# The bar is "paused" while it stays this close (torso lengths) to its lowest point.
PAUSE_BAND = 0.05
# At least this share of a rep's travel must come from frames that show the lifter; the rest is
# interpolated. On the diagonal clips real reps measured 0.77 or more, a made-up one 0.38.
MIN_SEEN_TRAVEL = 0.5
MIN_UNTRACKED_S = 1.0  # shorter gaps are interpolated and not reported


def _mid(f: FramePose, joint: str) -> np.ndarray:
    left, right = LANDMARKS[joint]
    return (f.xy[left] + f.xy[right]) / 2


def steady_lifter(seq: PoseSequence) -> PoseSequence:
    """Drop the frames that cannot be the lifter lying on the bench: a torso turned another way
    (sitting up, or a skeleton mirrored head to feet) or hips away from the bench. Dropped frames
    are interpolated and lower the confidence of the rep they fall in."""
    found = [f for f in seq.frames if f]
    if not found:
        return seq
    torso = np.array([_mid(f, "shoulder") - _mid(f, "hip") for f in found])
    # nanmedian: one frame with NaN landmarks must not make every frame fail the check.
    direction = np.nanmedian(torso, axis=0)
    bench = np.nanmedian([_mid(f, "hip") for f in found], axis=0)
    limit = MAX_HIP_SHIFT * float(np.nanmedian(np.linalg.norm(torso, axis=1)))
    closest = np.cos(np.radians(MAX_TORSO_TURN_DEG)) * float(np.linalg.norm(direction))

    def lifter(f: FramePose) -> bool:
        torso = _mid(f, "shoulder") - _mid(f, "hip")
        along = float(np.dot(torso, direction))
        aligned = along > closest * float(np.linalg.norm(torso))
        return aligned and float(np.linalg.norm(_mid(f, "hip") - bench)) <= limit

    return PoseSequence(fps=seq.fps, frames=[f if f and lifter(f) else None for f in seq.frames])


def _pause(excursion: np.ndarray, w: RepWindow) -> tuple[int, int]:
    """First and last frame of the unbroken stretch around the bottom where the bar stays
    within PAUSE_BAND of its lowest point."""
    near = excursion > excursion[w.peak] - PAUSE_BAND
    first, last = w.peak, w.peak
    while first > w.start and near[first - 1]:
        first -= 1
    while last < w.end and near[last + 1]:
        last += 1
    return first, last


def _seen_travel(excursion: np.ndarray, seen: np.ndarray, w: RepWindow) -> float:
    """Share of the rep's travel covered by the frames in `seen`."""
    rep = excursion[w.start : w.end + 1]
    shown = rep[seen[w.start : w.end + 1]]
    return float(np.ptp(shown) / np.ptp(rep)) if len(shown) else 0.0


def _untracked(seq: PoseSequence) -> list[TimeSpan]:
    missing = [0, *(f is None for f in seq.frames), 0]
    edges = np.flatnonzero(np.diff(missing))
    return [
        TimeSpan(start_s=round(a / seq.fps, 2), end_s=round(b / seq.fps, 2))
        for a, b in zip(edges[::2], edges[1::2], strict=True)
        if (b - a) / seq.fps >= MIN_UNTRACKED_S
    ]


def follow(seq: PoseSequence, cfg: DetectionConfig) -> tuple[Tracks, np.ndarray]:
    """The joints, and how far the bar has come down in each frame. `seq`: from steady_lifter."""
    t = prepare(seq, JOINTS, scale=("shoulder", "hip"), side_joints=JOINTS)
    # Bar height over the hip, which lies still on the bench: a moving camera moves both.
    bar = t.joints["wrist"][:, 1] - t.joints["hip"][:, 1]
    return t, excursion_signal(bar, t.scale, seq.fps, cfg)


def analyze(seq: PoseSequence, rules: BenchRules, cfg: DetectionConfig) -> BenchResult:
    seq = steady_lifter(seq)
    t, excursion = follow(seq, cfg)
    fps = seq.fps
    # A smoothed value counts as seen when every frame it averages shows the lifter.
    shown = np.array([f is not None for f in seq.frames], dtype=float)
    seen = moving_average(shown, round(cfg.smooth_s * fps)) > 0.999
    windows = [
        w
        for w in detect_reps(excursion, fps, cfg)
        if _seen_travel(excursion, seen, w) >= MIN_SEEN_TRAVEL
    ]
    pauses = [_pause(excursion, w) for w in windows]
    # Hip height against the shoulders, which stay on the bench: a moving camera moves both.
    hip_y = t.joints["hip"][:, 1] - t.joints["shoulder"][:, 1]
    hip_y = moving_average(hip_y / t.scale, round(cfg.smooth_s * fps))
    wrist = visibility_track(seq, ["wrist"], t.side)
    quality = []
    for w in windows:
        confidence, ratio = rep_quality(t, w.start, w.end)
        # The wrist is the bar: the other joints being seen does not make it reliable.
        quality.append((min(confidence, float(wrist[w.start : w.end + 1].mean())), ratio))
    gates = [gate_flags(confidence, ratio, rules) for confidence, ratio in quality]
    # shortcut: relative to the set, so a set of only short reps is not flagged; an absolute
    # depth needs a view where the chest is measurable (the camera angle changes the travel).
    judged = [float(excursion[w.peak]) for w, g in zip(windows, gates, strict=True) if not g]
    median_travel = float(np.median(judged)) if judged else 0.0
    ascents = [(w.end - last) / fps for w, (_, last) in zip(windows, pauses, strict=True)]
    fastest_ascent = fastest_judged(ascents, windows, gates)

    reps: list[BenchRep] = []
    rows = zip(windows, pauses, quality, gates, strict=True)
    for n, (w, (first, last), (confidence, ratio), gate) in enumerate(rows, start=1):
        ascent_s = (w.end - last) / fps
        travel = float(excursion[w.peak])
        range_pct = 100.0 * travel / median_travel if median_travel > 0 else None
        hip_rise = float(hip_y[w.start] - hip_y[w.start : w.end + 1].min())  # y grows downward
        flags: list[BenchFlag] = [*gate]
        if not gate:
            if range_pct is not None and range_pct < rules.range.min_pct:
                flags.append("short_range")
            if hip_rise > rules.hips.max_rise:
                flags.append("hips_off_bench")
        rep = BenchRep(
            n=n,
            start_s=round(w.start / fps, 2),
            bottom_s=round(w.peak / fps, 2),
            end_s=round(w.end / fps, 2),
            descent_s=round((first - w.start) / fps, 2),
            ascent_s=round(ascent_s, 2),
            ascent_slowdown_pct=round(ascent_slowdown_pct(ascent_s, fastest_ascent), 1),
            bottom_pause_s=round((last - first + 1) / fps, 2),
            range_pct=None if range_pct is None else round(range_pct, 1),
            hip_rise=round(hip_rise, 3),
            confidence=round(confidence, 2),
            view_width_ratio=finite(ratio, 2),
            flags=flags,
        )
        rep._frame = w.peak
        reps.append(rep)

    return BenchResult(
        tool_version=__version__,
        reference_rep=reference_rep(reps),
        lift="bench",
        view="diagonal",
        side_used=t.side,
        video=video_info(seq),
        rules=RulesInfo(version=rules.version, status=rules.status),
        reps=reps,
        summary=BenchSummary(
            reps=len(reps),
            low_confidence=sum("low_confidence" in r.flags for r in reps),
            wrong_view=sum("wrong_view" in r.flags for r in reps),
        ),
        feedback=feedback(
            reps,
            [
                Measure("short_range", "range_pct", rules.range.min_pct, "pct", False),
                Measure("hips_off_bench", "hip_rise", rules.hips.max_rise, "torso", True),
            ],
            rules.cues,
        ),
        untracked=_untracked(seq),
    )
