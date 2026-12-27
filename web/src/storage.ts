// Labels survive a reload in this browser's localStorage. The videos do not: they are picked again.
import { type ClipLabels, faultsFor, LIFTS } from "./labels";

const KEY = "openspotter.labels.v1";

export interface Saved {
  coachId: string;
  /** By `Clip.id`. */
  clips: Record<string, ClipLabels>;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

function isClip(v: unknown): v is ClipLabels {
  if (!isObject(v) || typeof v.done !== "boolean" || !Array.isArray(v.reps)) return false;
  const lift = LIFTS.find((l) => l === v.lift);
  if (!lift && v.lift !== null) return false;
  const known: string[] = lift ? faultsFor(lift).map(([fault]) => fault) : [];
  return v.reps.every(
    (r: unknown) =>
      isObject(r) &&
      typeof r.time === "number" &&
      typeof r.notes === "string" &&
      Array.isArray(r.faults) &&
      r.faults.every((f: unknown) => known.some((k) => k === f)),
  );
}

/** Clips that do not parse are left out one by one, so one bad entry does not lose the rest. */
export function parse(text: string | null): Saved {
  let data: unknown = null;
  try {
    data = JSON.parse(text ?? "null");
  } catch {
    // Not ours or cut short: start empty.
  }
  if (!isObject(data)) return { coachId: "", clips: {} };
  const clips = isObject(data.clips) ? data.clips : {};
  return {
    coachId: typeof data.coachId === "string" ? data.coachId : "",
    clips: Object.fromEntries(
      Object.entries(clips).filter((e): e is [string, ClipLabels] => isClip(e[1])),
    ),
  };
}

export function load(): Saved {
  try {
    return parse(localStorage.getItem(KEY));
  } catch {
    return parse(null); // storage blocked by the browser
  }
}

/** False when the browser refused (private mode, full): the page must say labels are not kept. */
export function save(saved: Saved): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
    return true;
  } catch {
    return false;
  }
}

/** Calls back when another tab of this page saves. Returns how to stop. */
export function onOtherTabSave(callback: () => void): () => void {
  const listen = (e: StorageEvent) => {
    if (e.key === KEY && e.newValue !== null) callback();
  };
  window.addEventListener("storage", listen);
  return () => window.removeEventListener("storage", listen);
}
