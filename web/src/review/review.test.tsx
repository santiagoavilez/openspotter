import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { COPY } from "../copy";
import type {
  BenchRep,
  BenchResult,
  DeadliftRep,
  DeadliftResult,
  SquatRep,
  SquatResult,
} from "../types/result";
import { better, callFor, headline, keyMoment } from "./calls";
import { measureOf, pointToMark } from "./measures";
import { curve, phases } from "./phases";
import { ghostAt, ghostOf } from "./ghost";
import { compareClips } from "./identity";
import { Results } from "./Results";
import { lineAt, type PoseTrack, steadied, videoTime } from "./track";
import { withEnd, withStart } from "./part";

const video = { fps: 30, frames: 300, duration_s: 10 };
const rules = { version: "0.1.0", status: "draft" } as const;

const rep = (n: number, change: Partial<SquatRep> = {}): SquatRep => ({
  n,
  start_s: n,
  bottom_s: n + 1,
  end_s: n + 2,
  descent_s: 1,
  ascent_s: 1,
  knee_angle_min_deg: 80,
  torso_angle_bottom_deg: 40,
  depth_margin: 0.2,
  depth_ok: true,
  depth_at_limit: false,
  ascent_slowdown_pct: 0,
  confidence: 0.9,
  view_width_ratio: 0.1,
  flags: [],
  ...change,
});
const shallow = { depth_ok: false, flags: ["shallow_depth"] } satisfies Partial<SquatRep>;
const unseen = {
  depth_ok: null,
  depth_at_limit: null,
  flags: ["low_confidence"],
} satisfies Partial<SquatRep>;

const squat = (reps: SquatRep[], shallowReps: number[] = []): SquatResult => ({
  schema: "openspotter.result.v1",
  tool_version: "0",
  lift: "squat",
  view: "side",
  side_used: "left",
  video,
  rules,
  reps,
  summary: { reps: reps.length, depth_ok: 0, low_confidence: 0, wrong_view: 0 },
  feedback:
    shallowReps.length === 0
      ? []
      : [
          {
            flag: "shallow_depth",
            reps: shallowReps,
            worst: -0.1,
            limit: 0,
            unit: "thigh",
            cue: "Sit deeper, hips down to knee height or lower.",
          },
        ],
});

const deadlift: DeadliftResult = {
  schema: "openspotter.result.v1",
  tool_version: "0",
  lift: "deadlift",
  view: "side",
  side_used: "left",
  video,
  rules,
  reps: [],
  summary: { reps: 0, low_confidence: 0, wrong_view: 0 },
  feedback: [],
  no_lockout: [{ start_s: 3, end_s: 6.5 }],
};

const pull: DeadliftRep = {
  n: 1,
  start_s: 1,
  lockout_s: 2,
  end_s: 3,
  pull_s: 1,
  lower_s: 1,
  torso_angle_liftoff_deg: 50,
  torso_angle_change_early_deg: 0,
  bar_drift: 0,
  pull_slowdown_pct: 0,
  confidence: 0.9,
  view_width_ratio: 0.1,
  flags: [],
};

const track: PoseTrack = {
  fps: 10,
  times: Array.from({ length: 100 }, (_, i) => i / 10),
  lines: [],
  movement: [],
  width: 100,
  height: 100,
};

const text = (result: SquatResult | DeadliftResult) =>
  renderToStaticMarkup(
    <Results analysis={{ result, track }} file={new File([], "a.mp4")} />,
  ).replace(/<[^>]+>/g, " ");

it("shows a saved analysis without its clip: the verdict, the curve and the reps, and no player", () => {
  const page = renderToStaticMarkup(
    <Results analysis={{ result: squat([rep(1, shallow)], [1]), track }} file={null} />,
  );
  const { review } = COPY.en;
  for (const said of [review.fix, review.movement.squat, review.reps(1), review.movementGray])
    expect(page).toContain(said);
  expect(page).not.toContain("<video");
  expect(page).not.toContain(review.movementHow); // there is no video to take anywhere
});

