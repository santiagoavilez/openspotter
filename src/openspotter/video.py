"""Video I/O. With keyframes.py and overlay.py, the only modules that import cv2."""

import math
import queue
import threading
from collections.abc import Generator, Iterator
from pathlib import Path
from typing import Any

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
    if not math.isfinite(fps) or fps <= 0:
        raise VideoError(f"video has no usable frame rate ({fps}): {path}")
    return fps


JOIN_TIMEOUT_S = 2.0  # longer than one 4K frame decode


def prefetch[T](items: Iterator[T], size: int = 8) -> Generator[T]:
    """Pull `items` on a background thread, keeping their order.

    Decoding a 4K frame costs more than running the pose model on it, and both release the GIL,
    so overlapping them cuts the total time. Producer errors are re-raised in the consumer.
    """
    q: queue.Queue[tuple[str, Any]] = queue.Queue(maxsize=size)
    stop = threading.Event()

    def put(msg: tuple[str, Any]) -> bool:
        while not stop.is_set():
            try:
                q.put(msg, timeout=0.1)
                return True
            except queue.Full:
                pass
        return False

    def produce() -> None:
        try:
            for item in items:
                if not put(("item", item)):
                    return
            put(("done", None))
        except BaseException as e:  # any exit must reach the consumer, or it waits forever
            put(("error", e))
        finally:
            if isinstance(items, Generator):
                items.close()  # runs the source's cleanup, e.g. releasing the video

    thread = threading.Thread(target=produce, daemon=True)
    thread.start()
    try:
        while True:
            kind, value = q.get()
            if kind == "done":
                return
            if kind == "error":
                raise value
            yield value
    finally:
        stop.set()
        # Bounded: a producer stuck inside the decoder cannot see `stop`. It is a daemon thread
        # and closes the source itself once the read returns.
        thread.join(timeout=JOIN_TIMEOUT_S)


def iter_bgr_frames(path: Path) -> Iterator[np.ndarray]:
    return prefetch(_read_bgr(path))


def iter_rgb_frames(path: Path) -> Iterator[np.ndarray]:
    return prefetch(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB) for bgr in _read_bgr(path))


def _read_bgr(path: Path) -> Iterator[np.ndarray]:
    cap = _open(path)
    try:
        while True:
            ok, bgr = cap.read()
            if not ok:
                return
            yield bgr
    finally:
        cap.release()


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
