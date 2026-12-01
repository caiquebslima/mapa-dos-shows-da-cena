import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MapPinIcon } from "lucide-react";
import { JsonLd } from "@/components/JsonLd";
import { homePath, ufOfState } from "@/lib/states";
import { ShowList } from "@/components/venue/ShowList";
import { cachedHomeData, cachedVenuePage } from "@/lib/db/cached";
import { mapsUrl, streetLine } from "@/lib/format";
import { trackAttrs } from "@/lib/track";
import { musicEventJsonLd } from "@/lib/seo";
import { SITE_NAME } from "@/lib/site";

export async function generateStaticParams() {
  const { venues } = await cachedHomeData();
  // Cache Components needs at least one sample param; "_" renders the 404 page.
  return venues.length ? venues.map((v) => ({ slug: v.slug })) : [{ slug: "_" }];
}

export async function generateMetadata({ params }: PageProps<"/casas/[slug]">): Promise<Metadata> {
  const data = await cachedVenuePage((await params).slug);
  if (!data) return {};
  return {
    title: `${data.venue.name} – próximos shows | ${SITE_NAME}`,
    description: `Agenda de shows da ${data.venue.name}${data.venue.city ? `, ${data.venue.city}` : ""}.`,
    alternates: { canonical: `/casas/${data.venue.slug}` },
  };
}

// Content renders inside Suspense: after an on-demand revalidation Next re-renders at request time,
// and `params` must not be read outside a Suspense boundary then.
export default function VenuePage({ params }: PageProps<"/casas/[slug]">) {
  return (
    <Suspense
      fallback={
        <main className="page">
          <p className="muted">Carregando…</p>
        </main>
      }
    >
      <VenueContent slug={params.then((p) => p.slug)} />
    </Suspense>
  );
}

async function VenueContent({ slug }: { slug: Promise<string> }) {
  const data = await cachedVenuePage(await slug);
  if (!data) notFound();
  const { venue, upcoming, past } = data;

  return (
    <main className="page">
      <h1>{venue.name}</h1>
      <a
        href={mapsUrl(venue)}
        target="_blank"
        rel="noopener"
        {...trackAttrs("directions_opened", { venue: venue.slug, from: "venue_page" })}
        className="inline-flex min-h-11 items-center gap-1.5 underline-offset-4 hover:underline"
      >
        <MapPinIcon aria-hidden className="size-4 shrink-0" />
        {streetLine(venue.address) ?? "Ver no Google Maps"}
        <span className="sr-only"> (abre no Google Maps)</span>
      </a>
      <p className="venue-links">
        <a href={`${homePath(ufOfState(venue.state))}?venue=${venue.slug}`}>Ver no mapa</a>
        {venue.instagram && (
          <a href={venue.instagram} target="_blank" rel="noopener">
            Instagram
          </a>
        )}
      </p>
      <section data-upcoming aria-labelledby="upcoming-title">
        <h2 id="upcoming-title">Próximos shows</h2>
        <ShowList shows={upcoming} />
      </section>
      <section data-past aria-labelledby="past-title">
        <h2 id="past-title">Shows passados</h2>
        <ShowList shows={past} />
      </section>
      <JsonLd data={upcoming.map((s) => musicEventJsonLd(s, venue))} />
    </main>
  );
}
