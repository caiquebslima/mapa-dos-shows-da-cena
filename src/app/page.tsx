import { Suspense } from "react";
import { HomeView } from "@/components/home/HomeView";
import { activeCityIds } from "@/components/map/geometry";
import { neighborhoodLabels } from "@/components/map/landmarks";
import { MapArt } from "@/components/map/MapArt";
import { cachedHomeData } from "@/lib/db/cached";

export default async function Home() {
  const { venues, shows, today } = await cachedHomeData();
  const active = activeCityIds(venues, shows);
  const hoods = neighborhoodLabels(venues);
  return (
    <main className="home" id="conteudo">
      <h1 className="visually-hidden">Mapa dos Shows da Cena</h1>
      <Suspense fallback={<MapArt activeCityIds={active} neighborhoods={hoods} />}>
        <HomeView venues={venues} shows={shows} today={today}>
          <MapArt activeCityIds={active} neighborhoods={hoods} />
        </HomeView>
      </Suspense>
    </main>
  );
}
