// The files a coach picked. They stay in the browser: nothing here reads or sends their content.
import { type Lift, LIFTS } from "./labels";

export interface Clip {
  name: string;
  file: File;
  /** From the folder or file name (videos/squat/..., bench-side-001.mp4); null when neither says. */
  guess: Lift | null;
}

const VIDEO = /\.(mp4|mov|m4v|webm|mkv|avi)$/i;

export function pickClips(files: Iterable<File>): { clips: Clip[]; repeated: string[] } {
  const clips = new Map<string, Clip>();
  const repeated = new Set<string>();
  for (const file of files) {
    if (!VIDEO.test(file.name)) continue;
    // The CSV names a clip by its file name only, so two with the same name cannot be told apart.
    if (clips.has(file.name)) repeated.add(file.name);
    const path = `${file.webkitRelativePath}/${file.name}`.toLowerCase();
    clips.set(file.name, { name: file.name, file, guess: LIFTS.find((l) => path.includes(l)) ?? null });
  }
  for (const name of repeated) clips.delete(name);
  return {
    clips: [...clips.values()].sort((a, b) => a.name.localeCompare(b.name)),
    repeated: [...repeated],
  };
}
