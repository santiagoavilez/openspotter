"""PoseSequence + Rules -> AnalysisResult. The only place that assembles the result."""

import numpy as np

from openspotter import __version__
from openspotter.metrics import (
    angle_deg,
    ascent_slowdown_pct,
    depth_margin,
    torso_angle_deg,
    view_width_ratio,
)
from openspotter.models import AnalysisResult, FlagCode, Rep, RulesInfo, Summary, VideoInfo
from openspotter.pose.base import PoseSequence
from openspotter.reps import (
    DetectionConfig,
    choose_side,
    depth_signal,
    detect_reps,
    joint_track,
    thigh_length,
    visibility_track,
)
from openspotter.rules import Rules

USED_JOINTS = ["shoulder", "hip", "knee", "ankle"]


class NoPersonDetectedError(Exception):
    pass


def analyze(seq: PoseSequence, rules: Rules, cfg: DetectionConfig | None = None) -> AnalysisResult:
    if not any(seq.frames):
        raise NoPersonDetectedError("no person detected in the video")
    cfg = cfg or DetectionConfig()
    fps = seq.fps
    side = choose_side(seq)
    shoulder, hip, knee, ankle = (joint_track(seq, j, side) for j in USED_JOINTS)
    visibility = visibility_track(seq, USED_JOINTS, side)
    width_ratio = view_width_ratio(
        *(joint_track(seq, j, s) for j in ("shoulder", "hip") for s in ("left", "right"))
    )
    thigh = thigh_length(hip, knee)
    windows = detect_reps(depth_signal(hip, thigh, fps, cfg), fps, cfg)
    fastest_ascent = min(((w.end - w.bottom) / fps for w in windows), default=1.0)

    reps: list[Rep] = []
    for n, w in enumerate(windows, start=1):
        b = w.bottom
        confidence = float(np.mean(visibility[w.start : w.end + 1]))
        ratio = float(np.median(width_ratio[w.start : w.end + 1]))
        margin = depth_margin(hip[b], knee[b], thigh)
        torso = torso_angle_deg(shoulder[b], hip[b])
        flags: list[FlagCode] = []
        depth_ok: bool | None = None
        if confidence < rules.confidence.min:
            flags.append("low_confidence")  # landmarks too unreliable to judge this rep
        if ratio > rules.view.max_width_ratio:
            flags.append("wrong_view")  # not a side view: 2D angles and depth are distorted
        if not flags:
            depth_ok = margin >= rules.depth.min_margin
            if not depth_ok:
                flags.append("shallow_depth")
            if torso > rules.torso.max_bottom_deg:
                flags.append("torso_lean")
        ascent_s = (w.end - b) / fps
        reps.append(
            Rep(
                n=n,
                start_s=round(w.start / fps, 2),
                bottom_s=round(b / fps, 2),
                end_s=round(w.end / fps, 2),
                descent_s=round((b - w.start) / fps, 2),
                ascent_s=round(ascent_s, 2),
                knee_angle_min_deg=round(angle_deg(hip[b], knee[b], ankle[b]), 1),
                torso_angle_bottom_deg=round(torso, 1),
                depth_margin=round(margin, 3),
                depth_ok=depth_ok,
                ascent_slowdown_pct=round(ascent_slowdown_pct(ascent_s, fastest_ascent), 1),
                confidence=round(confidence, 2),
                view_width_ratio=round(ratio, 2),
                flags=flags,
            )
        )

    return AnalysisResult(
        tool_version=__version__,
        lift="squat",
        view="side",
        side_used=side,
        video=VideoInfo(
            fps=round(fps, 2), frames=len(seq.frames), duration_s=round(seq.duration_s, 2)
        ),
        rules=RulesInfo(version=rules.version, status=rules.status),
        reps=reps,
        summary=Summary(
            reps=len(reps),
            depth_ok=sum(r.depth_ok is True for r in reps),
            low_confidence=sum("low_confidence" in r.flags for r in reps),
            wrong_view=sum("wrong_view" in r.flags for r in reps),
        ),
    )
