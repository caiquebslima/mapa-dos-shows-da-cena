// Each state's map size, projection and capital: small, safe to import in the browser. The outlines
// themselves live in ./geometry.ts (server only). Both come from scripts/build-state-map.mjs, built from
// the IBGE municipalities shapefiles (Rio and Paraná: the capital only, for now). Coordinates are map
// units; venues' map_x/map_y are % of their own state's map.
import pr from "./states/pr/map-meta.json";
import rj from "./states/rj/map-meta.json";
import sp from "./states/sp/map-meta.json";

/** States with a map, as they appear in the URL (/sp, /rj, /pr). */
export const UFS = ["sp", "rj", "pr"] as const;
export type Uf = (typeof UFS)[number];
/** The site's first state: "/" shows it, and venues with no known state fall back to it. */
export const DEFAULT_UF: Uf = "sp";
export const isUf = (v: string | null | undefined): v is Uf => UFS.includes(v as Uf);
/** A venue's `state` column ("SP") -> its map's uf. */
export const ufOfState = (state: string | null | undefined): Uf => {
  const uf = state?.toLowerCase();
  return isUf(uf) ? uf : DEFAULT_UF;
};

/** A state's home page: "/" for São Paulo (the site's original address), /rj and /pr for the rest. */
export const homePath = (uf: Uf) => (uf === DEFAULT_UF ? "/" : `/${uf}`);

/** CSS px per map unit. Fixed so labels and pins keep their size on every screen. */
export const PX_PER_UNIT = 3;

type Meta = typeof sp;
export type StateMap = {
  uf: Uf;
  /** The state's name ("São Paulo", "Rio de Janeiro", "Paraná"). */
  name: string;
  viewbox: { w: number; h: number };
  /** Rendered width of the map canvas in CSS px at zoom 1. */
  widthPx: number;
  projection: Meta["projection"];
  /** The capital, where the map opens (most venues are there). */
  capital: Meta["capital"];
  /** The grid of on-demand tiles (public/map/tiles/<uf>/<key>.json); empty for capital-only maps. */
  tiles: Meta["tiles"];
  tilesVersion: string;
};

const make = (uf: Uf, name: string, m: Meta): StateMap => ({
  uf,
  name,
  viewbox: { w: m.width, h: m.height },
  widthPx: Math.round(m.width * PX_PER_UNIT),
  projection: m.projection,
  capital: m.capital,
  tiles: m.tiles,
  tilesVersion: m.tilesVersion,
});

export const MAPS: Record<Uf, StateMap> = {
  sp: make("sp", "São Paulo", sp),
  rj: make("rj", "Rio de Janeiro", rj as Meta),
  pr: make("pr", "Paraná", pr as Meta),
};
