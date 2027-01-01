// The note for a set in openGym. In English it is the one exporters/opengym.py writes.
import type { Copy } from "../copy";
import type { ResultV1 } from "../types/result";
import { judgedReps } from "./calls";

const NOTE_MAX = 140; // openGym cuts a longer one, counting as JavaScript does

/** `text` cut at a word to fit in `room`, or empty when no word fits. */
function shorten(text: string, room: number): string {
  if (text.length <= room) return text;
  const words = text.split(" ");
  while (words.length > 0 && words.join(" ").length + 1 > room) words.pop();
  return words.length > 0 ? `${words.join(" ")}…` : "";
}

/** The main fix in one line, or null when no rep could be judged. Only the cue is ever cut. */
export function setNote(result: ResultV1, { note: t, cue: say }: Copy["review"]): string | null {
  const judged = judgedReps(result);
  if (judged === 0) return null;
  const draft = result.rules.status === "draft";
  const main = result.feedback?.[0];
  if (!main) return `openspotter: ${t.clean(judged, result.reps.length, draft)}`;
  const unit = t.units[main.unit];
  const head = `openspotter: ${t.fault(t.faults[main.flag], main.reps.length, judged, `${main.worst}${unit}`, `${main.limit}${unit}`, draft)}`;
  const cue = shorten(main.cue ? say(main.cue) : "", NOTE_MAX - `${head} ${t.cue} `.length);
  return cue ? `${head} ${t.cue} ${cue}` : head;
}
