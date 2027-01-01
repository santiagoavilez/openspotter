import { expect, it } from "vitest";
import { callFor, headline } from "../review/calls";
import { ghostOf } from "../review/ghost";
import { DEMO } from "./demo";

it("the demo shows what its text says: a clean rep, then the hips going up first", () => {
  expect(headline(DEMO.result)).toMatchObject({
    kind: "fix",
    item: { flag: "hips_rise_first", reps: [2] },
  });
  expect(DEMO.result.reps.map((rep) => callFor(rep).light)).toEqual(["clean", "fault"]);
  expect(ghostOf(DEMO.result)).toMatchObject({ kind: "rep", rep: { n: 1 } });
  expect(DEMO.track.lines).toHaveLength(DEMO.track.times.length);
});
