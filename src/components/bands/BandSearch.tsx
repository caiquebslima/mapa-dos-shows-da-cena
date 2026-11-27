"use client";

import { useState } from "react";
import { searchKey } from "@/lib/text";

type Band = { slug: string; name: string; aliases: string[] };

/** Filters the band list as you type, ignoring accents and case; matches names and aliases. */
export function BandSearch({ bands }: { bands: Band[] }) {
  const [query, setQuery] = useState("");
  const q = searchKey(query);
  const results = q
    ? bands.filter((b) => [b.name, ...b.aliases].some((n) => searchKey(n).includes(q)))
    : bands;

  return (
    <div className="band-search">
      <label htmlFor="band-search-input">Buscar banda</label>
      <input
        id="band-search-input"
        type="search"
        className="text-input"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        autoComplete="off"
      />
      <p className="muted" aria-live="polite">
        {results.length === 0
          ? "Nenhuma banda encontrada"
          : `${results.length} ${results.length === 1 ? "banda" : "bandas"}`}
      </p>
      <ul className="band-list">
        {results.map((b) => (
          <li key={b.slug}>
            <a href={`/bandas/${b.slug}`}>{b.name}</a>
          </li>
        ))}
      </ul>
    </div>
  );
}
