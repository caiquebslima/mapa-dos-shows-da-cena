"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

/** A thin bar along the top of the screen from the click on a link to another page until that page
 * shows, so a slow load (a band page, say) never looks like nothing happened. Listens in the capture
 * phase: next/link cancels the browser's navigation before a bubbling listener would see the click. */
export function NavProgress() {
  const pathname = usePathname();
  // The page the click left from: the bar shows while we're still on it.
  const [leaving, setLeaving] = useState<string | null>(null);
  const busy = leaving === pathname;

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest("a");
      if (!a || a.target || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname === location.pathname) return;
      setLeaving(location.pathname);
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);

  // Never stuck: a navigation that fails or is cancelled clears the bar after a while.
  useEffect(() => {
    if (!busy) return;
    const t = setTimeout(() => setLeaving(null), 10_000);
    return () => clearTimeout(t);
  }, [busy]);

  return busy ? <div className="nav-progress" role="progressbar" aria-label="Carregando" /> : null;
}
