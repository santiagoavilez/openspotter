"""Bad inputs end in a clear error and a defined exit code, never a traceback."""

from pathlib import Path

import pytest
from typer.testing import CliRunner

from openspotter import cli, video
from openspotter.rules import SquatRules, default_rules_path, load_rules
from tests.synthetic import sequence, squat_depths

runner = CliRunner()
ARGS = ["--lift", "squat", "--view", "side"]


@pytest.fixture
def clip(tmp_path: Path) -> Path:
    path = tmp_path / "set.mp4"
    path.write_bytes(b"")
    return path


def squat_rules_text() -> str:
    return default_rules_path("squat").read_text(encoding="utf-8")


def run(clip: Path, *extra: str):
    return runner.invoke(cli.app, ["analyze", str(clip), *ARGS, *extra])


def test_utf16_rules_file_exits_2(monkeypatch: pytest.MonkeyPatch, clip: Path, tmp_path: Path):
    monkeypatch.setattr(cli, "load_poses", lambda _v: sequence(squat_depths(1)))
    rules = tmp_path / "rules.yaml"
    rules.write_text(squat_rules_text(), encoding="utf-16")
    result = run(clip, "--rules", str(rules))
    assert result.exit_code == 2
    assert "invalid rules file" in result.stderr


def test_nan_threshold_in_rules_exits_2(
    monkeypatch: pytest.MonkeyPatch, clip: Path, tmp_path: Path
):
    monkeypatch.setattr(cli, "load_poses", lambda _v: sequence(squat_depths(1)))
    rules = tmp_path / "rules.yaml"
    rules.write_text(
        squat_rules_text().replace("min_margin: 0.0", "min_margin: .nan"), encoding="utf-8"
    )
    result = run(clip, "--rules", str(rules))
    assert result.exit_code == 2
    assert "invalid rules file" in result.stderr


def test_rules_without_a_view_section_use_the_default_limit(tmp_path: Path):
    text = squat_rules_text()
    start = text.index("view:")
    end = text.index("\n", text.index("max_width_ratio", start))
    path = tmp_path / "old.yaml"
    path.write_text(text[:start] + text[end + 1 :], encoding="utf-8")
    rules = load_rules(path)
    assert isinstance(rules, SquatRules)
    from openspotter.rules import DEFAULT_MAX_WIDTH_RATIO

    assert rules.view.max_width_ratio == DEFAULT_MAX_WIDTH_RATIO
    assert "max_width_ratio: 0.3 " in squat_rules_text()  # the YAML and the default agree


@pytest.mark.parametrize("fps", [float("nan"), float("inf"), 0.0, -1.0])
def test_unusable_frame_rate_is_a_video_error(monkeypatch: pytest.MonkeyPatch, fps: float):
    class Capture:
        def __init__(self, _path: str): ...
        def isOpened(self) -> bool:
            return True

        def get(self, _prop: int) -> float:
            return fps

        def release(self) -> None: ...

    monkeypatch.setattr(video.cv2, "VideoCapture", Capture)
    with pytest.raises(video.VideoError, match="no usable frame rate"):
        video.probe_fps(Path("set.mp4"))


def test_video_without_frames_exits_2(monkeypatch: pytest.MonkeyPatch, clip: Path):
    from openspotter.pose import mediapipe_backend

    class Backend:
        def detect(self, frames, fps):
            return list(frames)

    monkeypatch.setattr(cli, "probe_fps", lambda _v: 30.0)
    monkeypatch.setattr(cli, "iter_rgb_frames", lambda _v: iter([]))
    monkeypatch.setattr(mediapipe_backend, "MediaPipeBackend", Backend)
    result = run(clip)
    assert result.exit_code == 2
    assert "no frames" in result.stderr
