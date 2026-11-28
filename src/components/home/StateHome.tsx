import { HomeView } from "@/components/home/HomeView";
import { MAPS } from "@/components/map/cities";
import { ufOfState, type Uf } from "@/lib/states";
import { activeCityIds } from "@/components/map/geometry";
import { neighborhoodLabels } from "@/components/map/landmarks";
import { MapArt } from "@/components/map/MapArt";
import { cachedHomeData } from "@/lib/db/cached";
import { Suspense } from "react";

/** A state's home: its map with its venues and their shows, and the agenda of those shows. "/" is
 * São Paulo's; /sp, /rj and /pr each state's. */
export async function StateHome({ uf }: { uf: Uf }) {
  const data = await cachedHomeData();
  const venues = data.venues.filter((v) => ufOfState(v.state) === uf);
  const here = new Set(venues.map((v) => v.id));
  const shows = data.shows.filter((s) => here.has(s.venue_id));
  const active = activeCityIds(uf, venues, shows);
  const hoods = neighborhoodLabels(venues, MAPS[uf]);
  const art = <MapArt uf={uf} activeCityIds={active} neighborhoods={hoods} />;
  return (
    <main className="home" id="conteudo">
      <h1 className="visually-hidden">Mapa dos Shows da Cena · {MAPS[uf].name}</h1>
      <Suspense fallback={art}>
        <HomeView uf={uf} venues={venues} shows={shows} today={data.today}>
          {art}
        </HomeView>
      </Suspense>
    </main>
  );
}
