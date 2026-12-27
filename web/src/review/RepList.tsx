import { RepLight } from "../components/RepLight";
import type { Fault, FaultCopy } from "../labels";
import { useCopy } from "../language";
import type { TipItem } from "../types/result";
import { callFor, depthAtLimit, type Rep } from "./calls";

/** Each rep's call in words. Tapping one shows it on the video. */
export function RepList({
  reps,
  tips = [],
  texts,
  span,
  selected,
  onSelect,
}: {
  reps: Rep[];
  tips?: TipItem[];
  texts: Partial<Record<Fault, FaultCopy>>;
  span: (rep: Rep) => string;
  selected: number | null;
  onSelect: (index: number) => void;
}) {
  const t = useCopy().review;
  const said = (rep: Rep) => {
    const { light, gates, faults } = callFor(rep);
    if (light === "unjudged") return gates.map((gate) => t.gates[gate]);
    return [
      ...(light === "clean" ? [t.noFaults] : faults.map((fault) => texts[fault]?.name)),
      ...(depthAtLimit(rep) ? [t.depthAtLimit] : []),
    ];
  };
  return (
    <section>
      <h2 className="font-display text-2xl font-semibold uppercase">{t.reps(reps.length)}</h2>
      <ol className="mt-3 grid gap-2">
        {reps.map((rep, i) => (
          <li key={rep.n}>
            <button
              type="button"
              aria-pressed={selected === i}
              onClick={() => onSelect(i)}
              className={`flex w-full items-center gap-3 rounded-lg border p-2 text-left transition-colors ${
                selected === i ? "border-plate bg-stand" : "border-rail hover:border-dust"
              }`}
            >
              <RepLight light={callFor(rep).light} n={rep.n} />
              <span className="min-w-0">
                <span className="block font-semibold">{said(rep).join(" · ")}</span>
                <span className="block text-sm text-dust tabular-nums">{span(rep)}</span>
                {tips
                  .filter((tip) => tip.reps.includes(rep.n))
                  .map(({ tip, cue }) => (
                    <span key={tip} className="mt-1 block text-sm">
                      {t.tips[tip]} {cue && t.cue(cue)}
                    </span>
                  ))}
              </span>
            </button>
          </li>
        ))}
      </ol>
      {reps.some(depthAtLimit) && <p className="mt-3 text-sm text-dust">{t.limitMeans}</p>}
    </section>
  );
}
