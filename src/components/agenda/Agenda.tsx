"use client";

import { useState } from "react";
import { SearchIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { dayKey, dayLabel } from "@/lib/dates";
import type { PublicShow, PublicVenue } from "@/lib/db/queries";
import { setQueryParams } from "@/lib/url";
import { ShowList } from "@/components/venue/ShowList";
import { searchShows } from "./search";

type Props = {
  shows: PublicShow[];
  venues: PublicVenue[];
  today: string;
  date: string | null;
};

/** Upcoming shows grouped by São Paulo day ("Hoje", "Amanhã", then dates), or one chosen day,
 * narrowed by a search over venue, city, bands and date. */
export function Agenda({ shows, venues, today, date }: Props) {
  const [query, setQuery] = useState("");
  const noon = new Date(`${today}T12:00:00-03:00`);
  const venueById = new Map(venues.map((v) => [v.id, v]));
  const groups = new Map<string, PublicShow[]>();
  let count = 0;
  for (const s of searchShows(shows, venues, query, noon)) {
    const key = dayKey(new Date(s.starts_at));
    if (key < today || (date && key !== date)) continue;
    groups.set(key, [...(groups.get(key) ?? []), s]);
    count++;
  }

  return (
    <section className="agenda" data-agenda aria-labelledby="agenda-title">
      <h2 id="agenda-title" className="visually-hidden">
        Agenda
      </h2>
      <label className="mt-2 flex flex-col gap-1 text-sm font-bold">
        Buscar na agenda
        <span className="relative">
          <SearchIcon
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Casa, banda, cidade ou data (ex.: 5/12)"
            autoComplete="off"
            className="text-input pl-9! font-normal"
          />
        </span>
      </label>
      {query.trim() && (
        <p className="mt-1 text-sm text-muted-foreground" aria-live="polite">
          {count === 1 ? "1 show encontrado" : `${count} shows encontrados`}
        </p>
      )}
      <div className="agenda-controls">
        <DatePicker
          aria-labelledby="agenda-date-label"
          min={today}
          value={date}
          onChange={(value) => setQueryParams({ date: value })}
        />
        <span id="agenda-date-label" className="sr-only">
          Escolher data
        </span>
        {date && (
          <Button variant="ghost" size="sm" onClick={() => setQueryParams({ date: null })}>
            Ver todas as datas
          </Button>
        )}
      </div>

      {groups.size === 0 && (
        <p className="muted">
          {query.trim()
            ? "Nenhum show encontrado"
            : date
              ? "Nenhum show nesse dia"
              : "Nenhum show por enquanto."}
        </p>
      )}
      {[...groups].map(([key, dayShows]) => (
        <div key={key} data-day={key} className="agenda-day">
          <h3 className="mt-5 mb-2 text-lg font-bold first-letter:uppercase">
            {dayLabel(new Date(`${key}T12:00:00-03:00`), noon)}
          </h3>
          <ShowList
            shows={dayShows}
            timeOnly
            today={today}
            venueOf={(s) => venueById.get(s.venue_id)}
          />
        </div>
      ))}
    </section>
  );
}
