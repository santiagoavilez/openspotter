import { useRef, useState } from "react";
import { clock, Player, type PlayerControls } from "../components/Player";
import { useCopy } from "../language";
import type { Analysis } from "./analyze";
import { callFor, keyMoment, type Rep } from "./calls";
import { type Ghost, ghostOf } from "./ghost";
import { RepList } from "./RepList";
import { Skeleton } from "./Skeleton";
import { spanText, videoTime } from "./track";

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
  const { faults, verdict } = useCopy();
  const player = useRef<PlayerControls>(null);
  const [selected, setSelected] = useState<number | null>(null);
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
        overlay={(video) => <Skeleton video={video} analysis={analysis} />}
      />
      <GhostNote ghost={ghostOf(result)} />
      {reps.length > 0 && (
        <RepList
          reps={reps}
          texts={faults[result.lift]}
          span={(rep) => spanText(track, rep)}
          selected={selected}
          onSelect={select}
        />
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
