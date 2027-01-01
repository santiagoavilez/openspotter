import { expect, it } from "vitest";
import { callFor, headline } from "../review/calls";
import { ghostOf } from "../review/ghost";
import { calledAt, DEMO, FAULTY, TOUR } from "./demo";

it("the demo shows what its text says: a clean rep, then the hips going up first", () => {
  expect(headline(DEMO.result)).toMatchObject({
    kind: "fix",
    item: { flag: "hips_rise_first", reps: [2] },
  });
  expect(DEMO.result.reps.map((rep) => callFor(rep).light)).toEqual(["clean", "fault"]);
  expect(ghostOf(DEMO.result)).toMatchObject({ kind: "rep", rep: { n: 1 } });
  expect(DEMO.track.lines).toHaveLength(DEMO.track.times.length);
});

it("the tour calls rep 1 before it ends on the pull of the rep with the fault", () => {
  const rep = DEMO.result.reps[FAULTY];
  expect(TOUR.to).toBeGreaterThan(rep?.start_s ?? Infinity);
  expect(TOUR.to).toBeLessThan(rep && "lockout_s" in rep ? rep.lockout_s : 0);
  expect([TOUR.from, 7, TOUR.to].map(calledAt)).toEqual([-1, 0, FAULTY]);
});
