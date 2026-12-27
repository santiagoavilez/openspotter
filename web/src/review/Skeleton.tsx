import { type ReactNode, type RefObject, useEffect, useState } from "react";
import { useCopy } from "../language";
import type { Analysis } from "./analyze";
import { ghostAt, ghostOf } from "./ghost";
import { lineAt } from "./track";

/** The time of the frame on screen. `currentTime` runs ahead of it, and the line would too. */
function useFrameTime(video: RefObject<HTMLVideoElement | null>): number {
  const [time, setTime] = useState(0);
  useEffect(() => {
    const el = video.current;
    if (!el) return;
    // Firefox before 132 has no frame callbacks: there the line can run a little ahead while playing.
    if (!("requestVideoFrameCallback" in HTMLVideoElement.prototype)) {
      let id = requestAnimationFrame(function tick() {
        setTime(el.currentTime);
        id = requestAnimationFrame(tick);
      });
      return () => cancelAnimationFrame(id);
    }
    let id = el.requestVideoFrameCallback(function onFrame(_now, { mediaTime }) {
      setTime(mediaTime);
      id = el.requestVideoFrameCallback(onFrame);
    });
    // Firefox gives no callback for a jump that interrupts playback.
    const onSeeked = () => setTime(el.currentTime);
    el.addEventListener("seeked", onSeeked);
    return () => {
      el.cancelVideoFrameCallback(id);
      el.removeEventListener("seeked", onSeeked);
    };
  }, [video]);
  return time;
}

/** The lifter's skeleton over the video, or on its own with the picture hidden, and the clean rep's as a
 * ghost under it. */
export function Skeleton({
  video,
  analysis,
}: {
  video: RefObject<HTMLVideoElement | null>;
  analysis: Analysis;
}) {
  const t = useCopy().review;
  const [alone, setAlone] = useState(false);
  const [haunted, setHaunted] = useState(true);
  const time = useFrameTime(video);
  const line = lineAt(analysis.track, time);
  const ghost = ghostOf(analysis.result);
  const ghostLine = haunted ? ghostAt(analysis, time) : null;
  const { width, height } = analysis.track;
  const size = Math.max(width, height) / 100;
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
            strokeWidth={size * 0.7}
            strokeDasharray={size}
            className="fill-none stroke-chalk"
          />
        )}
        {line && (
          <>
            <polyline
              points={line.join(" ")}
              strokeWidth={size}
              className="fill-none stroke-plate"
            />
            {line.map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r={size} className="fill-chalk" />
            ))}
          </>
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
