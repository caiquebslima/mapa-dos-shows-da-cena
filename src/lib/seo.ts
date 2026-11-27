import { isoInSaoPaulo } from "@/lib/dates";
import type { PublicShow, PublicVenue } from "@/lib/db/queries";

/** schema.org MusicEvent for one show, for JSON-LD in venue and band pages. */
export function musicEventJsonLd(show: PublicShow, venue: PublicVenue): Record<string, unknown> {
  const name = show.title ?? (show.bands.map((b) => b.name).join(" + ") || `Show na ${venue.name}`);
  return {
    "@context": "https://schema.org",
    "@type": "MusicEvent",
    name,
    startDate: isoInSaoPaulo(new Date(show.starts_at)),
    eventStatus: show.canceled_at
      ? "https://schema.org/EventCancelled"
      : "https://schema.org/EventScheduled",
    location: {
      "@type": "Place",
      name: venue.name,
      address: {
        "@type": "PostalAddress",
        ...(venue.address ? { streetAddress: venue.address } : {}),
        addressLocality: venue.city ?? "São Paulo",
        addressRegion: "SP",
        addressCountry: "BR",
      },
    },
    performer: show.bands.map((b) => ({ "@type": "MusicGroup", name: b.name })),
    ...(show.ticket_url
      ? {
          offers: {
            "@type": "Offer",
            url: show.ticket_url,
            ...(show.is_free
              ? { price: 0, priceCurrency: "BRL" }
              : show.price_min !== null
                ? { price: show.price_min, priceCurrency: "BRL" }
                : {}),
          },
        }
      : {}),
  };
}
