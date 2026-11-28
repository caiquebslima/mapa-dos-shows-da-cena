"use client";

import { usePathname } from "next/navigation";
import { DEFAULT_UF, isUf, type Uf } from "@/lib/states";

/** Which state the current page belongs to, from its path (/rj, /rj/casas → rj; pages that aren't
 * a state's, like /bandas, → São Paulo), and what kind of page it is. Reads the path, so callers
 * render inside Suspense (pages with route params can't prerender it). */
export function useCurrentUf(): { uf: Uf; onMap: boolean; onVenues: boolean } {
  const path = usePathname();
  const first = path.split("/")[1];
  return {
    uf: isUf(first) ? first : DEFAULT_UF,
    onMap: path === "/" || isUf(path.slice(1)),
    onVenues: path === "/casas" || /^\/[a-z]{2}\/casas$/.test(path),
  };
}
