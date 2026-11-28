import { dateSearchTerms } from "@/lib/dates";
import { matchesQuery } from "@/lib/text";

type SearchVenue = { id: string; name: string; city: string | null };
type SearchShow = {
  venue_id: string;
  starts_at: string;
  title: string | null;
  bands: { name: string }[];
};

/** Shows matching the agenda search: venue name, city, band names, the show's title or its date. */
export function searchShows<S extends SearchShow>(
  shows: S[],
  venues: SearchVenue[],
  query: string,
  now: Date,
): S[] {
  if (!query.trim()) return shows;
  const venueById = new Map(venues.map((v) => [v.id, v]));
  return shows.filter((s) => {
    const v = venueById.get(s.venue_id);
    const text = [
      v?.name,
      v?.city ?? "São Paulo",
      s.title,
      ...s.bands.map((b) => b.name),
      dateSearchTerms(new Date(s.starts_at), now),
    ].join(" ");
    return matchesQuery(text, query);
  });
}
