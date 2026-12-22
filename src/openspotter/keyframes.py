"""One annotated JPG per rep: the bottom frame with the skeleton and the angles."""

from pathlib import Path

import cv2

from openspotter.models import AnalysisResult
from openspotter.pose.base import PoseSequence, joint_index
from openspotter.video import read_bgr_frame

CHAIN = ["shoulder", "hip", "knee", "ankle"]


def write_keyframes(
    video_path: Path, seq: PoseSequence, result: AnalysisResult, out_dir: Path
) -> list[Path]:
    out_dir.mkdir(parents=True, exist_ok=True)
    paths: list[Path] = []
    for rep in result.reps:
        index = min(round(rep.bottom_s * seq.fps), len(seq.frames) - 1)
        img = read_bgr_frame(video_path, index)
        scale = img.shape[0] / 1000
        pose = seq.frames[index]
        if pose is not None:
            pts = [pose.xy[joint_index(j, result.side_used)].astype(int) for j in CHAIN]
            for a, b in zip(pts, pts[1:], strict=False):
                cv2.line(img, tuple(a), tuple(b), (0, 255, 0), max(2, int(4 * scale)))
            for p in pts:
                cv2.circle(img, tuple(p), max(4, int(8 * scale)), (0, 0, 255), -1)
        lines = [
            f"rep {rep.n}  confidence {rep.confidence:.2f}",
            f"knee {rep.knee_angle_min_deg:.0f} deg  torso {rep.torso_angle_bottom_deg:.0f} deg",
            f"depth margin {rep.depth_margin:+.2f}  depth_ok {rep.depth_ok}",
        ]
        for i, text in enumerate(lines):
            org = (int(20 * scale), int((40 + 40 * i) * scale))
            for color, thickness in (((0, 0, 0), 5), ((255, 255, 255), 2)):
                cv2.putText(
                    img, text, org, cv2.FONT_HERSHEY_SIMPLEX, scale, color, int(thickness * scale)
                )
        path = out_dir / f"rep_{rep.n:02d}.jpg"
        cv2.imwrite(str(path), img)
        paths.append(path)
    return paths
