import { useRef, useState } from "react";
import { clock, type Mark, type PlayerControls } from "../components/Player";
import { useCopy } from "../language";
import type { Analysis } from "./analyze";
import { callFor, keyMoment, type Rep } from "./calls";
import { videoTime } from "./track";
import { useFrameTime } from "./useFrameTime";

/** What the video, the curve and the table of one clip share: the frame on screen and the rep picked. */
export function useClipReview({ result, track }: Analysis) {
  const { verdict } = useCopy();
  const player = useRef<PlayerControls>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const time = useFrameTime(player);
  const reps: Rep[] = result.reps;
  const marks = reps.map((rep): Mark => {
    const at = videoTime(track, keyMoment(rep));
    return { time: at, light: callFor(rep).light, label: `${verdict.rep(rep.n)}, ${clock(at)}` };
  });
  const seek = (to: number) => player.current?.stopAt(to);
  /** Picks a rep and stops at the moment worth looking at, or at another one. */
  const select = (index: number, at = marks[index]?.time) => {
    setSelected(index);
    if (at !== undefined) seek(at);
  };
  return { player, selected, time, marks, seek, select };
}

export type ClipReviewState = ReturnType<typeof useClipReview>;
