// The skeleton drawn over the video, frame by frame, and the clock of the frames. No React here.

type Point = [x: number, y: number];

export interface PoseTrack {
  /** The rate the core times frames with. A phone's real one varies: `times` has it. */
  fps: number;
  /** When each frame is shown in the video, in seconds. */
  times: number[];
  /** The line to draw on each frame, from end to end, or null where the lifter was not seen. */
  lines: (Point[] | null)[];
  /** The size of the picture the points are measured on. */
  width: number;
  height: number;
}

/** Browsers round times: asking for the exact start of a frame can show the one before it. */
const ROUNDING_S = 0.001;

/** The result says 3.2 s counting frames at a steady rate; this is where the video shows that frame.
 * shortcut: the result rounds to 0.01 s, so above 100 fps this can be one frame off, under 10 ms; to be
 * exact the core would have to give the frame's number. */
export function videoTime({ fps, times }: PoseTrack, seconds: number): number {
  const frame = Math.min(Math.round(seconds * fps), times.length - 1);
  return (times[frame] ?? seconds) + ROUNDING_S;
}

/** The line to draw at a moment of the video. */
export function lineAt({ times, lines }: PoseTrack, time: number): Point[] | null {
  const frame = times.findLastIndex((at) => at <= time + ROUNDING_S);
  return lines[Math.max(frame, 0)] ?? null;
}
