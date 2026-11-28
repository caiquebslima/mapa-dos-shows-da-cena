// Map size, projection and the capital's center: small, safe to import in the browser. The outlines
// themselves live in ./geometry.ts (server only). Both come from scripts/build-state-map.mjs, built
// from the IBGE municipalities shapefile of São Paulo state. Coordinates are map units.
import meta from "./map-meta.json";

export const VIEWBOX = { w: meta.width, h: meta.height } as const;

/** CSS px per map unit. Fixed so labels and pins keep their size on every screen. */
export const PX_PER_UNIT = 3;
/** Rendered width of the map canvas in CSS px. */
export const MAP_WIDTH_PX = Math.round(VIEWBOX.w * PX_PER_UNIT);

export const PROJECTION = meta.projection;

/** The capital, where the map opens (most venues are there). */
export const CAPITAL = meta.capital;

/** The grid of on-demand tiles (public/map/tiles/<key>.json): borders and names outside Greater SP. */
export const TILES = meta.tiles;
export const TILES_VERSION = meta.tilesVersion;
