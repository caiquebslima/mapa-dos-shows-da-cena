"use client";

import Link from "next/link";
import { useCurrentUf } from "@/lib/hooks/useCurrentUf";

/** Footer for content pages. The map pages ("/", /sp, /rj, /pr) fill the screen, so they have none
 * (the agenda links /sobre).
 * Decided by the path, not by CSS sibling rules: Next keeps visited pages in the DOM (hidden), so the
 * home <main> isn't always right before the footer. */
export function SiteFooter() {
  if (useCurrentUf().onMap) return null;
  return (
    <footer className="site-footer">
      <Link href="/sobre">Sobre, créditos e privacidade</Link>
    </footer>
  );
}
