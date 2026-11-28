import "server-only";
import { dayKey } from "@/lib/dates";
import { createPublicClient } from "@/lib/supabase/server";

// Public reads. RLS already limits rows to approved venues/bands/events; these functions also drop
// shows whose venue isn't visible and bands that aren't approved. Cached wrappers live in ./cached.ts.

export type PublicVenue = {
  id: string;
  slug: string;
  name: string;
  neighborhood: string | null;
  region: string | null;
  city: string | null;
  /** "SP", "RJ", "PR": which state's map the venue is on. */
  state: string;
  map_x: number | null;
  map_y: number | null;
  lat: number | null;
  lng: number | null;
  address: string | null;
  instagram: string | null;
};

export type PublicShow = {
  id: string;
  venue_id: string;
  starts_at: string;
  canceled_at: string | null;
  title: string | null;
  ticket_url: string | null;
  is_free: boolean;
  price_min: number | null;
  price_max: number | null;
  bands: { slug: string; name: string }[];
};

export type PublicBand = {
  slug: string;
  name: string;
  founded_year: number | null;
  instagram: string | null;
  listen_url: string | null;
  lastfm_url: string | null;
};

const VENUE_COLS =
  "id, slug, name, neighborhood, region, city, state, map_x, map_y, lat, lng, address, instagram";
const SHOW_COLS =
  "id, venue_id, starts_at, canceled_at, title, ticket_url, is_free, price_min, price_max, venues!inner(id), event_bands(position, bands(slug, name))";

type ShowRow = Omit<PublicShow, "bands"> & {
  event_bands: { position: number; bands: { slug: string; name: string } | null }[];
};

/** A show is public only when its venue (RLS + inner join) and every band are approved (null = hidden by RLS). */
const fullyApproved = (row: ShowRow) => row.event_bands.every((eb) => eb.bands !== null);
const publicShows = (rows: unknown) => (rows as ShowRow[]).filter(fullyApproved).map(toShow);

function toShow({ event_bands, ...rest }: ShowRow & { venues?: unknown }): PublicShow {
  delete (rest as { venues?: unknown }).venues;
  return {
    ...rest,
    price_min: rest.price_min === null ? null : Number(rest.price_min),
    price_max: rest.price_max === null ? null : Number(rest.price_max),
    bands: [...event_bands]
      .sort((a, b) => a.position - b.position)
      .flatMap((eb) => (eb.bands ? [eb.bands] : [])), // null = band not approved (hidden by RLS)
  };
}

const toVenue = (v: PublicVenue): PublicVenue => ({
  ...v,
  map_x: v.map_x === null ? null : Number(v.map_x),
  map_y: v.map_y === null ? null : Number(v.map_y),
});

/** Start of the São Paulo calendar day containing `now`, as an ISO timestamp. */
const startOfDay = (now: Date) => `${dayKey(now)}T00:00:00-03:00`;

function split(shows: PublicShow[], now: Date) {
  const upcoming = shows.filter((s) => new Date(s.starts_at) >= now);
  const past = shows.filter((s) => new Date(s.starts_at) < now).reverse();
  return { upcoming, past };
}

/** Approved venues and shows from the start of `now`'s São Paulo day; `today` is that day ("YYYY-MM-DD"). */
export async function getHomeData(
  now: Date,
): Promise<{ venues: PublicVenue[]; shows: PublicShow[]; today: string }> {
  const db = createPublicClient();
  const [venues, shows] = await Promise.all([
    db.from("venues").select(VENUE_COLS).order("name"),
    db.from("events").select(SHOW_COLS).gte("starts_at", startOfDay(now)).order("starts_at"),
  ]);
  if (venues.error) throw venues.error;
  if (shows.error) throw shows.error;
  return {
    venues: (venues.data as PublicVenue[]).map(toVenue),
    shows: publicShows(shows.data),
    today: dayKey(now),
  };
}

