"use client";

import {
  CalendarDay,
  CalendarGrid,
  CalendarHeading,
  CalendarNext,
  CalendarPrevious,
  CalendarWeekday,
  CalendarWeekdays,
  CalendarWeeks,
  DatePicker,
  DatePickerContent,
  DatePickerInput,
  DatePickerTrigger,
} from "@ui-sdk/react/date-picker";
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
          locale="pt-BR"
          weekStartsOn={0}
          min={today}
          value={date}
          onValueChange={(value) =>
            setQueryParams({ date: typeof value === "string" ? value : null })
          }
        >
          <div className="date-row">
            <DatePickerInput aria-label="Escolher data" className="date-input" />
            <DatePickerTrigger className="icon-button" aria-label="Abrir calendário">
              <span aria-hidden="true">📅</span>
            </DatePickerTrigger>
          </div>
          <DatePickerContent className="calendar-popup">
            <div className="calendar-head">
              <CalendarPrevious className="icon-button" aria-label="Mês anterior">
                <span aria-hidden="true">‹</span>
              </CalendarPrevious>
              <CalendarHeading />
              <CalendarNext className="icon-button" aria-label="Próximo mês">
                <span aria-hidden="true">›</span>
              </CalendarNext>
            </div>
            <CalendarGrid>
              <CalendarWeekdays>{(index) => <CalendarWeekday index={index} />}</CalendarWeekdays>
              <CalendarWeeks>{(cell) => <CalendarDay value={cell.date} />}</CalendarWeeks>
            </CalendarGrid>
          </DatePickerContent>
        </DatePicker>
        {date && (
          <button
            type="button"
            className="text-button"
            onClick={() => setQueryParams({ date: null })}
          >
            Ver todas as datas
          </button>
        )}
      </div>

      {groups.size === 0 && (
        <p className="muted">{date ? "Nenhum show nesse dia" : "Nenhum show por enquanto."}</p>
      )}
      {[...groups].map(([key, dayShows]) => (
        <div key={key} data-day={key} className="agenda-day">
          <h3>{dayLabel(new Date(`${key}T12:00:00-03:00`), noon)}</h3>
          <ShowList
            shows={dayShows}
            now={noon}
            timeOnly
            venueOf={(s) => venueById.get(s.venue_id)}
          />
        </div>
      ))}
    </section>
  );
}
