"""Result schema `openspotter.result.v1`. `schemas/result.v1.json` is generated from this file."""

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, PrivateAttr, TypeAdapter

from openspotter.pose.base import Side

SCHEMA_ID = "openspotter.result.v1"

GateFlag = Literal["low_confidence", "wrong_view"]  # the rep cannot be judged
SquatFault = Literal["shallow_depth", "torso_lean"]
DeadliftFault = Literal["hips_rise_first", "bar_drift"]
SquatFlag = Literal[GateFlag, SquatFault]
DeadliftFlag = Literal[GateFlag, DeadliftFault]
DeadliftTip = Literal["bar_farther"]
BenchFault = Literal["short_range", "hips_off_bench"]
BenchFlag = Literal[GateFlag, BenchFault]

EARLY_PULL = 0.3  # "early" in the deadlift = until the bar has covered this fraction of its rise
SETUP_S = 0.5  # the hips can shoot up this long before the bar moves
DEPTH_NOISE = 0.05  # thigh lengths: how far resizing a clip can move the depth of a rep


class _Model(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class VideoInfo(_Model):
    fps: float
    frames: int
    duration_s: float


class RulesInfo(_Model):
    version: str
    status: Literal["draft", "reviewed"]


class SquatRep(_Model):
    n: int = Field(ge=1)
    start_s: float
    bottom_s: float
    end_s: float
    descent_s: float
    ascent_s: float
    knee_angle_min_deg: float | None = Field(
        description=(
            "Hip-knee-ankle angle at the bottom. null: collapsed landmarks (low_confidence)."
        ),
    )
    torso_angle_bottom_deg: float = Field(
        description="Shoulder-hip vector against the vertical, at the bottom."
    )
    depth_margin: float = Field(
        description=(
            "(hip_y - knee_y) / thigh length in image coordinates; positive means hip below knee. "
            "Approximate: the hip landmark is the joint, not the hip crease."
        )
    )
    depth_ok: bool | None = Field(
        description="null when the rep is not judged: low_confidence or wrong_view."
    )
    depth_at_limit: bool | None = Field(
        default=None,
        description=(
            f"The depth is within {DEPTH_NOISE} thigh lengths of the limit, on either side. The "
            "same clip can land on the other side when it is resized or analyzed elsewhere, so "
            "`depth_ok` is not firm. null when the rep is not judged. Absent before 0.4.0."
        ),
    )
    ascent_slowdown_pct: float = Field(
        description="How much slower this ascent is than the fastest ascent of the set."
    )
    confidence: float = Field(ge=0, le=1)
    view_width_ratio: float | None = Field(
        description=(
            "Mean shoulder and hip width over torso length: near 0 from the side, larger when "
            "filmed from behind or in front. Above rules.view.max_width_ratio: wrong_view. "
            "null: collapsed torso landmarks (low_confidence)."
        )
    )
    flags: list[SquatFlag]
    # Exact frame the metrics were measured on (bottom_s is rounded). Not part of the JSON.
    _frame: int | None = PrivateAttr(default=None)


class SquatSummary(_Model):
    reps: int
    depth_ok: int
    low_confidence: int
    wrong_view: int


class FeedbackItem(_Model):
    flag: SquatFault | DeadliftFault | BenchFault
    reps: list[int] = Field(description="Reps with this flag.")
    worst: float = Field(description="The worst value among those reps, in the rep's own units.")
    limit: float = Field(description="The rules threshold the value crossed.")
    unit: Literal["deg", "thigh", "torso", "pct"] = Field(
        description=(
            "Degrees, thigh lengths (ADR 0005), torso lengths (bench) or percent of the set's "
            "median bar travel (bench short_range)."
        )
    )
    cue: str | None = Field(description="One cue from the rules file; null when it has none.")


class TipItem(_Model):
    tip: DeadliftTip
    reps: list[int] = Field(description="Reps with this tip.")
    cue: str | None = Field(description="One cue from the rules file; null when it has none.")


class _ResultBase(_Model):
    model_config = ConfigDict(serialize_by_alias=True, validate_by_name=True)

    schema_id: Literal["openspotter.result.v1"] = Field(default=SCHEMA_ID, alias="schema")
    tool_version: str
    reference_rep: int | None = Field(
        default=None,
        description=(
            "The rep to compare the ones with faults against: judged, with no flags, no tip and "
            "no depth at the limit; of those, the one with the highest confidence, then the "
            "first. null when no rep qualifies. Absent before 0.4.0."
        ),
    )


class SquatResult(_ResultBase):
    lift: Literal["squat"]
    view: Literal["side"]
    side_used: Side
    video: VideoInfo
    rules: RulesInfo
    reps: list[SquatRep]
    summary: SquatSummary
    feedback: list[FeedbackItem] = Field(
        default=[],
        description=(
            "One item per flag that fired, the flag on most reps first (ties: the lift's fixed "
            "order). The first item is the main fix. Absent before 0.2.0."
        ),
    )


class TimeSpan(_Model):
    start_s: float
    end_s: float


class DeadliftRep(_Model):
    n: int = Field(ge=1)
    start_s: float = Field(description="Liftoff: the bar starts rising faster than setup movement.")
    lockout_s: float = Field(
        description="First frame with the torso within 10 deg of its most upright angle in the rep."
    )
    end_s: float = Field(description="Bar back on the floor.")
    pull_s: float
    lower_s: float
    torso_angle_liftoff_deg: float = Field(
        description="Shoulder-hip vector against the vertical, at liftoff."
    )
    torso_angle_change_early_deg: float = Field(
        description=(
            f"The most the torso tilts forward, from {SETUP_S} s before liftoff to the first "
            f"{EARLY_PULL:.0%} of the bar rise, past the posture the lifter had settled in. 0 when "
            "it only comes up; large when the hips rise before the bar. With no pause on the "
            "floor, the most it tilts during that part of the pull. Until 0.3.0: the change from "
            "liftoff to that point, often negative."
        )
    )
    bar_drift: float = Field(
        description=(
            "Largest horizontal bar movement during the pull, in thigh lengths. The bar is "
            "approximated by the wrist."
        )
    )
    pull_slowdown_pct: float = Field(
        description="How much slower this pull is than the fastest pull of the set."
    )
    confidence: float = Field(ge=0, le=1)
    view_width_ratio: float | None = Field(description="See SquatRep.view_width_ratio.")
    flags: list[DeadliftFlag]
    # Exact liftoff frame (start_s is rounded). Not part of the JSON.
    _frame: int | None = PrivateAttr(default=None)


class DeadliftSummary(_Model):
    reps: int
    low_confidence: int
    wrong_view: int


class DeadliftResult(_ResultBase):
    lift: Literal["deadlift"]
    view: Literal["side"]
    side_used: Side
    video: VideoInfo
    rules: RulesInfo
    reps: list[DeadliftRep]
    summary: DeadliftSummary
    feedback: list[FeedbackItem] = Field(
        default=[],
        description=(
            "One item per flag that fired, the flag on most reps first (ties: the lift's fixed "
            "order). The first item is the main fix. Absent before 0.2.0."
        ),
    )
    tips: list[TipItem] = Field(
        default=[],
        description=(
            "Something to improve on reps with no fault, not a flag. bar_farther: the bar moved "
            "clearly farther than in the other judged reps of the set (two or more), compared by "
            "`bar_drift`. How many times farther changes between copies of a clip, so it is not "
            "given. Absent before 0.4.0."
        ),
    )
    no_lockout: list[TimeSpan] = Field(
        default=[],
        description=(
            "Attempts where the bar moved but the lifter never stood up with it. They are not in "
            "`reps`. Absent before 0.3.0."
        ),
    )


class BenchRep(_Model):
    n: int = Field(ge=1)
    start_s: float = Field(description="Last frame at lockout before the bar comes down.")
    bottom_s: float = Field(description="Lowest bar position; the wrist approximates the bar.")
    end_s: float = Field(description="Back at lockout.")
    descent_s: float = Field(description="Lockout to the start of the pause on the chest.")
    ascent_s: float = Field(description="End of the pause on the chest to lockout.")
    ascent_slowdown_pct: float = Field(
        description="How much slower this ascent is than the fastest ascent of the set."
    )
    bottom_pause_s: float = Field(
        description="Time the bar stays near its lowest point without a break (the pause)."
    )
    range_pct: float | None = Field(
        description=(
            "Bar travel as a percent of the set's median travel (reps that can be judged). "
            "Relative, because the camera angle changes the travel seen in the image. "
            "Null when no rep of the set can be judged, so there is no median."
        )
    )
    hip_rise: float = Field(
        description=(
            "How far the hips rose toward the shoulders' height during the rep, in torso "
            "lengths (shoulder to hip)."
        )
    )
    confidence: float = Field(ge=0, le=1)
    view_width_ratio: float | None = Field(description="See SquatRep.view_width_ratio.")
    flags: list[BenchFlag]
    # Exact bottom frame (bottom_s is rounded). Not part of the JSON.
    _frame: int | None = PrivateAttr(default=None)


class BenchSummary(_Model):
    reps: int
    low_confidence: int
    wrong_view: int


class BenchResult(_ResultBase):
    lift: Literal["bench"]
    view: Literal["diagonal"]
    side_used: Side
    video: VideoInfo
    rules: RulesInfo
    reps: list[BenchRep]
    summary: BenchSummary
    feedback: list[FeedbackItem] = Field(default=[], description="See SquatResult.feedback.")
    untracked: list[TimeSpan] = Field(
        default=[],
        description=(
            "Stretches of a second or more where the lifter was not seen (nobody detected, or "
            "someone else tracked instead). Reps in there may be missing."
        ),
    )


Result = SquatResult | DeadliftResult | BenchResult
AnalysisResult = Annotated[Result, Field(discriminator="lift")]
RESULT_ADAPTER: TypeAdapter[Result] = TypeAdapter(AnalysisResult)
