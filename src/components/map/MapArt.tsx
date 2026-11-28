import { MAPS } from "./cities";
import { STATES, type Uf } from "@/lib/states";
import { GEOMETRY } from "./geometry";
import { type Label, ZONE_LABELS } from "./landmarks";
import { LazyTiles } from "./LazyTiles";

const f = (n: number) => String(Math.round(n * 10) / 10);

/** "M x y l dx dy …" from a flat [x0, y0, x1, y1, …] list. */
function toPath(p: number[]): string {
  let d = `M${f(p[0])} ${f(p[1])}l`;
  for (let i = 2; i < p.length; i += 2) d += `${f(p[i] - p[i - 2])} ${f(p[i + 1] - p[i - 1])} `;
  return d.trimEnd();
}

/** Small deterministic random numbers, so server renders are stable. */
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296 - 0.5;
  };
}

/** The same border with its inner points nudged a little; the ends stay put so borders stay joined. */
function jitter(p: number[], seed: number, amount = 0.8): number[] {
  const r = rng(seed);
  return p.map((v, i) => (i < 2 || i >= p.length - 2 ? v : v + r() * amount));
}

type Props = {
  /** Which state's map. */
  uf: Uf;
  /** IBGE codes of the cities with shows coming up: their borders wobble and names are in ink.
   * Omitted: everything still, names grey. */
  activeCityIds?: number[];
  /** Neighborhood names to show when zoomed in (`neighborhoodLabels`). */
  neighborhoods?: Label[];
};

/** Decorative hand-drawn map of a state (Rio and Paraná: their capital only, for now): names in the background, then each border once.
 * Borders of active cities "boil" (three jittered copies swapped a few times a second); the rest stay
 * still. Label sizes are set in screen px by the map CSS, so they stay readable at any zoom.
 *
 * Only Greater SP and the active cities are rendered into the page; the rest of the state comes in
 * tiles fetched as you pan near it (LazyTiles), which keeps the page small. */
export function MapArt({ uf, activeCityIds = [], neighborhoods = [] }: Props) {
  const { viewbox: VIEWBOX, capital: CAPITAL } = MAPS[uf];
  const { arcs: ARCS, cities: CITIES } = GEOMETRY[uf];
  const label = STATES[uf].capitalOnly
    ? `Mapa ilustrado de ${CAPITAL.name}`
    : `Mapa ilustrado do estado de ${STATES[uf].name}`;
  const active = new Set(activeCityIds);
  const isActive = (index: number) => active.has(CITIES[index].id);
  const inline = ARCS.map((arc, i) => ({ arc, i, boil: arc.c.some(isActive) })).filter(
    ({ arc, boil }) => arc.k || boil,
  );
  const inlineCities = CITIES.filter((c) => c.id !== CAPITAL.id && (c.k || active.has(c.id)));
  return (
    <svg
      className="map-art"
      viewBox={`0 0 ${VIEWBOX.w} ${VIEWBOX.h}`}
      role="img"
      aria-label={label}
    >
      <g className="map-labels" aria-hidden="true">
        <g className="city-labels">
          {/* The capital is named by its zones instead. */}
          {inlineCities.map((c) => (
            <text
              key={c.id}
              x={c.cx}
              y={c.cy}
              textAnchor="middle"
              dominantBaseline="middle"
              data-active={active.has(c.id) ? "" : undefined}
            >
              {c.name}
            </text>
          ))}
        </g>
        <g className="zone-labels">
          {ZONE_LABELS[uf].map((z) => (
            <text key={z.name} x={z.x} y={z.y} textAnchor="middle" dominantBaseline="middle">
              {z.name}
            </text>
          ))}
        </g>
        <g className="hood-labels">
          {neighborhoods.map((n) => (
            <text key={n.name} x={n.x} y={n.y} textAnchor="middle" dominantBaseline="middle">
              {n.name}
            </text>
          ))}
        </g>
      </g>
      <LazyTiles
        uf={uf}
        skipArcs={inline.filter(({ arc }) => !arc.k).map(({ i }) => i)}
        skipCities={inlineCities.filter((c) => !c.k).map((c) => c.id)}
      />
      <g className="borders">
        {inline.map(({ arc, i, boil }) =>
          boil ? (
            <g key={i} className="boil" data-border>
              {[0, 1, 2].map((v) => (
                <path
                  key={v}
                  className={`wobble-${v}`}
                  d={toPath(v ? jitter(arc.p, i * 3 + v) : arc.p)}
                />
              ))}
            </g>
          ) : (
            <path key={i} d={toPath(arc.p)} data-border />
          ),
        )}
      </g>
    </svg>
  );
}
