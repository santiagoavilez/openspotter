import { LanguageButton, useCopy } from "../language";
import { ClipPicker, TOUCH } from "./ClipPicker";

export function Welcome({ onPick }: { onPick: (files: File[]) => void }) {
  const t = useCopy().welcome;
  return (
    <main className="mx-auto max-w-5xl px-6 py-12 sm:py-20">
      <LanguageButton className="float-right btn" />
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
        {t.headline[0]}
        <br />
        {t.headline[1]}
      </h1>
      <p className="mt-6 max-w-xl text-lg text-dust">{t.intro}</p>
      <div className="mt-8 flex flex-wrap items-center gap-3">
        {[!TOUCH, TOUCH].map((folder, i) => (
          <ClipPicker
            key={i}
            folder={folder}
            className={`text-lg ${i === 0 ? "btn-main" : "btn"}`}
            onPick={onPick}
          >
            {folder ? t.folder : t.single}
          </ClipPicker>
        ))}
      </div>
      <p className="mt-4 text-dust">{t.privacy}</p>
      <ol className="mt-14 grid gap-6 border-t border-rail pt-8 sm:grid-cols-3">
        {t.steps.map(([title, text]) => (
          <li key={title}>
            <h2 className="font-display text-2xl font-semibold uppercase">{title}</h2>
            <p className="mt-1 text-dust">{text}</p>
          </li>
        ))}
      </ol>
    </main>
  );
}
