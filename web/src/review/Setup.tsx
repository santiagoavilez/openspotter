import { startTransition, Suspense, useState } from "react";
import { ClipPicker } from "../components/ClipPicker";
import { LiftPicker } from "../components/LiftPicker";
import type { Lift } from "../labels";
import { useCopy } from "../language";
import { HowToFilm } from "./HowToFilm";
import { listAnalyses, type SavedAnalysis } from "./saved";
import { SavedList } from "./SavedList";

/** Lift first, because each one is filmed from its own place. */
export function Setup({
  lift,
  onLift,
  onChoose,
  onOpen,
}: {
  lift: Lift | null;
  onLift: (lift: Lift) => void;
  onChoose: (file: File, lift: Lift) => void;
  onOpen: (saved: SavedAnalysis) => void;
}) {
  const t = useCopy().review;
  const [listing, setListing] = useState(listAnalyses);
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
      <Suspense>
        <SavedList
          listing={listing}
          onOpen={onOpen}
          onChange={() => startTransition(() => setListing(listAnalyses()))}
        />
      </Suspense>
    </div>
  );
}
