import type { Analysis } from "./analyze";
import { ClipPlayer } from "./ClipPlayer";
import { GhostNote } from "./GhostNote";
import { Movement } from "./Movement";
import { RepTable } from "./RepTable";
import { useClipReview } from "./useClipReview";

/** The clip with its curve and its reps. Tapping one goes to the moment worth looking at. */
export function ClipReview({ analysis, source }: { analysis: Analysis; source: File }) {
  const { result, track } = analysis;
  const review = useClipReview(analysis);
  const { time, selected, seek, select } = review;
  return (
    <div className="grid gap-6">
      <ClipPlayer analysis={analysis} source={source} review={review} />
      <GhostNote result={result} />
      {result.reps.length > 0 && (
        <>
          <Movement analysis={analysis} time={time} selected={selected} onSeek={seek} />
          <RepTable
            result={result}
            track={track}
            selected={selected}
            onSelect={(index) => select(index)}
          />
        </>
      )}
    </div>
  );
}
