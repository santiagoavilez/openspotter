import { useState } from "react";
import type { Analysis } from "./analyze";
import { Movement } from "./Movement";
import { RepTable } from "./RepTable";

/** The curve and the reps without their clip. Tapping a rep marks it on the curve. */
export function RepsAlone({ analysis }: { analysis: Analysis }) {
  const [selected, setSelected] = useState<number | null>(null);
  const { result, track } = analysis;
  if (result.reps.length === 0) return null;
  return (
    <div className="grid gap-6">
      <Movement analysis={analysis} selected={selected} />
      <RepTable result={result} track={track} selected={selected} onSelect={setSelected} />
    </div>
  );
}
