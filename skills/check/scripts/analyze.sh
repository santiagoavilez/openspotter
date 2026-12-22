#!/usr/bin/env bash
# Runs the openspotter CLI from the plugin root, wherever the plugin lives (checkout or cache).
# The video path stays relative to the caller's working directory.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
exec uv run --quiet --project "$ROOT" openspotter analyze "$@"
