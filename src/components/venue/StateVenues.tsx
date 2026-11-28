import { MAPS } from "@/components/map/cities";
import { ufOfState, type Uf } from "@/lib/states";
import { VenueSearch } from "@/components/venue/VenueSearch";
import { cachedHomeData } from "@/lib/db/cached";

/** A state's venue list: /casas is São Paulo's (like "/"), /rj/casas and /pr/casas the others'. */
export async function StateVenues({ uf }: { uf: Uf }) {
  const { venues, shows, today } = await cachedHomeData();
  const here = venues.filter((v) => ufOfState(v.state) === uf);
  const ids = new Set(here.map((v) => v.id));
  return (
    <main className="page">
      <h1 className="scribble">Casas · {MAPS[uf].name}</h1>
      <VenueSearch
        venues={here.map(({ id, slug, name, neighborhood, city, state }) => ({
          id,
          slug,
          name,
          neighborhood,
          city,
          state,
        }))}
        shows={shows
          .filter((s) => ids.has(s.venue_id))
          .map(({ id, venue_id, starts_at, canceled_at }) => ({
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
