import {
  type ClipLabels,
  type Fault,
  type FaultCopy,
  faultsFor,
  type Lift,
  LIFTS,
  removeRep,
  setLift,
  toggleFault,
  updateRep,
} from "../labels";
import { useCopy } from "../language";
import { useShortcuts } from "../shortcuts";
import { clock } from "./Player";

/** The referee's side: the clip's lift, its reps as lights, and the calls for the selected rep. */
export function Verdict({
  clip,
  selected,
  onSelect,
  onChange,
  onRemove,
}: {
  clip: ClipLabels;
  selected: number | null;
  onSelect: (index: number | null) => void;
  onChange: (clip: ClipLabels) => void;
  onRemove: () => void;
}) {
  const { verdict: t, lifts, faults: names } = useCopy();
  const { lift, reps, done } = clip;
  const rep = selected === null ? undefined : reps[selected];
  const faults = lift ? faultsFor(lift) : [];
  const texts: Partial<Record<Fault, FaultCopy>> = lift ? names[lift] : {};

  useShortcuts((e) => {
    const fault = faults[Number(e.key) - 1];
    if (fault && rep && selected !== null && !e.repeat) {
      onChange(toggleFault(clip, selected, fault));
    }
  });

  return (
    <section aria-label={t.label} className="flex min-w-0 flex-col gap-5">
      <div role="group" aria-label={t.lift} className="grid grid-cols-3 gap-1">
        {LIFTS.map((l: Lift) => (
          <button
            key={l}
            type="button"
            aria-pressed={lift === l}
            onClick={() => onChange(setLift(clip, l))}
            className={`btn px-1 first-letter:uppercase ${lift === l ? "border-plate text-plate" : "text-dust"}`}
          >
            {lifts[l]}
          </button>
        ))}
      </div>

      {reps.length === 0 ? (
        <p className="rounded-lg border border-dashed border-rail p-6 text-dust">{t.empty}</p>
      ) : (
        <ol className="flex flex-wrap gap-3" aria-label={t.reps}>
          {reps.map((r, i) => (
            <li key={`${r.time}-${i}`}>
              <button
                type="button"
                aria-label={t.repCall(i + 1, r.faults.length > 0)}
                aria-pressed={selected === i}
                onClick={() => onSelect(i)}
                className={`size-11 rounded-full font-display text-xl font-bold ${
                  r.faults.length ? "text-chalk light-red" : "text-hall light-white"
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
            <h2 className="font-display text-3xl font-bold uppercase">{t.rep(selected + 1)}</h2>
            <span className="text-dust tabular-nums">{clock(rep.time)}</span>
          </div>
          {!lift && <p className="text-plate">{t.chooseLift}</p>}
          {faults.map((fault, i) => {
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
                    {texts[fault]?.name}
                  </span>
                  <span className="block text-sm text-dust">{texts[fault]?.hint}</span>
                </span>
                <kbd className="ml-auto font-sans text-sm text-dust pointer-coarse:hidden">
                  {i + 1}
                </kbd>
              </button>
            );
          })}
          <label className="text-sm text-dust">
            {t.notes}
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
            {t.remove}
          </button>
        </div>
      )}

      <button
        type="button"
        className={done ? "btn" : "btn-main"}
        disabled={!lift || reps.length === 0}
        onClick={() => onChange({ ...clip, done: !done })}
      >
        {done ? t.reopen : t.finish}
      </button>
      {!done && (
        <button
          type="button"
          className="self-center p-2 text-sm text-dust underline hover:text-chalk"
          onClick={onRemove}
        >
          {t.removeClip}
        </button>
      )}
    </section>
  );
}
