"""Video I/O. With keyframes.py and overlay.py, the only modules that import cv2."""

from collections.abc import Iterator
from pathlib import Path

import cv2
import numpy as np


class VideoError(Exception):
    pass


def _open(path: Path) -> cv2.VideoCapture:
    cap = cv2.VideoCapture(str(path))
    if not cap.isOpened():
        raise VideoError(f"cannot open video: {path}")
    return cap


def probe_fps(path: Path) -> float:
    cap = _open(path)
    fps = cap.get(cv2.CAP_PROP_FPS)
    cap.release()
    if fps <= 0:
        raise VideoError(f"video has no frame rate: {path}")
    return fps


def iter_bgr_frames(path: Path) -> Iterator[np.ndarray]:
    cap = _open(path)
    try:
        while True:
            ok, bgr = cap.read()
            if not ok:
                return
            yield bgr
    finally:
        cap.release()


def iter_rgb_frames(path: Path) -> Iterator[np.ndarray]:
    for bgr in iter_bgr_frames(path):
        yield cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)


def read_bgr_frame(path: Path, index: int) -> np.ndarray:
    cap = _open(path)
    try:
        cap.set(cv2.CAP_PROP_POS_FRAMES, index)
        ok, bgr = cap.read()
        if not ok:
            raise VideoError(f"cannot read frame {index} of {path}")
        return bgr
    finally:
        cap.release()
