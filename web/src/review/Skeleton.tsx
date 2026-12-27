import { type RefObject, useEffect, useState } from "react";
import { useCopy } from "../language";
import { lineAt, type PoseTrack } from "./track";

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

/** The lifter's skeleton over the video, or on its own with the picture hidden. */
export function Skeleton({
  video,
  track,
}: {
  video: RefObject<HTMLVideoElement | null>;
  track: PoseTrack;
}) {
  const t = useCopy().review;
  const [alone, setAlone] = useState(false);
  const line = lineAt(track, useFrameTime(video));
  const { width, height } = track;
  const size = Math.max(width, height) / 100;
  return (
    <>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 size-full ${alone ? "bg-black" : ""}`}
      >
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
      <button
        type="button"
        aria-pressed={alone}
        onClick={() => setAlone(!alone)}
        className={`absolute top-2 right-2 min-h-11 btn ${alone ? "border-plate text-plate" : ""}`}
      >
        {t.skeletonAlone}
      </button>
    </>
  );
}
