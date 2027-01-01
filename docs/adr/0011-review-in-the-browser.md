# 0011. The review page analyzes in the browser

Status: accepted

## Context

People film their sets with a phone and want the result there. The core needs a computer with
Python, and sending the clip to one would mean a server, which ADR 0003 turned down.

## Decision

`web/review/` analyzes the clip in the phone's browser. MediaPipe's web version finds the pose and the
core's own Python turns it into a result, running on Pyodide: the rules and the numbers have one
implementation. The page draws a `result.v1`, so it does not depend on where it was computed.

## Alternatives

- **The core rewritten in TypeScript:** a lighter page, but two implementations of every number
  (ADR 0002).
- **A server on the user's own computer** (`docker compose`): faster, but it needs the computer on and
  on the same network. Planned as a second way to run it.
- **Every second frame, to halve the wait:** on 16 real clips, three changed their number of reps (one of
  them to the right one), and a deadlift rep got a bar drift fault it did not have (0.21 to 0.28, with the
  limit at 0.25). It may not be the fewer frames: see the last consequence.

## Consequences

- It is slow: about 4 to 7 times the length of a 4K clip on the phone tried.
- The first visit downloads about 40 MB.
- The browser shrinks big clips to 960 px, and reads frames with another runtime, so landmarks differ
  slightly from the command line's. A rep close to a limit can change sides: `depth_at_limit` says so.
- MediaPipe's web version sends usage metrics to Google. The page's content security policy blocks them.
- The pose model follows the lifter from frame to frame, so where it starts changes what it sees after.
  The same clip without its first 0.4 s went from 7 reps to 5. Cutting the end changes nothing before it.
