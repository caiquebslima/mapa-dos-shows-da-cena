import { CITIES, VIEWBOX } from "./cities";

/** Decorative hand-drawn map: one path per city, each wobbling on its own (CSS, a few frames per second). */
export function MapArt() {
  return (
    <svg
      className="map-art"
      viewBox={`0 0 ${VIEWBOX.w} ${VIEWBOX.h}`}
      role="img"
      aria-label="Mapa ilustrado da Grande São Paulo"
    >
      {CITIES.map((c) => (
        <path
          key={c.id}
          className="city"
          data-city={c.id}
          d={c.d}
          style={{ "--i": c.id } as React.CSSProperties}
        >
          <title>{c.name.replace("?", "")}</title>
        </path>
      ))}
    </svg>
  );
}
