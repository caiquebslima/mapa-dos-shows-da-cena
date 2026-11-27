// The illustrated map: one traced path per municipality of Greater São Paulo, from Caique's drawing
// (assets/map-outline.png, traced by scripts/trace-map.mjs into cities.raw.json, then warped into cities.json
// by scripts/warp-map.mjs). Coordinates are map units:
// see scripts/warp-map.mjs (the capital is enlarged). Area ids follow the tracer's order.
import data from "./cities.json";

export const VIEWBOX = { w: data.width, h: data.height } as const;

/** CSS px per map unit. Fixed so labels and pins keep their size on every screen. */
export const PX_PER_UNIT = 3;
/** Rendered width of the map canvas in CSS px. */
export const MAP_WIDTH_PX = Math.round(VIEWBOX.w * PX_PER_UNIT);
/** City labels: 8px on screen. */
export const LABEL_SIZE = 8 / PX_PER_UNIT;

export const PROJECTION = data.projection;

// Names per traced area, matched against the IBGE RMSP reference map Caique provided.
const NAMES: Record<number, string> = {
  1: "Francisco Morato",
  2: "Santa Isabel",
  3: "Mairiporã",
  4: "Franco da Rocha",
  5: "Cajamar",
  6: "Pirapora do Bom Jesus",
  7: "Caieiras",
  8: "Arujá",
  9: "Guarulhos",
  10: "Guararema",
  11: "Santana de Parnaíba",
  12: "Itaquaquecetuba",
  13: "Barueri",
  14: "Osasco",
  15: "Poá",
  16: "Jandira",
  17: "Carapicuíba",
  18: "Itapevi",
  19: "Ferraz de Vasconcelos",
  20: "Mogi das Cruzes",
  21: "Salesópolis",
  22: "Suzano",
  23: "Vargem Grande Paulista",
  24: "Taboão da Serra",
  25: "Biritiba-Mirim",
  26: "São Caetano do Sul",
  27: "São Paulo",
  28: "Embu das Artes",
  29: "Mauá",
  30: "Cotia",
  31: "Diadema",
  32: "Ribeirão Pires",
  33: "Santo André",
  34: "Itapecerica da Serra",
  35: "Rio Grande da Serra",
  36: "São Bernardo do Campo",
  37: "Embu-Guaçu",
  38: "São Lourenço da Serra",
  39: "Juquitiba",
};

export type City = { id: number; name: string; d: string; cx: number; cy: number };

export const CITIES: City[] = data.cities.map((c) => ({
  id: c.n,
  name: NAMES[c.n] ?? `Área ${c.n}`,
  d: c.d,
  cx: c.cx,
  cy: c.cy,
}));

/** The capital, where the map opens (most venues are there). */
export const CAPITAL = CITIES.find((c) => c.id === 27)!;
