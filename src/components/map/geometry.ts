import "server-only";
import { searchKey } from "@/lib/text";
import data from "./state-geometry.json";

// The state's outlines (scripts/build-state-map.mjs). Large, so only server components read it;
// the SVG they render is what reaches the browser.

/** k = 1 when the city's name sits in Greater SP (rendered into the page); else it comes in a tile. */
export type City = { id: number; name: string; cx: number; cy: number; k: number };
/** A border, drawn once: p = [x0, y0, x1, y1, …] in map units; c = the city indexes on its sides;
 * k = 1 when it touches Greater SP (rendered into the page), else it comes in a tile. */
export type Arc = { p: number[]; c: number[]; k: number };

export const CITIES: City[] = data.cities;
export const ARCS: Arc[] = data.arcs;

const byKey = new Map(CITIES.map((c) => [searchKey(c.name), c]));

/** The municipality with this name (accents and case ignored), if any. */
export const cityByName = (name: string) => byKey.get(searchKey(name));

/** IBGE codes of the cities with at least one non-canceled show in `shows` (venue city, default the
 * capital, as the venue panel assumes). */
export function activeCityIds(
  venues: { id: string; city: string | null }[],
  shows: { venue_id: string; canceled_at: string | null }[],
): number[] {
  const cityOf = new Map(venues.map((v) => [v.id, cityByName(v.city ?? "São Paulo")?.id]));
  const ids = new Set<number>();
  for (const s of shows) {
    const id = !s.canceled_at && cityOf.get(s.venue_id);
    if (id) ids.add(id);
  }
  return [...ids];
}
