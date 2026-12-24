"""Rep counting accuracy: openspotter's count against a human count, one row per clip.

Usage: uv run python -m evals.rep_count VIDEO_DIR [LABELS_CSV]

Clips are looked up in VIDEO_DIR and every folder below it.

LABELS_CSV (default evals/rep_counts.csv) has the columns clip, lift, true_reps. The videos stay
in VIDEO_DIR on your machine; only the labels and the printed table are meant to be shared.
"""

import csv
import json
import shutil
import subprocess
import sys
from pathlib import Path

DEFAULT_LABELS = Path(__file__).parent / "rep_counts.csv"


def find_clip(video_dir: Path, clip: str) -> Path:
    """The clip in VIDEO_DIR or any folder below it (videos/deadlift/, videos/squat/...)."""
    direct = video_dir / clip
    if direct.is_file():
        return direct
    found = sorted(video_dir.rglob(clip))
    if len(found) > 1:
        raise SystemExit(f"{clip} is in more than one folder: {', '.join(map(str, found))}")
    return found[0] if found else direct  # a missing clip fails in the CLI with its own error


VIEWS = {"bench": "diagonal"}  # every other lift is filmed from the side


def run_openspotter(video: Path, lift: str) -> dict | str:
    """The result JSON, or the CLI's error line when the analysis failed."""
    exe = shutil.which("openspotter")
    if exe is None:
        raise SystemExit("openspotter not found: run this with `uv run`")
    proc = subprocess.run(
        [exe, "analyze", str(video), "--lift", lift, "--view", VIEWS.get(lift, "side")],
        capture_output=True,
        text=True,
        encoding="utf-8",
    )
    if proc.returncode != 0:
        lines = proc.stderr.strip().splitlines()
        return f"exit {proc.returncode}: {lines[-1] if lines else 'no output'}"
    return json.loads(proc.stdout)


def table(rows: list[dict], results: list[dict | str]) -> str:
    """Markdown table plus the 'X of Y' line. A failed analysis counts as a miss."""
    out = [
        "| clip | lift | true reps | detected | wrong_view | match |",
        "|---|---|---|---|---|---|",
    ]
    hits = 0
    for row, result in zip(rows, results, strict=True):
        if isinstance(result, str):
            detected, wrong_view, match = result, "-", "no"
        else:
            detected = result["summary"]["reps"]
            wrong_view = result["summary"]["wrong_view"]
            ok = detected == int(row["true_reps"])
            hits += ok
            match = "yes" if ok else "no"
        out.append(
            f"| {row['clip']} | {row['lift']} | {row['true_reps']} | {detected} "
            f"| {wrong_view} | {match} |"
        )
    out.append("")
    out.append(f"Exact rep count: {hits} of {len(rows)} clips.")
    return "\n".join(out)


def main(argv: list[str]) -> None:
    if len(argv) not in (1, 2):
        raise SystemExit(__doc__)
    video_dir = Path(argv[0])
    labels = Path(argv[1]) if len(argv) == 2 else DEFAULT_LABELS
    with labels.open(newline="", encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    results = []
    for row in rows:
        print(f"analyzing {row['clip']}...", file=sys.stderr)
        results.append(run_openspotter(find_clip(video_dir, row["clip"]), row["lift"]))
    print(table(rows, results))


if __name__ == "__main__":
    main(sys.argv[1:])
