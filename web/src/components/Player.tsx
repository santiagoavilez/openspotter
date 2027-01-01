import { type ReactNode, type Ref, useEffect, useImperativeHandle, useRef, useState } from "react";
import { useCopy } from "../language";
import { useShortcuts } from "../shortcuts";
import { type Light, RepLight } from "./RepLight";

const SPEEDS = [0.25, 0.5, 1] as const;
const RETRIES = 3;
const FRAME_S = 1 / 30; // phone clips are 30 or 60 fps; the browser does not expose which

export const clock = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, "0")}`;

/** A rep on the timeline. */
export interface Mark {
  time: number;
  light: Light;
  label: string;
}

/** What the rest of the page can ask of the player. */
export interface PlayerControls {
  /** Stops the clip at a moment, over any seek or reload under way. */
  stopAt: (time: number) => void;
  /** To follow the picture frame by frame. */
  video: HTMLVideoElement | null;
}

/** Plays one clip. Mount it with a `key` per clip, so nothing carries over between clips. */
export function Player({
  ref,
  source,
  marks,
  selected,
  overlay,
  shortcuts = true,
  onMark,
  onSelect,
  onDuration,
}: {
  ref: Ref<PlayerControls>;
  /** The clip someone picked, or the address of one that comes with the page. */
  source: File | string;
  marks: Mark[];
  selected: number | null;
  /** Drawn over the picture, which `object-contain` fits in the box. */
  overlay?: ReactNode;
  /** Off where the keys belong to the page: space scrolls a long one. */
  shortcuts?: boolean;
  /** Marks a new rep. Without it the player only plays. */
  onMark?: (time: number) => void;
  onSelect: (index: number) => void;
  /** Says how long the clip is, once the browser knows. */
  onDuration?: (seconds: number) => void;
}) {
  const { player: t } = useCopy();
  const video = useRef<HTMLVideoElement>(null);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<number>(1);
  /** What the browser said when it gave up on the clip. */
  const [broken, setBroken] = useState<string | null>(null);
  /** Where to go once the current seek ends: a drag asks for many, and phones choke on a pile. */
  const wanted = useRef<number | null>(null);
  const failure = useRef({ at: 0, times: 0 });
  const resume = useRef<{ at: number; play: boolean } | null>(null);
  /** A clip that played once, or that has to be downloaded, may come back. */
  const canRetry = duration > 0 || typeof source === "string";
  const ready = duration > 0 && broken === null; // before that, a mark would land at 0:00

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    const url = typeof source === "string" ? source : URL.createObjectURL(source);
    el.src = url;
    return () => {
      el.removeAttribute("src");
      el.load(); // frees the decoder now: phones have few
      if (url !== source) URL.revokeObjectURL(url);
    };
  }, [source, video]);

  // timeupdate fires about 4 times a second: too coarse to follow a rep.
  useEffect(() => {
    if (!playing) return;
    let id = requestAnimationFrame(function tick() {
      if (wanted.current === null) setTime(video.current?.currentTime ?? 0);
      id = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(id);
  }, [playing, video]);

  /** Where the clip is or is about to be: what the clock shows. */
  const position = () => wanted.current ?? resume.current?.at ?? video.current?.currentTime ?? 0;
  const mark = () => onMark?.(position());
  const seek = (to: number) => {
    const el = video.current;
    if (!el) return;
    const at = Math.max(duration > 0 ? Math.min(to, duration) : to, 0);
    setTime(at);
    if (resume.current) resume.current.at = at;
    else if (el.seeking) wanted.current = at;
    else {
      wanted.current = null; // `seeking` ends before its event, which would go back to an older one
      el.currentTime = at;
    }
  };
  const stopAt = (time: number) => {
    video.current?.pause();
    if (resume.current) resume.current.play = false;
    seek(time);
  };
  useImperativeHandle(ref, () => ({ stopAt, video: video.current }));
  const reload = (at: number, play: boolean) => {
    resume.current = { at, play };
    wanted.current = null;
    setPlaying(false);
    video.current?.load();
  };
  // A phone can lose the decoder in the middle of a good clip, so one error is not the end of it.
  const recover = (el: HTMLVideoElement) => {
    const at = position();
    const play = resume.current?.play ?? !el.paused;
    const sameSpot = Math.abs(at - failure.current.at) < 1;
    failure.current = { at, times: sameSpot ? failure.current.times + 1 : 1 };
    if (duration > 0 && failure.current.times <= RETRIES) reload(at, play);
    else {
      resume.current = { at, play: false };
      setPlaying(false);
      setBroken(el.error ? `${el.error.code} ${el.error.message}` : "");
    }
  };
  const toggle = () => {
    const el = video.current;
    if (el?.paused)
      el.play().catch(() => undefined); // a clip that cannot play reports it in onError
    else el?.pause();
  };
  const step = (frames: number) => {
    stopAt(position() + frames * FRAME_S);
  };

  useShortcuts((e, onButton) => {
    if (!shortcuts) return;
    if (e.key === " " && !onButton) toggle();
    else if (e.key === "ArrowLeft") step(-1);
    else if (e.key === "ArrowRight") step(1);
    else if (onMark && e.key.toLowerCase() === "m" && !e.repeat && ready) mark();
    else return;
    e.preventDefault();
  });

  const percent = (t: number) => `${duration ? Math.min((t / duration) * 100, 100) : 0}%`;

  return (
    // On an upright phone it stays in view while the coach taps the faults below.
    <section
      aria-label={t.label}
      className="min-w-0 max-lg:portrait:sticky max-lg:portrait:top-0 max-lg:portrait:z-10 max-lg:portrait:-mx-4 max-lg:portrait:bg-hall max-lg:portrait:px-4 max-lg:portrait:pb-3"
    >
      <div className="relative overflow-hidden rounded-lg border border-rail bg-black">
        <video
          ref={video}
          playsInline
          muted
          preload="auto"
          className="h-[40dvh] w-full object-contain lg:h-[62dvh]"
          onClick={toggle}
          onLoadedMetadata={(e) => {
            const el = e.currentTarget;
            setDuration(el.duration);
            onDuration?.(el.duration);
            setBroken(null);
            const back = resume.current;
            resume.current = null;
            if (back) el.currentTime = back.at;
            if (back?.play) el.play().catch(() => undefined);
          }}
          onSeeked={(e) => {
            const at = wanted.current;
            wanted.current = null;
            if (at !== null) e.currentTarget.currentTime = at;
          }}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onTimeUpdate={(e) => {
            if (wanted.current === null && !resume.current) setTime(e.currentTarget.currentTime);
          }}
          onError={(e) => recover(e.currentTarget)}
        />
        {overlay}
        {broken !== null && (
          <div
            role="alert"
            className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-hall p-8 text-center"
          >
            <p>{canRetry ? t.stopped : t.cannotPlay}</p>
            {canRetry && (
              <button
                type="button"
                className="btn-main"
                onClick={() => {
                  failure.current.times = 0;
                  reload(resume.current?.at ?? 0, false);
                }}
              >
                {t.retry}
              </button>
            )}
            <p className="text-sm break-words text-dust">{broken}</p>
          </div>
        )}
      </div>

      <div className="relative mt-3 h-11">
        <input
          type="range"
          aria-label={t.position}
          aria-valuetext={clock(time)}
          min={0}
          max={duration || 1}
          step={0.01}
          value={time}
          disabled={!ready}
          onChange={(e) => stopAt(Number(e.target.value))}
          className="peer absolute inset-0 m-0 size-full cursor-pointer touch-none opacity-0"
        />
        <div className="pointer-events-none absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-rail outline-offset-4 outline-plate peer-focus-visible:outline-2">
          <div className="h-full rounded-full bg-dust" style={{ width: percent(time) }} />
        </div>
        <div
          className="pointer-events-none absolute top-1/2 size-6 -translate-1/2 rounded-full border-4 border-hall bg-plate"
          style={{ left: percent(time) }}
        />
      </div>
      {/* Below the bar, not on it: a new mark lands where the finger drags from. */}
      <div className="relative h-8">
        {marks.map((mark, i) => (
          <button
            key={`${mark.time}-${i}`}
            type="button"
            aria-label={mark.label}
            onClick={() => onSelect(i)}
            style={{ left: percent(mark.time) }}
            className={`absolute top-1/2 -translate-1/2 animate-light rounded-full ${
              selected === i ? "ring-2 ring-plate ring-offset-2 ring-offset-hall" : ""
            }`}
          >
            <RepLight light={mark.light} n={i + 1} size="small" />
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" className="w-20 btn" onClick={toggle} disabled={!ready}>
          {playing ? t.pause : t.play}
        </button>
        <button type="button" className="btn" aria-label={t.back} onClick={() => step(-1)}>
          ←
        </button>
        <button type="button" className="btn" aria-label={t.forward} onClick={() => step(1)}>
          →
        </button>
        <span className="px-2 font-display text-2xl font-semibold tabular-nums">{clock(time)}</span>
        <div role="group" aria-label={t.speed} className="flex gap-1">
          {SPEEDS.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={speed === s}
              className={`btn ${speed === s ? "border-plate text-plate" : "text-dust"}`}
              onClick={() => {
                setSpeed(s);
                if (!video.current) return;
                video.current.playbackRate = s;
                video.current.defaultPlaybackRate = s; // what a reload goes back to
              }}
            >
              {s}×
            </button>
          ))}
        </div>
        {onMark && (
          <button type="button" className="ml-auto btn-main" onClick={mark} disabled={!ready}>
            {t.mark} <span className="pointer-coarse:hidden">(M)</span>
          </button>
        )}
      </div>
    </section>
  );
}
