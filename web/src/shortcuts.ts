import { useEffect } from "react";

/** Page-wide keys. Ignored while typing, in a dialog or with a modifier. */
export function useShortcuts(onKey: (e: KeyboardEvent, onButton: boolean) => void) {
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      const at = e.target instanceof HTMLElement ? e.target : null;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (at?.closest("textarea, input:not([type=range]), dialog")) return;
      onKey(e, at?.closest("button") != null);
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  });

  // A button clicked with the mouse keeps the focus, so space would press it again (and undo the
  // call just made) instead of playing. Someone using the keyboard keeps their focus: detail is 0.
  useEffect(() => {
    const release = (e: MouseEvent) => {
      const button = e.target instanceof Element ? e.target.closest("button") : null;
      if (e.detail > 0) button?.blur();
    };
    window.addEventListener("click", release);
    return () => window.removeEventListener("click", release);
  }, []);
}
