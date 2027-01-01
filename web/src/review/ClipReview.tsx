import { useRef, useState } from "react";
import { clock, Player, type PlayerControls } from "../components/Player";
import { useCopy } from "../language";
import type { Analysis } from "./analyze";
import { callFor, keyMoment, type Rep } from "./calls";
import { type Ghost, ghostOf } from "./ghost";
import { Movement } from "./Movement";
import { RepTable } from "./RepTable";
import { Skeleton } from "./Skeleton";
import { videoTime } from "./track";
import { useFrameTime } from "./useFrameTime";

/** The clip with the skeleton over it and its reps. Tapping one goes to the moment worth looking at. */
export function ClipReview({
  analysis,
  source,
  shortcuts = true,
}: {
  analysis: Analysis;
  source: File | string;
  shortcuts?: boolean;
}) {
  const { result, track } = analysis;
  const { verdict } = useCopy();
  const player = useRef<PlayerControls>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const time = useFrameTime(player);
  const reps: Rep[] = result.reps;
  const marks = reps.map((rep) => {
    const time = videoTime(track, keyMoment(rep));
    return { time, light: callFor(rep).light, label: `${verdict.rep(rep.n)}, ${clock(time)}` };
  });
  const select = (index: number) => {
    setSelected(index);
    const mark = marks[index];
    if (mark) player.current?.stopAt(mark.time);
  };
  return (
    <div className="grid gap-6">
      <Player
        source={source}
        ref={player}
        marks={marks}
        selected={selected}
        shortcuts={shortcuts}
        onSelect={select}
        overlay={
          <Skeleton
            analysis={analysis}
            time={time}
            selected={selected === null ? null : (reps[selected] ?? null)}
          />
        }
      />
      <GhostNote ghost={ghostOf(result)} />
      {reps.length > 0 && (
        <>
          <Movement
            analysis={analysis}
            time={time}
            selected={selected}
            onSeek={(to) => player.current?.stopAt(to)}
          />
          <RepTable result={result} track={track} selected={selected} onSelect={select} />
        </>
      )}
    </div>
  );
}

function GhostNote({ ghost }: { ghost: Ghost }) {
  const t = useCopy().review;
  if (ghost.kind === "no-faults") return null;
  return (
    <p className="text-sm text-dust">
      {ghost.kind === "rep" ? t.ghostMeans(ghost.rep.n) : t.noGhost}
    </p>
  );
}
