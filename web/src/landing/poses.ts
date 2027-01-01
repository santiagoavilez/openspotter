// The drawings of each fault next to the same moment of a clean rep, seen from the side. No React here.
// Drawn by hand with one body, in a square of 100: they explain the fault, they are not measured reps.
import type { Lift, MeasuredFault } from "../labels";
import type { Point } from "../review/track";

/** From end to end, as the review page draws them. The bar is at the first joint. */
interface Drawing {
  clean: Point[];
  fault: Point[];
  /** The joint where the fault shows. */
  spot: number;
}

const squatLegs: Point[] = [
  [30.5, 78],
  [62, 72.5],
  [45, 97],
];
const squatBottom: Point[] = [[56, 52.5], ...squatLegs];

const deadliftMiddle: Point[] = [
  [60.5, 11],
  [35, 36.5],
  [47, 66.5],
  [45, 97],
];

const benchLegs: Point[] = [
  [88, 52],
  [90, 84],
];
const benchPress: Point[] = [[49, 27], [51, 47], [34, 54], [70, 55.5], ...benchLegs];

export const DRAWINGS: Record<MeasuredFault, Drawing> = {
  shallow_depth: {
    clean: squatBottom,
    fault: [
      [52, 27.5],
      [29, 55],
      [57.5, 70],
      [45, 97],
    ],
    spot: 1,
  },
  torso_lean: { clean: squatBottom, fault: [[63, 62.5], ...squatLegs], spot: 0 },
  hips_rise_first: {
    clean: [
      [54, 72],
      [55, 53],
      [51.5, 34],
      [22, 54.5],
      [51, 68],
      [45, 97],
    ],
    fault: [
      [54, 72],
      [59, 53.5],
      [66, 35.5],
      [30.5, 39.5],
      [46.5, 67.5],
      [45, 97],
    ],
    spot: 3,
  },
  bar_drift: {
    clean: [[51, 48.5], [55, 29.5], ...deadliftMiddle],
    fault: [[70, 48.5], [66, 29.5], ...deadliftMiddle],
    spot: 0,
  },
  short_range: {
    clean: [[46, 48], [45, 68], [34, 54], [70, 55.5], ...benchLegs],
    fault: benchPress,
    spot: 0,
  },
  hips_off_bench: {
    clean: benchPress,
    fault: [[49, 27], [51, 47], [34, 54], [68.5, 43], ...benchLegs],
    spot: 3,
  },
};

/** Where the phone goes, seen from above, with the bar across the middle. Its turn is in degrees from the
 * line of the bar: the side is 0. */
export const PHONE_TURN: Record<Lift, number> = { squat: 0, deadlift: 0, bench: 45 };
