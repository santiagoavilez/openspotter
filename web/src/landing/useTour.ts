import { type RefObject, useEffect, useEffectEvent } from "react";
import type { PlayerControls } from "../components/Player";

/** Plays a part of the clip once, when it comes into view, and says when it ends. Whoever pauses or moves
 * the clip takes over. It goes straight to the end for those who asked for less motion, or when the
 * browser does not play by itself (a phone saving battery) or the clip does not load. */
export function useTour(
  player: RefObject<PlayerControls | null>,
  { from, to }: { from: number; to: number },
  onEnd: () => void,
) {
  const end = useEffectEvent(onEnd);
  useEffect(() => {
    const el = player.current?.video;
    if (!el) return;
    const over = new AbortController();
    const { signal } = over;
    let frame = 0;
    const follow = () => {
      if (signal.aborted) return;
      if (el.currentTime < to) frame = requestAnimationFrame(follow);
      else {
        over.abort();
        end();
      }
    };
    const start = () => {
      if (!el.paused || el.currentTime > 0) return; // someone was faster
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
        end();
        return;
      }
      el.currentTime = from;
      el.play().then(
        () => {
          el.addEventListener("pause", () => over.abort(), { signal });
          follow();
        },
        (error: unknown) => {
          if (error instanceof DOMException && error.name === "NotAllowedError") end();
        },
      );
    };
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        if (el.error) end();
        else if (el.readyState >= HTMLMediaElement.HAVE_METADATA) start();
        else {
          el.addEventListener("loadedmetadata", start, { once: true, signal });
          el.addEventListener("error", () => end(), { once: true, signal });
        }
      },
      { threshold: 0.6 },
    );
    observer.observe(el);
    return () => {
      over.abort();
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [player, from, to]);
}
