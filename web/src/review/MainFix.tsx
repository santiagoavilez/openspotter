import type { ComponentType, ReactNode } from "react";
import type { Fault, FaultCopy, Lift } from "../labels";
import { useCopy } from "../language";
import type { FeedbackItem } from "../types/result";

/** The one thing to correct: its name as the page's `Title`, the cue and the reps that have it. */
export function MainFix({
  item,
  doubtful,
  lift,
  Title,
}: {
  item: FeedbackItem;
  doubtful: boolean;
  lift: Lift;
  Title: ComponentType<{ children: ReactNode }>;
}) {
  const { review: t, faults } = useCopy();
  const texts: Partial<Record<Fault, FaultCopy>> = faults[lift];
  return (
    <section className="grid gap-3">
      <p className="font-semibold text-plate">{doubtful ? t.fixAtLimit : t.fix}</p>
      <Title>{texts[item.flag]?.name}</Title>
      {item.cue && <p className="text-2xl font-semibold">{t.cue(item.cue)}</p>}
      <p className="text-dust">
        {texts[item.flag]?.hint}. {t.onReps(item.reps)}
      </p>
    </section>
  );
}
