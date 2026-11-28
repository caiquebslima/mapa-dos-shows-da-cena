import type { Metadata } from "next";
import { VenueSearch } from "@/components/venue/VenueSearch";
import { cachedHomeData } from "@/lib/db/cached";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: `Casas | ${SITE_NAME}`,
  description: "Todas as casas independentes do mapa, com o bairro, a cidade e o próximo show.",
};

export default async function VenuesPage() {
  const { venues, shows, today } = await cachedHomeData();
  return (
    <main className="page">
      <h1 className="scribble">Casas</h1>
      <VenueSearch
        venues={venues.map(({ id, slug, name, neighborhood, city, state }) => ({
          id,
          slug,
          name,
          neighborhood,
          city,
          state,
        }))}
        shows={shows.map(({ id, venue_id, starts_at, canceled_at }) => ({
          id,
          venue_id,
          starts_at,
          canceled_at,
        }))}
        today={today}
      />
    </main>
  );
}
