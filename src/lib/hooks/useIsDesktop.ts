"use client";

import { useSyncExternalStore } from "react";

const QUERY = "(min-width: 1024px)";

/** True at the desktop breakpoint; null on the server and during hydration, when the layout is unknown. */
export function useIsDesktop(): boolean | null {
  return useSyncExternalStore<boolean | null>(
    (cb) => {
      const m = matchMedia(QUERY);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => matchMedia(QUERY).matches,
    () => null,
  );
}
