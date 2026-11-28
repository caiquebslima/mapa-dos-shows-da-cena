import type { Metadata } from "next";
import { MAPS } from "@/components/map/cities";
import { ufOfState } from "@/lib/states";
import { SubmitFormLazy as SubmitForm } from "@/components/submit/SubmitFormLazy";
import { cachedBandOptions, cachedHomeData } from "@/lib/db/cached";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: `Enviar show | ${SITE_NAME}`,
  description: "Mande um show de uma casa independente para o mapa.",
};

export default async function SubmitPage() {
  const [{ venues, today }, bands] = await Promise.all([cachedHomeData(), cachedBandOptions()]);
  return (
    <main className="page">
      <h1>Enviar show</h1>
      <p className="muted">Tudo passa por aprovação antes de aparecer no mapa.</p>
      <SubmitForm
        venues={venues.map((v) => ({
          id: v.id,
          name: v.name,
          place: v.city ?? MAPS[ufOfState(v.state)].name,
        }))}
        bands={bands}
        today={today}
        turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? ""}
      />
    </main>
  );
}
