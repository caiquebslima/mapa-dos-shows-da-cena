// Names inside a capital, where almost every venue is: São Paulo's five zones and the venues'
// neighborhoods.
// Placed from lat/lng through the same projection as the venue pins, so they sit where the pins do.
// Official zone borders are not drawn (they follow subprefecture lines we haven't traced).
import { latLngToMap } from "@/lib/geo";
import { searchKey } from "@/lib/text";
import { MAPS, type StateMap } from "./cities";
import { type Uf } from "@/lib/states";

type LatLng = [lat: number, lng: number];
export type Point = { x: number; y: number };

/** Latitude/longitude -> map units of a state's map (the SVG's user space). */
export function latLngToMapUnits(lat: number, lng: number, map: StateMap): Point {
  const p = latLngToMap(lat, lng, map);
  return { x: (p.x / 100) * map.viewbox.w, y: (p.y / 100) * map.viewbox.h };
}

export type Label = { name: string } & Point;
const labels = (map: StateMap, list: [string, ...LatLng][]): Label[] =>
  list.map(([name, lat, lng]) => ({ name, ...latLngToMapUnits(lat, lng, map) }));

/** Each capital's zones, roughly where people place them. Rio has no Zona Leste (east of its center
 * is the bay); Curitiba's are informal (the city is officially split into "regionais"). */
export const ZONE_LABELS: Record<Uf, Label[]> = {
  sp: labels(MAPS.sp, [
    ["Centro", -23.548, -46.632],
    ["Zona Norte", -23.468, -46.64],
    ["Zona Oeste", -23.54, -46.738],
    ["Zona Sul", -23.7, -46.66],
    ["Zona Leste", -23.555, -46.495],
  ]),
  rj: labels(MAPS.rj, [
    ["Centro", -22.897, -43.18], // a little north of the real center, to leave room for "Lapa"
    ["Zona Norte", -22.855, -43.3],
    ["Zona Oeste", -22.92, -43.53],
    ["Zona Sul", -22.975, -43.21],
  ]),
  pr: labels(MAPS.pr, [
    ["Centro", -25.43, -49.27],
    ["Zona Norte", -25.37, -49.26],
    ["Zona Oeste", -25.445, -49.34],
    ["Zona Sul", -25.56, -49.3],
    ["Zona Leste", -25.45, -49.215],
  ]),
};

/** Each capital's best-known neighborhoods, shown with the venues' own (see neighborhoodLabels).
 * Close neighbors are left out where their names would overlap (Santa Teresa next to Lapa). */
export const MAIN_NEIGHBORHOODS: Record<Uf, Label[]> = {
  sp: labels(MAPS.sp, [
    ["Vila Madalena", -23.556, -46.69],
    ["Pinheiros", -23.571, -46.694],
    ["Perdizes", -23.538, -46.681],
    ["Barra Funda", -23.523, -46.669],
    ["Santa Cecília", -23.536, -46.651],
    ["Bela Vista", -23.561, -46.647],
    ["Jardins", -23.57, -46.66],
    ["Lapa", -23.522, -46.704],
    ["Butantã", -23.572, -46.715],
    ["Vila Mariana", -23.589, -46.635],
    ["Moema", -23.601, -46.665],
    ["Ipiranga", -23.588, -46.606],
    ["Mooca", -23.56, -46.598],
    ["Tatuapé", -23.54, -46.576],
    ["Penha", -23.528, -46.542],
    ["Itaquera", -23.54, -46.457],
    ["Santana", -23.499, -46.626],
    ["Santo Amaro", -23.654, -46.71],
  ]),
  rj: labels(MAPS.rj, [
    ["Lapa", -22.914, -43.181],
    ["Flamengo", -22.933, -43.175],
    ["Botafogo", -22.951, -43.184],
    ["Copacabana", -22.971, -43.186],
    ["Ipanema", -22.984, -43.205],
    ["Leblon", -22.984, -43.224],
    ["Tijuca", -22.925, -43.235],
    ["Méier", -22.902, -43.279],
    ["Madureira", -22.874, -43.338],
    ["Jacarepaguá", -22.94, -43.37],
    ["Barra da Tijuca", -23.0, -43.365],
  ]),
  pr: labels(MAPS.pr, [
    ["Batel", -25.442, -49.29],
    ["Água Verde", -25.458, -49.283],
    ["Mercês", -25.425, -49.293],
    ["Rebouças", -25.445, -49.262],
    ["Cabral", -25.408, -49.255],
    ["Portão", -25.475, -49.302],
    ["Boqueirão", -25.5, -49.235],
    ["Santa Felicidade", -25.398, -49.333],
  ]),
};

type PlacedVenue = {
  neighborhood: string | null;
  city: string | null;
  map_x: number | null;
  map_y: number | null;
};

/** Map units between a neighborhood's name and its topmost dot. */
const LABEL_LIFT = 2.5;

/** Names of the capital's neighborhoods that have venues, centered over their dots and just above the
 * topmost one, then the capital's main neighborhoods (MAIN_NEIGHBORHOODS) that no venue names yet.
 * Shown only when zoomed in (see the map CSS), so they don't crowd the zoomed-out view. */
export function neighborhoodLabels(venues: PlacedVenue[], map: StateMap): Label[] {
  const groups = new Map<string, { name: string; xs: number[]; ys: number[] }>();
  for (const v of venues) {
    if (!v.neighborhood || v.city !== map.capital.name || v.map_x === null || v.map_y === null)
      continue;
    const key = searchKey(v.neighborhood);
    const g = groups.get(key) ?? { name: v.neighborhood, xs: [], ys: [] };
    g.xs.push((v.map_x / 100) * map.viewbox.w);
    g.ys.push((v.map_y / 100) * map.viewbox.h);
    groups.set(key, g);
  }
  const fromVenues = [...groups.values()].map(({ name, xs, ys }) => ({
    name,
    x: xs.reduce((a, b) => a + b, 0) / xs.length,
    y: Math.min(...ys) - LABEL_LIFT,
  }));
  const main = MAIN_NEIGHBORHOODS[map.uf].filter((n) => !groups.has(searchKey(n.name)));
  return [...fromVenues, ...main];
}
