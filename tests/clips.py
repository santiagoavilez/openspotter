"""Generated test clips (never real recordings)."""

from pathlib import Path

import cv2
import numpy as np


def blank_video(
    path: Path, frames: int, fps: float = 30.0, size: tuple[int, int] = (640, 1080)
) -> Path:
    """Black frames: enough to decode, draw on and write keyframes or an overlay from."""
    writer = cv2.VideoWriter(str(path), cv2.VideoWriter.fourcc(*"mp4v"), fps, size)
    for _ in range(frames):
        writer.write(np.zeros((size[1], size[0], 3), dtype=np.uint8))
    writer.release()
    return path