it("knows the clip of a saved analysis by its content, and a converted copy by its length", () => {
  const saved = { name: "a.mov", content: "10|ff", duration_s: 12 };
  const chosen = (content: string, duration_s: number | null) =>
    compareClips(saved, { name: "b.mp4", content, duration_s });
  expect(chosen("10|ff", 12)).toBe("same");
  expect(chosen("9|aa", 12.05)).toBe("likely");
  expect(chosen("9|aa", 12.5)).toBe("other");
  expect(chosen("9|aa", null)).toBe("other"); // not a video
});

it("does not call a rep at the depth limit a fault or clean, whichever side it landed on", () => {
  const atLimit = { depth_at_limit: true };
  expect(callFor(rep(1, atLimit)).light).toBe("limit");
  expect(callFor(rep(1, { ...shallow, ...atLimit })).light).toBe("limit");
  expect(callFor(rep(1, shallow)).light).toBe("fault");
  expect(callFor(rep(1)).light).toBe("clean");
  // The depth is in doubt, the torso is not.
  const both = rep(1, { ...atLimit, flags: ["shallow_depth", "torso_lean"] });
  expect(callFor(both).light).toBe("fault");
});

it("does not say there are no faults when a depth is in doubt", () => {
  const page = text(squat([rep(1), rep(2, { depth_at_limit: true })]));
  expect(headline(squat([rep(1), rep(2, { depth_at_limit: true })])).kind).toBe("limit");
  expect(page).not.toContain("No faults");
  expect(page.match(/Good/g)).toHaveLength(1); // rep 1
});

it("still names a firm fault on a rep whose depth is in doubt", () => {
  const both = rep(1, { depth_at_limit: true, flags: ["torso_lean"] });
  expect(text(squat([both]))).toMatch(/Torso lean\..*Depth at the limit\./);
});

it("gives no verdict on a rep that could not be judged", () => {
  expect(callFor(rep(1, unseen)).light).toBe("unjudged");
  expect(headline(squat([rep(1, unseen)]))).toEqual({ kind: "unjudged" });
  expect(headline(squat([rep(1), rep(2, unseen)]))).toEqual({ kind: "clean", judged: 1 });
});

it("keeps the try that judged more reps, and the first one in a tie", () => {
  const first = { result: squat([rep(1), rep(2, unseen)]), track };
  const more = { result: squat([rep(1), rep(2)]), track };
  const same = { result: squat([rep(1, unseen), rep(2)]), track };
  const fewer = { result: squat([rep(1, unseen), rep(2, unseen), rep(3, unseen)]), track };
  expect(better(first, more)).toBe(more);
  expect(better(first, same)).toBe(first);
  expect(better(first, fewer)).toBe(first);
});

it("keeps the try that saw an attempt without lockout over one that saw nothing", () => {
  const nothing = { result: { ...deadlift, no_lockout: [] }, track };
  const attempt = { result: deadlift, track };
  expect(better(nothing, attempt)).toBe(attempt);
});

it("leads with the core's main fix, and says when every rep behind it is in doubt", () => {
  const doubtful = rep(1, { ...shallow, depth_at_limit: true });
  expect(headline(squat([doubtful], [1]))).toMatchObject({ kind: "fix", doubtful: true });
  expect(headline(squat([doubtful, rep(2, shallow)], [1, 2]))).toMatchObject({ doubtful: false });
});

it("shows the fix, its cue and how to film again when a rep was not judged", () => {
  const page = text(squat([rep(1, shallow), rep(2, unseen)], [1]));
  for (const said of [
    "Main fix",
    "Shallow",
    "Sit deeper",
    "On rep 1.",
    "Not judged",
    "How to film",
  ])
    expect(page).toContain(said);
});

it("shows an attempt without lockout, and does not blame the filming for it", () => {
  const page = text(deadlift);
  expect(page).toContain("Attempt without lockout, not counted as a rep: 3.0–6.5 s.");
  expect(page).not.toContain("How to film");
});

it("goes to the bottom, or in a deadlift to the lockout or the liftoff its fault is about", () => {
  expect(keyMoment(rep(4))).toBe(5);
  expect(keyMoment(pull)).toBe(2);
  expect(keyMoment({ ...pull, flags: ["hips_rise_first"] })).toBe(1);
});

