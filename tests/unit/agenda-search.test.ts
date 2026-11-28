import { describe, expect, it } from "vitest";
import { dateSearchTerms } from "@/lib/dates";
import { matchesQuery } from "@/lib/text";
import { searchShows } from "@/components/agenda/search";

// Friday 4 December 2026, 21h in São Paulo.
const friday = new Date("2026-12-04T21:00:00-03:00");
const noonToday = new Date("2026-12-04T12:00:00-03:00");

describe("dateSearchTerms", () => {
  it("writes the São Paulo date the ways people type it", () => {
    const t = dateSearchTerms(friday, noonToday);
    for (const term of ["04/12", "4/12", "04/12/2026", "2026-12-04", "sexta", "dezembro", "hoje"])
      expect(t, term).toContain(term);
  });

  it("uses São Paulo's day for late-night shows", () => {
    // 00:30 on Saturday in São Paulo: Saturday's date, and "amanhã" seen from Friday.
    const t = dateSearchTerms(new Date("2026-12-05T00:30:00-03:00"), noonToday);
    expect(t).toContain("05/12");
    expect(t).toContain("amanhã");
  });
});

describe("matchesQuery", () => {
  it("needs every word, at the start of a word, ignoring accents and case", () => {
    const hay = "Casa Rockambole São Paulo Gürgel 04/12 4/12 dezembro";
    expect(matchesQuery(hay, "gurgel rock")).toBe(true);
    expect(matchesQuery(hay, "SAO paulo")).toBe(true);
    expect(matchesQuery(hay, "4/12")).toBe(true);
    expect(matchesQuery(hay, "gurgel mooca")).toBe(false);
    expect(matchesQuery(hay, "ambole")).toBe(false); // not a word start
    expect(matchesQuery("14/12", "4/12")).toBe(false);
    expect(matchesQuery(hay, "   ")).toBe(true);
  });
});

describe("searchShows", () => {
  const venues = [
    { id: "v1", name: "Asteroid", city: "Sorocaba" },
    { id: "v2", name: "Algohits", city: "São Paulo" },
  ];
  const shows = [
    {
      id: "a",
      venue_id: "v1",
      starts_at: "2026-12-04T20:00:00-03:00",
      title: null,
      bands: [{ name: "Ego Kill Talent" }],
    },
    {
      id: "b",
      venue_id: "v2",
      starts_at: "2026-12-14T20:00:00-03:00",
      title: "Festa do Selo",
      bands: [{ name: "Pedro Lanches" }],
    },
  ];
  const ids = (q: string) => searchShows(shows, venues, q, noonToday).map((s) => s.id);

  it("finds by venue, city, band, title or date", () => {
    expect(ids("asteroid")).toEqual(["a"]);
    expect(ids("sorocaba")).toEqual(["a"]);
    expect(ids("pedro")).toEqual(["b"]);
    expect(ids("festa")).toEqual(["b"]);
    expect(ids("4/12")).toEqual(["a"]);
    expect(ids("14/12")).toEqual(["b"]);
    expect(ids("")).toEqual(["a", "b"]);
  });
});
