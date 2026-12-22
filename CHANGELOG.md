# Changelog

## 0.1.0 - 2026-12-22

First release.

### Added

- Claude Code plugin and marketplace: `/openspotter:check` analyzes a video and explains the
  result rep by rep.
- Side-view back squat: depth, knee and torso angles, tempo and an ascent slowdown proxy.
- Side-view conventional deadlift: torso angle at liftoff, hips rising before the bar, bar drift
  (the wrist stands in for the bar) and tempo.
- `wrong_view` and `low_confidence` flags: those reps get no form verdict.
- `--keyframes` (one annotated JPG per rep) and `--overlay` (the whole video with the skeleton,
  tracked path and rep count).
- `openspotter.result.v1` JSON Schema (`openspotter schema`).
- Optional openGym exporter (`exporters/opengym.py`) that adds the form summary as a note on a
  logged session.
- Rep counting eval against hand counts (`evals/rep_count.py`): 4 of 5 real clips.
- ADRs for the product decisions (`docs/adr/`).

### Known limits

- Rules are drafts, not reviewed by coaches yet.
- No centimeters or m/s: everything is in thigh lengths.
- A rear-view squat clip misses one of its 4 reps; no side-view squat clip is in the eval yet.
- A camera that drifts steadily faster than about 0.02 thigh lengths/s still loses reps.
