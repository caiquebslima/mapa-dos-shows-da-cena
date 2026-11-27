import type { Metadata } from "next";
import { BandSearch } from "@/components/bands/BandSearch";
import { cachedBandIndex } from "@/lib/db/cached";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: `Bandas | ${SITE_NAME}`,
  description: "Busque uma banda da cena independente de São Paulo e veja onde ela vai tocar.",
};

export default async function BandsPage() {
  const bands = await cachedBandIndex();
  return (
    <main className="page">
      <h1>Bandas</h1>
      <BandSearch bands={bands} />
    </main>
  );
}
