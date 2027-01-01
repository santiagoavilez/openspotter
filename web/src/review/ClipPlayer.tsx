import { Player } from "../components/Player";
import type { Analysis } from "./analyze";
import type { Rep } from "./calls";
import { Skeleton } from "./Skeleton";
import type { ClipReviewState } from "./useClipReview";

/** The clip with the skeleton over it and its reps on the timeline. */
export function ClipPlayer({
  analysis,
  source,
  review: { player, marks, selected, time, select },
  shortcuts = true,
}: {
  analysis: Analysis;
  source: File | string;
  review: ClipReviewState;
  shortcuts?: boolean;
}) {
  const reps: Rep[] = analysis.result.reps;
  return (
    <Player
      source={source}
      ref={player}
      marks={marks}
      selected={selected}
      shortcuts={shortcuts}
      onSelect={(index) => select(index)}
      overlay={
        <Skeleton
          analysis={analysis}
          time={time}
          selected={selected === null ? null : (reps[selected] ?? null)}
        />
      }
    />
  );
}
