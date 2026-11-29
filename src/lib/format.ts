import type { PublicShow, PublicVenue } from "@/lib/db/queries";
import { STATES, ufOfState } from "@/lib/states";

// Display text shared by the show cards, the venue panel and the show page.

/** "Grátis", "R$ 20", "R$ 20–40", or null when the price isn't known. */
export function priceLabel(
  s: Pick<PublicShow, "is_free" | "price_min" | "price_max">,
): string | null {
  if (s.is_free) return "Grátis";
  if (s.price_min !== null && s.price_max !== null && s.price_min !== s.price_max)
    return `R$ ${s.price_min}–${s.price_max}`;
  const one = s.price_min ?? s.price_max;
  return one === null ? null : `R$ ${one}`;
}

type Place = Pick<PublicVenue, "city" | "state">;

/** The venue's city (its state's capital when not set) and state code ("Curitiba", "PR"). */
const cityAndState = (v: Place) => {
  const uf = ufOfState(v.state);
  return [v.city ?? STATES[uf].capital, uf.toUpperCase()];
};

/** The street and number alone: "Av. Cap. Manoel Rudge, 1708" even when a whole Google Maps address
 * was pasted ("… - Vila Oliveira, Mogi das Cruzes - SP, 08780-290": Google puts " - " after the
 * number). What the site shows; null when there's none. */
export function streetLine(address: string | null): string | null {
  const street = address?.split(" - ")[0].trim();
  return street || null;
}

/** "Rua Belmiro Braga, 119, São Paulo, SP", for the Google Maps search (falls back to the venue
 * name when there's no address yet). */
export function fullAddress(v: Pick<PublicVenue, "address" | "name"> & Place): string {
  return [streetLine(v.address) ?? v.name, ...cityAndState(v)].join(", ");
}

/** The whole address: "Rua Lopes Chaves, 391 - Barra Funda - São Paulo - SP", for calendar events
 * (missing parts are skipped). Pages show only streetLine. */
export function addressLine(v: Pick<PublicVenue, "address" | "neighborhood"> & Place): string {
  return [streetLine(v.address), v.neighborhood, ...cityAndState(v)].filter(Boolean).join(" - ");
}

/** Google Maps search for the venue's address. */
export const mapsUrl = (v: Pick<PublicVenue, "address" | "name"> & Place) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullAddress(v))}`;
