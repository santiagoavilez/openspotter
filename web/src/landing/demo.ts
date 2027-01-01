import type { Analysis } from "../review/analyze";
import { callFor, type Rep } from "../review/calls";
import { videoTime } from "../review/track";
import text from "./demo.json?raw";

/** What the review page computed for the demo clip, saved so that nothing runs here.
 * shortcut: it does not follow the rules when they change; analyze the clip again when they do. */
export const DEMO = JSON.parse(text) as Analysis;

/** scripts/page-assets.mjs puts it there: videos are not committed. */
export const DEMO_CLIP = "demo/deadlift.mp4";

/** The part that plays by itself: from just before rep 1 until the hips of rep 2 have gone up first, when
 * the bar has done 30% of its way and the core stops measuring that fault. */
export const TOUR = { from: 1.2, to: videoTime(DEMO.track, 8.53) };

const reps: Rep[] = DEMO.result.reps;

/** The rep that has the main fix. */
export const FAULTY = reps.findIndex((rep) => callFor(rep).light === "fault");

/** The last rep with its call already made at a moment of the video, or -1. */
export const calledAt = (time: number) =>
  reps.findLastIndex((rep, index) => {
    const call = index === FAULTY ? TOUR.to : videoTime(DEMO.track, rep.end_s);
    return call <= time;
  });
