// The ghost: the clean rep the core chose, drawn over the ones with faults. No React here.
import type { ResultV1 } from "../types/result";
import type { Analysis } from "./analyze";
import { callFor, type Rep } from "./calls";
import { frameAt, frameOf, type Point } from "./track";

const hasFault = (rep: Rep) => callFor(rep).light === "fault";

/** What the reps with faults can be compared with. */
export type Ghost = { kind: "rep"; rep: Rep } | { kind: "no-clean-rep" } | { kind: "no-faults" };

export function ghostOf({ reps, reference_rep }: ResultV1): Ghost {
  const all: Rep[] = reps;
  if (!all.some(hasFault)) return { kind: "no-faults" };
  const rep = all.find(({ n }) => n === reference_rep);
  return rep ? { kind: "rep", rep } : { kind: "no-clean-rep" };
}

/** The moments that divide a rep, the same number for every rep of a lift. The bench has two at the chest:
 * how long the bar pauses there changes from rep to rep. */
function moments(rep: Rep): number[] {
  if ("bottom_pause_s" in rep)
    return [rep.start_s, rep.start_s + rep.descent_s, rep.end_s - rep.ascent_s, rep.end_s];
  return [rep.start_s, "bottom_s" in rep ? rep.bottom_s : rep.lockout_s, rep.end_s];
}

/** Where a frame falls in `from`, carried over to the same place in `to`. */
function carry(frame: number, from: number[], to: number[]): number {
  const next = Math.max(
    from.findIndex((mark) => frame <= mark),
    1,
  );
  const [a = 0, b = 0] = from.slice(next - 1);
  const [c = 0, d = 0] = to.slice(next - 1);
  return Math.round(b > a ? c + ((frame - a) / (b - a)) * (d - c) : d);
}

const middle = (values: number[]) =>
  values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;

/** Where the joint that rests on something is during a rep: the ankle, or in the bench the shoulder, as the
 * hip may rise. Its middle position, because plates hide the ankle and it jumps on some frames. */
function restingPoint({ result, track }: Analysis, marks: number[]): Point {
  const fromTheEnd = result.lift === "bench" ? -2 : -1;
  const seen = track.lines.slice(marks[0], (marks.at(-1) ?? 0) + 1).flatMap((line) => {
    const point = line?.at(fromTheEnd);
    return point ? [point] : [];
  });
  return [middle(seen.map(([x]) => x)), middle(seen.map(([, y]) => y))];
}

/** The clean rep's line at the same point of the lift, or null outside the reps with faults. It is moved
 * as a whole, once per rep: following the lifter frame by frame would hide the fault. */
export function ghostAt(analysis: Analysis, time: number): Point[] | null {
  const { result, track } = analysis;
  const ghost = ghostOf(result);
  if (ghost.kind !== "rep") return null;
  const frame = frameAt(track, time);
  const marksOf = (rep: Rep) => moments(rep).map((seconds) => frameOf(track, seconds));
  const reps: Rep[] = result.reps;
  const own = reps
    .filter(hasFault)
    .map(marksOf)
    .findLast(([start = 0, ...rest]) => start <= frame && frame <= (rest.at(-1) ?? 0));
  if (!own || !track.lines[frame]) return null; // never alone: the lifter was not seen there
  const clean = marksOf(ghost.rep);
  const line = track.lines[carry(frame, own, clean)];
  if (!line) return null;
  const here = restingPoint(analysis, own);
  const there = restingPoint(analysis, clean);
  return line.map(([x, y]) => [x + here[0] - there[0], y + here[1] - there[1]]);
}
