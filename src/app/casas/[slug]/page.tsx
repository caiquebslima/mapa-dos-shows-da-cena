import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import { ShowList } from "@/components/venue/ShowList";
import { cachedHomeData, cachedVenuePage } from "@/lib/db/cached";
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

export default async function VenuePage({ params }: PageProps<"/casas/[slug]">) {
  const data = await cachedVenuePage((await params).slug);
  if (!data) notFound();
  const { venue, upcoming, past } = data;
  const place = [venue.neighborhood, venue.city].filter(Boolean).join(", ");

  return (
    <main className="page">
      <h1>{venue.name}</h1>
      {place && <p className="muted">{place}</p>}
      <p className="venue-links">
        <a href={`/?venue=${venue.slug}`}>Ver no mapa</a>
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
