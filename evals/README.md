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

See `labels.example.csv`.

## Consent rule

**Videos of other people are never committed.** Any clip used for evals needs the consent of
the person who appears in it.

## Plan

Several coaches label the same clips independently. We measure inter-coach agreement first, then
precision and recall per fault for openspotter, and compare against Claude Code alone (without
the plugin) as a baseline.
