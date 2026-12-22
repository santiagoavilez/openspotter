# 0006. Thresholds are draft rules that coaches review

Status: accepted

## Context

What counts as deep enough or as the hips rising first depends on the coach and the school, and
the first thresholds were picked by a developer, not a coach.

## Decision

Thresholds live in `rules/<lift>.yaml`, separate from the code, with a version, a `status`
(`draft` until reviewed) and a `reviewed_by` list. Coaches change them by pull request. While a
rule set is a draft, the coach tells the user.

## Alternatives

- **Hardcode the thresholds:** simpler, but every change is a code change and nobody can see what
  was reviewed.

## Consequences

- Users can run their own rules with `--rules`.
- Every result names the rules version it used, so two results can be compared.
- Until coaches review them, the verdicts are a developer's best guess, and the output says so.
