// The parts of a rep and the curve they color. No React here.
import type { Rep } from "./calls";
import { type Point, type PoseTrack, videoTime } from "./track";

export type PhaseKind = "up" | "hold" | "down";

/** A part of a rep: where it is in the result's seconds, and how long the core says it took. */
export interface Phase {
  kind: PhaseKind;
  start_s: number;
  end_s: number;
  seconds: number;
}

/** In the order they happen, the same ones for every rep of a set. */
export function phases(rep: Rep): Phase[] {
  const { start_s, end_s } = rep;
  if ("bottom_pause_s" in rep) {
    const [down, up] = [start_s + rep.descent_s, end_s - rep.ascent_s];
    return [
      { kind: "down", start_s, end_s: down, seconds: rep.descent_s },
      { kind: "hold", start_s: down, end_s: up, seconds: rep.bottom_pause_s },
      { kind: "up", start_s: up, end_s, seconds: rep.ascent_s },
    ];
  }
  if ("bottom_s" in rep)
    return [
      { kind: "down", start_s, end_s: rep.bottom_s, seconds: rep.descent_s },
      { kind: "up", start_s: rep.bottom_s, end_s, seconds: rep.ascent_s },
    ];
  const { lockout_s, lower_s, lockout_hold_s } = rep;
  const hold = lockout_hold_s ?? 0;
  const leaves = lockout_s + hold;
  return [
    { kind: "up", start_s, end_s: lockout_s, seconds: rep.pull_s },
    { kind: "hold", start_s: lockout_s, end_s: leaves, seconds: hold },
    { kind: "down", start_s: leaves, end_s, seconds: lower_s - hold },
  ];
}

/** The curve between two frames as [second of the video, distance from rest], cut where the lifter was
 * not seen: there the core fills in the distance. */
export function curve(track: PoseTrack, from: number, to: number): Point[][] {
  const pieces: Point[][] = [[]];
  for (let frame = from; frame <= to; frame++) {
    const distance = track.movement[frame];
    if (!track.lines[frame] || distance === undefined) pieces.push([]);
    else pieces.at(-1)?.push([track.times[frame] ?? 0, distance]);
  }
  return pieces.filter((piece) => piece.length > 1);
}

/** Where a rep is in the video. */
export const spanOf = (track: PoseTrack, { start_s, end_s }: { start_s: number; end_s: number }) =>
  [videoTime(track, start_s), videoTime(track, end_s)] as const;
