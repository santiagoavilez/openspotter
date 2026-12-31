// The skeleton drawn over the video, frame by frame, and the clock of the frames. No React here.

export type Point = [x: number, y: number];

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

/** The line to draw at a moment of the video. */
export const lineAt = (track: PoseTrack, time: number): Point[] | null =>
  track.lines[frameAt(track, time)] ?? null;
