// The part of the clip to analyze, in seconds of the video. No React here.
import type { TimeSpan } from "../types/result";

/** Shorter than any rep, and enough to leave both ends of the bar within reach of a finger. */
const SHORTEST_S = 1;

export const withStart = ({ end_s }: TimeSpan, to: number): TimeSpan => ({
  start_s: Math.max(Math.min(to, end_s - SHORTEST_S), 0),
  end_s,
});

/** `to` comes from the bar, which ends with the video. */
export const withEnd = ({ start_s }: TimeSpan, to: number): TimeSpan => ({
  start_s,
  end_s: Math.max(to, start_s + SHORTEST_S),
});
