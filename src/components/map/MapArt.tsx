import { REGIONS, VIEWBOX } from "./regions";
import { wobblyPath } from "./wobble";

/** Decorative hand-drawn map. Three jittered copies of each outline are swapped by CSS for the "boiling line" wobble. */
export function MapArt() {
  return (
    <svg
      className="map-art"
      viewBox={`0 0 ${VIEWBOX.w} ${VIEWBOX.h}`}
      role="img"
      aria-label="Mapa ilustrado da Grande São Paulo"
    >
      {REGIONS.map((r, i) => (
        <g key={r.id} id={`region-${r.id}`}>
          {[0, 1, 2].map((v) => (
            <path
              key={v}
              className={`wobble wobble-${v}`}
              d={wobblyPath(r.outline, i * 7 + v + 1)}
            />
          ))}
          <text x={r.labelAt[0]} y={r.labelAt[1]} className="map-label" textAnchor={r.labelAnchor}>
            {r.labelLines.map((line, i) => (
              <tspan key={line} x={r.labelAt[0]} dy={i === 0 ? 0 : "1.1em"}>
                {line}
              </tspan>
            ))}
          </text>
        </g>
      ))}
    </svg>
  );
}
