// Names inside the capital, where almost every venue is: the five zones and the venues' neighborhoods.
// Placed from lat/lng through the same projection as the venue pins, so they sit where the pins do.
// Official zone borders are not drawn (they follow subprefecture lines we haven't traced).
import { latLngToMap } from "@/lib/geo";
import { searchKey } from "@/lib/text";
import { VIEWBOX } from "./cities";

type LatLng = [lat: number, lng: number];
export type Point = { x: number; y: number };

/** Latitude/longitude -> map units (the SVG's user space). */
export function latLngToMapUnits(lat: number, lng: number): Point {
  const p = latLngToMap(lat, lng);
  return { x: (p.x / 100) * VIEWBOX.w, y: (p.y / 100) * VIEWBOX.h };
}

export type Label = { name: string } & Point;
const labels = (list: [string, ...LatLng][]): Label[] =>
  list.map(([name, lat, lng]) => ({ name, ...latLngToMapUnits(lat, lng) }));

export const ZONE_LABELS = labels([
  ["Centro", -23.548, -46.632],
  ["Zona Norte", -23.468, -46.64],
  ["Zona Oeste", -23.54, -46.738],
  ["Zona Sul", -23.7, -46.66],
  ["Zona Leste", -23.555, -46.495],
]);

type PlacedVenue = {
  neighborhood: string | null;
  city: string | null;
  map_x: number | null;
  map_y: number | null;
};

/** Map units between a neighborhood's name and its topmost dot. */
const LABEL_LIFT = 2.5;

/** Names of the capital's neighborhoods that have venues, centered over their dots and just above the
 * topmost one. Taken from the venues themselves, so a name never points somewhere with no venue.
 * Shown only when zoomed in (see the map CSS), so they don't crowd the zoomed-out view. */
export function neighborhoodLabels(venues: PlacedVenue[]): Label[] {
  const groups = new Map<string, { name: string; xs: number[]; ys: number[] }>();
  for (const v of venues) {
    if (!v.neighborhood || v.city !== "São Paulo" || v.map_x === null || v.map_y === null) continue;
    const key = searchKey(v.neighborhood);
    const g = groups.get(key) ?? { name: v.neighborhood, xs: [], ys: [] };
    g.xs.push((v.map_x / 100) * VIEWBOX.w);
    g.ys.push((v.map_y / 100) * VIEWBOX.h);
    groups.set(key, g);
  }
  return [...groups.values()].map(({ name, xs, ys }) => ({
    name,
    x: xs.reduce((a, b) => a + b, 0) / xs.length,
    y: Math.min(...ys) - LABEL_LIFT,
  }));
}
