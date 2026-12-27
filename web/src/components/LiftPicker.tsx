import { type Lift, LIFTS } from "../labels";
import { useCopy } from "../language";

export function LiftPicker({ lift, onPick }: { lift: Lift | null; onPick: (lift: Lift) => void }) {
  const { verdict, lifts } = useCopy();
  return (
    <div role="group" aria-label={verdict.lift} className="grid grid-cols-3 gap-1">
      {LIFTS.map((l) => (
        <button
          key={l}
          type="button"
          aria-pressed={lift === l}
          onClick={() => onPick(l)}
          className={`min-h-11 btn px-1 first-letter:uppercase ${lift === l ? "border-plate text-plate" : "text-dust"}`}
        >
          {lifts[l]}
        </button>
      ))}
    </div>
  );
}
