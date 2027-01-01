import { useRef, useState } from "react";
import { clock, Player, type PlayerControls } from "../components/Player";
import { useCopy } from "../language";
import type { TimeSpan } from "../types/result";
import { withEnd, withStart } from "./part";

/** The part of the clip to analyze: all of it unless someone moves an end. The wait depends on its length. */
export function Trim({
  file,
  onStart,
  onBack,
}: {
  file: File;
  /** Gets null for the whole clip. */
  onStart: (part: TimeSpan | null) => void;
  onBack: () => void;
}) {
  const t = useCopy().review.trim;
  const player = useRef<PlayerControls>(null);
  const [duration, setDuration] = useState(0);
  const [part, setPart] = useState<TimeSpan | null>(null);
  const kept = part ?? { start_s: 0, end_s: duration };
  const move = (next: TimeSpan, edge: keyof TimeSpan) => {
    setPart(next);
    player.current?.stopAt(next[edge]);
  };
  return (
    <div className="grid gap-5">
      <h1 className="font-display text-5xl leading-[0.9] font-bold uppercase">{t.heading}</h1>
      <Player
        ref={player}
        source={file}
        marks={[]}
        selected={null}
        onSelect={() => undefined}
        onDuration={setDuration}
      />
      {/* Some browsers' own recordings do not say how long they are. Until the clip loads, the bar only
          takes its place: appearing later, it would move the button from under a finger. */}
      {Number.isFinite(duration) && (
        <div className={`grid gap-2 ${duration > 0 ? "" : "invisible"}`}>
          <TrimBar kept={kept} duration={duration} onMove={move} />
          <p className="flex justify-between font-display text-xl font-semibold tabular-nums">
            <span>
              {clock(kept.start_s)} – {clock(kept.end_s)}
            </span>
            <span className="text-dust">{t.kept(kept.end_s - kept.start_s, duration)}</span>
          </p>
          <p className="text-dust">{t.how}</p>
        </div>
      )}
      <button type="button" className="btn-main py-3 text-lg" onClick={() => onStart(part)}>
        {t.analyze}
      </button>
      <button type="button" className="min-h-11 btn" onClick={onBack}>
        {t.back}
      </button>
    </div>
  );
}

/** Two sliders on one track: only their handles take the finger. */
function TrimBar({
  kept,
  duration,
  onMove,
}: {
  kept: TimeSpan;
  duration: number;
  onMove: (next: TimeSpan, edge: keyof TimeSpan) => void;
}) {
  const t = useCopy().review.trim;
  const handle = (label: string, edge: keyof TimeSpan, change: typeof withStart) => (
    <input
      type="range"
      aria-label={label}
      aria-valuetext={clock(kept[edge])}
      min={0}
      max={duration}
      step={0.1}
      value={kept[edge]}
      onChange={(e) => onMove(change(kept, Number(e.target.value)), edge)}
      className="trim-handle absolute inset-0 m-0 size-full"
    />
  );
  // A handle's middle stops half a handle (1.375rem) before each end of the track.
  const share = (time: number) => (duration > 0 ? time / duration : 0);
  const along = (time: number) => `calc(1.375rem + (100% - 2.75rem) * ${share(time)})`;
  return (
    <div className="relative h-11">
      <div className="absolute inset-x-0 top-1/2 h-3 -translate-y-1/2 rounded-full bg-rail" />
      <div
        className="absolute top-1/2 h-3 -translate-y-1/2 bg-plate"
        style={{
          left: along(kept.start_s),
          width: `calc((100% - 2.75rem) * ${share(kept.end_s - kept.start_s)})`,
        }}
      />
      {handle(t.start, "start_s", withStart)}
      {handle(t.end, "end_s", withEnd)}
    </div>
  );
}
