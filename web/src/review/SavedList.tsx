import { use } from "react";
import { useCopy, useLanguage } from "../language";
import { headline, headlineText } from "./calls";
import { deleteAnalysis, readAnalysis, type SavedAnalysis, type SavedSummary } from "./saved";

/** The analyses kept in this browser, to open or delete. Nothing when there are none yet. */
export function SavedList({
  listing,
  onOpen,
  onChange,
}: {
  /** Null when the browser does not let the page read them. */
  listing: Promise<SavedSummary[] | null>;
  onOpen: (saved: SavedAnalysis) => void;
  /** The list on screen is out of date. */
  onChange: () => void;
}) {
  const copy = useCopy();
  const { review, lifts } = copy;
  const t = review.saved;
  const language = useLanguage();
  const summaries = use(listing);
  if (!summaries) return <p className="text-plate">{t.blocked}</p>;
  if (summaries.length === 0) return null;
  const date = new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short" });
  const open = async (id: number) => {
    const saved = await readAnalysis(id);
    if (saved) onOpen(saved);
    else onChange(); // another tab may have deleted it
  };
  const remove = async (id: number, label: string) => {
    if (!confirm(t.confirmDelete(label))) return;
    await deleteAnalysis(id);
    onChange();
  };
  return (
    <section className="grid gap-3">
      <h2 className="font-display text-2xl font-semibold uppercase">{t.heading}</h2>
      <ul className="border-y border-rail">
        {summaries.map(({ id, savedAt, name, result }) => {
          const label = `${lifts[result.lift]}, ${date.format(savedAt)}`;
          return (
            <li key={id} className="flex items-center gap-2 border-rail not-first:border-t">
              <button
                type="button"
                className="min-h-11 min-w-0 grow cursor-pointer py-3 text-left transition-colors hover:text-plate"
                onClick={() => void open(id)}
              >
                <span className="block font-semibold first-letter:uppercase">{label}</span>
                <span className="block">
                  {review.reps(result.reps.length)}.{" "}
                  {headlineText(headline(result), result.lift, copy)}
                </span>
                <span className="block text-sm wrap-anywhere text-dust">{name}</span>
              </button>
              <button
                type="button"
                className="min-h-11 btn"
                aria-label={`${t.delete}: ${label}`}
                onClick={() => void remove(id, label)}
              >
                {t.delete}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="text-sm text-dust">{t.where}</p>
    </section>
  );
}
