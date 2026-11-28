"use client";

import { useState } from "react";
import { SearchIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { showDateParts } from "@/lib/dates";
import { useToday } from "@/lib/hooks/useToday";
import { searchKey } from "@/lib/text";
import { groupByInitial, nextShowByBand, type IndexBand } from "./band-index";

export type IndexShow = {
  id: string;
  venue_id: string;
  starts_at: string;
  canceled_at: string | null;
  bands: { slug: string }[];
};

type Props = {
  bands: IndexBand[];
  shows: IndexShow[];
  venueNames: Record<string, string>;
  today: string;
};

/** Bands with a show coming up, listed before "Ver todas" (the full list can be long). */
const PLAYING_PREVIEW = 10;

/** "sáb 5 dez · Algohits" */
function NextShow({ show, venue }: { show: IndexShow; venue?: string }) {
  const d = showDateParts(new Date(show.starts_at));
  return (
    <span className="text-sm text-muted-foreground">
      <time dateTime={show.starts_at}>
        {d.weekday} {d.day} {d.month}
      </time>
      {venue && ` · ${venue}`}
    </span>
  );
}

/** One band per row: its name (to the band page) and, when it has one, the next show. */
function BandRow({ band, show, venue }: { band: IndexBand; show?: IndexShow; venue?: string }) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 border-b border-dashed border-muted-foreground/40">
      <a
        href={`/bandas/${band.slug}`}
        className="inline-flex min-h-11 items-center font-bold underline-offset-4 hover:underline"
      >
        {band.name}
      </a>
      {show && <NextShow show={show} venue={venue} />}
    </li>
  );
}

/** Band index: bands with a show coming up first, then everyone A–Z. Typing filters by name or alias,
 * ignoring accents and case. */
export function BandSearch({ bands, shows, venueNames, today: serverToday }: Props) {
  const today = useToday(serverToday);
  const [query, setQuery] = useState("");
  const [showAllPlaying, setShowAllPlaying] = useState(false);
  const q = searchKey(query);
  const next = nextShowByBand(shows, today);
  const results = q
    ? bands.filter((b) => [b.name, ...b.aliases].some((n) => searchKey(n).includes(q)))
    : bands;
  const playing = bands
    .filter((b) => next[b.slug])
    .sort((a, b) => next[a.slug].starts_at.localeCompare(next[b.slug].starts_at));
  const row = (b: IndexBand) => (
    <BandRow
      key={b.slug}
      band={b}
      show={next[b.slug]}
      venue={next[b.slug] && venueNames[next[b.slug].venue_id]}
    />
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="band-search-input" className="font-bold">
          Buscar banda
        </label>
        <div className="relative">
          <SearchIcon
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2"
          />
          <input
            id="band-search-input"
            type="search"
            className="doodle h-12 w-full bg-transparent pr-4 pl-11 text-base outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
            placeholder="Nome da banda"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoComplete="off"
          />
        </div>
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {results.length === 0
            ? "Nenhuma banda encontrada"
            : `${results.length} ${results.length === 1 ? "banda" : "bandas"}`}
        </p>
      </div>

      {q ? (
        <ul>{results.map(row)}</ul>
      ) : (
        <>
          {playing.length > 0 && (
            <section aria-labelledby="bands-playing">
              <h2 id="bands-playing" className="scribble mb-2 text-xl font-bold">
                Com show marcado
              </h2>
              <ul id="bands-playing-list">
                {(showAllPlaying ? playing : playing.slice(0, PLAYING_PREVIEW)).map(row)}
              </ul>
              {playing.length > PLAYING_PREVIEW && (
                <Button
                  variant="outline"
                  className="mt-3"
                  aria-expanded={showAllPlaying}
                  aria-controls="bands-playing-list"
                  onClick={() => setShowAllPlaying(!showAllPlaying)}
                >
                  {showAllPlaying ? "Mostrar menos" : `Ver todas (${playing.length})`}
                </Button>
              )}
            </section>
          )}
          <section aria-labelledby="bands-all">
            <h2 id="bands-all" className="scribble mb-2 text-xl font-bold">
              Todas as bandas
            </h2>
            {groupByInitial(bands).map((g) => (
              <div key={g.letter} className="mt-4">
                <h3
                  className="text-2xl font-bold"
                  aria-label={g.letter === "#" ? "Outros" : g.letter}
                >
                  {g.letter}
                </h3>
                <ul className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
                  {g.bands.map((b) => (
                    <li key={b.slug} className="border-b border-dashed border-muted-foreground/40">
                      <a
                        href={`/bandas/${b.slug}`}
                        className="inline-flex min-h-11 items-center gap-2 underline-offset-4 hover:underline"
                      >
                        {b.name}
                        {next[b.slug] && (
                          <span aria-hidden className="size-2 shrink-0 rounded-full bg-ring" />
                        )}
                      </a>
                      {next[b.slug] && <span className="sr-only"> (tem show marcado)</span>}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
