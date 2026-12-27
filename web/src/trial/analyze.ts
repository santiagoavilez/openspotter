// A clip in, the core's result out, all inside the browser. The numbers come from the same Python as
// the command line: only the video reader and the pose model's runtime are different.
import { FilesetResolver, PoseLandmarker } from "@mediapipe/tasks-vision";
import { ALL_FORMATS, BlobSource, Input, VideoSampleSink } from "mediabunny";
import { loadPyodide } from "pyodide";
import type { Lift } from "../labels";
import type { ResultV1 } from "../types/result";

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
from openspotter.analysis import analyze
from openspotter.pose.base import FramePose, PoseSequence
from openspotter.rules import default_rules_path, load_rules


def pose(points):
    if points is None:
        return None
    points = np.array(points)
    return FramePose(xy=points[:, :2], visibility=points[:, 2])


clip = json.loads(payload)
seq = PoseSequence(fps=clip["fps"], frames=[pose(points) for points in clip["frames"]])
analyze(seq, load_rules(default_rules_path(clip["lift"]))).model_dump_json()
`;

/** The long side the pose model sees. Bigger clips are shrunk: reading 4K pixels back is slow. */
const MAX_SIDE = 960;

export type Processor = "GPU" | "CPU";
export type Step = "model" | "frames" | "python" | "analysis";

export interface Analysis {
  result: ResultV1;
  clip: { width: number; height: number; fps: number; frames: number; codec: string | null };
  /** Seconds spent in each step. */
  seconds: Record<Step, number>;
}

/** The parts of Pyodide used here that its own types leave open. */
interface Python {
  FS: { mkdirTree(path: string): void; writeFile(path: string, text: string): void };
  globals: { set(name: string, value: string): void };
}

export async function analyzeClip(
  file: File,
  lift: Lift,
  processor: Processor,
  onProgress: (step: Step, done: number) => void,
): Promise<Analysis> {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    return await analyzeInput(input, lift, processor, onProgress);
  } finally {
    input.dispose();
  }
}

async function analyzeInput(
  input: Input,
  lift: Lift,
  processor: Processor,
  onProgress: (step: Step, done: number) => void,
): Promise<Analysis> {
  const seconds = { model: 0, frames: 0, python: 0, analysis: 0 };
  const timed = async <T>(step: Step, work: () => Promise<T>) => {
    onProgress(step, 0);
    const start = performance.now();
    const value = await work();
    seconds[step] = Math.round(performance.now() - start) / 1000;
    return value;
  };
  const assets = new URL("./", document.baseURI).href;

  const track = await input.getPrimaryVideoTrack();
  if (!track) throw new Error("no video track");
  if (!(await track.canDecode())) throw new Error(`cannot decode ${track.codec ?? "this codec"}`);
  const { averagePacketRate: fps, packetCount } = await track.computePacketStats();
  const { displayWidth: width, displayHeight: height, codec } = track;

  const landmarker = await timed("model", async () =>
    PoseLandmarker.createFromOptions(await FilesetResolver.forVisionTasks(assets), {
      baseOptions: { modelAssetPath: `${assets}pose_landmarker_full.task`, delegate: processor },
      runningMode: "VIDEO",
      numPoses: 1,
    }),
  );

  const frames: (number[][] | null)[] = [];
  try {
    await timed("frames", async () => {
      const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
      const canvas = new OffscreenCanvas(Math.round(width * scale), Math.round(height * scale));
      const context = canvas.getContext("2d", { willReadFrequently: processor === "CPU" });
      if (!context) throw new Error("no canvas");
      for await (const sample of new VideoSampleSink(track).samples()) {
        sample.draw(context, 0, 0, canvas.width, canvas.height);
        sample.close();
        // The same clock as the core, which times a frame by its number.
        const at = Math.round((frames.length * 1000) / fps);
        const [pose] = landmarker.detectForVideo(canvas, at).landmarks;
        frames.push(pose ? pose.map((p) => [p.x * width, p.y * height, p.visibility]) : null);
        if (frames.length % 10 === 0) {
          onProgress("frames", frames.length / packetCount);
          await new Promise((resolve) => setTimeout(resolve)); // lets the page paint
        }
      }
    });
  } finally {
    landmarker.close();
  }

  const python = await timed("python", async () => {
    const python = await loadPyodide({ indexURL: assets });
    await python.loadPackage(["numpy", "pydantic", "pyyaml"], { messageCallback: () => undefined });
    const { FS } = python as unknown as Python;
    for (const [path, text] of Object.entries(PYTHON)) {
      const target = path.replace("../../../", "/core/");
      FS.mkdirTree(target.slice(0, target.lastIndexOf("/")));
      FS.writeFile(target, text);
    }
    return python;
  });
  const json = await timed("analysis", async () => {
    (python as unknown as Python).globals.set("payload", JSON.stringify({ fps, lift, frames }));
    return (await python.runPythonAsync(ANALYZE)) as string;
  });
  return {
    result: JSON.parse(json) as ResultV1,
    clip: { width, height, fps, frames: frames.length, codec },
    seconds,
  };
}
