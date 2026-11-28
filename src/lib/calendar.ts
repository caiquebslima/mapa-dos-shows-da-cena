import { utcStamp } from "@/lib/dates";
import { addressLine } from "@/lib/format";

// "Adicionar à agenda": one event, written as an .ics file (Apple Calendar, Outlook) or as a Google
// Calendar link. We don't store end times, so every show lasts SHOW_HOURS.

export const SHOW_HOURS = 3;

type Show = {
  id: string;
  starts_at: string;
  title: string | null;
  ticket_url: string | null;
  bands: { name: string }[];
};
type Venue = {
  name: string;
  address: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string;
};

export type CalendarEvent = {
  title: string;
  start: Date;
  end: Date;
  location: string;
  description: string;
  url: string;
};

export function calendarEvent(show: Show, venue: Venue, siteUrl: string): CalendarEvent {
  const lineup = show.bands.map((b) => b.name).join(" + ");
  const start = new Date(show.starts_at);
  const url = `${siteUrl}/shows/${show.id}`;
  return {
    title: `${show.title ?? lineup} na ${venue.name}`,
    start,
    end: new Date(start.getTime() + SHOW_HOURS * 3600_000),
    location: `${venue.name}, ${addressLine(venue)}`,
    description: [
      show.title && lineup,
      show.ticket_url && `Ingressos: ${show.ticket_url}`,
      `Mais: ${url}`,
    ]
      .filter(Boolean)
      .join("\n"),
    url,
  };
}

/** iCalendar TEXT escaping (RFC 5545 3.3.11). */
const text = (s: string) =>
  s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** Folds a content line at 75 bytes (RFC 5545 3.1), never inside a UTF-8 character. */
function fold(line: string): string {
  const enc = new TextEncoder();
  const parts: string[] = [];
  let current = "";
  let bytes = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    // Continuation lines start with a space, which counts toward their 75 bytes.
    if (bytes + n > (parts.length ? 74 : 75)) {
      parts.push(current);
      current = "";
      bytes = 0;
    }
    current += ch;
    bytes += n;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

/** A one-event .ics file. `now` is DTSTAMP, when the file was made. */
export function icsFile(ev: CalendarEvent, id: string, now: Date): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Mapa dos Shows da Cena//PT-BR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${id}@mapa-dos-shows-da-cena`,
    `DTSTAMP:${utcStamp(now)}`,
    `DTSTART:${utcStamp(ev.start)}`,
    `DTEND:${utcStamp(ev.end)}`,
    `SUMMARY:${text(ev.title)}`,
    `LOCATION:${text(ev.location)}`,
    `DESCRIPTION:${text(ev.description)}`,
    `URL:${ev.url}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}

/** Google Calendar's "new event" page with everything filled in. */
export function googleCalendarUrl(ev: CalendarEvent): string {
  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: ev.title,
    dates: `${utcStamp(ev.start)}/${utcStamp(ev.end)}`,
    location: ev.location,
    details: ev.description,
  });
  return `https://calendar.google.com/calendar/render?${p}`;
}
