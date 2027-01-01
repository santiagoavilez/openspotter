import { expect, it } from "vitest";
import { LIFTS, measuredFaults } from "../labels";
import type { Point } from "../review/track";
import { DRAWINGS } from "./poses";

const bones = (line: Point[]) =>
  line.slice(1).map(([x, y], i) => {
    const [fromX, fromY] = line[i] ?? [x, y];
    return Math.hypot(x - fromX, y - fromY);
  });

it.each(LIFTS.flatMap(measuredFaults))(
  "%s is drawn with the same body in the clean rep and in the fault",
  (fault) => {
    const { clean, fault: bad, spot } = DRAWINGS[fault];
    // The bench's legs bend out of the plane of the drawing when the hips rise.
    const count = fault === "hips_off_bench" ? 3 : clean.length - 1;
    const lengths = bones(clean).slice(0, count);
    bones(bad)
      .slice(0, count)
      .forEach((length, i) => expect(Math.abs(length - (lengths[i] ?? 0))).toBeLessThan(2));
    expect(bad[spot]).not.toEqual(clean[spot]);
  },
);

it("a shallow squat leaves the hips above the knee, and a clean one does not", () => {
  const { clean, fault } = DRAWINGS.shallow_depth;
  const [, cleanHip, cleanKnee] = clean;
  const [, hip, knee] = fault;
  expect(cleanHip?.[1]).toBeGreaterThanOrEqual(cleanKnee?.[1] ?? Infinity); // y goes down
  expect(hip?.[1]).toBeLessThan(knee?.[1] ?? 0);
});
