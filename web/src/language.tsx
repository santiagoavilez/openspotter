import { createContext, type ReactNode, useContext, useEffect, useState } from "react";
import { COPY, type Copy, type Language } from "./copy";

const KEY = "openspotter.language";

function initial(): Language {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {
    // Storage blocked by the browser: its own language decides.
  }
  if (saved === "en" || saved === "es") return saved;
  return navigator.language.toLowerCase().startsWith("es") ? "es" : "en";
}

const Context = createContext<{ language: Language; copy: Copy; onSwitch: () => void }>({
  language: "en",
  copy: COPY.en,
  onSwitch: () => undefined,
});

export const useCopy = () => useContext(Context).copy;
export const useLanguage = () => useContext(Context).language;

export function LanguageProvider({
  title = (copy) => copy.title,
  children,
}: {
  title?: (copy: Copy) => string;
  children: ReactNode;
}) {
  const [language, setLanguage] = useState(initial);
  const copy = COPY[language];

  useEffect(() => {
    document.documentElement.lang = language;
    document.title = title(copy);
  }, [language, copy, title]);

  const onSwitch = () => {
    const next = language === "en" ? "es" : "en";
    setLanguage(next);
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // Not kept for the next visit; it still changes now.
    }
  };
  return <Context value={{ language, copy, onSwitch }}>{children}</Context>;
}

export function LanguageButton({ className }: { className: string }) {
  const { copy, onSwitch } = useContext(Context);
  return (
    <button type="button" lang={copy.switchTo.lang} className={className} onClick={onSwitch}>
      {copy.switchTo.name}
    </button>
  );
}
