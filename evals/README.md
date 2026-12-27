# Evals

Goal: measure how well openspotter agrees with real coaches (roadmap M3).

## Format

- `keypoints/<clip_id>.json`: pose landmarks extracted locally. **Not videos.**
- `labels.csv`, one row per rep and coach:

  | column | meaning |
  |---|---|
  | `clip_id` | clip identifier |
  | `rep` | rep number, starting at 1 |
  | `coach_id` | anonymous coach identifier |
  | `depth_ok` | `true` / `false` |
  | `faults` | `;`-separated fault codes, empty if none |
  | `notes` | free text |
  | `time_s` | optional: when the coach marked the rep, in seconds |

See `labels.example.csv`. `depth_ok` is only for squats; leave it empty for other lifts.

### Labeling with buttons

[`web/`](../web/README.md) is a page that plays the clips and writes these files, so a coach does
not touch a CSV. Send the coach the clips (same file names, with the consent of who appears in
them) and a code such as `coach-a`. They send back two files, which work as they are:

```bash
uv run python -m evals.faults path/to/videos labels-coach-a.csv rep_counts-coach-a.csv
```

It also offers `knees_in` for squats, which openspotter does not measure yet: the script ignores
it, and it stays in the CSV for when it does.

## Rep counting

`rep_counts.csv` holds one row per clip: `clip` (file name), `lift` and `true_reps` counted by
hand. Count only reps that start inside the clip: openspotter waits to see the lifter at rest
before counting, so a rep already under way in the first frame is left out by design. Then:

```bash
uv run python -m evals.rep_count path/to/videos
```

Clips are found in that folder or any folder below it, so `videos/squat/`, `videos/deadlift/`
and so on work in one run. A file name found in two folders is an error: rename one.

It prints one table row per clip (true reps, detected reps, reps flagged `wrong_view`) and
`Exact rep count: X of Y clips.` Angled videos are counted too, but their form is not judged.

## Fault flags

`labels.csv` uses the format above, with `clip_id` set to the file name listed in
`rep_counts.csv` (which gives the lift). Write the labels before looking at openspotter's output.
Then:

```bash
uv run python -m evals.faults path/to/videos
```

It prints, per flag, hits, false positives, missed faults and reps not judged (`low_confidence`
or `wrong_view`: neither a hit nor an error), then one line per disagreement. A clip whose
detected reps do not match the labelled reps is skipped with a warning: its reps are not paired.
Only the flags each lift measures are scored (squat: `shallow_depth`, `torso_lean`; deadlift:
`hips_rise_first`, `bar_drift`; bench: `short_range`, `hips_off_bench`); label a shallow squat in `faults`, not only in `depth_ok`. Any
other fault (a rounded back, for example) goes in `notes`: openspotter does not measure it.

The current labels are by the author, who is also the lifter and made the faults on purpose.
They show whether the flags fire on clear faults; they are **not an independent validation**,
and deliberate faults are larger than everyday ones. The rules stay `status: draft` with an
empty `reviewed_by`.

## Consent rule

**Videos of other people are never committed.** Any clip used for evals needs the consent of
the person who appears in it.

## Plan

Several coaches label the same clips independently. We measure inter-coach agreement first, then
precision and recall per fault for openspotter, and compare against Claude Code alone (without
the plugin) as a baseline.
