"""MediaPipe 0.10.35 and later send usage metrics to Google, with no switch for it (ADR 0003)."""

from importlib.util import find_spec
from pathlib import Path

LIBRARIES = {".dll", ".dylib", ".pyd", ".so"}
METRICS_HOSTS = (b"play.googleapis.com/log", b"odml.pa.googleapis.com")


def test_the_installed_mediapipe_does_not_report_usage_metrics() -> None:
    spec = find_spec("mediapipe")
    assert spec and spec.origin
    libraries = [p for p in Path(spec.origin).parent.rglob("*") if p.suffix in LIBRARIES]
    assert libraries  # otherwise this checks nothing
    reporting = [p.name for p in libraries if any(h in p.read_bytes() for h in METRICS_HOSTS)]
    assert reporting == []
