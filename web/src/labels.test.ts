import { describe, expect, it } from "vitest";
import {
  addRep,
  EMPTY,
  faultsFor,
  labelsCsv,
  removeRep,
  repAt,
  repCountsCsv,
  setLift,
  toggleFault,
  updateRep,
} from "./labels";

const squat = setLift(EMPTY, "squat");

describe("reps", () => {
  it("numbers reps by time, whatever the order they were marked in", () => {
    const clip = addRep(addRep(squat, 8), 3);
    expect(clip.reps.map((r) => r.time)).toEqual([3, 8]);
  });

  it("takes a double press as the same rep", () => {
    const clip = addRep(addRep(addRep(squat, 3), 3.1), 4);
    expect(clip.reps.map((r) => r.time)).toEqual([3, 4]);
    expect(repAt(clip, 3.1)).toBe(0);
  });

  it("toggles a fault on one rep only", () => {
    const clip = toggleFault(addRep(addRep(squat, 1), 2), 1, "knees_in");
    expect(clip.reps.map((r) => r.faults)).toEqual([[], ["knees_in"]]);
    expect(toggleFault(clip, 1, "knees_in").reps[1]?.faults).toEqual([]);
  });

  it("drops the old lift's faults when the lift changes", () => {
    const clip = setLift(toggleFault(addRep(squat, 1), 0, "torso_lean"), "deadlift");
    expect(clip.reps[0]?.faults).toEqual([]);
  });

  it("reopens a clip left without reps", () => {
    expect(removeRep({ ...addRep(squat, 1), done: true }, 0).done).toBe(false);
  });

  it("never offers the tool's own gate flags to a coach", () => {
    expect(faultsFor("squat").map(([f]) => f)).toEqual(["shallow_depth", "torso_lean", "knees_in"]);
  });
});

describe("csv", () => {
  let clip = addRep(addRep(squat, 2.004), 5.5);
  clip = toggleFault(toggleFault(clip, 1, "shallow_depth"), 1, "torso_lean");
  clip = updateRep(clip, 1, { notes: 'high, "very" high' });
  const bench = { ...addRep(setLift(EMPTY, "bench"), 1), done: true };

  it("writes the columns evals/faults.py reads, quoted when needed", () => {
    expect(labelsCsv({ "s.mp4": { ...clip, done: true }, "b.mp4": bench }, "coach-a")).toBe(
      "clip_id,rep,coach_id,depth_ok,faults,notes,time_s\n" +
        "b.mp4,1,coach-a,,,,1.00\n" +
        "s.mp4,1,coach-a,true,,,2.00\n" +
        's.mp4,2,coach-a,false,shallow_depth;torso_lean,"high, ""very"" high",5.50\n',
    );
    expect(repCountsCsv({ "s.mp4": { ...clip, done: true } })).toBe(
      "clip,lift,true_reps\ns.mp4,squat,2\n",
    );
  });

  it("leaves out clips that are not finished", () => {
    expect(repCountsCsv({ "s.mp4": clip })).toBe("clip,lift,true_reps\n");
  });
});
