import { expect, it } from "vitest";
import { pickClips } from "./clips";
import { addRep, EMPTY, setLift, toggleFault } from "./labels";
import { parse } from "./storage";

const file = (path: string, content = "") => {
  const f = new File([content], path.split("/").at(-1) ?? "");
  Object.defineProperty(f, "webkitRelativePath", { value: path });
  return f;
};

it("keeps videos only and guesses the lift from the folder or the file name", async () => {
  const { clips } = await pickClips(
    ["v/deadlift/VID_1.mp4", "v/bench-side-001.mp4", "v/clip.MOV", "v/notes.txt"].map((p) =>
      file(p),
    ),
  );
  expect(clips.map((c) => [c.name, c.guess])).toEqual([
    ["bench-side-001.mp4", "bench"],
    ["clip.MOV", null],
    ["VID_1.mp4", "deadlift"],
  ]);
});

it("reports a name found in two folders instead of picking one", async () => {
  const picked = await pickClips(["a/x.mp4", "b/x.mp4", "b/x.mp4"].map((p) => file(p)));
  expect(picked).toEqual({ clips: [], repeated: ["x.mp4"] });
});

it("reads back what was saved and drops only the entries that do not parse", () => {
  const good = toggleFault(addRep(setLift(EMPTY, "squat"), 1.5), 0, "knees_in");
  const bad = { ...good, lift: "bench" };
  const text = JSON.stringify({ coachId: "coach-a", clips: { good, bad, worse: 3 } });
  expect(parse(text)).toEqual({ coachId: "coach-a", clips: { good } });
  expect(parse("{cut")).toEqual({ coachId: "", clips: {} });
});

it("trusts the file name over its folders, and a folder that names one lift over a mixed one", async () => {
  const guess = async (path: string) => (await pickClips([file(path)])).clips[0]?.guess;
  expect(await guess("squat and bench/bench-side-001.mp4")).toBe("bench");
  expect(await guess("squat and bench/deadlift/VID_1.mp4")).toBe("deadlift");
  expect(await guess("squat and bench/VID_1.mp4")).toBeNull();
});

it("tells apart two videos with the same name, even with the same size", async () => {
  const id = async (content: string) => (await pickClips([file("x.mp4", content)])).clips[0]?.id;
  const long = "a".repeat(1_000_000);
  expect(await id(long)).toBe(await id(long));
  expect(await id(long)).not.toBe(await id(`${long}a`));
  for (const at of [0, 500_000, 999_999]) {
    expect(await id(`${long.slice(0, at)}b${long.slice(at + 1)}`)).not.toBe(await id(long));
  }
});

it("keeps the id of a clip as it was: the labels saved in the browser are found by it", async () => {
  const { clips } = await pickClips([file("x.mp4", "abc")]);
  expect(clips[0]?.id).toBe("x.mp4|3|91523c5b");
});
