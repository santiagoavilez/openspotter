"""Backend-agnostic pose types. Nothing here knows which model produced the landmarks."""

from collections.abc import Iterable
from dataclasses import dataclass
from typing import Literal, Protocol

import numpy as np

Side = Literal["left", "right"]

# BlazePose / MediaPipe 33-landmark topology: (left index, right index) per joint.
JOINTS: dict[str, tuple[int, int]] = {
    "shoulder": (11, 12),
    "hip": (23, 24),
    "knee": (25, 26),
    "ankle": (27, 28),
    "elbow": (13, 14),
    "wrist": (15, 16),
}
CORE_JOINTS = ["shoulder", "hip", "knee", "ankle"]
NUM_LANDMARKS = 33


def joint_index(joint: str, side: Side) -> int:
    left, right = JOINTS[joint]
    return left if side == "left" else right


def most_lying(poses: list["FramePose"]) -> "FramePose":
    """The pose whose torso (shoulder midpoint to hip midpoint) is closest to horizontal.

    On a bench the lifter lies down while a spotter or someone passing by stands."""

    def tilt(p: FramePose) -> float:
        shoulder = (p.xy[JOINTS["shoulder"][0]] + p.xy[JOINTS["shoulder"][1]]) / 2
        hip = (p.xy[JOINTS["hip"][0]] + p.xy[JOINTS["hip"][1]]) / 2
        dx, dy = np.abs(hip - shoulder)
        return float(np.arctan2(dy, dx))  # 0 = horizontal

    return min(poses, key=tilt)


class PoseModelUnavailableError(Exception):
    """The pose model could not be downloaded or verified."""


@dataclass(frozen=True)
class FramePose:
    """Landmarks of one person in one frame."""

    xy: np.ndarray  # (33, 2) pixel coordinates; y grows downward
    visibility: np.ndarray  # (33,) in [0, 1]


@dataclass(frozen=True)
class PoseSequence:
    """Per-frame poses for a whole video. `None` means nobody was detected in that frame."""

    fps: float
    frames: list[FramePose | None]

    @property
    def duration_s(self) -> float:
        return len(self.frames) / self.fps


class PoseBackend(Protocol):
    def detect(self, frames: Iterable[np.ndarray], fps: float) -> list[FramePose | None]:
        """Run pose estimation on RGB frames, in order."""
        ...
