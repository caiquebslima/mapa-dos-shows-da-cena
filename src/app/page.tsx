import { Suspense } from "react";
import { MapArt } from "@/components/map/MapArt";
import { VenueMap } from "@/components/map/VenueMap";
import { cachedHomeData } from "@/lib/db/cached";

export default async function Home() {
  const { venues, shows } = await cachedHomeData();
  return (
    <main className="home">
      <h1 className="visually-hidden">Mapa dos Shows da Cena</h1>
      <Suspense fallback={<MapArt />}>
        <VenueMap venues={venues} shows={shows}>
          <MapArt />
        </VenueMap>
      </Suspense>
    </main>
  );
}
