"""What every lift analysis shares: landmark tracks, rep gating and video info."""

import math
from dataclasses import dataclass

import numpy as np

from openspotter.metrics import view_width_ratio
from openspotter.models import GateFlag, VideoInfo
from openspotter.pose.base import PoseSequence, Side
from openspotter.reps import choose_side, joint_track, thigh_length, visibility_track
from openspotter.rules import BaseRules


class NoPersonDetectedError(Exception):
    pass


@dataclass(frozen=True)
class Tracks:
    side: Side
    joints: dict[str, np.ndarray]  # joint name -> (N, 2) pixels on `side`
    visibility: np.ndarray  # (N,) mean visibility of the joints the lift uses
    width_ratio: np.ndarray  # (N,) view_width_ratio per frame
    thigh: float


def prepare(seq: PoseSequence, joints: list[str]) -> Tracks:
    if not any(seq.frames):
        raise NoPersonDetectedError("no person detected in the video")
    side = choose_side(seq)
    tracks = {j: joint_track(seq, j, side) for j in joints}
    width_ratio = view_width_ratio(
        l_shoulder=joint_track(seq, "shoulder", "left"),
        r_shoulder=joint_track(seq, "shoulder", "right"),
        l_hip=joint_track(seq, "hip", "left"),
        r_hip=joint_track(seq, "hip", "right"),
    )
    thigh = thigh_length(tracks["hip"], tracks["knee"])
    if not thigh > 0:  # every metric is in thigh lengths
        raise NoPersonDetectedError("no usable person: the hip and knee landmarks collapsed")
    return Tracks(
        side=side,
        joints=tracks,
        visibility=visibility_track(seq, joints, side),
        width_ratio=width_ratio,
        thigh=thigh,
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
    if ratio > rules.view.max_width_ratio:
        flags.append("wrong_view")  # not a side view: 2D angles and depth are distorted
    return flags


def video_info(seq: PoseSequence) -> VideoInfo:
    return VideoInfo(
        fps=round(seq.fps, 2), frames=len(seq.frames), duration_s=round(seq.duration_s, 2)
    )
