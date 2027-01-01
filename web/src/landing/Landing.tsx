import type { ReactNode } from "react";
import { LIFTS, measuredFaults, type Fault, type FaultCopy } from "../labels";
import { LanguageButton, useCopy } from "../language";
import { DemoReview } from "./DemoReview";

const REPO = "https://github.com/santiagoavilez/openspotter";
const OPENGYM = "https://github.com/DuarteSantos8/openGym";
const INSTALL = [
  "claude plugin marketplace add santiagoavilez/openspotter",
  "claude plugin install openspotter@openspotter",
];

export function Landing() {
  const { landing: t, review } = useCopy();
  return (
    <>
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <p className="font-display text-2xl font-bold tracking-tight uppercase">openspotter</p>
        <LanguageButton className="min-h-11 btn" />
      </header>
      <main className="mx-auto grid max-w-6xl gap-14 px-4 pt-3 pb-16 sm:gap-20 sm:pt-10">
        <div className="grid gap-8 lg:grid-cols-2 lg:grid-rows-[auto_1fr] lg:gap-x-14 lg:gap-y-10">
          <section className="grid content-start gap-4 lg:gap-6">
            <h1 className="font-display text-5xl leading-[0.9] font-bold tracking-tight uppercase sm:text-8xl lg:text-7xl">
              {t.headline[0]}
              <br />
              <span className="text-plate">{t.headline[1]}</span>
            </h1>
            <p className="max-w-xl text-lg text-dust">{t.intro}</p>
            <AnalyzeLink />
          </section>
          <DemoReview />
        </div>

        <Section title={t.lifts}>
          <ul className="grid gap-4 sm:grid-cols-3">
            {LIFTS.map((lift) => (
              <Lift key={lift} lift={lift} />
            ))}
          </ul>
        </Section>

        <Section title={t.limits}>
          <ul className="grid list-disc gap-2 pl-5 text-dust sm:grid-cols-2 sm:gap-x-12">
            {[review.draft, ...t.limitList].map((limit) => (
              <li key={limit}>{limit}</li>
            ))}
          </ul>
        </Section>

        <div className="grid gap-14 sm:grid-cols-2 sm:gap-12">
          <Section title={t.privacy}>
            <p className="text-dust">{t.privacyMeans}</p>
          </Section>
          <Section title={t.openGym}>
            <p className="text-dust">{t.openGymMeans}</p>
            <p className="text-dust">{t.openGymNeeds}</p>
            <div className="flex flex-wrap gap-2">
              <Out href={OPENGYM}>openGym</Out>
              <Out href={`${REPO}#roadmap`}>{t.openGymHow}</Out>
            </div>
          </Section>
        </div>

        <Section title={t.plugin}>
          <p className="max-w-xl text-dust">{t.pluginMeans}</p>
          <pre className="rounded-lg border border-rail bg-stand p-4 text-sm break-words whitespace-pre-wrap select-all">
            {INSTALL.join("\n")}
          </pre>
          <Out href={`${REPO}#install`}>{t.pluginHow}</Out>
        </Section>

        <Section title={t.support}>
          <p className="max-w-xl text-dust">{t.supportMeans}</p>
          <div className="flex flex-wrap gap-2">
            <Out href={REPO}>★ {t.star}</Out>
            <Out href={`${REPO}/subscription`}>{t.watch}</Out>
            <Out href={`${REPO}/blob/main/CONTRIBUTING.md`}>{t.contribute}</Out>
            <Out href="judge/">{t.judge}</Out>
          </div>
        </Section>
      </main>
    </>
  );
}

function AnalyzeLink() {
  return (
    <a href="review/" className="btn-main py-3 text-center text-lg sm:justify-self-start">
      {useCopy().landing.analyze}
    </a>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid content-start gap-4">
      <h2 className="font-display text-4xl leading-none font-bold uppercase">{title}</h2>
      {children}
    </section>
  );
}

function Lift({ lift }: { lift: (typeof LIFTS)[number] }) {
  const { lifts, faults, review } = useCopy();
  const texts: Partial<Record<Fault, FaultCopy>> = faults[lift];
  return (
    <li className="rounded-lg border border-rail bg-stand p-4">
      <h3 className="font-display text-2xl font-semibold uppercase">{lifts[lift]}</h3>
      <p className="mt-1 text-sm text-plate">{review.film[lift][0]}</p>
      <ul className="mt-3 grid gap-2">
        {measuredFaults(lift).map((fault) => (
          <li key={fault}>
            <span className="font-semibold">{texts[fault]?.name}</span>
            <span className="block text-dust">{texts[fault]?.hint}</span>
          </li>
        ))}
      </ul>
    </li>
  );
}

function Out({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} className="inline-flex min-h-11 items-center justify-self-start btn">
      {children}
    </a>
  );
}
