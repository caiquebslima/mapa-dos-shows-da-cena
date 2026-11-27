import { Suspense } from "react";
import { HomeView } from "@/components/home/HomeView";
import { MapArt } from "@/components/map/MapArt";
import { cachedHomeData } from "@/lib/db/cached";

export default async function Home() {
  const { venues, shows, today } = await cachedHomeData();
  return (
    <main className="home" id="conteudo">
      <h1 className="visually-hidden">Mapa dos Shows da Cena</h1>
      <Suspense fallback={<MapArt />}>
        <HomeView venues={venues} shows={shows} today={today}>
          <MapArt />
        </HomeView>
      </Suspense>
    </main>
  );
}