it("finds a frame on the video's own clock, which a phone does not keep steady", () => {
  const uneven = { ...track, times: [0, 0.1, 0.35, 0.4] };
  expect(videoTime(uneven, 0.2)).toBeCloseTo(0.351, 4); // just inside the frame, not on its edge
  expect(videoTime(uneven, 9)).toBeCloseTo(0.401, 4); // the end of the last rep can round past the clip
});

it("draws the frame on screen, and nothing where the lifter was not seen", () => {
  const first: PoseTrack["lines"][number] = [[1, 1]];
  const last: PoseTrack["lines"][number] = [[2, 2]];
  const seen = { ...track, times: [0, 0.1, 0.2], lines: [first, null, last] };
  expect(lineAt(seen, 0.05)).toBe(first);
  expect(lineAt(seen, 0.1)).toBeNull();
  expect(lineAt(seen, 0.1999)).toBe(last); // the browser rounds
});

it("draws nobody on the parts of the video that were cut off", () => {
  const line: PoseTrack["lines"][number] = [[1, 1]];
  const middle = { ...track, times: [5, 5.1, 5.2], lines: [line, line, line] };
  expect([0, 4.8, 5.4, 9].map((time) => lineAt(middle, time))).toEqual([null, null, null, null]);
  expect(lineAt(middle, 4.95)).toBe(line); // some clips show their first frame a little late
  expect(lineAt(middle, 5.25)).toBe(line); // the last frame stays on screen for a moment
});

it("keeps the two ends of the part to analyze in order and apart", () => {
  const whole = { start_s: 0, end_s: 30 };
  expect(withStart(whole, 5)).toEqual({ start_s: 5, end_s: 30 });
  expect(withStart(whole, 30)).toEqual({ start_s: 29, end_s: 30 });
  expect(withEnd({ start_s: 5, end_s: 30 }, 2)).toEqual({ start_s: 5, end_s: 6 });
  expect(withStart({ start_s: 0, end_s: 0.5 }, 0.3)).toEqual({ start_s: 0, end_s: 0.5 });
});

it("steadies the drawn line: one bad frame does not show, and nobody is made up", () => {
  const still: PoseTrack["lines"] = Array.from({ length: 9 }, () => [[10, 20]]);
  const jumps = { ...track, fps: 30, lines: still.with(4, [[10, 90]]) };
  expect(steadied(jumps).lines).toEqual(still);
  const unseen = { ...track, fps: 30, lines: still.with(4, null) };
  expect(steadied(unseen).lines).toEqual(unseen.lines);
});

it("steadies by the video's clock, and a bad frame does not spread among few", () => {
  const few: PoseTrack = {
    ...track,
    times: [0, 0.1, 0.2],
    lines: [[[10, 20]], [[10, 90]], [[10, 20]]],
  };
  expect(steadied(few).lines[1]).toEqual([[10, 20]]);
  const gap: PoseTrack = { ...track, times: [0, 0.5], lines: [[[10, 20]], [[30, 40]]] };
  expect(steadied(gap).lines).toEqual(gap.lines);
});

it("does not run late when it steadies a steady movement", () => {
  const lines = Array.from({ length: 9 }, (_, i): PoseTrack["lines"][number] => [[i, 2 * i]]);
  expect(steadied({ ...track, fps: 30, lines }).lines[4]).toEqual([[4, 8]]);
});

// Reps of 2 s at 10 frames a second. The clean one stands 5 to the right and goes down 3 times as far.
const compared = {
  result: { ...squat([rep(1), rep(4, shallow)]), reference_rep: 1 },
  track: {
    ...track,
    lines: track.times.map((time, frame): PoseTrack["lines"][number] => {
      const clean = time < 3.5;
      const down = Math.max(0, 10 - Math.abs(frame - (clean ? 20 : 50)));
      return [
        [clean ? 5 : 0, clean ? 3 * down : down],
        [clean ? 5 : 0, 50],
      ];
    }),
  },
};

it("draws the clean rep at the same point of the lift, moved to where the rep with a fault stands", () => {
  expect(ghostAt(compared, 4.5)?.[0]).toEqual([0, 15]); // halfway down
  expect(ghostAt(compared, 5)?.[0]).toEqual([0, 30]); // the bottom
  expect(ghostAt(compared, 6)?.[0]).toEqual([0, 0]);
});

