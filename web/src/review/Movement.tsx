import { memo, type MouseEvent, type PointerEvent } from "react";
import type { Lift } from "../labels";
import { useCopy } from "../language";
import type { Analysis } from "./analyze";
import { callFor, type Rep } from "./calls";
import { curve, type PhaseKind, phases, spanOf } from "./phases";
import { ends, frameOf, type Point, type PoseTrack } from "./track";

const STROKES: Record<PhaseKind, string> = {
  up: "stroke-up",
  hold: "stroke-hold",
  down: "stroke-down",
};
const SWATCHES: Record<PhaseKind, string> = { up: "bg-up", hold: "bg-hold", down: "bg-down" };

/** The name of a phase next to its color. */
export function PhaseName({ kind, lift }: { kind: PhaseKind; lift: Lift }) {
  const t = useCopy().review;
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden="true" className={`h-1 w-3 shrink-0 rounded-full ${SWATCHES[kind]}`} />
      {t.phases(lift)[kind]}
    </span>
  );
}

/** Where a moment falls across the chart, in percent. */
const across = (track: PoseTrack, at: number) => {
  const { first, last } = ends(track);
  return last > first ? Math.min(Math.max((at - first) / (last - first), 0), 1) * 100 : 0;
};

/** Drawn once: the page follows the video frame by frame, and a long clip has thousands of points. */
const Curve = memo(function Curve({ analysis: { result, track } }: { analysis: Analysis }) {
  const t = useCopy().review;
  const reps: Rep[] = result.reps;
  const [lowest, highest] = [Math.min(...track.movement), Math.max(...track.movement)];
  const height = (distance: number) => {
    const away = 4 + (92 * (distance - lowest)) / (highest - lowest || 1);
    return result.lift === "deadlift" ? 100 - away : away; // the others start by going down
  };
  const draw = (pieces: Point[][], stroke: string, key: string) =>
    pieces.map((piece, i) => (
      <polyline
        key={`${key}-${i}`}
        points={piece.map(([at, distance]) => `${across(track, at)},${height(distance)}`).join(" ")}
        vectorEffect="non-scaling-stroke"
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
        className={`fill-none ${stroke}`}
      />
    ));
  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      role="img"
      aria-label={t.movementMeans}
      className="absolute inset-x-0 top-7 bottom-1 h-[calc(100%-2rem)] w-full"
    >
      {draw(curve(track, 0, track.times.length - 1), "stroke-dust/50", "all")}
      {reps
        .filter((rep) => callFor(rep).gates.length === 0)
        .flatMap((rep) =>
          phases(rep).map(({ kind, start_s, end_s }) =>
            draw(
              curve(track, frameOf(track, start_s), frameOf(track, end_s)),
              STROKES[kind],
              `${rep.n}-${kind}`,
            ),
          ),
        )}
    </svg>
  );
});

/** How the hip or the bar moved through the clip, with the phases of each judged rep in color. Touching it
 * takes the video there; the player's bar does the same from a keyboard. */
export function Movement({
  analysis,
  time,
  selected,
  onSeek,
}: {
  analysis: Analysis;
  /** The second of the video on screen. Without a video, neither this nor `onSeek`. */
  time?: number;
  selected: number | null;
  onSeek?: (time: number) => void;
}) {
  const { result, track } = analysis;
  const t = useCopy().review;
  const reps: Rep[] = result.reps;
  const { first, last } = ends(track);
  const seek = (e: PointerEvent | MouseEvent) => {
    const box = e.currentTarget.getBoundingClientRect();
    const along = Math.min(Math.max((e.clientX - box.left) / box.width, 0), 1);
    onSeek?.(first + along * (last - first));
  };
  return (
    <section className="grid gap-2">
      <h2 className="font-display text-2xl font-semibold uppercase">{t.movement[result.lift]}</h2>
      <div
        className={`relative h-36 touch-pan-y overflow-hidden rounded-lg border border-rail bg-stand ${onSeek ? "cursor-pointer" : ""}`}
        onClick={seek}
        onPointerMove={(e) => {
          // A finger going up or down is scrolling the page.
          if (e.buttons > 0 && Math.abs(e.movementX) > Math.abs(e.movementY)) seek(e);
        }}
      >
        {reps.map((rep, i) => {
          const [start, end] = spanOf(track, rep);
          return (
            <span
              key={rep.n}
              aria-hidden="true"
              style={{
                left: `${across(track, start)}%`,
                width: `${across(track, end) - across(track, start)}%`,
              }}
              className={`absolute inset-y-0 pt-1 text-center text-sm ${
                selected === i ? "bg-rail/60 text-chalk" : "text-dust"
              }`}
            >
              {rep.n}
            </span>
          );
        })}
        <Curve analysis={analysis} />
        {time !== undefined && (
          <span
            aria-hidden="true"
            style={{ left: `${across(track, time)}%` }}
            className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-chalk"
          />
        )}
      </div>
      <p className="text-sm text-dust">
        {onSeek && t.movementHow} {t.movementGray}
      </p>
    </section>
  );
}
