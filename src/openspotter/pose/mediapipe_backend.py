"""MediaPipe PoseLandmarker (Tasks API, VIDEO mode). The only module that imports mediapipe."""

import hashlib
import http.client
import os
import shutil
import tempfile
import urllib.request
from collections.abc import Iterable
from pathlib import Path

import mediapipe as mp
import numpy as np
from mediapipe.tasks.python import BaseOptions, vision

from openspotter.pose.base import FramePose, PoseModelUnavailableError

MODEL_URL = (
    "https://storage.googleapis.com/mediapipe-models/pose_landmarker/"
    "pose_landmarker_full/float16/1/pose_landmarker_full.task"
)
MODEL_SHA256 = "5134a3aad27a58b93da0088d431f366da362b44e3ccfbe3462b3827a839011b1"
MODEL_PATH = Path.home() / ".cache" / "openspotter" / "models" / "pose_landmarker_full.task"
DOWNLOAD_TIMEOUT_S = 60.0  # per socket operation, so a stalled connection cannot hang the CLI


def _sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def ensure_model(path: Path = MODEL_PATH) -> Path:
    """Download the model on first use and verify its SHA-256. Only the model is downloaded."""
    if path.exists() and _sha256(path) == MODEL_SHA256:
        return path
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        # A unique temp file per attempt: concurrent first runs never share a partial download.
        fd, name = tempfile.mkstemp(dir=path.parent, prefix=path.name, suffix=".part")
    except OSError as e:
        raise PoseModelUnavailableError(f"cannot download the pose model to {path}: {e}") from e
    os.close(fd)
    partial = Path(name)
    try:
        with (
            urllib.request.urlopen(MODEL_URL, timeout=DOWNLOAD_TIMEOUT_S) as response,
            partial.open("wb") as f,
        ):
            shutil.copyfileobj(response, f)
        if _sha256(partial) != MODEL_SHA256:
            raise PoseModelUnavailableError(f"pose model checksum mismatch for {MODEL_URL}")
        try:
            partial.replace(path)  # atomic: readers see the old file or the verified new one
        except PermissionError:
            # Windows refuses the rename while a concurrent run reads the file it just placed.
            if not (path.exists() and _sha256(path) == MODEL_SHA256):
                raise
    except (OSError, http.client.HTTPException) as e:  # URLError is an OSError
        raise PoseModelUnavailableError(
            f"cannot download the pose model from {MODEL_URL}: {e}"
        ) from e
    finally:
        partial.unlink(missing_ok=True)
    return path


class MediaPipeBackend:
    def __init__(self, model_path: Path | None = None) -> None:
        self.model_path = model_path or ensure_model()

    def detect(self, frames: Iterable[np.ndarray], fps: float) -> list[FramePose | None]:
        options = vision.PoseLandmarkerOptions(
            base_options=BaseOptions(model_asset_path=str(self.model_path)),
            running_mode=vision.RunningMode.VIDEO,
            num_poses=1,
        )
        poses: list[FramePose | None] = []
        with vision.PoseLandmarker.create_from_options(options) as landmarker:
            for i, rgb in enumerate(frames):
                image = mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(rgb))
                result = landmarker.detect_for_video(image, round(i * 1000 / fps))
                if not result.pose_landmarks:
                    poses.append(None)
                    continue
                h, w = rgb.shape[:2]
                lms = result.pose_landmarks[0]
                # Pixels, not normalized coords: angles are only valid with the real aspect ratio.
                xy = np.array([[(lm.x or 0.0) * w, (lm.y or 0.0) * h] for lm in lms])
                vis = np.array([lm.visibility or 0.0 for lm in lms])
                poses.append(FramePose(xy=xy, visibility=vis))
        return poses
