// What a coach writes down, and the CSV files evals/faults.py reads. No React here.
import { COPY } from "./copy";
import type { ResultV1 } from "./types/result";

export type Lift = ResultV1["lift"];
/** The tool could not judge the rep. Not a fault, and not for coaches. */
export type GateFlag = "low_confidence" | "wrong_view";
type CoreFault<L extends Lift> = Exclude<
  Extract<ResultV1, { lift: L }>["reps"][number]["flags"][number],
  GateFlag
>;
export type MeasuredFault = { [L in Lift]: CoreFault<L> }[Lift];
/** Faults the core does not measure yet. evals/faults.py keeps them in the CSV and ignores them. */
interface ExtraFault {
  squat: "knees_in";
  deadlift: never;
  bench: never;
}
export type Fault = { [L in Lift]: CoreFault<L> | ExtraFault[L] }[Lift];

export interface FaultCopy {
  name: string;
  hint: string;
}

/** A fault added to the core without its button in copy.ts is a type error. */
export type FaultCopies = { [L in Lift]: Record<CoreFault<L> | ExtraFault[L], FaultCopy> };

export const LIFTS = Object.keys(COPY.en.faults) as Lift[];

export function faultsFor(lift: Lift): Fault[] {
  return Object.keys(COPY.en.faults[lift]) as Fault[];
}

/** The ones the core can flag today. */
export const measuredFaults = (lift: Lift) =>
  faultsFor(lift).filter((fault) => fault !== "knees_in");

export interface Rep {
  /** Where the coach marked it, in seconds. Reps are numbered by this time. */
  time: number;
  faults: Fault[];
  notes: string;
}

export interface ClipLabels {
  lift: Lift | null;
  reps: Rep[];
  done: boolean;
}

export const EMPTY: ClipLabels = { lift: null, reps: [], done: false };

const SAME_REP_S = 0.3; // no real rep is this short: a second press is a slip

/** Index of the rep marked at `time`, or -1. */
export function repAt(clip: ClipLabels, time: number): number {
  return clip.reps.findIndex((r) => Math.abs(r.time - time) < SAME_REP_S);
}

export function addRep(clip: ClipLabels, time: number): ClipLabels {
  if (repAt(clip, time) >= 0) return clip;
  const reps = [...clip.reps, { time, faults: [], notes: "" }].sort((a, b) => a.time - b.time);
  return { ...clip, reps };
}

export function updateRep(clip: ClipLabels, index: number, change: Partial<Rep>): ClipLabels {
  return { ...clip, reps: clip.reps.map((r, i) => (i === index ? { ...r, ...change } : r)) };
}

export function removeRep(clip: ClipLabels, index: number): ClipLabels {
  const reps = clip.reps.filter((_, i) => i !== index);
  return { ...clip, reps, done: clip.done && reps.length > 0 };
}

export function toggleFault(clip: ClipLabels, index: number, fault: Fault): ClipLabels {
  const faults = clip.reps[index]?.faults ?? [];
  return updateRep(clip, index, {
    faults: faults.includes(fault) ? faults.filter((f) => f !== fault) : [...faults, fault],
  });
}

/** Faults of the previous lift do not exist in the new one, so they go. */
export function setLift(clip: ClipLabels, lift: Lift): ClipLabels {
  const valid = new Set(faultsFor(lift));
  const reps = clip.reps.map((r) => ({ ...r, faults: r.faults.filter((f) => valid.has(f)) }));
  return { ...clip, lift, reps };
}

type ByClip = Record<string, ClipLabels>;

const cell = (value: string) =>
  /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
const csv = (rows: string[][]) => rows.map((row) => `${row.map(cell).join(",")}\n`).join("");

function finished(clips: ByClip): [string, Lift, Rep[]][] {
  return Object.entries(clips)
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .flatMap(([name, c]) =>
      c.done && c.lift ? [[name, c.lift, c.reps] as [string, Lift, Rep[]]] : [],
    );
}

/** evals/labels.csv. Only finished clips: a half-labelled one would not match the detected reps. */
export function labelsCsv(clips: ByClip, coachId: string): string {
  const rows = finished(clips).flatMap(([name, lift, reps]) =>
    reps.map((rep, i) => [
      name,
      String(i + 1),
      coachId,
      lift === "squat" ? String(!rep.faults.includes("shallow_depth")) : "",
      rep.faults.join(";"),
      rep.notes.trim(),
      rep.time.toFixed(2),
    ]),
  );
  return csv([["clip_id", "rep", "coach_id", "depth_ok", "faults", "notes", "time_s"], ...rows]);
}

/** evals/rep_counts.csv: gives each clip's lift and the reps counted by hand. */
export function repCountsCsv(clips: ByClip): string {
  const rows = finished(clips).map(([name, lift, reps]) => [name, lift, String(reps.length)]);
  return csv([["clip", "lift", "true_reps"], ...rows]);
}
