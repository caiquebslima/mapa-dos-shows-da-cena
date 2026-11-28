// Names inside the capital, where almost every venue is: the five zones and a few neighborhoods.
// Placed from lat/lng through the same projection as the venue pins, so they sit where the pins do.
// Official zone borders are not drawn (they follow subprefecture lines we haven't traced).
import { latLngToMap } from "@/lib/geo";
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

/** Shown only when zoomed in (see the map CSS), so they don't crowd the zoomed-out view. */
export const NEIGHBORHOOD_LABELS = labels([
  ["Pinheiros", -23.571, -46.694],
  ["Perdizes", -23.538, -46.681],
  ["Barra Funda", -23.523, -46.669],
  ["Lapa", -23.522, -46.704],
  ["Butantã", -23.574, -46.727],
  ["Santana", -23.499, -46.626],
  ["Vila Mariana", -23.589, -46.635],
  ["Mooca", -23.56, -46.598],
  ["Penha", -23.528, -46.542],
  ["Itaquera", -23.54, -46.457],
  ["Santo Amaro", -23.654, -46.71],
]);
