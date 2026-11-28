"use client";

import { useEffect, useRef, useState } from "react";
import { MAPS } from "./cities";
import { type Uf } from "@/lib/states";

/** A tile file: borders as [arc index, path d] and names as [city id, name, x, y]. */
type Tile = { arcs: [number, string][]; labels: [number, string, number, number][] };

type Props = {
  uf: Uf;
  /** Arc indexes already drawn in the page (borders of active cities outside Greater SP). */
  skipArcs: number[];
  /** City ids whose names are already in the page. */
  skipCities: number[];
};

/** Borders and names outside Greater SP, fetched tile by tile when that part of the map comes near
 * the screen (they stay out of the page's HTML and React payload). Renders inside the map's <svg>. */
export function LazyTiles({ uf, skipArcs, skipCities }: Props) {
  const { tiles: TILES, tilesVersion } = MAPS[uf];
  const [loaded, setLoaded] = useState<Record<string, Tile>>({});
  const group = useRef<SVGGElement>(null);

  useEffect(() => {
    const g = group.current;
    if (!g) return;
    // Only inside the interactive map: the loading placeholder (no viewport) fetches nothing.
    const root = g.closest(".map-viewport");
    if (!root) return;
    const requested = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const key = (e.target as SVGElement).dataset.tile!;
          if (!e.isIntersecting || requested.has(key)) continue;
          requested.add(key);
          observer.unobserve(e.target);
          fetch(`/map/tiles/${uf}/${key}.json?v=${tilesVersion}`)
            .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
            .then((tile: Tile) => setLoaded((all) => ({ ...all, [key]: tile })))
            .catch(() => requested.delete(key)); // retried when it comes into view again
        }
      },
      // Start loading a screen ahead, so tiles are there before you pan onto them.
      { root, rootMargin: "100%" },
    );
    for (const el of g.querySelectorAll("[data-tile]")) observer.observe(el);
    return () => observer.disconnect();
  }, [uf, tilesVersion]);

  const arcs = new Set(skipArcs);
  const cities = new Set(skipCities);
  const tiles = Object.values(loaded);
  return (
    <g ref={group} className="lazy-tiles">
      {TILES.map((t) => (
        <rect key={t.key} data-tile={t.key} x={t.x} y={t.y} width={t.w} height={t.h} fill="none" />
      ))}
      <g className="map-labels" aria-hidden="true">
        <g className="city-labels">
          {tiles.flatMap((t) =>
            t.labels
              .filter(([id]) => !cities.has(id))
              .map(([id, name, x, y]) => (
                <text key={id} x={x} y={y} textAnchor="middle" dominantBaseline="middle">
                  {name}
                </text>
              )),
          )}
        </g>
      </g>
      <g className="borders">
        {tiles.flatMap((t) =>
          t.arcs.filter(([i]) => !arcs.has(i)).map(([i, d]) => <path key={i} d={d} data-border />),
        )}
      </g>
    </g>
  );
}