it("follows the phases of a rep that takes another time", () => {
  const slow = rep(4, { ...shallow, bottom_s: 6, end_s: 6.5 });
  const uneven = { ...compared, result: { ...squat([rep(1), slow]), reference_rep: 1 } };
  expect(ghostAt(uneven, 5)?.[0]).toEqual([0, 15]);
  expect(ghostAt(uneven, 6)?.[0]).toEqual([0, 30]);
});

it("does not move the ghost when the ankle jumps, at the start of the rep or later", () => {
  const lines = compared.track.lines.map((line, frame) =>
    [40, 50].includes(frame) ? (line?.map(([x, y]): [number, number] => [x + 9, y]) ?? null) : line,
  );
  const jumpy = { ...compared, track: { ...compared.track, lines } };
  expect(ghostAt(jumpy, 5)?.[0]).toEqual([0, 30]);
});

const press = (n: number, change: Partial<BenchRep> = {}): BenchRep => ({
  n,
  start_s: n,
  bottom_s: n + 1,
  end_s: n + 2,
  descent_s: 1,
  ascent_s: 1,
  ascent_slowdown_pct: 0,
  bottom_pause_s: 0,
  range_pct: 100,
  hip_rise: 0,
  confidence: 0.9,
  view_width_ratio: 0.3,
  flags: [],
  ...change,
});
const bench = (reps: BenchRep[]): BenchResult => ({
  schema: "openspotter.result.v1",
  tool_version: "0",
  reference_rep: 1,
  lift: "bench",
  view: "diagonal",
  side_used: "left",
  video,
  rules,
  reps,
  summary: { reps: reps.length, low_confidence: 0, wrong_view: 0 },
});

it("holds the bench ghost by the shoulder, so hips off the bench still show", () => {
  const result = bench([press(1), press(4, { flags: ["hips_off_bench"] })]);
  // Wrist, elbow, shoulder and hip. In the second rep the hip is 8 higher all along.
  const lines = track.times.map((time): PoseTrack["lines"][number] => [
    [10, 10],
    [10, 20],
    [10, 30],
    [40, time < 3.5 ? 30 : 22],
  ]);
  expect(ghostAt({ result, track: { ...track, lines } }, 5)?.at(-1)).toEqual([40, 30]);
});

it("keeps the bench ghost at the chest while the lifter pauses there", () => {
  // Down for 1 s and up for 1 s, with 2 s at the chest that the clean rep does not have.
  const paused = press(4, { end_s: 8, bottom_pause_s: 2, flags: ["short_range"] });
  const lines = track.times.map((_, frame): PoseTrack["lines"][number] => [
    [0, Math.max(0, 10 - Math.abs(frame - 20))],
    [0, 20],
    [0, 30],
    [40, 30],
  ]);
  const analysis = { result: bench([press(1), paused]), track: { ...track, lines } };
  const bar = (time: number) => ghostAt(analysis, time)?.[0]?.[1];
  expect([4.5, 5, 6, 7, 7.5].map(bar)).toEqual([5, 10, 10, 10, 5]);
});

it("draws no ghost alone where the lifter was not seen", () => {
  const lines = compared.track.lines.map((line, frame) => (frame === 50 ? null : line));
  expect(ghostAt({ ...compared, track: { ...compared.track, lines } }, 5)).toBeNull();
});

it("draws no ghost on a clean rep, between reps or where the clean one was not seen", () => {
  expect(ghostAt(compared, 2)).toBeNull();
  expect(ghostAt(compared, 3.5)).toBeNull();
  const lines = compared.track.lines.map((line, frame) => (frame === 20 ? null : line));
  expect(ghostAt({ ...compared, track: { ...compared.track, lines } }, 5)).toBeNull();
});

it("says what the ghost is, or that no rep was clean enough, only when there is a fault", () => {
  expect(text(compared.result)).toContain("the dashed line is rep 1");
  expect(text({ ...compared.result, reference_rep: null })).toContain("No rep was clean enough");
  expect(ghostOf({ ...squat([rep(1)]), reference_rep: 1 })).toEqual({ kind: "no-faults" });
});

