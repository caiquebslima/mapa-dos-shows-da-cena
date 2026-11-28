import { PROJECTION, VIEWBOX } from "@/components/map/cities";

/** Latitude/longitude -> position on the illustrated map, in % of its width/height (venues' map_x/map_y).
 * Same projection the map was built with (scripts/build-state-map.mjs): a linear projection (no magnifiers). */
export function latLngToMap(lat: number, lng: number): { x: number; y: number } {
  const { affine: A, offset: O } = PROJECTION;
  const W = PROJECTION.warp as { cx: number; cy: number; R: number; k: number }[]; // may be empty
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
    x: Math.round((x / VIEWBOX.w) * 10000) / 100,
    y: Math.round((y / VIEWBOX.h) * 10000) / 100,
  };
}
