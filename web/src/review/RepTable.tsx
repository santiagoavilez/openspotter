import { type Light, RepLight } from "../components/RepLight";
import type { Copy } from "../copy";
import type { Fault, FaultCopy } from "../labels";
import { useCopy } from "../language";
import type { ResultV1 } from "../types/result";
import { callFor, depthAtLimit, type Rep } from "./calls";
import { measureOf } from "./measures";
import { PhaseName } from "./Movement";
import { phases } from "./phases";
import { type PoseTrack, spanText } from "./track";

/** What the lights mean here. A depth at the limit could go either way, so it is not firm either. */
const STATES: Record<Light, keyof Copy["review"]["states"]> = {
  clean: "good",
  fault: "fix",
  limit: "unsure",
  unjudged: "unsure",
};

/** Each rep's state, how long its phases took and what its faults are based on. Tapping one shows it on
 * the video. */
export function RepTable({
  result,
  track,
  selected,
  onSelect,
}: {
  result: ResultV1;
  track: PoseTrack;
  selected: number | null;
  onSelect: (index: number) => void;
}) {
  const { review: t, faults } = useCopy();
  const reps: Rep[] = result.reps;
  const [first] = reps;
  if (!first) return null;
  const columns = phases(first);
  return (
    <section>
      <h2 className="font-display text-2xl font-semibold uppercase">{t.reps(reps.length)}</h2>
      <table className="mt-2 w-full border-collapse text-left">
        <thead className="text-sm text-dust">
          <tr>
            <th scope="col" className="py-2 font-normal">
              {t.state}
            </th>
            {columns.map(({ kind }) => (
              <th key={kind} scope="col" className="py-2 pl-2 font-normal">
                <PhaseName kind={kind} lift={result.lift} />
              </th>
            ))}
          </tr>
        </thead>
        {reps.map((rep, i) => {
          const call = callFor(rep);
          const judged = call.gates.length === 0;
          return (
            <tbody
              key={rep.n}
              onClick={() => onSelect(i)}
              className={`cursor-pointer border-t border-rail transition-colors ${
                selected === i ? "bg-stand" : "hover:bg-stand/60"
              }`}
            >
              <tr>
                <th scope="row" className="font-normal">
                  {/* Its click reaches the whole block. */}
                  <button
                    type="button"
                    aria-pressed={selected === i}
                    className="flex min-h-11 items-center gap-2 py-2 text-left"
                  >
                    <RepLight light={call.light} n={rep.n} />
                    <span>
                      <span className="block font-semibold whitespace-nowrap">
                        {t.states[STATES[call.light]]}
                      </span>
                      <span className="block text-sm text-dust tabular-nums">
                        {spanText(track, rep)}
                      </span>
                    </span>
                  </button>
                </th>
                {phases(rep).map(({ kind, seconds }) => (
                  <td key={kind} className="pl-2 tabular-nums">
                    {judged ? `${seconds.toFixed(1)} s` : "–"}
                  </td>
                ))}
              </tr>
              <Why result={result} rep={rep} texts={faults[result.lift]} />
            </tbody>
          );
        })}
      </table>
    </section>
  );
}

/** What the state of a rep is based on. Nothing when it had no faults. */
function Why({
  result,
  rep,
  texts,
}: {
  result: ResultV1;
  rep: Rep;
  texts: Partial<Record<Fault, FaultCopy>>;
}) {
  const t = useCopy().review;
  const { light, gates, faults } = callFor(rep);
  if (light === "clean") return null;
  return (
    <tr>
      <td colSpan={phases(rep).length + 1} className="pb-3">
        <ul className="grid gap-1">
          {gates.map((gate) => (
            <li key={gate}>{t.gates[gate]}</li>
          ))}
          {gates.length === 0 &&
            faults.map((fault) => {
              const measure = measureOf(result, rep, fault, t);
              return (
                <li key={fault}>
                  <span className="font-semibold">{texts[fault]?.name}.</span>{" "}
                  {measure && <span className="text-dust">{measure.text}</span>}
                  {measure?.close && (
                    <span className="block text-sm text-plate">{t.limitMeans}</span>
                  )}
                </li>
              );
            })}
          {depthAtLimit(rep) && !faults.includes("shallow_depth") && (
            <li>
              <span className="font-semibold">{t.depthAtLimit}.</span>{" "}
              <span className="text-dust">{t.limitMeans}</span>
            </li>
          )}
        </ul>
      </td>
    </tr>
  );
}