it("has every cue of the rules in Spanish", () => {
  const files = import.meta.glob<string>("../../../rules/*.yaml", {
    query: "?raw",
    import: "default",
    eager: true,
  });
  const cues = Object.values(files).flatMap((yaml) =>
    [...(yaml.split(/^cues:.*$/m)[1] ?? "").matchAll(/^ {2}\w+: (.+)$/gm)].map((m) => m[1] ?? ""),
  );
  expect(cues.length).toBeGreaterThan(0);
  expect(cues.filter((cue) => COPY.es.review.cue(cue) === cue)).toEqual([]);
});

it("cuts a deadlift in up, top and down, and a bench at the chest", () => {
  const held: DeadliftRep = { ...pull, lockout_hold_s: 0.4 };
  expect(phases(held).map(({ kind, end_s }) => [kind, end_s])).toEqual([
    ["up", 2],
    ["hold", 2.4],
    ["down", 3],
  ]);
  expect(phases(press(1)).map(({ kind }) => kind)).toEqual(["down", "hold", "up"]);
  // The core's own seconds: its pause counts the last frame too.
  const touch = { ...press(1), bottom_pause_s: 0.17 };
  expect(phases(touch)[1]?.seconds).toBe(0.17);
  expect(phases(held)[2]?.seconds).toBeCloseTo(held.lower_s - 0.4);
  expect(phases(rep(1)).map(({ kind, end_s }) => [kind, end_s])).toEqual([
    ["down", 2],
    ["up", 3],
  ]);
});

it("cuts the curve where the lifter was not seen", () => {
  const seen: PoseTrack["lines"][number] = [[0, 0]];
  const gap: PoseTrack = {
    ...track,
    lines: [seen, seen, null, seen, seen],
    movement: [0, 1, 2, 3, 4],
  };
  expect(curve(gap, 0, 4)).toEqual([
    [
      [0, 0],
      [0.1, 1],
    ],
    [
      [0.3, 3],
      [0.4, 4],
    ],
  ]);
});

const drift = (bar_drift: number): DeadliftResult => ({
  ...deadlift,
  reps: [{ ...pull, bar_drift, flags: ["bar_drift"] }],
  feedback: [
    { flag: "bar_drift", reps: [1], worst: bar_drift, limit: 0.25, unit: "thigh", cue: null },
  ],
});

it("says what a fault is based on, and when it is too close to call", () => {
  const said = (result: DeadliftResult | SquatResult, fault: "bar_drift" | "shallow_depth") => {
    const [first] = result.reps;
    return first && measureOf(result, first, fault, COPY.es.review);
  };
  expect(said(drift(0.404), "bar_drift")).toEqual({
    text: "La barra se alejó: 40.4% del muslo (límite 25%).",
    close: false,
  });
  expect(said(drift(0.26), "bar_drift")?.close).toBe(true);
  const barely = { ...shallow, depth_margin: -0.004, depth_at_limit: true };
  expect(said(squat([rep(1, barely)], [1]), "shallow_depth")).toEqual({
    text: "Cadera por debajo de la rodilla: -0.4% del muslo (límite 0%).",
    close: true,
  });
});

it("marks the joint of the main fix, and none on a rep that was not judged", () => {
  const both: DeadliftRep = { ...pull, flags: ["hips_rise_first", "bar_drift"] };
  const [wrist, hip] = [0, 3];
  expect(pointToMark(drift(0.4), both)).toBe(wrist);
  expect(pointToMark({ ...drift(0.4), feedback: [] }, both)).toBe(hip);
  expect(pointToMark(squat([]), rep(1))).toBeNull();
  expect(pointToMark(squat([]), rep(1, { flags: ["low_confidence", "shallow_depth"] }))).toBeNull();
});

it("gives each rep one of three states, with the reason of an unsure one", () => {
  const shown = text(
    squat(
      [
        rep(1),
        rep(2, shallow),
        rep(3, unseen),
        rep(4, { depth_at_limit: true, depth_margin: 0.01 }),
      ],
      [2],
    ),
  );
  for (const words of ["Good", "To correct", "Not judged: the body is hard to see"])
    expect(shown).toContain(words);
  expect(shown.match(/Not reliable/g)).toHaveLength(2);
  expect(shown).toContain("Depth at the limit.");
});
