"use client";

import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { dayKey, dayLabel } from "@/lib/dates";
import type { PublicShow, PublicVenue } from "@/lib/db/queries";
import { setQueryParams } from "@/lib/url";
import { ShowList } from "@/components/venue/ShowList";

type Props = {
  shows: PublicShow[];
  venues: PublicVenue[];
  today: string;
  date: string | null;
};

/** Upcoming shows grouped by São Paulo day ("Hoje", "Amanhã", then dates), or one chosen day. */
export function Agenda({ shows, venues, today, date }: Props) {
  const noon = new Date(`${today}T12:00:00-03:00`);
  const venueById = new Map(venues.map((v) => [v.id, v]));
  const groups = new Map<string, PublicShow[]>();
  for (const s of shows) {
    const key = dayKey(new Date(s.starts_at));
    if (key < today || (date && key !== date)) continue;
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }

  return (
    <section className="agenda" data-agenda aria-labelledby="agenda-title">
      <h2 id="agenda-title" className="visually-hidden">
        Agenda
      </h2>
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
        <p className="muted">{date ? "Nenhum show nesse dia" : "Nenhum show por enquanto."}</p>
      )}
      {[...groups].map(([key, dayShows]) => (
        <div key={key} data-day={key} className="agenda-day">
          <h3 className="mt-5 mb-2 text-lg font-bold first-letter:uppercase">
            {dayLabel(new Date(`${key}T12:00:00-03:00`), noon)}
          </h3>
          <ShowList shows={dayShows} timeOnly venueOf={(s) => venueById.get(s.venue_id)} />
        </div>
      ))}
    </section>
  );
}
