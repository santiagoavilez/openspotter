"""PoseSequence + Rules -> AnalysisResult, dispatched by lift."""

from openspotter.lifts import bench, deadlift, squat
from openspotter.lifts.common import NoPersonDetectedError
from openspotter.models import Result
from openspotter.pose.base import PoseSequence
from openspotter.reps import DetectionConfig
from openspotter.rules import AnyRules, BenchRules, SquatRules

__all__ = ["NoPersonDetectedError", "analyze"]


def analyze(seq: PoseSequence, rules: AnyRules, cfg: DetectionConfig | None = None) -> Result:
    """`cfg` defaults to the lift's own thresholds."""
    if isinstance(rules, BenchRules):
        return bench.analyze(seq, rules, cfg or bench.DETECTION)
    if isinstance(rules, SquatRules):
        return squat.analyze(seq, rules, cfg or DetectionConfig())
    return deadlift.analyze(seq, rules, cfg or DetectionConfig())
