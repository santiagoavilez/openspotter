import { useCopy } from "../language";
import type { ResultV1 } from "../types/result";
import { ghostOf } from "./ghost";

/** What the dashed line over the video is. */
export function GhostNote({ result }: { result: ResultV1 }) {
  const t = useCopy().review;
  const ghost = ghostOf(result);
  if (ghost.kind === "no-faults") return null;
  return (
    <p className="text-sm text-dust">
      {ghost.kind === "rep" ? t.ghostMeans(ghost.rep.n) : t.noGhost}
    </p>
  );
}
