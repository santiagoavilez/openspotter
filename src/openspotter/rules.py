"""Load and validate `rules/*.yaml`."""

from pathlib import Path
from typing import Literal

import yaml
from pydantic import BaseModel, ConfigDict, Field

# shortcut: resolves the repo checkout (src layout, editable install); move rules into the
# package as data files before publishing to PyPI (roadmap M5).
DEFAULT_RULES_DIR = Path(__file__).resolve().parents[2] / "rules"


class _Model(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class DepthRules(_Model):
    min_margin: float


class TorsoRules(_Model):
    max_bottom_deg: float = Field(gt=0, lt=90)


class ConfidenceRules(_Model):
    min: float = Field(ge=0, le=1)


class ViewRules(_Model):
    max_width_ratio: float = Field(gt=0)


class Rules(_Model):
    lift: Literal["squat"]
    version: str
    status: Literal["draft", "reviewed"]
    school: str
    reviewed_by: list[str] = []
    depth: DepthRules
    torso: TorsoRules
    confidence: ConfidenceRules
    view: ViewRules


def load_rules(path: Path) -> Rules:
    """Raises OSError, yaml.YAMLError or pydantic.ValidationError on bad input."""
    with path.open(encoding="utf-8") as f:
        return Rules.model_validate(yaml.safe_load(f))


def default_rules_path(lift: str) -> Path:
    return DEFAULT_RULES_DIR / f"{lift}.yaml"
