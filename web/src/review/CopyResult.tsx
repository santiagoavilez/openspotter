import { useState } from "react";
import { useCopy, useLanguage } from "../language";
import type { ResultV1 } from "../types/result";
import { setNote } from "./note";
import { claudePrompt } from "./prompt";

type Target = "openGym" | "claude";

/** The result as text, to paste in openGym or in Claude. */
export function CopyResult({
  result,
  from,
}: {
  result: ResultV1;
  /** The second of the video where the analyzed part starts. */
  from?: number;
}) {
  const { review } = useCopy();
  const language = useLanguage();
  const t = review.copyResult;
  // The clipboard holds one thing, so only the last one copied says so.
  const [last, setLast] = useState<{ target: Target; copied: boolean } | null>(null);
  const attempts = result.reps.length + ("no_lockout" in result ? result.no_lockout.length : 0);
  if (attempts === 0) return null;
  const note = setNote(result, review);
  const button = (target: Target, text: string) => (
    <CopyButton
      text={text}
      label={t[target]}
      copied={last?.target === target ? last.copied : null}
      onCopy={(copied) => setLast({ target, copied })}
    />
  );
  return (
    <section className="grid gap-5 rounded-lg border border-rail bg-stand p-4">
      <h2 className="font-display text-2xl font-semibold uppercase">{t.heading}</h2>
      {note !== null && (
        <div className="grid gap-2">
          <p className="border-l-2 border-plate pl-3">{note}</p>
          {button("openGym", note)}
          <p className="text-sm text-dust">{t.openGymHow}</p>
        </div>
      )}
      <div className="grid gap-2">
        {button("claude", claudePrompt(result, language, from))}
        <p className="text-sm text-dust">{t.claudeHow}</p>
      </div>
    </section>
  );
}

function CopyButton({
  text,
  label,
  copied,
  onCopy,
}: {
  text: string;
  label: string;
  /** Null before trying. */
  copied: boolean | null;
  onCopy: (copied: boolean) => void;
}) {
  const t = useCopy().review.copyResult;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      onCopy(true);
    } catch {
      onCopy(false); // no permission, or a page without https
    }
  };
  return (
    <>
      <button type="button" className="min-h-11 btn" onClick={() => void copy()}>
        {label}
      </button>
      <p role="status" className={copied === null ? "sr-only" : "text-plate"}>
        {copied === true && `✓ ${t.copied}`}
        {copied === false && t.failed}
      </p>
      {copied === false && (
        <textarea
          readOnly
          aria-label={label}
          value={text}
          rows={4}
          onFocus={(e) => e.currentTarget.select()}
          className="w-full rounded-md border border-rail bg-hall p-2 text-base"
        />
      )}
    </>
  );
}
