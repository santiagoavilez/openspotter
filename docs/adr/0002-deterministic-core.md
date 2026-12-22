# 0002. The core measures, the LLM only explains

Status: accepted

## Context

A multimodal LLM could watch the video and comment on it directly. Its numbers would change from
run to run, nobody could test them, and an eval against coaches would measure a moving target.

## Decision

The core is deterministic: on the same machine, the same video with the same rules always gives
the same JSON
(`openspotter.result.v1`). The LLM never computes a number; it only explains the ones in the JSON.
The core knows nothing about Claude: it takes a video and returns a JSON.

## Alternatives

- **LLM watches the video:** less code, but not reproducible and not testable.
- **LLM computes on top of the landmarks:** still not reproducible, and arithmetic is where LLMs
  fail.

## Consequences

- Every metric has a unit test, and rep counting can be scored against hand counts
  ([evals](../../evals/README.md)).
- Across machines the output is close but not identical: MediaPipe's landmarks change slightly
  with the CPU. On the sample deadlift, an Intel and an AMD machine agreed on the reps and the
  liftoffs but put lockouts up to 1.2 s apart: the highest bar frame followed a wrist landmark jump
  at the start of the lowering. Lockout is now taken from the torso reaching upright. Metrics have to be defined so that small landmark noise cannot move
  them far.
- The coach can only talk about what the core measures: a fault with no metric goes unnoticed.
- Changing a threshold changes the output, so thresholds live in versioned rules files
  ([0006](0006-draft-rules-reviewed-by-coaches.md)).
