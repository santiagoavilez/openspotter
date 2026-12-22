# 0002. The core measures, the LLM only explains

Status: accepted

## Context

A multimodal LLM could watch the video and comment on it directly. Its numbers would change from
run to run, nobody could test them, and an eval against coaches would measure a moving target.

## Decision

The core is deterministic: the same video with the same rules always gives the same JSON
(`openspotter.result.v1`). The LLM never computes a number; it only explains the ones in the JSON.
The core knows nothing about Claude: it takes a video and returns a JSON.

## Alternatives

- **LLM watches the video:** less code, but not reproducible and not testable.
- **LLM computes on top of the landmarks:** still not reproducible, and arithmetic is where LLMs
  fail.

## Consequences

- Every metric has a unit test, and rep counting can be scored against hand counts
  ([evals](../../evals/README.md)).
- The coach can only talk about what the core measures: a fault with no metric goes unnoticed.
- Changing a threshold changes the output, so thresholds live in versioned rules files
  ([0006](0006-draft-rules-reviewed-by-coaches.md)).
