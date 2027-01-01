import { type ReactNode, useMemo, useState } from "react";
import { useCopy } from "../language";
import type { Analysis } from "./analyze";
import type { Rep } from "./calls";
import { ghostAt, ghostOf } from "./ghost";
import { pointToMark } from "./measures";
import { frameAt, frameOf, lineAt, steadied } from "./track";

/** The lifter's skeleton over the video, or on its own with the picture hidden, and the clean rep's as a
 * ghost under it. */
export function Skeleton({
  analysis,
  time,
  selected,
}: {
  analysis: Analysis;
  /** The second of the video on screen. */
  time: number;
  /** The rep whose fault is marked on the body while it lasts. */
  selected: Rep | null;
}) {
  const t = useCopy().review;
  const [alone, setAlone] = useState(false);
  const [haunted, setHaunted] = useState(true);
  const drawn = useMemo(() => ({ ...analysis, track: steadied(analysis.track) }), [analysis]);
  const line = lineAt(drawn.track, time);
  const ghost = ghostOf(analysis.result);
  const ghostLine = haunted ? ghostAt(drawn, time) : null;
  const { width, height } = analysis.track;
  const marked =
    selected && isDuring(analysis, selected, time) ? pointToMark(analysis.result, selected) : null;
  const spot = marked === null ? null : line?.[marked];
  const size = Math.max(width, height) / 300;
  return (
    <>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 size-full ${alone ? "bg-black" : ""}`}
      >
        {ghostLine && (
          <polyline
            points={ghostLine.join(" ")}
            strokeWidth={size}
            strokeDasharray={size * 2.5}
            strokeLinejoin="round"
            className="fill-none stroke-plate"
          />
        )}
        {line && (
          <>
            {/* The dark edge keeps the line visible over light clothes and walls. */}
            <polyline
              points={line.join(" ")}
              strokeWidth={size * 2}
              strokeLinejoin="round"
              className="fill-none stroke-hall/60"
            />
            <polyline
              points={line.join(" ")}
              strokeWidth={size}
              strokeLinejoin="round"
              className="fill-none stroke-chalk"
            />
            {line.map(([x, y], i) => (
              <circle
                key={i}
                cx={x}
                cy={y}
                r={size * 1.4}
                strokeWidth={size * 0.7}
                className="fill-hall stroke-chalk"
              />
            ))}
          </>
        )}
        {spot && (
          <circle
            cx={spot[0]}
            cy={spot[1]}
            r={size * 6}
            strokeWidth={size * 1.5}
            className="fill-none stroke-red-light"
          />
        )}
      </svg>
      <div className="absolute inset-x-2 top-2 flex flex-wrap justify-end gap-2">
        {ghost.kind === "rep" && (
          <Toggle on={haunted} onChange={setHaunted}>
            {t.ghost(ghost.rep.n)}
          </Toggle>
        )}
        <Toggle on={alone} onChange={setAlone}>
          {t.skeletonAlone}
        </Toggle>
      </div>
    </>
  );
}

function isDuring({ track }: Analysis, { start_s, end_s }: Rep, time: number) {
  const frame = frameAt(track, time);
  return frameOf(track, start_s) <= frame && frame <= frameOf(track, end_s);
}

function Toggle({
  on,
  onChange,
  children,
}: {
  on: boolean;
  onChange: (on: boolean) => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => onChange(!on)}
      className={`min-h-11 btn ${on ? "border-plate text-plate" : ""}`}
    >
      {children}
    </button>
  );
}
