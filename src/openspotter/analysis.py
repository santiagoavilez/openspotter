"""PoseSequence + Rules -> AnalysisResult, dispatched by lift."""

from openspotter.lifts import squat
from openspotter.lifts.common import NoPersonDetectedError
from openspotter.models import AnalysisResult
from openspotter.pose.base import PoseSequence
from openspotter.reps import DetectionConfig
from openspotter.rules import Rules

__all__ = ["NoPersonDetectedError", "analyze"]


def analyze(seq: PoseSequence, rules: Rules, cfg: DetectionConfig | None = None) -> AnalysisResult:
    return squat.analyze(seq, rules, cfg or DetectionConfig())
