// A clip in, the core's result out, all inside the browser. The numbers come from the same Python as
// the command line: only the video reader and the pose model's runtime are different.
import { FilesetResolver, PoseLandmarker } from "@mediapipe/tasks-vision";
import { ALL_FORMATS, BlobSource, Input, type InputVideoTrack, VideoSampleSink } from "mediabunny";
import { loadPyodide } from "pyodide";
import type { Lift } from "../labels";
import type { ResultV1, TimeSpan } from "../types/result";
import type { PoseTrack } from "./track";

const PYTHON = {
  ...import.meta.glob<string>("../../../src/openspotter/**/*.py", {
    query: "?raw",
    import: "default",
    eager: true,
  }),
  ...import.meta.glob<string>("../../../rules/*.yaml", {
    query: "?raw",
    import: "default",
    eager: true,
  }),
};

const ANALYZE = `
import json
import sys

import numpy as np

sys.path.insert(0, "/core/src")
from openspotter.analysis import analyze, measured_poses, movement, skeleton
from openspotter.pose.base import FramePose, PoseSequence
from openspotter.rules import default_rules_path, load_rules


def pose(points):
    if points is None:
        return None
    points = np.array(points)
    return FramePose(xy=points[:, :2], visibility=points[:, 2])


clip = json.loads(payload)
seq = PoseSequence(fps=clip["fps"], frames=[pose(points) for points in clip["frames"]])
rules = load_rules(default_rules_path(clip["lift"]))
result = analyze(seq, rules)
drawn = skeleton(result)
json.dumps({
    "result": result.model_dump(mode="json", by_alias=True),
    "lines": [
        None if frame is None else frame.xy[drawn].round(1).tolist()
        for frame in measured_poses(seq, rules).frames
    ],
    "movement": movement(seq, rules).round(3).tolist(),
})
`;

/** The model, MediaPipe and Python sit next to the page: scripts/page-assets.mjs puts them there. */
const ASSETS = new URL("./", document.baseURI).href;

/** The long side the pose model sees. Bigger clips are shrunk: reading 4K pixels back is slow. */
const MAX_SIDE = 960;

export type Processor = "GPU" | "CPU";
export interface Analysis {
  result: ResultV1;
  track: PoseTrack;
}

export type Step = "model" | "frames" | "python" | "analysis";

/** The clip itself is the problem, so the page can say what to do about it. */
export class ClipError extends Error {
  constructor(readonly reason: "unreadable" | "nobody") {
    super(reason);
  }
}

/** The parts of Pyodide used here that its own types leave open. */
interface PythonInside {
  FS: { mkdirTree(path: string): void; writeFile(path: string, text: string): void };
  globals: { set(name: string, value: string): void };
}

/** What ANALYZE gives back. Only what is drawn: a phone needs the memory to play the video. */
interface CoreOutput extends Pick<PoseTrack, "lines" | "movement"> {
  result: ResultV1;
}

/** What to analyze. */
export interface Clip {
  file: File;
  /** Only this part of the video, or null for all of it. */
  part: TimeSpan | null;
}

/** `done` goes from 0 to 1. Nearly all the time goes to the frames. */
type OnProgress = (step: Step, done: number) => void;

export async function analyzeClip(
  { file, part }: Clip,
  lift: Lift,
  processor: Processor,
  onProgress: OnProgress,
): Promise<Analysis> {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    return await analyzeInput(input, part, lift, processor, onProgress);
  } finally {
    input.dispose();
  }
}

async function analyzeInput(
  input: Input,
  part: TimeSpan | null,
  lift: Lift,
  processor: Processor,
  onProgress: OnProgress,
): Promise<Analysis> {
  const track = (await input.canRead()) ? await input.getPrimaryVideoTrack() : null;
  if (!track || !(await track.canDecode())) throw new ClipError("unreadable");
  // Python loads while the frames are read. Together, so that either one failing stops the wait.
  const [{ frames, ...clock }, python] = await Promise.all([
    readPoses(track, part, processor, onProgress),
    loadCore(),
  ]);
  onProgress("analysis", 1);
  (python as unknown as PythonInside).globals.set(
    "payload",
    JSON.stringify({ fps: clock.fps, frames, lift }),
  );
  try {
    const { result, ...drawn } = JSON.parse(
      (await python.runPythonAsync(ANALYZE)) as string,
    ) as CoreOutput;
    return { result, track: { ...clock, ...drawn } };
  } catch (error) {
    if (error instanceof python.ffi.PythonError && error.type === "NoPersonDetectedError")
      throw new ClipError("nobody");
    throw error;
  }
}

/** What the pose model saw in one frame: 33 points as [x, y, visibility], or null with nobody in it. */
type Points = number[][] | null;

async function readPoses(
  track: InputVideoTrack,
  part: TimeSpan | null,
  processor: Processor,
  onProgress: OnProgress,
): Promise<Omit<PoseTrack, "lines" | "movement"> & { frames: Points[] }> {
  onProgress("model", 0);
  const { averagePacketRate: fps, packetCount } = await track.computePacketStats();
  const { displayWidth: width, displayHeight: height } = track;
  const landmarker = await PoseLandmarker.createFromOptions(
    await FilesetResolver.forVisionTasks(ASSETS),
    {
      baseOptions: { modelAssetPath: `${ASSETS}pose_landmarker_full.task`, delegate: processor },
      runningMode: "VIDEO",
      numPoses: 1,
    },
  );
  try {
    onProgress("frames", 0);
    const expected = part ? (part.end_s - part.start_s) * fps : packetCount;
    const frames: Points[] = [];
    const times: number[] = [];
    const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
    const canvas = new OffscreenCanvas(Math.round(width * scale), Math.round(height * scale));
    const context = canvas.getContext("2d", { willReadFrequently: processor === "CPU" });
    if (!context) throw new Error("no canvas");
    for await (const sample of new VideoSampleSink(track).samples(part?.start_s, part?.end_s)) {
      sample.draw(context, 0, 0, canvas.width, canvas.height);
      times.push(sample.timestamp);
      sample.close();
      // The same clock as the core, which times a frame by its number.
      const at = Math.round((frames.length * 1000) / fps);
      const [pose] = landmarker.detectForVideo(canvas, at).landmarks;
      frames.push(pose ? pose.map((p) => [p.x * width, p.y * height, p.visibility]) : null);
      if (frames.length % 10 === 0) {
        onProgress("frames", frames.length / expected);
        await new Promise((resolve) => setTimeout(resolve)); // lets the page paint
      }
    }
    onProgress("python", 1); // it may still be loading
    return { fps, times, frames, width, height };
  } finally {
    landmarker.close();
  }
}

/** Python with the core's own files in it. */
async function loadCore() {
  const python = await loadPyodide({ indexURL: ASSETS });
  await python.loadPackage(["numpy", "pydantic", "pyyaml"], { messageCallback: () => undefined });
  const { FS } = python as unknown as PythonInside;
  for (const [path, text] of Object.entries(PYTHON)) {
    const target = path.replace("../../../", "/core/");
    FS.mkdirTree(target.slice(0, target.lastIndexOf("/")));
    FS.writeFile(target, text);
  }
  return python;
}
