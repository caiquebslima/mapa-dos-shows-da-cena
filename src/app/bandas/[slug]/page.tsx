import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BandSuggest } from "@/components/bands/BandSuggest";
import { JsonLd } from "@/components/JsonLd";
import { activeCityIds } from "@/components/map/geometry";
import { MapArt } from "@/components/map/MapArt";
import { VenueMap } from "@/components/map/VenueMap";
import { ShowList } from "@/components/venue/ShowList";
import { cachedBandIndex, cachedBandPage } from "@/lib/db/cached";
import { musicEventJsonLd } from "@/lib/seo";
import { SITE_NAME } from "@/lib/site";

export async function generateStaticParams() {
  const bands = await cachedBandIndex();
  // Cache Components needs at least one sample param; "_" renders the 404 page.
  return bands.length ? bands.map((b) => ({ slug: b.slug })) : [{ slug: "_" }];
}

export async function generateMetadata({ params }: PageProps<"/bandas/[slug]">): Promise<Metadata> {
  const data = await cachedBandPage((await params).slug);
  if (!data) return {};
  return {
    title: `${data.band.name} – próximos shows | ${SITE_NAME}`,
    description: `Onde ${data.band.name} vai tocar em São Paulo: datas, casas e ingressos.`,
    alternates: { canonical: `/bandas/${data.band.slug}` },
  };
}

// Content renders inside Suspense: after an on-demand revalidation Next re-renders at request time,
// and `params` must not be read outside a Suspense boundary then.
export default function BandPage({ params }: PageProps<"/bandas/[slug]">) {
  return (
    <Suspense
      fallback={
        <main className="page">
          <p className="muted">Carregando…</p>
        </main>
      }
    >
      <BandContent slug={params.then((p) => p.slug)} />
    </Suspense>
  );
}

async function BandContent({ slug }: { slug: Promise<string> }) {
  const data = await cachedBandPage(await slug);
  if (!data) notFound();
  const { band, upcoming, past, venues } = data;
  const venueById = new Map(venues.map((v) => [v.id, v]));

  return (
    <main className="page">
      <h1>{band.name}</h1>
      {band.founded_year && <p className="muted">Desde {band.founded_year}</p>}
      <p className="venue-links">
        {band.instagram && (
          <a href={band.instagram} target="_blank" rel="noopener">
            Instagram
          </a>
        )}
        {band.listen_url && (
          <a href={band.listen_url} target="_blank" rel="noopener">
            Ouvir
          </a>
        )}
        {band.lastfm_url && (
          <a href={band.lastfm_url} target="_blank" rel="noopener">
            Last.fm
          </a>
        )}
      </p>

      <section data-upcoming aria-labelledby="upcoming-title">
        <h2 id="upcoming-title">Próximos shows</h2>
        <ShowList shows={upcoming} venueOf={(s) => venueById.get(s.venue_id)} />
      </section>

      {upcoming.length > 0 && (
        <section aria-label="Onde a banda vai tocar">
          <Suspense fallback={<MapArt activeCityIds={activeCityIds(venues, upcoming)} />}>
            <VenueMap
              venues={venues.filter((v) => upcoming.some((s) => s.venue_id === v.id))}
              shows={upcoming}
              highlightedVenueIds={[...new Set(upcoming.map((s) => s.venue_id))]}
            >
              <MapArt activeCityIds={activeCityIds(venues, upcoming)} />
            </VenueMap>
          </Suspense>
        </section>
      )}

      <section data-past aria-labelledby="past-title">
        <h2 id="past-title">Shows passados</h2>
        <ShowList shows={past} venueOf={(s) => venueById.get(s.venue_id)} />
      </section>

      <BandSuggest band={band} />
      <JsonLd
        data={upcoming.flatMap((s) =>
          venueById.get(s.venue_id) ? [musicEventJsonLd(s, venueById.get(s.venue_id)!)] : [],
        )}
      />
    </main>
  );
}
