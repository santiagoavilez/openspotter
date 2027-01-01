import type { ReactNode } from "react";
import { type Fault, type FaultCopy, type Lift, LIFTS, measuredFaults } from "../labels";
import { LanguageButton, useCopy } from "../language";
import { DemoReview } from "./DemoReview";
import { FaultDrawing, PhoneDrawing } from "./LiftDrawings";

const REPO = "https://github.com/santiagoavilez/openspotter";
const OPENGYM = "https://github.com/DuarteSantos8/openGym";
const INSTALL = [
  "claude plugin marketplace add santiagoavilez/openspotter",
  "claude plugin install openspotter@openspotter",
];

export function Landing() {
  const t = useCopy().landing;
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

        <section className="grid gap-4 border-y border-rail py-10 sm:py-14 lg:grid-cols-2 lg:gap-14">
          <h2 className="font-display text-5xl leading-[0.9] font-bold text-balance uppercase sm:text-7xl">
            {t.privacy}
          </h2>
          <p className="max-w-xl text-lg lg:self-end">{t.privacyMeans}</p>
        </section>

        <Section title={t.lifts}>
          <p className="max-w-xl text-dust">{t.liftsMeans}</p>
          <ul>
            {LIFTS.map((lift) => (
              <LiftRow key={lift} lift={lift} />
            ))}
          </ul>
          <AnalyzeLink />
        </Section>

        <Section title={t.limits}>
          <div className="mt-2 grid gap-8 md:grid-cols-3 md:gap-10">
            {Object.values(t.limitGroups).map(({ title, items }) => (
              <div key={title}>
                <h3 className="font-display text-2xl font-semibold uppercase">{title}</h3>
                <ul className="mt-3 grid gap-3 text-dust">
                  {items.map((limit) => (
                    <li key={limit}>{limit}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Section>

        <div className="grid gap-14 md:grid-cols-2 md:gap-12">
          <Section title={t.openGym}>
            <p className="text-dust">{t.openGymMeans}</p>
            <p className="text-dust">{t.openGymNeeds}</p>
            <div className="flex flex-wrap gap-2">
              <Out href={OPENGYM}>openGym</Out>
              <Out href={`${REPO}#roadmap`}>{t.openGymHow}</Out>
            </div>
          </Section>
          <Section title={t.plugin}>
            <p className="text-dust">{t.pluginMeans}</p>
            <pre className="rounded-lg border border-rail bg-stand p-4 text-sm break-words whitespace-pre-wrap select-all">
              {INSTALL.join("\n")}
            </pre>
            <Out href={`${REPO}#install`}>{t.pluginHow}</Out>
          </Section>
        </div>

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
      <h2 className="font-display text-5xl leading-none font-bold text-balance uppercase">
        {title}
      </h2>
      {children}
    </section>
  );
}

function LiftRow({ lift }: { lift: Lift }) {
  const { lifts, faults, review } = useCopy();
  const texts: Partial<Record<Fault, FaultCopy>> = faults[lift];
  return (
    <li className="grid gap-6 border-t border-rail py-8 md:grid-cols-[5fr_7fr] md:gap-12">
      <div className="grid content-start gap-3">
        <h3 className="font-display text-3xl leading-none font-semibold uppercase">
          {lifts[lift]}
        </h3>
        <div className="grid grid-cols-[9rem_1fr] items-center gap-4 md:max-w-60 md:grid-cols-1">
          <PhoneDrawing lift={lift} />
          <p className="text-dust">{review.film[lift][0]}</p>
        </div>
      </div>
      <ul className="grid grid-cols-2 gap-4 sm:gap-8">
        {measuredFaults(lift).map((fault) => (
          <li key={fault}>
            <FaultDrawing lift={lift} fault={fault} />
            <h4 className="mt-3 text-lg leading-tight font-semibold">{texts[fault]?.name}</h4>
            <p className="text-dust">{texts[fault]?.hint}</p>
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
