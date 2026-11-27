// The illustrated map: one traced path per municipality of Greater São Paulo, from Caique's drawing
// (assets/map-outline.png, traced by scripts/trace-map.mjs into cities.json). Coordinates are map units:
// the drawing is 1000 × 418 units. Area ids follow the tracer's order (top-to-bottom, left-to-right).
import data from "./cities.json";

export const VIEWBOX = { w: data.width, h: data.height } as const;

/** Rendered width of the map canvas in CSS px (keep in sync with --map-w in theme.css). */
export const MAP_WIDTH_PX = 2000;

// Names per traced area. Marked "?" where the drawing alone doesn't settle it: confirm with Caique.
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
  26: "Santo André?",
  27: "São Paulo",
  28: "Embu das Artes",
  29: "São Caetano do Sul?",
  30: "Cotia",
  31: "Diadema",
  32: "Mauá?",
  33: "Ribeirão Pires?",
  34: "Itapecerica da Serra",
  35: "Rio Grande da Serra?",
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
