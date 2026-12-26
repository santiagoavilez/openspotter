import { type RefObject, useEffect, useState } from "react";
import type { Rep } from "../labels";

const SPEEDS = [0.25, 0.5, 1] as const;
const FRAME_S = 1 / 30; // phone clips are 30 or 60 fps; the browser does not expose which

export const clock = (s: number) =>
  `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, "0")}`;

/** Plays one clip. Mount it with a `key` per clip, so nothing carries over between clips. */
export function Player({
  file,
  video,
  reps,
  selected,
  onMark,
  onSelect,
}: {
  file: File;
  video: RefObject<HTMLVideoElement | null>;
  reps: Rep[];
  selected: number | null;
  onMark: () => void;
  onSelect: (index: number) => void;
}) {
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<number>(1);
  const [broken, setBroken] = useState(false);
  const ready = duration > 0 && !broken; // before that, a mark would land at 0:00

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    const url = URL.createObjectURL(file);
    el.src = url;
    return () => {
      el.removeAttribute("src");
      URL.revokeObjectURL(url);
    };
  }, [file, video]);

  // timeupdate fires about 4 times a second: too coarse to follow a rep.
  useEffect(() => {
    if (!playing) return;
    let id = requestAnimationFrame(function tick() {
      setTime(video.current?.currentTime ?? 0);
      id = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(id);
  }, [playing, video]);

  const seek = (to: number) => {
    if (video.current) video.current.currentTime = Math.min(Math.max(to, 0), duration);
  };
  const toggle = () => {
    const el = video.current;
    if (el?.paused) el.play().catch(() => {}); // a clip that cannot play reports it in onError
    else el?.pause();
  };
  const step = (frames: number) => {
    video.current?.pause();
    seek((video.current?.currentTime ?? 0) + frames * FRAME_S);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const at = e.target instanceof HTMLElement ? e.target : null;
      if (e.ctrlKey || e.metaKey || e.altKey || at?.closest("textarea, input:not([type=range]), dialog")) return;
      if (e.key === " " && !at?.closest("button")) toggle();
      else if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "ArrowRight") step(1);
      else if (e.key.toLowerCase() === "m" && !e.repeat && ready) onMark();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const percent = (t: number) => `${duration ? Math.min((t / duration) * 100, 100) : 0}%`;

  return (
    <section aria-label="Video" className="min-w-0">
      <div className="relative overflow-hidden rounded-lg border border-rail bg-black">
        <video
          ref={video}
          playsInline
          muted
          preload="auto"
          className="h-[52dvh] w-full object-contain lg:h-[62dvh]"
          onClick={toggle}
          onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
          onError={() => setBroken(true)}
        />
        {broken && (
          <p role="alert" className="absolute inset-0 grid place-items-center bg-hall p-8 text-center">
            This browser cannot play this clip. Try Chrome or Edge, or ask for an H.264 MP4 copy
            with the same file name.
          </p>
        )}
      </div>

      <div className="relative mt-5 h-9">
        <input
          type="range"
          aria-label="Position in the clip"
          aria-valuetext={clock(time)}
          min={0}
          max={duration || 1}
          step={0.01}
          value={time}
          onChange={(e) => seek(Number(e.target.value))}
          className="absolute inset-x-0 top-1/2 m-0 h-9 w-full -translate-y-1/2 cursor-pointer opacity-0 peer"
        />
        <div className="pointer-events-none absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-rail outline-offset-4 outline-plate peer-focus-visible:outline-2">
          <div className="h-full rounded-full bg-dust" style={{ width: percent(time) }} />
        </div>
        <div
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-plate"
          style={{ left: percent(time) }}
        />
        {reps.map((rep, i) => (
          <button
            key={`${rep.time}-${i}`}
            type="button"
            aria-label={`Rep ${i + 1} at ${clock(rep.time)}, ${rep.faults.length ? "with faults" : "no faults"}`}
            onClick={() => onSelect(i)}
            style={{ left: percent(rep.time) }}
            className={`absolute top-1/2 size-6 -translate-1/2 animate-light rounded-full text-sm font-semibold ${
              rep.faults.length ? "light-red text-chalk" : "light-white text-hall"
            } ${selected === i ? "ring-2 ring-plate ring-offset-2 ring-offset-hall" : ""}`}
          >
            {i + 1}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" className="btn w-20" onClick={toggle} disabled={!ready}>
          {playing ? "Pause" : "Play"}
        </button>
        <button type="button" className="btn" aria-label="Back one frame" onClick={() => step(-1)}>
          ←
        </button>
        <button type="button" className="btn" aria-label="Forward one frame" onClick={() => step(1)}>
          →
        </button>
        <span className="px-2 font-display text-2xl font-semibold tabular-nums">{clock(time)}</span>
        <div role="group" aria-label="Speed" className="flex gap-1">
          {SPEEDS.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={speed === s}
              className={`btn ${speed === s ? "border-plate text-plate" : "text-dust"}`}
              onClick={() => {
                setSpeed(s);
                if (video.current) video.current.playbackRate = s;
              }}
            >
              {s}×
            </button>
          ))}
        </div>
        <button type="button" className="btn-main ml-auto" onClick={onMark} disabled={!ready}>
          Mark a rep (M)
        </button>
      </div>
    </section>
  );
}
