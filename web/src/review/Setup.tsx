import { ClipPicker } from "../components/ClipPicker";
import { LiftPicker } from "../components/LiftPicker";
import type { Lift } from "../labels";
import { useCopy } from "../language";
import { HowToFilm } from "./HowToFilm";

/** Lift first, because each one is filmed from its own place. */
export function Setup({
  lift,
  onLift,
  onChoose,
}: {
  lift: Lift | null;
  onLift: (lift: Lift) => void;
  onChoose: (file: File, lift: Lift) => void;
}) {
  const t = useCopy().review;
  return (
    <div className="grid gap-5">
      <h1 className="font-display text-5xl leading-[0.9] font-bold uppercase">{t.heading}</h1>
      <p className="text-dust">{t.intro}</p>
      <LiftPicker lift={lift} onPick={onLift} />
      {lift && (
        <>
          <HowToFilm lift={lift} />
          <ClipPicker
            folder={false}
            multiple={false}
            className="btn-main py-3 text-center text-lg"
            onPick={([file]) => {
              if (file) onChoose(file, lift);
            }}
          >
            {t.choose}
          </ClipPicker>
        </>
      )}
      <p className="text-dust">{t.privacy}</p>
    </div>
  );
}
