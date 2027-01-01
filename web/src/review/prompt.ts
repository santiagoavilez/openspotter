// What someone pastes in Claude to talk about the set. The model explains the numbers of the core and
// never makes its own (ADR 0002): the same rules as skills/check/SKILL.md.
import schema from "../../../schemas/result.v1.json";
import type { Language } from "../copy";
import type { Lift } from "../labels";
import type { ResultV1 } from "../types/result";

const REPS = {
  squat: schema.$defs.SquatRep,
  deadlift: schema.$defs.DeadliftRep,
  bench: schema.$defs.BenchRep,
} satisfies Record<Lift, unknown>;

/** What is not in the list of reps, and must not go unsaid. */
const MISSING: Record<Lift, string[]> = {
  squat: [],
  deadlift: [
    "- If no_lockout is not empty, say when each attempt was: it did not reach lockout, so it is not counted as a rep.",
  ],
  bench: [
    "- If untracked is not empty, say that I was out of sight in those seconds, so reps may be missing from the count.",
  ],
};

/** What each number of a rep means, in the words of the schema. */
const meanings = (lift: Lift) =>
  Object.entries(REPS[lift].properties).flatMap(([field, about]) =>
    "description" in about && !about.description.startsWith("See ")
      ? [`- ${field}: ${about.description}`]
      : [],
  );

/** `from` is the second of the video where the analyzed part starts. */
export function claudePrompt(result: ResultV1, language: Language, from = 0): string {
  return [
    `You are a strength coach. openspotter measured one set of ${result.lift} from my phone video. Explain the result below to me. You have not seen the video.`,
    `Reply in ${language === "es" ? "Spanish" : "English"}.`,
    "",
    "Rules:",
    "- Every number you mention comes from the result. Do not compute or estimate others, and do not give the set a score.",
    "- Start with the main fix, feedback[0]: how many reps have it, the worst value against its limit, and its cue. If feedback is empty, say that no judged rep crossed a limit.",
    "- Then go rep by rep, briefly.",
    `- Do not judge the form of a rep flagged low_confidence or wrong_view: it could not be measured well. Say so, and suggest filming again (${result.view} view) with nobody else in frame.`,
    ...MISSING[result.lift],
    ...(from > 0
      ? [
          `- I cut the video before measuring it: if you give a time, say that it counts from second ${from.toFixed(1)} of the video.`,
        ]
      : []),
    ...(result.rules.status === "draft"
      ? ["- Say once that the limits are a draft that no coach has reviewed yet."]
      : []),
    ...(result.lift === "squat"
      ? []
      : ["- The bar is followed through the wrist, so its numbers are approximate."]),
    "- Lengths are in proportion to the body. There are no centimeters or m/s.",
    "- Talk about form, never about safe or dangerous. Do not diagnose. If I mention pain, suggest a qualified professional.",
    "",
    "What the numbers of a rep mean:",
    ...meanings(result.lift),
    "",
    "Result:",
    JSON.stringify(result),
  ].join("\n");
}
