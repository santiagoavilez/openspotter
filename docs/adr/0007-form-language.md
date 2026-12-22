# 0007. Talk about form, never safety or injuries

Status: accepted

## Context

Lifting feedback easily drifts into "this is dangerous" or "this will hurt your back". The tool
cannot know that, and saying it would be a medical claim.

## Decision

The coach talks about **form**, never "safe" or "dangerous". No diagnoses, no promises about
injuries. If the user mentions pain, it suggests seeing a qualified professional. The README
carries a "Not medical advice" section.

## Consequences

- Feedback describes what was measured ("the bar drifted 0.25 thigh lengths") rather than what it
  might cause.
- The skill's instructions enforce the wording, so it holds in any language the user writes in.
