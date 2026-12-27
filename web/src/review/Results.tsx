import { type ReactNode, useRef, useState } from "react";
import { clock, Player, type PlayerControls } from "../components/Player";
import type { Fault, FaultCopy } from "../labels";
import { useCopy } from "../language";
import type { ResultV1 } from "../types/result";
import type { Analysis } from "./analyze";
import { callFor, headline, keyMoment, type Rep, wasHardToSee } from "./calls";
import { type Ghost, ghostOf } from "./ghost";
import { HowToFilm } from "./HowToFilm";
import { RepList } from "./RepList";
import { Skeleton } from "./Skeleton";
import { videoTime } from "./track";

type FaultTexts = Partial<Record<Fault, FaultCopy>>;

interface Span {
  start_s: number;
  end_s: number;
}

/** Draws an analysis next to its clip, wherever it was computed. `children` go under the headline. */
export function Results({
  analysis,
  file,
  children,
}: {
  analysis: Analysis;
  file: File;
  children?: ReactNode;
}) {
  const { result, track } = analysis;
  const { review: t, faults, verdict } = useCopy();
  const player = useRef<PlayerControls>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const texts: FaultTexts = faults[result.lift];
  const reps: Rep[] = result.reps;
  const marks = reps.map((rep) => {
    const time = videoTime(track, keyMoment(rep));
    return { time, light: callFor(rep).light, label: `${verdict.rep(rep.n)}, ${clock(time)}` };
  });
  // On the video's clock, so the times match the player's.
  const span = ({ start_s, end_s }: Span) =>
    `${videoTime(track, start_s).toFixed(1)}–${videoTime(track, end_s).toFixed(1)} s`;
  const select = (index: number) => {
    setSelected(index);
    const mark = marks[index];
    if (mark) player.current?.stopAt(mark.time);
  };
  return (
    <div className="grid gap-6">
      <Lead result={result} texts={texts} />
      <Missing result={result} span={span} />
      {children}
      <Player
        file={file}
        ref={player}
        marks={marks}
        selected={selected}
        onSelect={select}
        overlay={(video) => <Skeleton video={video} analysis={analysis} />}
      />
      <GhostNote ghost={ghostOf(result)} />
      {reps.length > 0 && (
        <RepList
          reps={reps}
          tips={"tips" in result ? result.tips : []}
          texts={texts}
          span={span}
          selected={selected}
          onSelect={select}
        />
      )}
      {wasHardToSee(result) && <HowToFilm lift={result.lift} />}
      {result.rules.status === "draft" && <p className="text-sm text-dust">{t.draft}</p>}
    </div>
  );
}

/** Takes screen readers, and the scroll, to the result when it appears. */
const focus = (heading: HTMLHeadingElement | null) => heading?.focus();

function Title({ children }: { children: ReactNode }) {
  return (
    <h1
      ref={focus}
      tabIndex={-1}
      className="font-display text-5xl leading-[0.9] font-bold uppercase outline-none"
    >
      {children}
    </h1>
  );
}

function Lead({ result, texts }: { result: ResultV1; texts: FaultTexts }) {
  const t = useCopy().review;
  const lead = headline(result);
  switch (lead.kind) {
    case "empty":
      return <Title>{t.empty}</Title>;
    case "unjudged":
      return <Title>{t.unjudged}</Title>;
    case "limit":
    case "clean":
      return (
        <section className="grid gap-3">
          <Title>{lead.kind === "limit" ? t.depthAtLimit : t.noFaults}</Title>
          <p className="text-dust">{t.judged(lead.judged, result.reps.length)}</p>
        </section>
      );
    case "fix": {
      const { item, doubtful } = lead;
      return (
        <section className="grid gap-3">
          <p className="font-semibold text-plate">{doubtful ? t.fixAtLimit : t.fix}</p>
          <Title>{texts[item.flag]?.name}</Title>
          {item.cue && <p className="text-2xl font-semibold">{t.cue(item.cue)}</p>}
          <p className="text-dust">
            {texts[item.flag]?.hint}. {t.onReps(item.reps)}
          </p>
        </section>
      );
    }
  }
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

/** The stretches the reps do not cover: never left out without a word. */
function Missing({ result, span }: { result: ResultV1; span: (span: Span) => string }) {
  const t = useCopy().review;
  const untracked = "untracked" in result ? result.untracked : [];
  const noLockout = "no_lockout" in result ? result.no_lockout : [];
  return [
    { spans: untracked, text: t.untracked },
    { spans: noLockout, text: t.noLockout },
  ].map(
    ({ spans, text }, i) =>
      spans.length > 0 && (
        <p key={i} className="rounded-md border border-plate/40 bg-plate/10 p-3 text-plate">
          {text(spans.map(span).join(", "))}
        </p>
      ),
  );
}
