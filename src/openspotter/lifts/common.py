"""What every lift analysis shares: landmark tracks, rep gating, feedback and video info."""

import math
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from typing import Any, Literal, NamedTuple

import numpy as np

from openspotter.metrics import view_width_ratio
from openspotter.models import BenchRep, DeadliftRep, FeedbackItem, GateFlag, SquatRep, VideoInfo
from openspotter.pose.base import CORE_JOINTS, PoseSequence, Side
from openspotter.reps import (
    RepWindow,
    choose_side,
    joint_track,
    segment_length,
    visibility_track,
)
from openspotter.rules import BaseRules


class NoPersonDetectedError(Exception):
    pass


@dataclass(frozen=True)
class Tracks:
    side: Side
    joints: dict[str, np.ndarray]  # joint name -> (N, 2) pixels on `side`
    visibility: np.ndarray  # (N,) mean visibility of the joints the lift uses
    width_ratio: np.ndarray  # (N,) view_width_ratio per frame
    scale: float  # the lift's length unit in pixels: the thigh, or the torso for the bench


def prepare(
    seq: PoseSequence,
    joints: list[str],
    scale: tuple[str, str] = ("hip", "knee"),
    side_joints: list[str] = CORE_JOINTS,
) -> Tracks:
    """`scale`: the two joints whose distance is the length unit. `side_joints`: the joints
    whose visibility picks the side."""
    if not any(seq.frames):
        raise NoPersonDetectedError("no person detected in the video")
    side = choose_side(seq, side_joints)
    tracks = {j: joint_track(seq, j, side) for j in joints}
    width_ratio = view_width_ratio(
        l_shoulder=joint_track(seq, "shoulder", "left"),
        r_shoulder=joint_track(seq, "shoulder", "right"),
        l_hip=joint_track(seq, "hip", "left"),
        r_hip=joint_track(seq, "hip", "right"),
    )
    length = segment_length(tracks[scale[0]], tracks[scale[1]])
    if not length > 0:  # every metric is in this unit
        raise NoPersonDetectedError(
            f"no usable person: the {scale[0]} and {scale[1]} landmarks collapsed"
        )
    return Tracks(
        side=side,
        joints=tracks,
        visibility=visibility_track(seq, joints, side),
        width_ratio=width_ratio,
        scale=length,
    )


def rep_quality(tracks: Tracks, start: int, end: int) -> tuple[float, float]:
    """(confidence, view_width_ratio) of the frames of one rep."""
    window = slice(start, end + 1)
    return float(np.mean(tracks.visibility[window])), float(np.median(tracks.width_ratio[window]))


def finite(value: float, digits: int) -> float | None:
    """Rounded value, or None when collapsed landmarks made it NaN or infinite."""
    return round(value, digits) if math.isfinite(value) else None


def gate_flags(
    confidence: float, ratio: float, rules: BaseRules, measures: tuple[float, ...] = ()
) -> list[GateFlag]:
    """Flags that mean the rep cannot be judged. An empty list means it can.

    A non-finite measure (a zero-length segment) also means the landmarks are unreliable.
    """
    flags: list[GateFlag] = []
    if confidence < rules.confidence.min or not all(map(math.isfinite, (ratio, *measures))):
        flags.append("low_confidence")  # landmarks too unreliable to judge this rep
    if not rules.view.min_width_ratio <= ratio <= rules.view.max_width_ratio and math.isfinite(
        ratio
    ):
        flags.append("wrong_view")  # not the protocol view: 2D angles and depth are distorted
    return flags


def video_info(seq: PoseSequence) -> VideoInfo:
    return VideoInfo(
        fps=round(seq.fps, 2), frames=len(seq.frames), duration_s=round(seq.duration_s, 2)
    )


class Measure(NamedTuple):
    """How a flag is measured: the rep field it reads, the limit it crossed and its unit."""

    flag: str
    field: str
    limit: float
    unit: Literal["deg", "thigh", "torso", "pct"]
    higher_is_worse: bool


def feedback(
    reps: Sequence[SquatRep] | Sequence[DeadliftRep] | Sequence[BenchRep],
    measures: list[Measure],
    cues: Mapping[Any, str],  # keyed by the lift's own fault names
) -> list[FeedbackItem]:
    """One item per flag that fired, the flag on most reps first; ties keep `measures` order."""
    items = []
    for m in measures:
        hit = [r for r in reps if m.flag in r.flags]
        if not hit:
            continue
        values = [getattr(r, m.field) for r in hit]
        worst = max(values) if m.higher_is_worse else min(values)
        items.append(
            FeedbackItem.model_validate(
                {
                    "flag": m.flag,
                    "reps": [r.n for r in hit],
                    "worst": worst,
                    "limit": m.limit,
                    "unit": m.unit,
                    "cue": cues.get(m.flag),
                }
            )
        )
    return sorted(items, key=lambda i: -len(i.reps))  # sorted() is stable: ties keep their order


def reference_rep(
    reps: Sequence[SquatRep] | Sequence[DeadliftRep] | Sequence[BenchRep],
) -> int | None:
    """The number of the clean rep seen best, to compare the others against."""
    clean = [r for r in reps if not r.flags and not (isinstance(r, SquatRep) and r.depth_at_limit)]
    return max(clean, key=lambda r: r.confidence).n if clean else None


def fastest_judged(
    seconds: Sequence[float], windows: Sequence[RepWindow], gates: Sequence[Sequence[str]]
) -> float:
    """The set's fastest rep among those that can be judged and were seen to the end: a badly
    tracked one, or one the video cuts, can look fast. With none, among every rep, so the tempo is
    still reported."""
    rows = zip(seconds, windows, gates, strict=True)
    judged = [s for s, w, g in rows if not g and not w.cut_short]
    return min(judged or seconds, default=1.0)
