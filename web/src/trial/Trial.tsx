import { type SyntheticEvent, useState } from "react";
import { LanguageButton, useCopy } from "../language";
import { type Lift, LIFTS } from "../labels";
import { type Analysis, analyzeClip, type Processor, type Step } from "./analyze";

type State =
  | { at: "idle" }
  | { at: "working"; step: Step; done: number }
  | { at: "done"; analysis: Analysis; report: string }
  | { at: "failed"; message: string; report: string };

/** Phones turn the screen off in the middle of a long analysis, which pauses the page. */
const keepScreenOn = () =>
  "wakeLock" in navigator ? navigator.wakeLock.request("screen").catch(() => null) : null;

export function Trial() {
  const copy = useCopy();
  const t = copy.trial;
  const [state, setState] = useState<State>({ at: "idle" });
  const [copied, setCopied] = useState(false);
  const working = state.at === "working";

  const onSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const file = form.get("clip") as File;
    const processor = form.get("processor") as Processor;
    setCopied(false);
    setState({ at: "working", step: "model", done: 0 });
    const screen = await keepScreenOn();
    const start = performance.now();
    // No file name: the report is meant to be sent.
    const report = (rest: object) =>
      JSON.stringify(
        {
          browser: navigator.userAgent,
          processor,
          megabytes: Math.round(file.size / 1e6),
          total_s: Math.round((performance.now() - start) / 100) / 10,
          ...rest,
        },
        null,
        1,
      );
    try {
      const analysis = await analyzeClip(file, form.get("lift") as Lift, processor, (step, done) =>
        setState({ at: "working", step, done }),
      );
      setState({ at: "done", analysis, report: report(analysis) });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setState({ at: "failed", message, report: report({ error: message }) });
    } finally {
      await screen?.release();
    }
  };

  return (
    <main className="mx-auto max-w-xl px-6 py-10">
      <LanguageButton className="float-right btn" />
      <h1 className="font-display text-5xl leading-[0.9] font-bold uppercase">{t.heading}</h1>
      <p className="mt-4 text-dust">{t.intro}</p>
      <form className="mt-6 grid gap-4" onSubmit={(e) => void onSubmit(e)}>
        <label className="grid gap-1 font-semibold">
          {t.clip}
          <input type="file" name="clip" required disabled={working} className="w-full btn" />
        </label>
        <label className="grid gap-1 font-semibold">
          {copy.verdict.lift}
          <select name="lift" disabled={working} className="btn">
            {LIFTS.map((lift) => (
              <option key={lift} value={lift}>
                {t.lifts[lift]}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 font-semibold">
          {t.processor}
          <select name="processor" disabled={working} className="btn">
            <option value="GPU">{t.gpu}</option>
            <option value="CPU">{t.cpu}</option>
          </select>
        </label>
        <button type="submit" disabled={working} className="btn-main text-lg">
          {t.start}
        </button>
      </form>
      <div role="status" className="mt-8">
        {working && (
          <p>
            {t.steps[state.step]}
            {state.step === "frames" && ` ${Math.round(state.done * 100)}%`}
          </p>
        )}
        {state.at === "failed" && <p>{t.failed(state.message)}</p>}
        {state.at === "done" && <Result analysis={state.analysis} />}
      </div>
      {(state.at === "done" || state.at === "failed") && (
        <div className="mt-6">
          <button
            type="button"
            className="btn"
            onClick={() =>
              void navigator.clipboard.writeText(state.report).then(() => setCopied(true))
            }
          >
            {copied ? t.copied : t.copy}
          </button>
          <pre className="mt-3 max-h-64 overflow-auto rounded-md bg-stand p-3 text-sm">
            {state.report}
          </pre>
        </div>
      )}
    </main>
  );
}

const spans = (list: { start_s: number; end_s: number }[]) =>
  list.map(({ start_s, end_s }) => `${start_s.toFixed(1)}–${end_s.toFixed(1)} s`).join(", ");

function Result({ analysis: { result, seconds } }: { analysis: Analysis }) {
  const copy = useCopy();
  const t = copy.trial;
  const names: Record<string, string> = { ...t.gates };
  for (const [flag, fault] of Object.entries(copy.faults[result.lift])) names[flag] = fault.name;
  const total = Object.values(seconds).reduce((sum, s) => sum + s, 0);
  return (
    <>
      <p className="font-display text-3xl font-semibold">
        {t.took(Math.round(total), Math.round(result.video.duration_s))}
      </p>
      <p className="mt-2">{t.found(result.reps.length)}</p>
      {"untracked" in result && result.untracked.length > 0 && (
        <p className="mt-2 text-plate">{t.untracked(spans(result.untracked))}</p>
      )}
      {"no_lockout" in result && result.no_lockout.length > 0 && (
        <p className="mt-2 text-plate">{t.noLockout(spans(result.no_lockout))}</p>
      )}
      <ol className="mt-2 grid gap-1">
        {result.reps.map((rep) => (
          <li key={rep.n}>
            {copy.verdict.rep(rep.n)} ({rep.start_s.toFixed(1)}–{rep.end_s.toFixed(1)} s):{" "}
            {rep.flags.map((flag) => names[flag] ?? flag).join(", ") || t.noFaults}
          </li>
        ))}
      </ol>
    </>
  );
}
