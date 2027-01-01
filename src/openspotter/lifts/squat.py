"""Back squat, side view."""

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
from openspotter.metrics import angle_deg, ascent_slowdown_pct, depth_margin, torso_angle_deg
from openspotter.models import (
    DEPTH_NOISE,
    RulesInfo,
    SquatFlag,
    SquatRep,
    SquatResult,
    SquatSummary,
)
from openspotter.pose.base import CORE_JOINTS, PoseSequence
from openspotter.reps import DetectionConfig, detect_reps, excursion_signal
from openspotter.rules import SquatRules

# Between reps the hip can stay short of full standing: in one set it turned back at 0.16 to 0.23
# and merged two reps.
DETECTION = DetectionConfig(turn_band=0.3)


def follow(seq: PoseSequence, cfg: DetectionConfig) -> tuple[Tracks, np.ndarray]:
    """The joints, and how far the hip has come down in each frame."""
    t = prepare(seq, CORE_JOINTS)
    return t, excursion_signal(t.joints["hip"][:, 1], t.scale, seq.fps, cfg)


def analyze(seq: PoseSequence, rules: SquatRules, cfg: DetectionConfig) -> SquatResult:
    t, excursion = follow(seq, cfg)
    shoulder, hip, knee, ankle = (t.joints[j] for j in CORE_JOINTS)
    fps = seq.fps
    windows = detect_reps(excursion, fps, cfg)
    quality = [rep_quality(t, w.start, w.end) for w in windows]
    margins = [depth_margin(hip[w.peak], knee[w.peak], t.scale) for w in windows]
    knee_angles = [angle_deg(hip[w.peak], knee[w.peak], ankle[w.peak]) for w in windows]
    gates = [
        gate_flags(*q, rules, (knee_angle, margin))
        for q, knee_angle, margin in zip(quality, knee_angles, margins, strict=True)
    ]
    fastest_ascent = fastest_judged([(w.end - w.peak) / fps for w in windows], windows, gates)

    reps: list[SquatRep] = []
    rows = zip(windows, quality, margins, knee_angles, gates, strict=True)
    for n, (w, (confidence, ratio), margin, knee_angle, gate) in enumerate(rows, start=1):
        b = w.peak
        torso = torso_angle_deg(shoulder[b], hip[b])
        flags: list[SquatFlag] = [*gate]
        depth_ok: bool | None = None
        depth_at_limit: bool | None = None
        if not flags:
            depth_ok = margin >= rules.depth.min_margin
            depth_at_limit = abs(margin - rules.depth.min_margin) <= DEPTH_NOISE
            if not depth_ok:
                flags.append("shallow_depth")
            if torso > rules.torso.max_bottom_deg:
                flags.append("torso_lean")
        ascent_s = (w.end - b) / fps
        rep = SquatRep(
            n=n,
            start_s=round(w.start / fps, 2),
            bottom_s=round(b / fps, 2),
            end_s=round(w.end / fps, 2),
            descent_s=round((b - w.start) / fps, 2),
            ascent_s=round(ascent_s, 2),
            knee_angle_min_deg=finite(knee_angle, 1),
            torso_angle_bottom_deg=round(torso, 1),
            depth_margin=round(margin, 3),
            depth_ok=depth_ok,
            depth_at_limit=depth_at_limit,
            ascent_slowdown_pct=round(ascent_slowdown_pct(ascent_s, fastest_ascent), 1),
            confidence=round(confidence, 2),
            view_width_ratio=finite(ratio, 2),
            flags=flags,
        )
        rep._frame = b
        reps.append(rep)

    return SquatResult(
        tool_version=__version__,
        reference_rep=reference_rep(reps),
        lift="squat",
        view="side",
        side_used=t.side,
        video=video_info(seq),
        rules=RulesInfo(version=rules.version, status=rules.status),
        reps=reps,
        summary=SquatSummary(
            reps=len(reps),
            depth_ok=sum(r.depth_ok is True for r in reps),
            low_confidence=sum("low_confidence" in r.flags for r in reps),
            wrong_view=sum("wrong_view" in r.flags for r in reps),
        ),
        feedback=feedback(
            reps,
            [
                Measure("shallow_depth", "depth_margin", rules.depth.min_margin, "thigh", False),
                Measure(
                    "torso_lean", "torso_angle_bottom_deg", rules.torso.max_bottom_deg, "deg", True
                ),
            ],
            rules.cues,
        ),
    )
