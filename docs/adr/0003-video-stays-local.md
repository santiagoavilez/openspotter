# 0003. The video never leaves the user's machine

Status: accepted

## Context

Gym videos show people's faces and bodies, often other people in the background too.

## Decision

Pose detection runs locally with MediaPipe. Nothing is uploaded and no external service is
called; the only download is the pose model, checked against a pinned SHA-256. Videos are never
committed, and eval clips of other people need their consent.

MediaPipe stays on 0.10.33: from 0.10.35 on it sends usage metrics to Google (not the video), with no
way to turn them off. A test checks the installed library. In the browser, the page's content security
policy blocks them.

## Alternatives

- **Cloud processing:** faster and works on any device, but it means storing other people's videos.

## Consequences

- Analysis runs on the user's CPU: a 4K deadlift takes about 45 s, more with `--overlay`.
- openspotter 0.2.0 and earlier shipped MediaPipe 1.5.0, so they did send those metrics.
- Newer MediaPipe releases, and Linux or Windows on ARM, are out of reach until the metrics can be
  turned off or MediaPipe is built from source.
- The first run needs the network once, to fetch the model.
- The annotated keyframes are still seen by Claude ([0001](0001-claude-code-plugin.md)); the
  README says so.
