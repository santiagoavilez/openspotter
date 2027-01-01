import { type RefObject, useEffect, useState } from "react";
import type { PlayerControls } from "../components/Player";

/** The time of the frame on screen. `currentTime` runs ahead of it, and the line would too. */
export function useFrameTime(player: RefObject<PlayerControls | null>): number {
  const [time, setTime] = useState(0);
  useEffect(() => {
    const el = player.current?.video;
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
  }, [player]);
  return time;
}
