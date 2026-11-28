"use client";

import { useEffect } from "react";

/** Keeps --header-h equal to the header's real height (it wraps differently per screen width), so the
 * drawer and its tab start right below it. theme.css holds the fallback used before this runs. */
export function HeaderHeight() {
  useEffect(() => {
    const header = document.querySelector<HTMLElement>(".site-header");
    if (!header) return;
    const set = () =>
      document.documentElement.style.setProperty("--header-h", `${header.offsetHeight}px`);
    const observer = new ResizeObserver(set);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);
  return null;
}
