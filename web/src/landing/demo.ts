import type { Analysis } from "../review/analyze";
import text from "./demo.json?raw";

/** What the review page computed for the demo clip, saved so that nothing runs here.
 * shortcut: it does not follow the rules when they change; analyze the clip again when they do. */
export const DEMO = JSON.parse(text) as Analysis;

/** scripts/page-assets.mjs puts it there: videos are not committed. */
export const DEMO_CLIP = "demo/deadlift.mp4";
