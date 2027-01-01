// What the review says about a result: which light each rep gets and what goes first. No React here.
import type { Light } from "../components/RepLight";
import type { Copy } from "../copy";
import type { Fault, FaultCopy, GateFlag, Lift, MeasuredFault } from "../labels";
import type { FeedbackItem, ResultV1 } from "../types/result";
import type { Analysis } from "./analyze";

export type Rep = ResultV1["reps"][number];

export interface Call {
  light: Light;
  /** Why the rep cannot be judged. Empty when it can. */
  gates: GateFlag[];
  faults: MeasuredFault[];
}

const isGate = (flag: MeasuredFault | GateFlag): flag is GateFlag =>
  flag === "low_confidence" || flag === "wrong_view";

/** The depth is too close to its limit for a firm call, whichever side it landed on. */
export const depthAtLimit = (rep: Rep) => "depth_at_limit" in rep && rep.depth_at_limit === true;

/** Whether the rep's fault could be on the other side of its limit. */
export const isDoubtful = (rep: Rep, fault: MeasuredFault) =>
  fault === "shallow_depth" && depthAtLimit(rep);

export function callFor(rep: Rep): Call {
  const flags: (MeasuredFault | GateFlag)[] = rep.flags;
  const gates = flags.filter(isGate);
  const faults = flags.filter((flag): flag is MeasuredFault => !isGate(flag));
  if (gates.length > 0) return { light: "unjudged", gates, faults };
  if (faults.some((fault) => !isDoubtful(rep, fault))) return { light: "fault", gates, faults };
  return { light: depthAtLimit(rep) ? "limit" : "clean", gates, faults };
}

/** The moment worth looking at: the bottom, or in a deadlift the lockout, unless its fault is in the
 * first pull off the floor. In the result's seconds. */
export function keyMoment(rep: Rep): number {
  if ("bottom_s" in rep) return rep.bottom_s;
  return rep.flags.includes("hips_rise_first") ? rep.start_s : rep.lockout_s;
}

export type Headline =
  | { kind: "fix"; item: FeedbackItem; doubtful: boolean }
  | { kind: "limit" | "clean"; judged: number }
  | { kind: "unjudged" }
  | { kind: "empty" };

export const judgedReps = (result: ResultV1) => {
  const reps: Rep[] = result.reps;
  return reps.filter((rep) => callFor(rep).light !== "unjudged").length;
};

/** Attempts seen well enough to say something about them. One without lockout is not a rep. */
const seenAttempts = (result: ResultV1) =>
  judgedReps(result) + ("no_lockout" in result ? result.no_lockout.length : 0);

/** The try that saw more, whole: reps from two tries are never mixed. */
export const better = (first: Analysis, second: Analysis) =>
  seenAttempts(second.result) > seenAttempts(first.result) ? second : first;

/** The first thing to say. The core already picked the main fix (ADR 0009): this only reads it. */
export function headline(result: ResultV1): Headline {
  const reps: Rep[] = result.reps;
  const item = result.feedback?.[0];
  if (item) {
    const hit = reps.filter((rep) => item.reps.includes(rep.n));
    return { kind: "fix", item, doubtful: hit.every((rep) => isDoubtful(rep, item.flag)) };
  }
  if (reps.length === 0) return { kind: "empty" };
  const judged = judgedReps(result);
  if (judged === 0) return { kind: "unjudged" };
  return { kind: reps.some(depthAtLimit) ? "limit" : "clean", judged };
}

/** What a headline says in a few words: for a fix, the name of its fault. */
export function headlineText(lead: Headline, lift: Lift, { review: t, faults }: Copy): string {
  const texts: Partial<Record<Fault, FaultCopy>> = faults[lift];
  switch (lead.kind) {
    case "fix":
      return texts[lead.item.flag]?.name ?? t.fix;
    case "limit":
      return t.depthAtLimit;
    case "clean":
      return t.noFaults;
    case "unjudged":
      return t.unjudged;
    case "empty":
      return t.empty;
  }
}

/** Something was not seen well. An attempt without lockout was seen: filming it again fixes nothing. */
export function wasHardToSee(result: ResultV1): boolean {
  const reps: Rep[] = result.reps;
  if (reps.length > 0) return reps.some((rep) => callFor(rep).light === "unjudged");
  return !("no_lockout" in result && result.no_lockout.length > 0);
}
