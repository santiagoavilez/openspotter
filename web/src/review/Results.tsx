import type { ReactNode } from "react";
import { RepLight } from "../components/RepLight";
import type { Fault, FaultCopy } from "../labels";
import { useCopy } from "../language";
import type { ResultV1 } from "../types/result";
import { callFor, depthAtLimit, headline, type Rep, shouldFilmAgain } from "./calls";
import { HowToFilm } from "./HowToFilm";

type FaultTexts = Partial<Record<Fault, FaultCopy>>;

/** Draws a result, wherever it was computed. */
export function Results({ result }: { result: ResultV1 }) {
  const { review: t, faults } = useCopy();
  const texts: FaultTexts = faults[result.lift];
  const reps: Rep[] = result.reps;
  return (
    <div className="grid gap-6">
      <Lead result={result} texts={texts} />
      <Missing result={result} />
      {reps.length > 0 && (
        <section>
          <h2 className="font-display text-2xl font-semibold uppercase">{t.reps(reps.length)}</h2>
          <ol className="mt-3 grid gap-3">
            {reps.map((rep) => (
              <RepRow key={rep.n} rep={rep} texts={texts} />
            ))}
          </ol>
          {reps.some(depthAtLimit) && <p className="mt-3 text-sm text-dust">{t.limitMeans}</p>}
        </section>
      )}
      {shouldFilmAgain(result) && <HowToFilm lift={result.lift} />}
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

/** The stretches the reps do not cover: never left out without a word. */
function Missing({ result }: { result: ResultV1 }) {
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

const span = ({ start_s, end_s }: { start_s: number; end_s: number }) =>
  `${start_s.toFixed(1)}–${end_s.toFixed(1)} s`;

function RepRow({ rep, texts }: { rep: Rep; texts: FaultTexts }) {
  const t = useCopy().review;
  const { light, gates, faults } = callFor(rep);
  const said =
    light === "unjudged"
      ? gates.map((gate) => t.gates[gate])
      : [
          ...(light === "clean" ? [t.noFaults] : faults.map((fault) => texts[fault]?.name)),
          ...(depthAtLimit(rep) ? [t.depthAtLimit] : []),
        ];
  return (
    <li className="flex items-center gap-3">
      <RepLight light={light} n={rep.n} />
      <span className="min-w-0">
        <span className="block font-semibold">{said.join(" · ")}</span>
        <span className="block text-sm text-dust tabular-nums">{span(rep)}</span>
      </span>
    </li>
  );
}
