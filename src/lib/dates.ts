// All date logic for shows uses the São Paulo calendar, whatever the server's or browser's time zone.

export const TZ = "America/Sao_Paulo";

const keyFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const dayFmt = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TZ,
  weekday: "long",
  day: "numeric",
  month: "long",
});
const timeFmt = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TZ,
  hour: "numeric",
  minute: "2-digit",
  hourCycle: "h23",
});

const isoTimeFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

/** ISO 8601 with the São Paulo offset, e.g. "2026-12-04T21:00:00-03:00" (Brazil has had no DST since 2019). */
export function isoInSaoPaulo(d: Date): string {
  return `${dayKey(d)}T${isoTimeFmt.format(d)}-03:00`;
}

/** "YYYY-MM-DD" of the São Paulo calendar day. */
export function dayKey(d: Date): string {
  return keyFmt.format(d);
}

function longDay(d: Date): string {
  return dayFmt.format(d).replace("-feira", "");
}

function addDays(key: string, n: number): string {
  const [y, m, day] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, day + n)).toISOString().slice(0, 10);
}

/** "Hoje", "Amanhã", or e.g. "sábado, 29 de novembro". */
export function dayLabel(d: Date, now: Date): string {
  const key = dayKey(d);
  const today = dayKey(now);
  if (key === today) return "Hoje";
  if (key === addDays(today, 1)) return "Amanhã";
  return longDay(d);
}

/** e.g. "21h", "21h30", "0h30". */
export function formatShowTime(d: Date): string {
  const [h, min] = timeFmt.format(d).split(":");
  return `${Number(h)}h${min === "00" ? "" : min}`;
}

/** e.g. "sábado, 28 de novembro, 21h" or "…, 21h30". */
export function formatShowDateTime(d: Date): string {
  return `${longDay(d)}, ${formatShowTime(d)}`;
}

export type EventStatus = "upcoming" | "past" | "canceled";

export function eventStatus(
  e: { starts_at: string; canceled_at: string | null },
  now: Date,
): EventStatus {
  if (e.canceled_at) return "canceled";
  return new Date(e.starts_at) < now ? "past" : "upcoming";
}

const stampFmt = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TZ,
  weekday: "short",
  day: "numeric",
  month: "short",
});

/** Pieces for a date "stamp": { weekday: "sáb", day: "12", month: "dez", time: "21h30" } (São Paulo time). */
export function showDateParts(d: Date): {
  weekday: string;
  day: string;
  month: string;
  time: string;
} {
  const parts = Object.fromEntries(stampFmt.formatToParts(d).map((p) => [p.type, p.value]));
  const clean = (v: string | undefined) => (v ?? "").replace(".", "");
  return {
    weekday: clean(parts.weekday),
    day: parts.day ?? "",
    month: clean(parts.month),
    time: formatShowTime(d),
  };
}

const searchDayFmt = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TZ,
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

/** The São Paulo date written the ways people search for it: "04/12 4/12 04/12/2026 2026-12-04
 * sexta 4 de dezembro de 2026", plus "hoje" or "amanhã" relative to `now`. */
export function dateSearchTerms(d: Date, now: Date): string {
  const key = dayKey(d);
  const [y, m, day] = key.split("-");
  const label = dayLabel(d, now);
  return [
    `${day}/${m}`,
    `${Number(day)}/${Number(m)}`,
    `${day}/${m}/${y}`,
    key,
    searchDayFmt.format(d).replace("-feira", ""),
    label === "Hoje" || label === "Amanhã" ? label.toLowerCase() : "",
  ].join(" ");
}

/** UTC timestamp for calendar files and links: "20261204T230000Z". */
export function utcStamp(d: Date): string {
  return d
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
}

/** A show time as people type it ("19", "19h", "1930", "19:30", "19h30") -> "HH:MM" (24-hour), or
 * null when it isn't one. */
export function typedTime(raw: string): string | null {
  const m = raw.trim().match(/^(\d{1,2})(?:[:h.]?(\d{2}))?h?$/i);
  if (!m) return null;
  const [h, min] = [Number(m[1]), Number(m[2] ?? 0)];
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}
