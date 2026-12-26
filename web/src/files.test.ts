import { expect, it } from "vitest";
import { pickClips } from "./clips";
import { addRep, EMPTY, setLift, toggleFault } from "./labels";
import { parse } from "./storage";

const file = (path: string, content = "") => {
  const f = new File([content], path.split("/").at(-1) ?? "");
  Object.defineProperty(f, "webkitRelativePath", { value: path });
  return f;
};

it("keeps videos only and guesses the lift from the folder or the file name", () => {
  const { clips } = pickClips(
    ["v/deadlift/VID_1.mp4", "v/bench-side-001.mp4", "v/clip.MOV", "v/notes.txt"].map((p) => file(p)),
  );
  expect(clips.map((c) => [c.name, c.guess])).toEqual([
    ["bench-side-001.mp4", "bench"],
    ["clip.MOV", null],
    ["VID_1.mp4", "deadlift"],
  ]);
});

it("reports a name found in two folders instead of picking one", () => {
  const picked = pickClips(["a/x.mp4", "b/x.mp4", "b/x.mp4"].map((p) => file(p)));
  expect(picked).toEqual({ clips: [], repeated: ["x.mp4"] });
});

it("reads back what was saved and drops only the entries that do not parse", () => {
  const good = toggleFault(addRep(setLift(EMPTY, "squat"), 1.5), 0, "knees_in");
  const bad = { ...good, lift: "bench" };
  const text = JSON.stringify({ coachId: "coach-a", clips: { good, bad, worse: 3 } });
  expect(parse(text)).toEqual({ coachId: "coach-a", clips: { good } });
  expect(parse("{cut")).toEqual({ coachId: "", clips: {} });
});

it("trusts the file name over its folders, and a folder that names one lift over a mixed one", () => {
  const guess = (path: string) => pickClips([file(path)]).clips[0]?.guess;
  expect(guess("squat and bench/bench-side-001.mp4")).toBe("bench");
  expect(guess("squat and bench/deadlift/VID_1.mp4")).toBe("deadlift");
  expect(guess("squat and bench/VID_1.mp4")).toBeNull();
});

it("does not take another video with the same name for the same clip", () => {
  const id = (content: string) => pickClips([file("x.mp4", content)]).clips[0]?.id;
  expect(id("one")).toBe(id("two"));
  expect(id("one")).not.toBe(id("other video"));
});
