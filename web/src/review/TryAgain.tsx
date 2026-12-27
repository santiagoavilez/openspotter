import { useCopy } from "../language";

/** The other processor places the joints a little differently, and sometimes sees what the first missed. */
export function TryAgain({ onTry }: { onTry: () => void }) {
  const t = useCopy().review;
  return (
    <div className="grid gap-2">
      <button type="button" className="min-h-11 btn" onClick={onTry}>
        {t.tryAgain}
      </button>
      <p className="text-sm text-dust">{t.tryAgainMeans}</p>
    </div>
  );
}
