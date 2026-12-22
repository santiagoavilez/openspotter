"""Load and validate `rules/*.yaml`."""

from pathlib import Path
from typing import Literal

import yaml
from pydantic import BaseModel, ConfigDict, Field, TypeAdapter

# shortcut: resolves the repo checkout (src layout, editable install); move rules into the
# package as data files before publishing to PyPI (roadmap M5).
DEFAULT_RULES_DIR = Path(__file__).resolve().parents[2] / "rules"


class _Model(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class ConfidenceRules(_Model):
    min: float = Field(ge=0, le=1)


class ViewRules(_Model):
    max_width_ratio: float = Field(gt=0)


class BaseRules(_Model):
    """Fields every lift shares: provenance and when a rep cannot be judged."""

    version: str
    status: Literal["draft", "reviewed"]
    school: str
    reviewed_by: list[str] = []
    confidence: ConfidenceRules
    view: ViewRules


class DepthRules(_Model):
    min_margin: float


class TorsoRules(_Model):
    max_bottom_deg: float = Field(gt=0, lt=90)


class SquatRules(BaseRules):
    lift: Literal["squat"]
    depth: DepthRules
    torso: TorsoRules


Rules = SquatRules
_ADAPTER: TypeAdapter[Rules] = TypeAdapter(Rules)


def load_rules(path: Path) -> Rules:
    """Raises OSError, yaml.YAMLError or pydantic.ValidationError on bad input."""
    with path.open(encoding="utf-8") as f:
        return _ADAPTER.validate_python(yaml.safe_load(f))


def default_rules_path(lift: str) -> Path:
    return DEFAULT_RULES_DIR / f"{lift}.yaml"
