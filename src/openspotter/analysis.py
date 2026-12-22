"""PoseSequence + Rules -> AnalysisResult, dispatched by lift."""

from openspotter.lifts import deadlift, squat
from openspotter.lifts.common import NoPersonDetectedError
from openspotter.models import DeadliftResult, SquatResult
from openspotter.pose.base import PoseSequence
from openspotter.reps import DetectionConfig
from openspotter.rules import DeadliftRules, SquatRules

__all__ = ["NoPersonDetectedError", "analyze"]


def analyze(
    seq: PoseSequence, rules: SquatRules | DeadliftRules, cfg: DetectionConfig | None = None
) -> SquatResult | DeadliftResult:
    cfg = cfg or DetectionConfig()
    if isinstance(rules, SquatRules):
        return squat.analyze(seq, rules, cfg)
    return deadlift.analyze(seq, rules, cfg)
