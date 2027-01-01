// What a fault is based on: the number the core measured, its limit and where it is on the body.
import type { Copy } from "../copy";
import type { MeasuredFault } from "../labels";
import type { BenchRep, DeadliftRep, FeedbackItem, ResultV1, SquatRep } from "../types/result";
import { callFor, isDoubtful, type Rep } from "./calls";

/** `field`: the rep's number the core compares with the limit. `point`: its joint in the drawn line,
 * which the core's SKELETONS orders. */
const MEASURES = {
  shallow_depth: { field: "depth_margin", point: 1 },
  torso_lean: { field: "torso_angle_bottom_deg", point: 0 },
  hips_rise_first: { field: "torso_angle_change_early_deg", point: 3 },
  bar_drift: { field: "bar_drift", point: 0 },
  short_range: { field: "range_pct", point: 0 },
  hips_off_bench: { field: "hip_rise", point: 3 },
} satisfies Record<
  MeasuredFault,
  { field: keyof SquatRep | keyof DeadliftRep | keyof BenchRep; point: number }
>;

/** How far two copies of the same clip moved each number, on either side of its middle.
 * shortcut: seen on one deadlift; the core should say it for every fault, as it does for the depth. */
const COPY_NOISE: Partial<Record<MeasuredFault, number>> = { hips_rise_first: 1, bar_drift: 0.05 };

/** In percent when the unit is a length of the body. */
function inWords(value: number, unit: FeedbackItem["unit"]): string {
  const shown = unit === "thigh" || unit === "torso" ? value * 100 : value;
  return String(Number(shown.toFixed(1))); // String(-0) is "0"
}

export interface Measure {
  text: string;
  /** So near the limit that another copy of the clip could land on the other side. */
  close: boolean;
}

export function measureOf(
  result: ResultV1,
  rep: Rep,
  fault: MeasuredFault,
  { measures: t }: Copy["review"],
): Measure | null {
  const item = result.feedback?.find(({ flag }) => flag === fault);
  const value: unknown = Object.entries(rep).find(([key]) => key === MEASURES[fault].field)?.[1];
  if (!item || typeof value !== "number") return null;
  const { limit, unit } = item;
  return {
    text: t.against(
      t.names[fault],
      t.units[unit](inWords(value, unit)),
      `${inWords(limit, unit)}${unit === "deg" ? "°" : "%"}`,
    ),
    close: isDoubtful(rep, fault) || Math.abs(value - limit) <= (COPY_NOISE[fault] ?? 0),
  };
}

/** The joint to look at in a rep: the main fix's when it has it, or its first fault's. */
export function pointToMark(result: ResultV1, rep: Rep): number | null {
  const { gates, faults } = callFor(rep);
  if (gates.length > 0) return null;
  const main = faults.find((fault) => fault === result.feedback?.[0]?.flag) ?? faults[0];
  return main ? MEASURES[main].point : null;
}
