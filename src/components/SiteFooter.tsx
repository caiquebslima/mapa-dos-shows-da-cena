"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Footer for content pages. The home map fills the screen, so it has none (the agenda links /sobre).
 * Decided by the path, not by CSS sibling rules: Next keeps visited pages in the DOM (hidden), so the
 * home <main> isn't always right before the footer. */
export function SiteFooter() {
  if (usePathname() === "/") return null;
  return (
    <footer className="site-footer">
      <Link href="/sobre">Sobre, créditos e privacidade</Link>
    </footer>
  );
}
