import { expect, it } from "vitest";
import { pickClips } from "./clips";
import { addRep, EMPTY, setLift, toggleFault } from "./labels";
import { parse } from "./storage";

const file = (path: string) => {
  const f = new File([], path.split("/").at(-1) ?? "");
  Object.defineProperty(f, "webkitRelativePath", { value: path });
  return f;
};

it("keeps videos only and guesses the lift from the folder or the file name", () => {
  const { clips } = pickClips(
    ["v/deadlift/VID_1.mp4", "v/bench-side-001.mp4", "v/clip.MOV", "v/notes.txt"].map(file),
  );
  expect(clips.map((c) => [c.name, c.guess])).toEqual([
    ["bench-side-001.mp4", "bench"],
    ["clip.MOV", null],
    ["VID_1.mp4", "deadlift"],
  ]);
});

it("reports a name found in two folders instead of picking one", () => {
  const picked = pickClips(["a/x.mp4", "b/x.mp4", "b/x.mp4"].map(file));
  expect(picked).toEqual({ clips: [], repeated: ["x.mp4"] });
});

it("reads back what was saved and drops only the entries that do not parse", () => {
  const good = toggleFault(addRep(setLift(EMPTY, "squat"), 1.5), 0, "knees_in");
  const bad = { ...good, lift: "bench" };
  const text = JSON.stringify({ coachId: "coach-a", clips: { good, bad, worse: 3 } });
  expect(parse(text)).toEqual({ coachId: "coach-a", clips: { good } });
  expect(parse("{cut")).toEqual({ coachId: "", clips: {} });
});
