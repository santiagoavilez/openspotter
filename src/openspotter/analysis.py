"""PoseSequence + Rules -> AnalysisResult, dispatched by lift."""

from openspotter.lifts import bench, deadlift, squat
from openspotter.lifts.common import NoPersonDetectedError
from openspotter.models import Result
from openspotter.pose.base import CORE_JOINTS, PoseSequence, joint_index
from openspotter.reps import DetectionConfig
from openspotter.rules import AnyRules, BenchRules, SquatRules

__all__ = ["NoPersonDetectedError", "analyze", "measured_poses", "skeleton"]

ARM = ["wrist", "elbow"]
SKELETONS = {
    "squat": CORE_JOINTS,
    "deadlift": [*ARM, *CORE_JOINTS],
    "bench": [*ARM, "shoulder", "hip"],
}


def analyze(seq: PoseSequence, rules: AnyRules, cfg: DetectionConfig | None = None) -> Result:
    """`cfg` defaults to the lift's own thresholds."""
    if isinstance(rules, BenchRules):
        return bench.analyze(seq, rules, cfg or bench.DETECTION)
    if isinstance(rules, SquatRules):
        return squat.analyze(seq, rules, cfg or DetectionConfig())
    return deadlift.analyze(seq, rules, cfg or DetectionConfig())


def measured_poses(seq: PoseSequence, rules: AnyRules) -> PoseSequence:
    """The poses the analysis measured, for drawing: the bench drops the frames that are not the
    lifter on the bench, so the keyframes and the overlay do not draw them either."""
    return bench.steady_lifter(seq) if isinstance(rules, BenchRules) else seq


def skeleton(result: Result) -> list[int]:
    """The landmarks to draw as one line, from end to end, on the side the analysis measured."""
    return [joint_index(joint, result.side_used) for joint in SKELETONS[result.lift]]
