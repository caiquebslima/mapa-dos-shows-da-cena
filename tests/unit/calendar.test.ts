import { describe, expect, it } from "vitest";
import { calendarEvent, googleCalendarUrl, icsFile } from "@/lib/calendar";

const show = {
  id: "0b12c000-2ddd-4010-8bb7-64dbf2843670",
  starts_at: "2026-12-04T20:00:00-03:00",
  title: null,
  ticket_url: "https://ingressos.example/asteroid",
  bands: [{ name: "Vera Fischer era clubber" }, { name: "Karma Fate" }],
};
const venue = {
  name: "Asteroid",
  address: "Rua Aparecida, 737",
  neighborhood: "Vila Santana",
  city: "Sorocaba",
  state: "SP",
};
const ev = calendarEvent(show, venue, "https://mapa.example");

describe("calendarEvent", () => {
  it("names the show, lasts 3 hours and points back to the show page", () => {
    expect(ev.title).toBe("Vera Fischer era clubber + Karma Fate na Asteroid");
    expect(ev.start.toISOString()).toBe("2026-12-04T23:00:00.000Z");
    expect(ev.end.toISOString()).toBe("2026-12-05T02:00:00.000Z");
    expect(ev.location).toBe("Asteroid, Rua Aparecida, 737 - Vila Santana - Sorocaba - SP");
    expect(ev.url).toBe("https://mapa.example/shows/0b12c000-2ddd-4010-8bb7-64dbf2843670");
    expect(ev.description).toContain("Ingressos: https://ingressos.example/asteroid");
  });
});

describe("icsFile", () => {
  const ics = icsFile(ev, show.id, new Date("2026-11-28T12:00:00Z"));
  const lines = ics.split("\r\n");

  it("is a valid VEVENT in UTC with CRLF line ends", () => {
    expect(lines[0]).toBe("BEGIN:VCALENDAR");
    expect(lines).toContain("DTSTART:20261204T230000Z");
    expect(lines).toContain("DTEND:20261205T020000Z");
    expect(lines).toContain("DTSTAMP:20261128T120000Z");
    expect(lines).toContain(`UID:${show.id}@mapa-dos-shows-da-cena`);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics.replace(/\r\n/g, "")).not.toContain("\n");
  });

  it("escapes commas and folds lines over 75 bytes without splitting characters", () => {
    expect(ics).toContain("LOCATION:Asteroid\\, Rua Aparecida\\, 737");
    for (const line of lines) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    // Unfolded, the text survives intact (accents included).
    const unfolded = ics.replace(/\r\n /g, "");
    expect(unfolded).toContain("SUMMARY:Vera Fischer era clubber + Karma Fate na Asteroid");
  });
});

describe("googleCalendarUrl", () => {
  it("prefills Google Calendar's event template", () => {
    const u = new URL(googleCalendarUrl(ev));
    expect(u.origin + u.pathname).toBe("https://calendar.google.com/calendar/render");
    expect(u.searchParams.get("action")).toBe("TEMPLATE");
    expect(u.searchParams.get("dates")).toBe("20261204T230000Z/20261205T020000Z");
    expect(u.searchParams.get("text")).toBe(ev.title);
    expect(u.searchParams.get("location")).toBe(ev.location);
  });
});
