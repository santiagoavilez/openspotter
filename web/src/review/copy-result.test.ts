import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import cases from "../../../tests/opengym_notes.json";
import { COPY } from "../copy";
import { LIFTS, measuredFaults } from "../labels";
import { DEMO } from "../landing/demo";
import type { ResultV1 } from "../types/result";
import { CopyResult } from "./CopyResult";
import { setNote } from "./note";
import { claudePrompt } from "./prompt";

// tests/test_opengym_exporter.py reads the same file.
it.each(cases)("the note is the one the openGym exporter writes: $why", ({ result, note }) => {
  expect(setNote(result as unknown as ResultV1, COPY.en.review)).toBe(note);
});

it("no fault makes a note longer than openGym keeps, in either language", () => {
  for (const { review } of Object.values(COPY))
    for (const fault of LIFTS.flatMap(measuredFaults))
      for (const unit of ["deg", "thigh", "torso", "pct"] as const) {
        const reps = Array.from({ length: 12 }, (_, i) => ({ n: i + 1, flags: [fault] }));
        const item = {
          flag: fault,
          reps: reps.map((rep) => rep.n),
          worst: -0.123,
          limit: 0.25,
          unit,
        };
        const feedback = [{ ...item, cue: "Keep the bar close to your legs all the way up." }];
        const result = { ...DEMO.result, reps, feedback } as unknown as ResultV1;
        expect(setNote(result, review)?.length).toBeLessThanOrEqual(140);
      }
});

it("with no rep judged there is no note, and the prompt is still there", () => {
  const reps = DEMO.result.reps.map((rep) => ({ ...rep, flags: ["low_confidence"] }));
  const result = { ...DEMO.result, reps } as ResultV1;
  expect(setNote(result, COPY.en.review)).toBeNull();
  const html = renderToStaticMarkup(createElement(CopyResult, { result }));
  expect(html).not.toContain(COPY.en.review.copyResult.openGym);
  expect(html).toContain(COPY.en.review.copyResult.claude);
});

it("the prompt carries the whole result, what its numbers mean and the language of the page", () => {
  const prompt = claudePrompt(DEMO.result, "es");
  expect(prompt).toContain("Reply in Spanish.");
  expect(prompt).toContain("do not give the set a score");
  expect(prompt).toContain("- torso_angle_change_early_deg: The most the torso tilts forward");
  expect(prompt).toContain("If no_lockout is not empty");
  expect(prompt).not.toContain("I cut the video");
  expect(claudePrompt(DEMO.result, "es", 5.24)).toContain("counts from second 5.2 of the video");
  expect(prompt).not.toContain("depth_margin");
  expect(JSON.parse(prompt.slice(prompt.indexOf("Result:\n") + 8))).toEqual(DEMO.result);
});
