import json
import tomllib
from pathlib import Path

import openspotter

ROOT = Path(__file__).resolve().parents[1]


def test_package_plugin_and_lockfile_versions_match() -> None:
    # Claude Code keeps users on a plugin version until plugin.json changes: all move together.
    pyproject = tomllib.loads((ROOT / "pyproject.toml").read_text(encoding="utf-8"))
    plugin = json.loads((ROOT / ".claude-plugin" / "plugin.json").read_text(encoding="utf-8"))
    lock = tomllib.loads((ROOT / "uv.lock").read_text(encoding="utf-8"))
    locked = next(p["version"] for p in lock["package"] if p["name"] == "openspotter")
    version = pyproject["project"]["version"]
    assert (plugin["version"], openspotter.__version__, locked) == (version, version, version)
