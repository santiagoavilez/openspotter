# 0009. The core picks the main fix: the flag on most reps

Status: accepted

## Context

The flags sit on each rep. The text report, the openGym set note and the skill each need one
main fix to lead with. If each picked its own, they could disagree, and an LLM picking it would
break ADR 0002 (the LLM explains, it does not decide).

## Decision

The result carries `feedback`: one item per flag that fired, with the reps it fired on, the worst
value among them, the limit and one cue from the rules file. The core orders it with code, and
the first item is the main fix:

1. The flag on the most reps first.
2. On a tie, the lift's fixed order: squat `shallow_depth`, `torso_lean`; deadlift
   `hips_rise_first`, `bar_drift`; bench `short_range`, `hips_off_bench`.

"Worst" follows each flag's direction: the lowest `depth_margin` for `shallow_depth` and the lowest
`range_pct` for `short_range`, the highest value for the others. Cues live in `rules/<lift>.yaml` under an optional `cues` key, one per flag,
so coaches review them by pull request like the thresholds (ADR 0006). They talk about form only
(ADR 0007).

## Consequences

- One source for the report, the exporter and the skill: they read `feedback[0]`.
- A fault on one rep that crossed its limit by far ranks below a fault on two reps that barely
  crossed it. Ranking by how far each value is past its limit was rejected: it compares degrees
  with thigh lengths.
- Cues are English only for now. Spanish is a planned follow-up.
- Rules files without `cues` still load; their feedback has `cue: null`.