export async function getVenuePage(
  slug: string,
  now: Date,
): Promise<{ venue: PublicVenue; upcoming: PublicShow[]; past: PublicShow[] } | null> {
  const db = createPublicClient();
  const { data: venue, error } = await db
    .from("venues")
    .select(VENUE_COLS)
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw error;
  if (!venue) return null;
  const shows = await db
    .from("events")
    .select(SHOW_COLS)
    .eq("venue_id", venue.id)
    .order("starts_at");
  if (shows.error) throw shows.error;
  return {
    venue: toVenue(venue as PublicVenue),
    ...split(publicShows(shows.data), now),
  };
}

export async function getBandPage(
  slug: string,
  now: Date,
): Promise<{
  band: PublicBand;
  upcoming: PublicShow[];
  past: PublicShow[];
  venues: PublicVenue[];
} | null> {
  const db = createPublicClient();
  const { data: band, error } = await db
    .from("bands")
    .select("id, slug, name, founded_year, instagram, listen_url, lastfm_url")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw error;
  if (!band) return null;
  const links = await db.from("event_bands").select("event_id").eq("band_id", band.id);
  if (links.error) throw links.error;
  const eventIds = links.data.map((l) => l.event_id);
  const shows = eventIds.length
    ? await db.from("events").select(SHOW_COLS).in("id", eventIds).order("starts_at")
    : { data: [], error: null };
  if (shows.error) throw shows.error;
  const all = publicShows(shows.data);
  const { upcoming, past } = split(all, now);
  const venueIds = [...new Set(all.map((s) => s.venue_id))];
  const venues = venueIds.length
    ? await db.from("venues").select(VENUE_COLS).in("id", venueIds).order("name")
    : { data: [], error: null };
  if (venues.error) throw venues.error;
  const { id: _id, ...publicBand } = band;
  void _id;
  return { band: publicBand, upcoming, past, venues: (venues.data as PublicVenue[]).map(toVenue) };
}

export type ShowBand = PublicBand;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** One approved show with its venue and its bands' details (lineup order), or null when the show,
 * its venue or any of its bands isn't public. `past` is relative to `now`. */
export async function getShowPage(
  id: string,
  now: Date,
): Promise<{ show: PublicShow; venue: PublicVenue; bands: ShowBand[]; past: boolean } | null> {
  if (!UUID.test(id)) return null;
  const db = createPublicClient();
  const { data, error } = await db.from("events").select(SHOW_COLS).eq("id", id).maybeSingle();
  if (error) throw error;
  const [show] = data ? publicShows([data]) : [];
  if (!show) return null;
  const venue = await db.from("venues").select(VENUE_COLS).eq("id", show.venue_id).maybeSingle();
  if (venue.error) throw venue.error;
  if (!venue.data) return null;
  const slugs = show.bands.map((b) => b.slug);
  const details = slugs.length
    ? await db
        .from("bands")
        .select("slug, name, founded_year, instagram, listen_url, lastfm_url")
        .in("slug", slugs)
    : { data: [], error: null };
  if (details.error) throw details.error;
  const bySlug = new Map(details.data.map((b) => [b.slug, b]));
  return {
    show,
    venue: toVenue(venue.data as PublicVenue),
    bands: slugs.flatMap((slug) => (bySlug.has(slug) ? [bySlug.get(slug)!] : [])),
    past: new Date(show.starts_at) < now,
  };
}

export async function getBandIndex(): Promise<{ slug: string; name: string; aliases: string[] }[]> {
  const { data, error } = await createPublicClient()
    .from("bands")
    .select("slug, name, band_aliases(alias)")
    .order("name");
  if (error) throw error;
  return data.map((b) => ({
    slug: b.slug,
    name: b.name,
    aliases: b.band_aliases.map((a) => a.alias),
  }));
}

/** Approved bands as { id, name } for the submission form's band picker. */
export async function getBandOptions(): Promise<{ id: string; name: string }[]> {
  const { data, error } = await createPublicClient().from("bands").select("id, name").order("name");
  if (error) throw error;
  return data;
}
