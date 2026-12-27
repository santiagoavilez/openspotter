import type { Lift } from "../labels";
import { useCopy } from "../language";

export function HowToFilm({ lift }: { lift: Lift }) {
  const t = useCopy().review;
  return (
    <section className="rounded-lg border border-rail bg-stand p-4">
      <h2 className="font-display text-xl font-semibold uppercase">{t.howToFilm}</h2>
      <ul className="mt-2 grid list-disc gap-1 pl-5 text-dust">
        {[...t.film[lift], ...t.filmAll].map((tip) => (
          <li key={tip}>{tip}</li>
        ))}
      </ul>
    </section>
  );
}
