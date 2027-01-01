import type { ReactNode } from "react";

/** Something went wrong, or may have. Read aloud as soon as it appears. */
export function Warning({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-md border border-plate/40 bg-plate/10 p-3 text-plate">
      {children}
    </p>
  );
}
