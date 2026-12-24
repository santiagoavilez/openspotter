"""Back squat, side view."""

from openspotter import __version__
from openspotter.lifts.common import (
    Measure,
    feedback,
    finite,
    gate_flags,
    prepare,
    rep_quality,
    video_info,
)
from openspotter.metrics import angle_deg, ascent_slowdown_pct, depth_margin, torso_angle_deg
from openspotter.models import RulesInfo, SquatFlag, SquatRep, SquatResult, SquatSummary
from openspotter.pose.base import CORE_JOINTS, PoseSequence
from openspotter.reps import DetectionConfig, detect_reps, excursion_signal
from openspotter.rules import SquatRules


def analyze(seq: PoseSequence, rules: SquatRules, cfg: DetectionConfig) -> SquatResult:
    t = prepare(seq, CORE_JOINTS)
    shoulder, hip, knee, ankle = (t.joints[j] for j in CORE_JOINTS)
    fps = seq.fps
    windows = detect_reps(excursion_signal(hip[:, 1], t.scale, fps, cfg), fps, cfg)
    fastest_ascent = min(((w.end - w.peak) / fps for w in windows), default=1.0)

    reps: list[SquatRep] = []
    for n, w in enumerate(windows, start=1):
        b = w.peak
        confidence, ratio = rep_quality(t, w.start, w.end)
        margin = depth_margin(hip[b], knee[b], t.scale)
        torso = torso_angle_deg(shoulder[b], hip[b])
        knee_angle = angle_deg(hip[b], knee[b], ankle[b])
        flags: list[SquatFlag] = [*gate_flags(confidence, ratio, rules, (knee_angle, margin))]
        depth_ok: bool | None = None
        if not flags:
            depth_ok = margin >= rules.depth.min_margin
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
            ascent_slowdown_pct=round(ascent_slowdown_pct(ascent_s, fastest_ascent), 1),
            confidence=round(confidence, 2),
            view_width_ratio=finite(ratio, 2),
            flags=flags,
        )
        rep._frame = b
        reps.append(rep)

    return SquatResult(
        tool_version=__version__,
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
