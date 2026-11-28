import { describe, expect, it } from "vitest";
import { assignSlugs } from "@/lib/seed/slugs";
import { musicEventJsonLd } from "@/lib/seo";
import type { PublicShow, PublicVenue } from "@/lib/db/queries";

describe("assignSlugs", () => {
  it("suffixes collisions with -2, -3 and falls back for names without letters", () => {
    const out = assignSlugs([
      { name: "Banda" },
      { name: "BANDA" },
      { name: "bandá" },
      { name: "🎸" },
    ]);
    expect(out.map((o) => o.slug)).toEqual(["banda", "banda-2", "banda-3", "sem-nome"]);
  });
});

const venue: PublicVenue = {
  id: "v1",
  slug: "casa-rockambole",
  name: "Casa Rockambole",
  neighborhood: "Pinheiros",
  state: "SP",
  region: "zona-oeste",
  city: "São Paulo",
  map_x: 1,
  map_y: 1,
  lat: null,
  lng: null,
  address: null,
  instagram: null,
};
const show: PublicShow = {
  id: "s1",
  venue_id: "v1",
  starts_at: "2026-12-05T00:00:00+00:00",
  canceled_at: null,
  title: null,
  ticket_url: "https://example.com/t",
  is_free: false,
  price_min: 20,
  price_max: 40,
  bands: [
    { slug: "gurgel", name: "Gürgel" },
    { slug: "schlop", name: "Schlop" },
  ],
};

describe("musicEventJsonLd", () => {
  it("describes the show with São Paulo offset, performers, place and offer", () => {
    const ld = musicEventJsonLd(show, venue);
    expect(ld).toMatchObject({
      "@context": "https://schema.org",
      "@type": "MusicEvent",
      name: "Gürgel + Schlop",
      startDate: "2026-12-04T21:00:00-03:00",
      eventStatus: "https://schema.org/EventScheduled",
      location: {
        "@type": "Place",
        name: "Casa Rockambole",
        address: { addressLocality: "São Paulo", addressRegion: "SP" },
      },
      performer: [
        { "@type": "MusicGroup", name: "Gürgel" },
        { "@type": "MusicGroup", name: "Schlop" },
      ],
      offers: { "@type": "Offer", url: "https://example.com/t", price: 20, priceCurrency: "BRL" },
    });
  });

  it("marks canceled shows", () => {
    const ld = musicEventJsonLd({ ...show, canceled_at: "2026-11-30T10:00:00Z" }, venue);
    expect(ld.eventStatus).toBe("https://schema.org/EventCancelled");
    expect(String(ld.startDate).endsWith("-03:00")).toBe(true);
  });
});
