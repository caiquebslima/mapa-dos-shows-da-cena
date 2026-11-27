import { CITIES, LABEL_SIZE, VIEWBOX } from "./cities";

/** Decorative hand-drawn map: city names in the background, one path per city on top, each wobbling
 * on its own (CSS, a few frames per second). */
export function MapArt() {
  return (
    <svg
      className="map-art"
      viewBox={`0 0 ${VIEWBOX.w} ${VIEWBOX.h}`}
      role="img"
      aria-label="Mapa ilustrado da Grande São Paulo"
    >
      <g
        className="city-labels"
        aria-hidden="true"
        style={{ fontSize: `var(--label-size, ${LABEL_SIZE}px)` }}
      >
        {CITIES.map((c) => (
          <text key={c.id} x={c.cx} y={c.cy} textAnchor="middle" dominantBaseline="middle">
            {c.name}
          </text>
        ))}
      </g>
      {CITIES.map((c) => (
        <path
          key={c.id}
          className="city"
          data-city={c.id}
          d={c.d}
          style={{ "--i": c.id } as React.CSSProperties}
        >
          <title>{c.name}</title>
        </path>
      ))}
    </svg>
  );
}
