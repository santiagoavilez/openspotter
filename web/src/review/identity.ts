// Whether a chosen file is the clip of a saved analysis. No React here.
import { ALL_FORMATS, BlobSource, Input } from "mediabunny";
import { contentId } from "../clips";

export interface ClipIdentity {
  name: string;
  content: string;
  /** Null when the file is not a video this page can read. */
  duration_s: number | null;
}

export async function identify(file: File): Promise<ClipIdentity> {
  return { name: file.name, content: await contentId(file), duration_s: await durationOf(file) };
}

async function durationOf(file: File): Promise<number | null> {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    if (!(await input.canRead())) return null;
    return (await (await input.getPrimaryVideoTrack())?.computeDuration()) ?? null;
  } catch {
    return null; // cut short or damaged
  } finally {
    input.dispose();
  }
}

/** A converted copy can gain or lose a few frames at the end. */
const SAME_LENGTH_S = 0.1;

/** A phone may convert a video when it is picked: another file, with the same length. The name does not
 * count, because Android's gallery changes it. */
export function compareClips(
  saved: ClipIdentity,
  chosen: ClipIdentity,
): "same" | "likely" | "other" {
  if (saved.content === chosen.content) return "same";
  if (saved.duration_s === null || chosen.duration_s === null) return "other";
  return Math.abs(saved.duration_s - chosen.duration_s) <= SAME_LENGTH_S ? "likely" : "other";
}
