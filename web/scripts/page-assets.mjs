// Puts what the pages load (MediaPipe, the pose model, Python, the demo clip) next to them, so they only
// ever talk to their own host. Downloads are checked by hash and kept between builds.
import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";

const web = new URL("../", import.meta.url);
const out = new URL("public/review/", web);
const demo = new URL("public/demo/", web);
const mediapipe = new URL("node_modules/@mediapipe/tasks-vision/wasm/", web);
const pyodide = new URL("node_modules/pyodide/", web);

const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task";
const MODEL_SHA256 = "5134a3aad27a58b93da0088d431f366da362b44e3ccfbe3462b3827a839011b1";

// Videos are never committed: the clip is a file of a release. Change it together with src/landing/demo.json.
const DEMO_URL =
  "https://github.com/santiagoavilez/openspotter/releases/download/v0.3.0/demo-deadlift-2.mp4";
const DEMO_SHA256 = "6e3ce97b9ab0382268bc808b4f6bb29e26c8075040a7495f9c66479eda75d74d";

const sha256 = (data) => createHash("sha256").update(data).digest("hex");

async function download(url, path, hash) {
  const kept = await readFile(path).catch(() => null);
  if (kept && sha256(kept) === hash) return;
  const response = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  const data = Buffer.from(await response.arrayBuffer());
  if (sha256(data) !== hash) throw new Error(`${url}: the hash does not match`);
  await writeFile(path, data);
}

const backend = new URL("../src/openspotter/pose/mediapipe_backend.py", web);
if (!(await readFile(backend, "utf8")).includes(MODEL_SHA256))
  throw new Error("The core uses another pose model: update MODEL_URL and MODEL_SHA256 here.");

for (const folder of [out, demo]) await mkdir(folder, { recursive: true });
for (const name of ["vision_wasm_internal.js", "vision_wasm_internal.wasm"])
  await copyFile(new URL(name, mediapipe), new URL(name, out));
for (const name of [
  "pyodide.asm.mjs",
  "pyodide.asm.wasm",
  "python_stdlib.zip",
  "pyodide-lock.json",
])
  await copyFile(new URL(name, pyodide), new URL(name, out));

const { version } = JSON.parse(await readFile(new URL("package.json", pyodide), "utf8"));
const lock = JSON.parse(await readFile(new URL("pyodide-lock.json", pyodide), "utf8"));
const wheels = new Set(["numpy", "pydantic", "pyyaml"]);
for (const name of wheels) {
  const wheel = lock.packages[name.toLowerCase().replaceAll("_", "-")];
  for (const dependency of wheel.depends) wheels.add(dependency); // a Set visits what is added
  await download(
    `https://cdn.jsdelivr.net/pyodide/v${version}/full/${wheel.file_name}`,
    new URL(wheel.file_name, out),
    wheel.sha256,
  );
}
await download(MODEL_URL, new URL("pose_landmarker_full.task", out), MODEL_SHA256);
await download(DEMO_URL, new URL("deadlift.mp4", demo), DEMO_SHA256);
