// The skeleton drawn over the video, frame by frame, and the clock of the frames. No React here.

export type Point = [x: number, y: number];

export interface PoseTrack {
  /** The rate the core times frames with. A phone's real one varies: `times` has it. */
  fps: number;
  /** When each frame is shown in the video, in seconds. */
  times: number[];
  /** The line to draw on each frame, from end to end, or null where the lifter was not seen. */
  lines: (Point[] | null)[];
  /** How far the hip (squat) or the bar is from its rest position on each frame, in body lengths. */
  movement: number[];
  /** The size of the picture the points are measured on. */
  width: number;
  height: number;
}

/** The seconds of the video where the analyzed part starts and ends. */
export const ends = ({ times }: PoseTrack) => ({ first: times[0] ?? 0, last: times.at(-1) ?? 0 });

/** Browsers round times: asking for the exact start of a frame can show the one before it. */
const ROUNDING_S = 0.001;

/** The frame of a moment of the result. */
export const frameOf = ({ fps, times }: PoseTrack, seconds: number) =>
  Math.min(Math.round(seconds * fps), times.length - 1);

/** The frame on screen at a moment of the video. */
export const frameAt = ({ times }: PoseTrack, time: number) =>
  Math.max(
    times.findLastIndex((at) => at <= time + ROUNDING_S),
    0,
  );

/** The result says 3.2 s counting frames at a steady rate; this is where the video shows that frame.
 * shortcut: the result rounds to 0.01 s, so above 100 fps this can be one frame off, under 10 ms; to be
 * exact the core would have to give the frame's number. */
export function videoTime(track: PoseTrack, seconds: number): number {
  return (track.times[frameOf(track, seconds)] ?? seconds) + ROUNDING_S;
}

/** A stretch of the result on the video's clock, so it matches the times of the player. */
export const spanText = (
  track: PoseTrack,
  { start_s, end_s }: { start_s: number; end_s: number },
) => `${videoTime(track, start_s).toFixed(1)}–${videoTime(track, end_s).toFixed(1)} s`;

/** A clip may show its first frame a little late, and the last one stays a moment on screen. */
const EDGE_S = 0.1;

/** The line to draw at a moment of the video: none on the parts that were not analyzed. */
export function lineAt(track: PoseTrack, time: number): Point[] | null {
  const { first, last } = ends(track);
  if (time < first - EDGE_S || time > last + EDGE_S) return null;
  return track.lines[frameAt(track, time)] ?? null;
}

/** How far to each side of a frame `steadied` looks, in seconds. */
const STEADY_S = 0.1;

/** The mean of what is left without the highest and lowest third: one wild frame does not move it. */
function steadyMean(values: number[]): number {
  const cut = Math.floor(values.length / 3);
  const kept = values.toSorted((a, b) => a - b).slice(cut, values.length - cut);
  return kept.reduce((sum, value) => sum + value, 0) / kept.length;
}

/** The same track without the shake of the landmarks, only to draw it: the numbers are already measured. */
export function steadied(track: PoseTrack): PoseTrack {
  const { times } = track;
  let first = 0;
  let end = 0;
  const lines = track.lines.map((line, frame) => {
    const now = times[frame] ?? 0;
    while ((times[first] ?? now) < now - STEADY_S - ROUNDING_S) first++;
    while ((times[end] ?? Infinity) <= now + STEADY_S + ROUNDING_S) end++;
    if (!line) return null;
    const near = track.lines.slice(first, end);
    const along = (joint: number, axis: 0 | 1) =>
      steadyMean(near.flatMap((other) => other?.[joint]?.[axis] ?? []));
    return line.map((_, joint): Point => [along(joint, 0), along(joint, 1)]);
  });
  return { ...track, lines };
}
