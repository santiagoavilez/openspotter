# 0005. Measure in thigh lengths, not centimeters

Status: accepted

## Context

A phone video has no real-world scale: the same squat is 300 or 900 pixels deep depending on the
distance to the camera.

## Decision

Distances are normalized by the lifter's thigh length (median hip-knee distance over the video).
There are no centimeters and no m/s. MediaPipe has no bar landmark, so the wrist stands in for the
bar in the deadlift.

## Alternatives

- **Detect the plate** (45 cm) for a real scale: planned (roadmap M1), but it needs an object
  detector.
- **Ask the user for their height:** one more input, and still wrong when the camera is not
  perpendicular.

## Consequences

- Depth, bar drift and travel thresholds are ratios, comparable across videos and lifters.
- Bar path and bar speed are approximate: they follow the hand, not the bar.
