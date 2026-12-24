"""Fault flags against human labels: per flag, hits, false positives and missed faults.

Usage: uv run python -m evals.faults VIDEO_DIR [LABELS_CSV] [REP_COUNTS_CSV]

LABELS_CSV (default evals/labels.csv) has one row per rep and coach: clip_id (the file name),
rep, coach_id, depth_ok, faults (`;`-separated), notes. REP_COUNTS_CSV (default
evals/rep_counts.csv) gives each clip's lift. Only the faults the lift measures are scored; any
other labelled fault stays a note. The videos stay in VIDEO_DIR (or folders below it) on your
machine.
"""

import csv
import sys
from collections import defaultdict
from collections.abc import Mapping
from pathlib import Path

from evals.rep_count import DEFAULT_LABELS as DEFAULT_REP_COUNTS
from evals.rep_count import find_clip, run_openspotter

DEFAULT_LABELS = Path(__file__).parent / "labels.csv"
FLAGS = {
    "squat": ("shallow_depth", "torso_lean"),
    "deadlift": ("hips_rise_first", "bar_drift"),
    "bench": ("short_range", "hips_off_bench"),
}
GATES = {"low_confidence", "wrong_view"}  # the rep was not judged


def score(labels: list[dict], lifts: dict[str, str], results: Mapping[str, dict | str]) -> str:
    """Markdown table per flag, the skipped clips and every disagreement."""
    by_clip: dict[str, list[dict]] = defaultdict(list)
    for row in labels:
        by_clip[row["clip_id"]].append(row)
    counts = {f: [0, 0, 0, 0] for lift in FLAGS.values() for f in lift}  # hit, fp, missed, unjudged
    skipped, errors = [], []
    for clip, rows in by_clip.items():
        if clip not in lifts:
            skipped.append(f"skipped {clip}: not in the rep counts CSV, lift unknown")
            continue
        result = results.get(clip, "not analyzed")
        if isinstance(result, str):
            skipped.append(f"skipped {clip}: {result}")
            continue
        reps = {r["n"]: r for r in result["reps"]}
        labelled = {int(r["rep"]) for r in rows}
        if set(reps) != labelled:
            skipped.append(
                f"skipped {clip}: {len(reps)} reps detected, {len(labelled)} labelled; "
                "reps not paired"
            )
            continue
        for row in rows:
            n = int(row["rep"])
            got = set(reps[n]["flags"])
            want = {f.strip() for f in row["faults"].split(";") if f.strip()}
            for flag in FLAGS[lifts[clip]]:
                c = counts[flag]
                if got & GATES:
                    c[3] += 1
                elif flag in got and flag in want:
                    c[0] += 1
                elif flag in got or flag in want:
                    kind = "false positive" if flag in got else "missed"
                    c[1 if flag in got else 2] += 1
                    errors.append(f"- {clip} rep {n} ({row['coach_id']}): {flag} {kind}")
    out = ["| flag | hits | false positives | missed | not judged |", "|---|---|---|---|---|"]
    out += [f"| {flag} | {' | '.join(map(str, c))} |" for flag, c in counts.items()]
    out += ["", *skipped, "", "Errors:" if errors else "Errors: none.", *errors]
    return "\n".join(out)


def main(argv: list[str]) -> None:
    if not 1 <= len(argv) <= 3:
        raise SystemExit(__doc__)
    video_dir = Path(argv[0])
    labels_csv = Path(argv[1]) if len(argv) > 1 else DEFAULT_LABELS
    counts_csv = Path(argv[2]) if len(argv) > 2 else DEFAULT_REP_COUNTS
    with labels_csv.open(newline="", encoding="utf-8") as f:
        labels = list(csv.DictReader(f))
    with counts_csv.open(newline="", encoding="utf-8") as f:
        lifts = {r["clip"]: r["lift"] for r in csv.DictReader(f)}
    results: dict[str, dict | str] = {}
    for clip in dict.fromkeys(r["clip_id"] for r in labels):
        if clip in lifts:
            print(f"analyzing {clip}...", file=sys.stderr)
            results[clip] = run_openspotter(find_clip(video_dir, clip), lifts[clip])
    print(score(labels, lifts, results))


if __name__ == "__main__":
    main(sys.argv[1:])
