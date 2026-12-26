// The files a coach picked. They stay in the browser: nothing here reads or sends their content.
import { type Lift, LIFTS } from "./labels";

export interface Clip {
  /** Name and size: another video with the same name must not inherit this one's labels. */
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

const VIDEO = /\.(mp4|mov|m4v|webm|mkv|avi)$/i;

export function pickClips(files: Iterable<File>): { clips: Clip[]; repeated: string[] } {
  const clips = new Map<string, Clip>();
  const repeated = new Set<string>();
  for (const file of files) {
    if (!VIDEO.test(file.name)) continue;
    // The CSV names a clip by its file name only, so two with the same name cannot be told apart.
    if (clips.has(file.name)) repeated.add(file.name);
    const id = `${file.name}|${file.size}`;
    clips.set(file.name, { id, name: file.name, file, guess: guessLift(file) });
  }
  for (const name of repeated) clips.delete(name);
  return {
    clips: [...clips.values()].sort((a, b) => a.name.localeCompare(b.name)),
    repeated: [...repeated],
  };
}
