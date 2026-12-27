import { useState } from "react";
import type { Lift } from "../labels";
import { LanguageButton, useCopy } from "../language";
import { type Analysis, analyzeClip, ClipError, type Processor, type Step } from "./analyze";
import { Results } from "./Results";
import { Setup } from "./Setup";

type State =
  | { at: "setup" }
  | { at: "working"; step: Step; done: number }
  | { at: "done"; analysis: Analysis; file: File }
  | { at: "failed"; error: unknown };

/** Phones turn the screen off in the middle of a long analysis, which pauses the page. */
const keepScreenOn = () =>
  "wakeLock" in navigator ? navigator.wakeLock.request("screen").catch(() => null) : null;

export function ReviewApp() {
  const t = useCopy().review;
  const [state, setState] = useState<State>({ at: "setup" });
  // Kept here, so they are still chosen after a clip fails or for the next one.
  const [lift, setLift] = useState<Lift | null>(null);
  const [processor, setProcessor] = useState<Processor>("GPU");

  const start = async (file: File, lift: Lift) => {
    setState({ at: "working", step: "model", done: 0 });
    const screen = await keepScreenOn();
    try {
      const analysis = await analyzeClip(file, lift, processor, (step, done) =>
        setState({ at: "working", step, done }),
      );
      setState({ at: "done", analysis, file });
    } catch (error) {
      setState({ at: "failed", error });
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
        {state.at === "failed" && <Failure error={state.error} />}
        {(state.at === "setup" || state.at === "failed") && (
          <Setup
            lift={lift}
            onLift={setLift}
            processor={processor}
            onProcessor={setProcessor}
            onStart={(file, lift) => void start(file, lift)}
          />
        )}
        {state.at === "working" && <Working step={state.step} done={state.done} />}
        {state.at === "done" && (
          <>
            <Results analysis={state.analysis} file={state.file} />
            <button
              type="button"
              className="mt-8 w-full btn-main py-3 text-lg"
              onClick={() => setState({ at: "setup" })}
            >
              {t.another}
            </button>
          </>
        )}
      </main>
    </>
  );
}

function Failure({ error }: { error: unknown }) {
  const t = useCopy().review;
  return (
    <p role="alert" className="mb-6 rounded-md border border-plate/40 bg-plate/10 p-3 text-plate">
      {error instanceof ClipError
        ? t.clipErrors[error.reason]
        : t.failed(error instanceof Error ? error.message : String(error))}
    </p>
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
