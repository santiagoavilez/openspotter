import { useEffect } from "react";
import {
  type ClipLabels, faultsFor, type Lift, LIFTS, removeRep, setLift, toggleFault, updateRep,
} from "../labels";
import { clock } from "./Player";

/** The referee's side: the clip's lift, its reps as lights, and the calls for the selected rep. */
export function Verdict({
  clip,
  selected,
  onSelect,
  onChange,
}: {
  clip: ClipLabels;
  selected: number | null;
  onSelect: (index: number | null) => void;
  onChange: (clip: ClipLabels) => void;
}) {
  const { lift, reps, done } = clip;
  const rep = selected === null ? undefined : reps[selected];
  const faults = lift ? faultsFor(lift) : [];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const at = e.target instanceof HTMLElement ? e.target : null;
      if (e.ctrlKey || e.metaKey || e.altKey || at?.closest("textarea, input:not([type=range]), dialog")) return;
      const fault = faults[Number(e.key) - 1];
      if (fault && rep && selected !== null) onChange(toggleFault(clip, selected, fault[0]));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <section aria-label="Your calls" className="flex min-w-0 flex-col gap-5">
      <div role="group" aria-label="Lift" className="grid grid-cols-3 gap-1">
        {LIFTS.map((l: Lift) => (
          <button
            key={l}
            type="button"
            aria-pressed={lift === l}
            onClick={() => onChange(setLift(clip, l))}
            className={`btn px-1 capitalize ${lift === l ? "border-plate text-plate" : "text-dust"}`}
          >
            {l}
          </button>
        ))}
      </div>

      {reps.length === 0 ? (
        <p className="rounded-lg border border-dashed border-rail p-6 text-dust">
          Mark each rep with M: at the bottom of a squat or bench rep, at the lockout of a deadlift.
          Skip a rep already under way when the clip starts.
        </p>
      ) : (
        <ol className="flex flex-wrap gap-3" aria-label="Reps">
          {reps.map((r, i) => (
            <li key={`${r.time}-${i}`}>
              <button
                type="button"
                aria-label={`Rep ${i + 1}, ${r.faults.length ? "with faults" : "no faults"}`}
                aria-pressed={selected === i}
                onClick={() => onSelect(i)}
                className={`size-11 rounded-full font-display text-xl font-bold ${
                  r.faults.length ? "light-red text-chalk" : "light-white text-hall"
                } ${selected === i ? "ring-2 ring-plate ring-offset-4 ring-offset-hall" : ""}`}
              >
                {i + 1}
              </button>
            </li>
          ))}
        </ol>
      )}

      {rep && selected !== null && (
        <div className="flex flex-col gap-3 border-t border-rail pt-4">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-3xl font-bold uppercase">Rep {selected + 1}</h2>
            <span className="text-dust tabular-nums">{clock(rep.time)}</span>
          </div>
          {!lift && <p className="text-plate">Choose the lift above to see its faults.</p>}
          {faults.map(([fault, copy], i) => {
            const on = rep.faults.includes(fault);
            return (
              <button
                key={fault}
                type="button"
                aria-pressed={on}
                onClick={() => onChange(toggleFault(clip, selected, fault))}
                className={`flex items-center gap-3 rounded-lg border p-3 text-left transition-colors ${
                  on ? "border-red-light bg-red-light/15" : "border-rail bg-stand hover:border-dust"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`size-7 shrink-0 rounded-full ${on ? "light-red" : "border border-rail"}`}
                />
                <span className="min-w-0">
                  <span className="block font-display text-xl leading-tight font-semibold">
                    {copy.name}
                  </span>
                  <span className="block text-sm text-dust">{copy.hint}</span>
                </span>
                <kbd className="ml-auto font-sans text-sm text-dust">{i + 1}</kbd>
              </button>
            );
          })}
          <label className="text-sm text-dust">
            Anything else you saw (optional)
            <textarea
              rows={2}
              value={rep.notes}
              onChange={(e) => onChange(updateRep(clip, selected, { notes: e.target.value }))}
              className="mt-1 w-full rounded-md border border-rail bg-stand p-2 text-base text-chalk"
            />
          </label>
          <button
            type="button"
            className="self-start text-sm text-dust underline hover:text-chalk"
            onClick={() => {
              onSelect(null);
              onChange(removeRep(clip, selected));
            }}
          >
            Remove this rep
          </button>
        </div>
      )}

      <button
        type="button"
        className={done ? "btn" : "btn-main"}
        disabled={!lift || reps.length === 0}
        onClick={() => onChange({ ...clip, done: !done })}
      >
        {done ? "Reopen this clip" : "Finish this clip"}
      </button>
    </section>
  );
}
