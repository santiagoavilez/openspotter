# 0001. Ship as a Claude Code plugin

Status: accepted

## Context

openspotter needs two things: something that measures a lift, and something that explains the
measurements like a coach would. A web or mobile app would need hosting, accounts and its own
explanation layer.

## Decision

The repository is a Claude Code plugin and its own marketplace. A Python core with a CLI does the
measuring; the `/openspotter:check` skill runs it and Claude explains the result. Install it, and
Claude Code becomes the coach.

## Alternatives

- **Web app:** easier for non-developers, but it needs hosting, and hosting means uploading videos
  (see [0003](0003-video-stays-local.md)).
- **Mobile app:** films and analyzes in one place, but it is a much larger build for one person.

## Consequences

- The audience is people who already use Claude Code, plus `uv` to run the core.
- The CLI works without Claude, so other front ends can reuse the core later.
- The keyframes the skill opens are seen by Claude like any image shared in a chat.
