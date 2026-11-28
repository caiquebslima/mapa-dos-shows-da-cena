import { dayKey } from "@/lib/dates";
import { matchesQuery } from "@/lib/text";

type ShowLike = { id: string; venue_id: string; starts_at: string; canceled_at: string | null };
type VenueLike = { id: string; name: string; neighborhood: string | null; city: string | null };

/** Each venue's next non-canceled show from `today` (São Paulo day key) on. */
export function nextShowByVenue<S extends ShowLike>(shows: S[], today: string): Record<string, S> {
  const next: Record<string, S> = {};
  const upcoming = shows
    .filter((s) => !s.canceled_at && dayKey(new Date(s.starts_at)) >= today)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  for (const s of upcoming) next[s.venue_id] ??= s;
  return next;
}

/** Venues whose name, neighborhood or city has words starting with every typed word. */
export function filterVenues<V extends VenueLike>(venues: V[], query: string): V[] {
  return venues.filter((v) =>
    matchesQuery([v.name, v.neighborhood, v.city].filter(Boolean).join(" "), query),
  );
}
