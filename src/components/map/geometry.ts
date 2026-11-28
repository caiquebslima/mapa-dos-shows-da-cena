import "server-only";
import { searchKey } from "@/lib/text";
import { MAPS } from "./cities";
import { type Uf } from "@/lib/states";
import pr from "./states/pr/state-geometry.json";
import rj from "./states/rj/state-geometry.json";
import sp from "./states/sp/state-geometry.json";

// Each state's outlines (scripts/build-state-map.mjs). Large, so only server components read them;
// the SVG they render is what reaches the browser.

/** k = 1 when the city's name sits in Greater SP (rendered into the page); else it comes in a tile. */
export type City = { id: number; name: string; cx: number; cy: number; k: number };
/** A border, drawn once: p = [x0, y0, x1, y1, …] in map units; c = the city indexes on its sides;
 * k = 1 when it touches Greater SP (rendered into the page), else it comes in a tile. */
export type Arc = { p: number[]; c: number[]; k: number };

export type Geometry = { cities: City[]; arcs: Arc[] };
export const GEOMETRY: Record<Uf, Geometry> = { sp, rj, pr };

const byKey = Object.fromEntries(
  Object.entries(GEOMETRY).map(([uf, g]) => [
    uf,
    new Map(g.cities.map((c) => [searchKey(c.name), c])),
  ]),
) as Record<Uf, Map<string, City>>;

/** The municipality of state `uf` with this name (accents and case ignored), if any. */
export const cityByName = (uf: Uf, name: string) => byKey[uf].get(searchKey(name));

/** IBGE codes of state `uf`'s cities with at least one non-canceled show in `shows` (venue city,
 * default the capital, as the venue panel assumes). */
export function activeCityIds(
  uf: Uf,
  venues: { id: string; city: string | null }[],
  shows: { venue_id: string; canceled_at: string | null }[],
): number[] {
  const capital = MAPS[uf].capital.name;
  const cityOf = new Map(venues.map((v) => [v.id, cityByName(uf, v.city ?? capital)?.id]));
  const ids = new Set<number>();
  for (const s of shows) {
    const id = !s.canceled_at && cityOf.get(s.venue_id);
    if (id) ids.add(id);
  }
  return [...ids];
}
