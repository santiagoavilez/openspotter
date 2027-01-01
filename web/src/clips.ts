// The files a coach picked. They stay in the browser: nothing here sends their content.
import { type Lift, LIFTS } from "./labels";

export interface Clip {
  /** Name, size and fingerprint: another video with the same name must not inherit this one's labels. */
  id: string;
  name: string;
  file: File;
  /** From the folder or file name (videos/squat/..., bench-side-001.mp4); null when neither says. */
  guess: Lift | null;
}

/** The file name first, then its folders from the closest one. A name with two lifts says nothing. */
function guessLift(file: File): Lift | null {
  const names = [file.name, ...file.webkitRelativePath.split("/").slice(0, -1).reverse()];
  for (const name of names) {
    const found = LIFTS.filter((l) => name.toLowerCase().includes(l));
    if (found.length === 1) return found[0] ?? null;
  }
  return null;
}

const SAMPLE = 64 * 1024;

/**
 * FNV-1a over the start, middle and end of the file: enough to tell two videos of the same size
 * apart without reading hundreds of MB. Not crypto.subtle: browsers hide it on plain http.
 */
async function fingerprint(file: File): Promise<string> {
  const starts = [0, Math.floor((file.size - SAMPLE) / 2), file.size - SAMPLE];
  let hash = 0x811c9dc5;
  for (const start of starts.map((s) => Math.max(s, 0))) {
    const bytes = new Uint8Array(await file.slice(start, start + SAMPLE).arrayBuffer());
    for (const byte of bytes) hash = Math.imul(hash ^ byte, 0x01000193);
  }
  return (hash >>> 0).toString(16);
}

/** The same for every copy of a file, whatever its name. */
export const contentId = async (file: File) => `${file.size}|${await fingerprint(file)}`;

/** 1000326545.mp4: the number Android's gallery gives instead of the name, which the CSV needs. */
export const lostName = (clip: Clip) => /^1\d{9}\.\w+$/.test(clip.name);

const VIDEO = /\.(mp4|mov|m4v|webm|mkv|avi)$/i;

export async function pickClips(
  files: Iterable<File>,
): Promise<{ clips: Clip[]; repeated: string[] }> {
  const videos = new Map<string, File>();
  const repeated = new Set<string>();
  for (const file of files) {
    if (!VIDEO.test(file.name)) continue;
    // The CSV names a clip by its file name only, so two with the same name cannot be told apart.
    if (videos.has(file.name)) repeated.add(file.name);
    videos.set(file.name, file);
  }
  for (const name of repeated) videos.delete(name);
  const clips = await Promise.all(
    [...videos.values()].map(async (file) => ({
      id: `${file.name}|${await contentId(file)}`,
      name: file.name,
      file,
      guess: guessLift(file),
    })),
  );
  return { clips: clips.sort((a, b) => a.name.localeCompare(b.name)), repeated: [...repeated] };
}
