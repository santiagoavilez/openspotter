"""Conventional deadlift, side view. The wrist stands in for the bar: MediaPipe has no bar."""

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
from openspotter.metrics import (
    ascent_slowdown_pct,
    first_index_above,
    first_index_reaching,
    forward_drift,
    largest_rise,
    torso_angle_deg,
)
from openspotter.models import (
    EARLY_PULL,
    SETUP_S,
    DeadliftFlag,
    DeadliftRep,
    DeadliftResult,
    DeadliftSummary,
    RulesInfo,
    TimeSpan,
)
from openspotter.pose.base import CORE_JOINTS, PoseSequence
from openspotter.reps import (
    DetectionConfig,
    RepWindow,
    detect_reps,
    excursion_signal,
    moving_average,
)
from openspotter.rules import DeadliftRules

JOINTS = [*CORE_JOINTS, "wrist"]
# Liftoff = the bar rising faster than this (thigh lengths/s). Slower movement is setup creep:
# the wrist drifts up while the hips set, before the bar leaves the floor.
LIFTOFF_SPEED = 0.5
SETTLED_S = 1.0  # the posture the lifter had settled in is the one held this long before the setup
ON_BAR = 0.1  # thigh lengths over their lowest point: the hands are on the bar, on the floor
# Lockout = the torso gets this close to vertical at some point of the rep. A failed attempt
# moves the bar but leaves the lifter bent over it: real lockouts measured 0-10 deg, a failed
# pull stayed above 60 deg.
LOCKOUT_MAX_TORSO_DEG = 30.0
# Lockout time = the first frame where the (smoothed) torso is within this many degrees of its
# most upright angle in the rep. Not the highest bar frame: the wrist landmark jumps up when the
# lowering starts, and that jump differs between CPUs (it moved lockouts by over 1 s).
LOCKOUT_TORSO_MARGIN_DEG = 10.0
AT_TOP = 0.9  # the lowering starts when the bar leaves this fraction of its height at the top


def _chest_drop(
    torso: np.ndarray, bar_rise: np.ndarray, seen: np.ndarray, liftoff: int, early: int, fps: float
) -> float:
    """How far the torso tilts, as the pull starts, past the posture the lifter had settled in.
    Dropping the hips and coming back to that posture is only settling."""
    shoot = max(0, liftoff - round(SETUP_S * fps))
    first = max(0, shoot - round(SETTLED_S * fps))
    # Only with the hands on the bar: reaching for it, or lowering the rep before, tilts it too.
    on_bar = bar_rise <= bar_rise[first : liftoff + 1].min() + ON_BAR
    settled = torso[first:shoot][(seen & on_bar)[first:shoot]]
    if not settled.size:  # no pause on the floor: only the pull itself can be compared
        pull = torso[liftoff : early + 1][seen[liftoff : early + 1]]
        return largest_rise(pull) if pull.size else 0.0
    start = torso[shoot : early + 1][seen[shoot : early + 1]]
    return max(0.0, float(start.max() - settled.max())) if start.size else 0.0


def _leaves_top(bar_rise: np.ndarray, lock: int, end: int) -> int:
    """Last frame at the top. Against the median height up there: the wrist landmark jumps when the
    lowering starts, so the highest frame is not a reference."""
    after = bar_rise[lock : end + 1]
    top = float(np.median(after[after >= after[0]]))
    return lock + int(np.flatnonzero(after >= AT_TOP * top)[-1])


def follow(seq: PoseSequence, cfg: DetectionConfig) -> tuple[Tracks, np.ndarray]:
    """The joints, and how far the bar is over the floor in each frame."""
    t = prepare(seq, JOINTS)
    return t, excursion_signal(t.joints["wrist"][:, 1], t.scale, seq.fps, cfg, downward=False)


