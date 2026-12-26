import { ClipPicker } from "./ClipPicker";

const STEPS = [
  ["Watch", "Play the clip at your own pace, down to one frame at a time."],
  ["Mark", "Press M at the bottom of a squat or bench rep, or at the lockout of a deadlift."],
  ["Judge", "Tap what you saw. No fault means a white light."],
] as const;

export function Welcome({ onPick }: { onPick: (files: File[]) => void }) {
  return (
    <main className="mx-auto max-w-5xl px-6 py-12 sm:py-20">
      <div className="flex gap-4 text-6xl sm:gap-6 sm:text-8xl" aria-hidden="true">
        {["light-white", "light-white", "light-red"].map((light, i) => (
          <span
            key={i}
            className={`size-[1em] animate-light rounded-full ${light}`}
            style={{ animationDelay: `${i * 180}ms` }}
          />
        ))}
      </div>
      <h1 className="mt-10 font-display text-6xl leading-[0.9] font-bold tracking-tight uppercase sm:text-8xl">
        You are
        <br />
        the referee
      </h1>
      <p className="mt-6 max-w-xl text-lg text-dust">
        openspotter checks lifting form from phone videos. Your calls tell us how often it agrees
        with a real coach.
      </p>
      <div className="mt-8 flex flex-wrap items-center gap-3">
        <ClipPicker folder className="btn-main text-lg" onPick={onPick}>
          Choose the clips folder
        </ClipPicker>
        <ClipPicker folder={false} className="btn text-lg" onPick={onPick}>
          Choose single videos
        </ClipPicker>
      </div>
      <p className="mt-4 text-dust">
        The videos stay on this computer. Your browser may say “upload”: nothing is sent.
      </p>
      <ol className="mt-14 grid gap-6 border-t border-rail pt-8 sm:grid-cols-3">
        {STEPS.map(([title, text]) => (
          <li key={title}>
            <h2 className="font-display text-2xl font-semibold uppercase">{title}</h2>
            <p className="mt-1 text-dust">{text}</p>
          </li>
        ))}
      </ol>
    </main>
  );
}
