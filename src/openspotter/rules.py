"""Load and validate `rules/*.yaml`."""

from pathlib import Path
from typing import Annotated, Literal

import yaml
from pydantic import BaseModel, ConfigDict, Field, TypeAdapter

from openspotter.models import BenchFault, DeadliftFault, DeadliftTip, SquatFault

# shortcut: resolves the repo checkout (src layout, editable install); move rules into the
# package as data files before publishing to PyPI (roadmap M5).
DEFAULT_RULES_DIR = Path(__file__).resolve().parents[2] / "rules"


class _Model(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True, allow_inf_nan=False)


class ConfidenceRules(_Model):
    min: float = Field(ge=0, le=1)


DEFAULT_MAX_WIDTH_RATIO = 0.3


class ViewRules(_Model):
    max_width_ratio: float = Field(gt=0)
    # A lift filmed at an angle also rejects views narrower than this, such as a side view.
    min_width_ratio: float = Field(default=0.0, ge=0)


class BaseRules(_Model):
    """Fields every lift shares: provenance and when a rep cannot be judged."""

    version: str
    status: Literal["draft", "reviewed"]
    school: str
    reviewed_by: list[str] = []
    confidence: ConfidenceRules
    # Default for rules files written before the view check existed; keep it equal to the
    # max_width_ratio in rules/*.yaml.
    view: ViewRules = ViewRules(max_width_ratio=DEFAULT_MAX_WIDTH_RATIO)


class DepthRules(_Model):
    min_margin: float


class TorsoRules(_Model):
    max_bottom_deg: float = Field(gt=0, lt=90)


class SquatRules(BaseRules):
    lift: Literal["squat"]
    depth: DepthRules
    torso: TorsoRules
    cues: dict[SquatFault, str] = {}  # optional: rules files written before 0.2.0 have none


class HipsRules(_Model):
    max_torso_increase_deg: float = Field(gt=0)


class BarTipRules(_Model):
    min_ratio: float = Field(gt=1)
    min_difference: float = Field(ge=0)


class BarRules(_Model):
    max_drift: float = Field(gt=0)
    tip: BarTipRules | None = None  # rules files written before 0.3.0 give no tip


class DeadliftRules(BaseRules):
    lift: Literal["deadlift"]
    hips: HipsRules
    bar: BarRules
    cues: dict[DeadliftFault | DeadliftTip, str] = {}  # see SquatRules.cues


class RangeRules(_Model):
    min_pct: float = Field(gt=0, lt=100)


class BenchHipsRules(_Model):
    max_rise: float = Field(gt=0)


class BenchRules(BaseRules):
    lift: Literal["bench"]
    range: RangeRules
    hips: BenchHipsRules
    cues: dict[BenchFault, str] = {}  # see SquatRules.cues


AnyRules = SquatRules | DeadliftRules | BenchRules
Rules = Annotated[AnyRules, Field(discriminator="lift")]
_ADAPTER: TypeAdapter[AnyRules] = TypeAdapter(Rules)


def load_rules(path: Path) -> AnyRules:
    """Raises OSError, UnicodeError, yaml.YAMLError or pydantic.ValidationError."""
    with path.open(encoding="utf-8") as f:
        return _ADAPTER.validate_python(yaml.safe_load(f))


def default_rules_path(lift: str) -> Path:
    return DEFAULT_RULES_DIR / f"{lift}.yaml"
