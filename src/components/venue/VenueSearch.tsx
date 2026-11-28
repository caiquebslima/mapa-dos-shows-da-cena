"use client";

import Link from "next/link";
import { useState } from "react";
import { SearchIcon } from "lucide-react";
import { MAPS, UFS, ufOfState } from "@/components/map/cities";
import { showDateParts } from "@/lib/dates";
import { useToday } from "@/lib/hooks/useToday";
import { filterVenues, nextShowByVenue } from "./venue-index";

export type IndexVenue = {
  id: string;
  slug: string;
  name: string;
  neighborhood: string | null;
  city: string | null;
  state: string;
};
export type IndexVenueShow = {
  id: string;
  venue_id: string;
  starts_at: string;
  canceled_at: string | null;
};

type Props = { venues: IndexVenue[]; shows: IndexVenueShow[]; today: string };

/** Venue index: every venue by state, A–Z, with its neighborhood and city and, when it has one, its
 * next show. Typing filters by name, neighborhood or city, ignoring accents and case. */
export function VenueSearch({ venues, shows, today: serverToday }: Props) {
  const today = useToday(serverToday);
  const [query, setQuery] = useState("");
  const next = nextShowByVenue(shows, today);
  const results = filterVenues(venues, query);
  const byState = UFS.map((uf) => ({
    uf,
    venues: results
      .filter((v) => ufOfState(v.state) === uf)
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
  })).filter((g) => g.venues.length > 0);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="venue-search-input" className="font-bold">
          Buscar casa
        </label>
        <div className="relative">
          <SearchIcon
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2"
          />
          <input
            id="venue-search-input"
            type="search"
            className="doodle h-12 w-full bg-transparent pr-4 pl-11 text-base outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
            placeholder="Nome, bairro ou cidade"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoComplete="off"
          />
        </div>
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {results.length === 0
            ? "Nenhuma casa encontrada"
            : `${results.length} ${results.length === 1 ? "casa" : "casas"}`}
        </p>
      </div>

      {byState.map((g) => (
        <section key={g.uf} aria-labelledby={`venues-${g.uf}`}>
          <h2 id={`venues-${g.uf}`} className="scribble mb-2 text-xl font-bold">
            {MAPS[g.uf].name}
          </h2>
          <ul className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
            {g.venues.map((v) => {
              const show = next[v.id];
              const d = show && showDateParts(new Date(show.starts_at));
              const place = [v.neighborhood, v.city].filter(Boolean).join(" · ");
              return (
                <li
                  key={v.id}
                  className="flex flex-col justify-center border-b border-dashed border-muted-foreground/40 py-1.5"
                >
                  <Link
                    href={`/casas/${v.slug}`}
                    className="inline-flex min-h-11 items-center gap-2 font-bold underline-offset-4 hover:underline"
                  >
                    {v.name}
                    {show && <span aria-hidden className="size-2 shrink-0 rounded-full bg-ring" />}
                  </Link>
                  <span className="text-sm text-muted-foreground">
                    {place}
                    {place && d && " · "}
                    {d && (
                      <>
                        próximo show{" "}
                        <time dateTime={show.starts_at}>
                          {d.weekday} {d.day} {d.month}
                        </time>
                      </>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
