import type { ReactNode } from "react";
import { RepLight } from "../components/RepLight";
import { useCopy } from "../language";
import { callFor, headline, type Rep } from "../review/calls";
import { ClipPlayer } from "../review/ClipPlayer";
import { CopyResult } from "../review/CopyResult";
import { GhostNote } from "../review/GhostNote";
import { MainFix } from "../review/MainFix";
import { Movement } from "../review/Movement";
import { RepTable } from "../review/RepTable";
import { useClipReview } from "../review/useClipReview";
import { calledAt, DEMO, DEMO_CLIP, FAULTY, TOUR } from "./demo";
import { useTour } from "./useTour";

/** A clip already analyzed, which plays until its fault. On a computer its two halves are cells of the
 * page's grid: the clip on the right, and what it says under the headline. */
export function DemoReview() {
  const t = useCopy().landing;
  const review = useClipReview(DEMO);
  const { player, time, selected, seek, select } = review;
  useTour(player, TOUR, () => select(FAULTY, TOUR.to));
  return (
    <section aria-label={t.demo} className="grid gap-6 lg:contents">
      <div className="contents lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:block">
        <ClipPlayer analysis={DEMO} source={DEMO_CLIP} review={review} shortcuts={false} />
      </div>
      <Call rep={selected ?? calledAt(time)} />
      <div className="lg:col-start-2">
        <Movement analysis={DEMO} time={time} selected={selected} onSeek={seek} />
      </div>
      <div className="grid content-start gap-6 lg:col-start-1 lg:row-start-3">
        <div className="border-y border-rail">
          <Fold title={t.demoNumbers}>
            <RepTable
              result={DEMO.result}
              track={DEMO.track}
              selected={selected}
              onSelect={(index) => select(index)}
            />
          </Fold>
          <Fold title={t.demoCopy}>
            <CopyResult result={DEMO.result} />
          </Fold>
        </div>
        <div className="grid gap-2">
          <GhostNote result={DEMO.result} />
          <p className="text-sm text-dust">{t.demoMeans}</p>
        </div>
      </div>
    </section>
  );
}

/** What is said of the clip so far. All the calls take the same place, so nothing below moves. */
function Call({ rep: shown }: { rep: number }) {
  const { landing: t, review, verdict } = useCopy();
  const reps: Rep[] = DEMO.result.reps;
  const lead = headline(DEMO.result);
  const pane = (index: number, children: ReactNode) => (
    <div
      key={index}
      className={`flex items-start gap-4 [grid-area:1/1] ${
        shown === index
          ? "transition-[opacity,translate] duration-400 ease-[cubic-bezier(0.23,1,0.32,1)]"
          : "invisible translate-y-2 opacity-0"
      }`}
    >
      {children}
    </div>
  );
  return (
    <div className="grid content-start">
      {pane(-1, <p className="text-lg text-dust">{t.demoWatch}</p>)}
      {reps.map((rep, index) =>
        pane(
          index,
          <>
            <RepLight light={callFor(rep).light} n={rep.n} />
            {index === FAULTY && lead.kind === "fix" ? (
              <MainFix {...lead} lift={DEMO.result.lift} Title={CallTitle} />
            ) : (
              <div>
                <p className="text-dust">{verdict.rep(rep.n)}</p>
                <CallTitle>{review.noFaults}</CallTitle>
              </div>
            )}
          </>,
        ),
      )}
    </div>
  );
}

function CallTitle({ children }: { children: ReactNode }) {
  return <h2 className="font-display text-5xl leading-[0.9] font-bold uppercase">{children}</h2>;
}

function Fold({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group border-rail not-first:border-t">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 font-semibold transition-colors hover:text-plate [&::-webkit-details-marker]:hidden">
        {title}
        <svg
          viewBox="0 0 16 16"
          aria-hidden="true"
          className="size-4 shrink-0 fill-none stroke-dust stroke-2 transition-transform duration-200 group-open:rotate-180"
        >
          <path d="m3 6 5 5 5-5" />
        </svg>
      </summary>
      <div className="grid gap-4 pt-2 pb-5">{children}</div>
    </details>
  );
}