def analyze(seq: PoseSequence, rules: DeadliftRules, cfg: DetectionConfig) -> DeadliftResult:
    t, bar_rise = follow(seq, cfg)
    shoulder, hip, wrist = t.joints["shoulder"], t.joints["hip"], t.joints["wrist"]
    fps = seq.fps
    window = round(cfg.smooth_s * fps)
    bar_x = moving_average(wrist[:, 0], window)
    # np.gradient needs two samples; a one-frame clip has no motion (and no reps).
    bar_speed = np.gradient(bar_rise) * fps if len(bar_rise) > 1 else np.zeros_like(bar_rise)
    torso = [torso_angle_deg(a, b) for a, b in zip(shoulder, hip, strict=True)]
    torso_smooth = moving_average(np.array(torso), window)
    # A smoothed value counts as seen when every frame it averages is.
    seen = moving_average((t.visibility < rules.confidence.min).astype(float), window) < 1e-3
    windows: list[RepWindow] = []
    no_lockout: list[TimeSpan] = []
    for w in detect_reps(bar_rise, fps, cfg):
        if min(torso[w.start : w.end + 1]) <= LOCKOUT_MAX_TORSO_DEG:
            windows.append(w)
        # Seen all along: in a gap, the lockout may have happened.
        elif None not in seq.frames[w.start : w.end + 1] and not gate_flags(
            *rep_quality(t, w.start, w.end), rules
        ):
            no_lockout.append(
                TimeSpan(start_s=round(w.start / fps, 2), end_s=round(w.end / fps, 2))
            )
    liftoffs = [first_index_above(bar_speed, w.start, w.peak, LIFTOFF_SPEED) for w in windows]
    lockouts = [
        first_index_above(
            -torso_smooth, s, w.end, -(min(torso_smooth[s : w.end + 1]) + LOCKOUT_TORSO_MARGIN_DEG)
        )
        for w, s in zip(windows, liftoffs, strict=True)
    ]
    quality = [rep_quality(t, w.start, w.end) for w in windows]
    gates = [gate_flags(confidence, ratio, rules) for confidence, ratio in quality]
    pulls = [(lock - s) / fps for lock, s in zip(lockouts, liftoffs, strict=True)]
    fastest_pull = fastest_judged(pulls, windows, gates)

    reps: list[DeadliftRep] = []
    rows = zip(windows, liftoffs, lockouts, pulls, quality, gates, strict=True)
    for n, (w, s, lock, pull_s, (confidence, ratio), gate) in enumerate(rows, start=1):
        early = first_index_reaching(bar_rise, s, lock, EARLY_PULL)
        torso_liftoff = torso_angle_deg(shoulder[s], hip[s])
        torso_change = _chest_drop(torso_smooth, bar_rise, seen, s, early, fps)
        # Bent over the bar, the shoulders are in front of the hips.
        facing = float(np.sign(shoulder[s, 0] - hip[s, 0]))
        drift = forward_drift(bar_x, s, lock, facing, t.scale)
        flags: list[DeadliftFlag] = [*gate]
        if not flags:
            if torso_change > rules.hips.max_torso_increase_deg:
                flags.append("hips_rise_first")
            if drift > rules.bar.max_drift:
                flags.append("bar_drift")
        rep = DeadliftRep(
            n=n,
            start_s=round(s / fps, 2),
            lockout_s=round(lock / fps, 2),
            end_s=round(w.end / fps, 2),
            pull_s=round(pull_s, 2),
            lower_s=round((w.end - lock) / fps, 2),
            lockout_hold_s=round((_leaves_top(bar_rise, lock, w.end) - lock) / fps, 2),
            torso_angle_liftoff_deg=round(torso_liftoff, 1),
            torso_angle_change_early_deg=round(torso_change, 1),
            bar_drift=round(drift, 3),
            pull_slowdown_pct=round(ascent_slowdown_pct(pull_s, fastest_pull), 1),
            confidence=round(confidence, 2),
            view_width_ratio=finite(ratio, 2),
            flags=flags,
        )
        rep._frame = s
        reps.append(rep)

    return DeadliftResult(
        tool_version=__version__,
        reference_rep=reference_rep(reps),
        lift="deadlift",
        view="side",
        side_used=t.side,
        video=video_info(seq),
        rules=RulesInfo(version=rules.version, status=rules.status),
        reps=reps,
        summary=DeadliftSummary(
            reps=len(reps),
            low_confidence=sum("low_confidence" in r.flags for r in reps),
            wrong_view=sum("wrong_view" in r.flags for r in reps),
        ),
        feedback=feedback(
            reps,
            [
                Measure(
                    "hips_rise_first",
                    "torso_angle_change_early_deg",
                    rules.hips.max_torso_increase_deg,
                    "deg",
                    True,
                ),
                Measure("bar_drift", "bar_drift", rules.bar.max_drift, "thigh", True),
            ],
            rules.cues,
        ),
        no_lockout=no_lockout,
    )
