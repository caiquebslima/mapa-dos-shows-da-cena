import type { StateMap } from "@/components/map/cities";

/** Latitude/longitude -> position on a state's illustrated map, in % of its width/height (venues'
 * map_x/map_y). Same projection the map was built with (scripts/build-state-map.mjs): linear, no
 * magnifiers. */
export function latLngToMap(lat: number, lng: number, map: StateMap): { x: number; y: number } {
  const { affine: A, offset: O } = map.projection;
  const W = map.projection.warp as { cx: number; cy: number; R: number; k: number }[]; // may be empty
  const x0 = A.a * lng + A.b * lat + A.c;
  const y0 = A.d * lng + A.e * lat + A.f;
  // Magnifiers in the order the map applied them (capital, then the venue hub).
  const [wx, wy] = W.reduce(
    ([x, y], m) => {
      const s = 1 + (m.k - 1) * Math.exp(-((Math.hypot(x - m.cx, y - m.cy) / m.R) ** 2));
      return [m.cx + (x - m.cx) * s, m.cy + (y - m.cy) * s];
    },
    [x0, y0],
  );
  const x = wx + O.x;
  const y = wy + O.y;
  return {
    x: Math.round((x / map.viewbox.w) * 10000) / 100,
    y: Math.round((y / map.viewbox.h) * 10000) / 100,
  };
}

/** "lat, lng" as Google Maps copies it (right-click a place, click the numbers) -> numbers, or null
 * when it isn't that or the point is outside Brazil (a swapped or mistyped pair). */
export function parseCoordinates(text: string): { lat: number; lng: number } | null {
  const m = text.trim().match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  if (!m) return null;
  const [lat, lng] = [Number(m[1]), Number(m[2])];
  return lat >= -34 && lat <= 6 && lng >= -74 && lng <= -28 ? { lat, lng } : null;
}
