# 0004. No verdict on a rep the tool cannot see well

Status: accepted

## Context

Pose landmarks fail in predictable ways: a plate hides the shin, a camera at an angle squashes
the torso, a dark frame loses the hip. A verdict computed from bad landmarks looks just as
confident as a good one.

## Decision

Every rep carries its `confidence`. A rep flagged `low_confidence` (landmarks unreliable) or
`wrong_view` (filmed from behind, in front or at an angle) gets no form verdict, and a metric that
cannot be measured is `null`, never estimated. The coach says so and asks to re-record following
the protocol.

## Alternatives

- **Always give a verdict:** more output, but some of it wrong, and wrong advice on form costs
  more than none.

## Consequences

- Angled videos, which are most real gym videos, still get a rep count and tempo but no form
  verdict.
- The `wrong_view` limit (0.3) is a draft measured on few clips.
