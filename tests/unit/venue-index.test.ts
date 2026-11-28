import { describe, expect, it } from "vitest";
import { filterVenues, nextShowByVenue } from "@/components/venue/venue-index";

const venue = (id: string, name: string, neighborhood: string | null, city: string | null) => ({
  id,
  slug: id,
  name,
  neighborhood,
  city,
  state: "SP",
});
const show = (
  id: string,
  venue_id: string,
  starts_at: string,
  canceled_at: string | null = null,
) => ({
  id,
  venue_id,
  starts_at,
  canceled_at,
});

describe("venue index", () => {
  it("finds each venue's next show from today on, skipping canceled ones", () => {
    const next = nextShowByVenue(
      [
        show("a", "v1", "2026-12-10T23:00:00Z"),
        show("b", "v1", "2026-12-05T23:00:00Z", "2026-12-01T00:00:00Z"),
        show("c", "v1", "2026-12-07T23:00:00Z"),
        show("d", "v2", "2026-11-01T23:00:00Z"),
      ],
      "2026-12-01",
    );
    expect(next.v1.id).toBe("c");
    expect(next.v2).toBeUndefined();
  });

  it("searches name, neighborhood and city, ignoring accents and case", () => {
    const venues = [
      venue("v1", "Casa Rockambole", "Vila Madalena", "São Paulo"),
      venue("v2", "Asteroid", null, "Sorocaba"),
    ];
    expect(filterVenues(venues, "rockam").map((v) => v.id)).toEqual(["v1"]);
    expect(filterVenues(venues, "vila mada").map((v) => v.id)).toEqual(["v1"]);
    expect(filterVenues(venues, "SOROCABA").map((v) => v.id)).toEqual(["v2"]);
    expect(filterVenues(venues, "")).toHaveLength(2);
  });
});
