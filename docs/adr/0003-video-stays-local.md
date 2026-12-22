# 0003. The video never leaves the user's machine

Status: accepted

## Context

Gym videos show people's faces and bodies, often other people in the background too.

## Decision

Pose detection runs locally with MediaPipe. Nothing is uploaded and no external service is
called; the only download is the pose model, checked against a pinned SHA-256. Videos are never
committed, and eval clips of other people need their consent.

## Alternatives

- **Cloud processing:** faster and works on any device, but it means storing other people's videos.

## Consequences

- Analysis runs on the user's CPU: a 4K deadlift takes about 45 s, more with `--overlay`.
- The first run needs the network once, to fetch the model.
- The annotated keyframes are still seen by Claude ([0001](0001-claude-code-plugin.md)); the
  README says so.
