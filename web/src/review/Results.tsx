import { type ReactNode } from "react";
import { useCopy } from "../language";
import type { ResultV1 } from "../types/result";
import type { Analysis } from "./analyze";
import { headline, headlineText, wasHardToSee } from "./calls";
import { ClipReview } from "./ClipReview";
import { CopyResult } from "./CopyResult";
import { HowToFilm } from "./HowToFilm";
import { MainFix } from "./MainFix";
import { RepsAlone } from "./RepsAlone";
import { ends, type PoseTrack, spanText } from "./track";

/** Draws an analysis next to its clip, wherever it was computed. `children` go under the headline. */
export function Results({
  analysis,
  file,
  children,
}: {
  analysis: Analysis;
  /** Null when the clip is not at hand: a saved analysis does not keep it. */
  file: File | null;
  children?: ReactNode;
}) {
  const { result, track } = analysis;
  const t = useCopy().review;
  return (
    <div className="grid gap-6">
      <Lead result={result} />
      <Missing result={result} track={track} />
      {children}
      {file ? <ClipReview analysis={analysis} source={file} /> : <RepsAlone analysis={analysis} />}
      <CopyResult result={result} from={ends(track).first} />
      {wasHardToSee(result) && <HowToFilm lift={result.lift} />}
      {result.rules.status === "draft" && <p className="text-sm text-dust">{t.draft}</p>}
    </div>
  );
}

/** Takes screen readers, and the scroll, to the result when it appears. */
const focus = (heading: HTMLHeadingElement | null) => heading?.focus();

function Title({ children }: { children: ReactNode }) {
  return (
    <h1
      ref={focus}
      tabIndex={-1}
      className="font-display text-5xl leading-[0.9] font-bold uppercase outline-none"
    >
      {children}
    </h1>
  );
}

function Lead({ result }: { result: ResultV1 }) {
  const copy = useCopy();
  const lead = headline(result);
  if (lead.kind === "fix") return <MainFix {...lead} lift={result.lift} Title={Title} />;
  return (
    <section className="grid gap-3">
      <Title>{headlineText(lead, result.lift, copy)}</Title>
      {"judged" in lead && (
        <p className="text-dust">{copy.review.judged(lead.judged, result.reps.length)}</p>
      )}
    </section>
  );
}

/** The stretches the reps do not cover: never left out without a word. */
function Missing({ result, track }: { result: ResultV1; track: PoseTrack }) {
  const t = useCopy().review;
  const untracked = "untracked" in result ? result.untracked : [];
  const noLockout = "no_lockout" in result ? result.no_lockout : [];
  return [
    { spans: untracked, text: t.untracked },
    { spans: noLockout, text: t.noLockout },
  ].map(
    ({ spans, text }, i) =>
      spans.length > 0 && (
        <p key={i} className="rounded-md border border-plate/40 bg-plate/10 p-3 text-plate">
          {text(spans.map((span) => spanText(track, span)).join(", "))}
        </p>
      ),
  );
}
