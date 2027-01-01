import { Suspense, use, useState } from "react";
import type { Lift } from "../labels";
import { LanguageButton, useCopy } from "../language";
import {
  type Analysis,
  analyzeClip,
  type Clip,
  ClipError,
  type Processor,
  type Step,
} from "./analyze";
import { better, wasHardToSee } from "./calls";
import { Results } from "./Results";
import { saveAnalysis, type SavedAnalysis } from "./saved";
import { SavedReview } from "./SavedReview";
import { Setup } from "./Setup";
import { Trim } from "./Trim";
import { TryAgain } from "./TryAgain";
import { Warning } from "./Warning";

/** The id of the analysis once it is saved, or null when the browser refused. */
type Saving = Promise<number | null>;

interface Finished {
  analysis: Analysis;
  saving: Saving;
}

type State =
  | { at: "setup" }
  | { at: "trim"; file: File; lift: Lift }
  | { at: "working"; step: Step; done: number }
  | ({ at: "done"; clip: Clip; second: "untried" | "failed" | "done" } & Finished)
  | { at: "saved"; saved: SavedAnalysis }
  | { at: "failed"; error: unknown; clip: Clip; processor: Processor };

/** Phones turn the screen off in the middle of a long analysis, which pauses the page. */
const keepScreenOn = () =>
  "wakeLock" in navigator ? navigator.wakeLock.request("screen").catch(() => null) : null;

export function ReviewApp() {
  const t = useCopy().review;
  const [state, setState] = useState<State>({ at: "setup" });
  // Kept here, so it is still chosen after a clip fails or for the next one.
  const [lift, setLift] = useState<Lift | null>(null);

  /** The GPU goes first and the CPU is the second try. Neither one always sees more. */
  const analyze = async (clip: Clip, lift: Lift, processor: Processor, first?: Finished) => {
    setState({ at: "working", step: "model", done: 0 });
    const screen = await keepScreenOn();
    try {
      const analysis = await analyzeClip(clip, lift, processor, (step, done) =>
        setState({ at: "working", step, done }),
      );
      const second = processor === "GPU" ? "untried" : "done";
      if (first && better(first.analysis, analysis) !== analysis)
        setState({ at: "done", ...first, clip, second });
      else {
        // The better try takes the place of the first one: they are the same set.
        const saving = (first?.saving ?? Promise.resolve(null)).then((id) =>
          saveAnalysis(analysis, clip.file, id),
        );
        setState({ at: "done", analysis, saving, clip, second });
      }
    } catch (error) {
      setState(
        first
          ? { at: "done", ...first, clip, second: "failed" }
          : { at: "failed", error, clip, processor },
      );
    } finally {
      await screen?.release();
    }
  };

  return (
    <>
      <header className="flex items-center justify-between border-b border-rail px-4 py-3">
        <p className="font-display text-2xl font-bold tracking-tight uppercase">openspotter</p>
        <LanguageButton className="min-h-11 btn" />
      </header>
      <main className="mx-auto max-w-xl px-4 py-6 sm:py-10">
        {state.at === "failed" && (
          <div className="mb-6 grid gap-4">
            <Failure error={state.error} />
            {lift && state.processor === "GPU" && !isUnreadable(state.error) && (
              <TryAgain onTry={() => void analyze(state.clip, lift, "CPU")} />
            )}
          </div>
        )}
        {(state.at === "setup" || state.at === "failed") && (
          <Setup
            lift={lift}
            onLift={setLift}
            onChoose={(file, lift) => setState({ at: "trim", file, lift })}
            onOpen={(saved) => setState({ at: "saved", saved })}
          />
        )}
        {state.at === "trim" && (
          <Trim
            file={state.file}
            onStart={(part) => void analyze({ file: state.file, part }, state.lift, "GPU")}
            onBack={() => setState({ at: "setup" })}
          />
        )}
        {state.at === "working" && <Working step={state.step} done={state.done} />}
        {state.at === "saved" && <SavedReview saved={state.saved} />}
        {state.at === "done" && (
          <Results analysis={state.analysis} file={state.clip.file}>
            <Suspense>
              <SavedNote saving={state.saving} />
            </Suspense>
            {state.second === "failed" && <Warning>{t.secondFailed}</Warning>}
            {wasHardToSee(state.analysis.result) &&
              (state.second === "done" ? (
                <p className="text-dust">{t.betterOfTwo}</p>
              ) : (
                <TryAgain
                  onTry={() => void analyze(state.clip, state.analysis.result.lift, "CPU", state)}
                />
              ))}
          </Results>
        )}
        {(state.at === "done" || state.at === "saved") && (
          <button
            type="button"
            className="mt-8 w-full btn-main py-3 text-lg"
            onClick={() => setState({ at: "setup" })}
          >
            {t.another}
          </button>
        )}
      </main>
    </>
  );
}

/** Another processor cannot read a file that this browser cannot. */
const isUnreadable = (error: unknown) =>
  error instanceof ClipError && error.reason === "unreadable";

/** Says whether the analysis will still be there after closing the page. */
function SavedNote({ saving }: { saving: Saving }) {
  const t = useCopy().review.saved;
  return use(saving) === null ? (
    <Warning>{t.refused}</Warning>
  ) : (
    <p className="text-sm text-dust">{t.kept}</p>
  );
}

function Failure({ error }: { error: unknown }) {
  const t = useCopy().review;
  return (
    <Warning>
      {error instanceof ClipError
        ? t.clipErrors[error.reason]
        : t.failed(error instanceof Error ? error.message : String(error))}
    </Warning>
  );
}

function Working({ step, done }: { step: Step; done: number }) {
  const t = useCopy().review;
  const percent = Math.min(100, Math.round(done * 100));
  return (
    <div className="grid gap-4">
      <p role="status" className="font-display text-3xl font-semibold">
        {t.steps[step]}
      </p>
      <progress aria-label={t.steps[step]} max={100} className="bar" value={percent} />
      {step === "frames" && <p className="text-dust tabular-nums">{percent}%</p>}
      <p className="text-dust">{t.keepOpen}</p>
    </div>
  );
}
