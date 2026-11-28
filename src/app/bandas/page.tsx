import type { Metadata } from "next";
import { BandSearch } from "@/components/bands/BandSearch";
import { cachedBandIndex, cachedHomeData } from "@/lib/db/cached";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: `Bandas | ${SITE_NAME}`,
  description: "Busque uma banda da cena independente de São Paulo e veja onde ela vai tocar.",
};

export default async function BandsPage() {
  // Upcoming shows come from the home data (same cache), so the index can show each band's next show.
  const [bands, { shows, venues, today }] = await Promise.all([
    cachedBandIndex(),
    cachedHomeData(),
  ]);
  return (
    <main className="page">
      <h1 className="scribble">Bandas</h1>
      <BandSearch
        bands={bands}
        shows={shows.map(({ id, venue_id, starts_at, canceled_at, bands }) => ({
          id,
          venue_id,
          starts_at,
          canceled_at,
          bands: bands.map((b) => ({ slug: b.slug })),
        }))}
        venueNames={Object.fromEntries(venues.map((v) => [v.id, v.name]))}
        today={today}
      />
    </main>
  );
}
