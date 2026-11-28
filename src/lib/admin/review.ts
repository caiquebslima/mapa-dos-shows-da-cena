// Admin operations. They take the signed-in admin's Supabase client, so RLS (is_admin()) is the
// last line of defense even if a caller forgot requireAdmin().
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/lib/db/types";
import { MAPS } from "@/components/map/cities";
import { cityByName } from "@/components/map/geometry";
import { STATES, ufOfState } from "@/lib/states";
import { latLngToMap, parseCoordinates } from "@/lib/geo";
import { REGION_LIST } from "@/lib/regions";
import { cleanUrl, normalizeName, searchKey, toSlug } from "@/lib/text";
import type { LineupEntry } from "./lineup";

type Db = SupabaseClient<Database>;
export type AdminResult = { ok: true } | { ok: false; error: string };
type Decision = "approved" | "rejected";

const ok: AdminResult = { ok: true };
const fail = (error: string): AdminResult => ({ ok: false, error });
const urlOrNull = (u: string | null | undefined) => (u ? cleanUrl(u) : null);
const notFound = fail("Não encontrado (ou sem permissão)");

/** Approve or reject a show. Approval needs its venue and every band approved first. */
export async function reviewEvent(
  db: Db,
  email: string,
  id: string,
  decision: Decision,
): Promise<AdminResult> {
  if (decision === "approved") {
    const { data: ev } = await db
      .from("events")
      .select("venues(status), event_bands(bands(status))")
      .eq("id", id)
      .single();
    if (!ev) return notFound;
    if (ev.venues?.status !== "approved") return fail("Aprove a casa antes do show");
    if (ev.event_bands.some((eb) => eb.bands?.status !== "approved"))
      return fail("Aprove as bandas antes do show");
  }
  const { data } = await db
    .from("events")
    .update({ review_status: decision, reviewed_by: email, reviewed_at: new Date().toISOString() })
    .eq("id", id)
    .select("id");
  return data?.length ? ok : notFound;
}

export async function cancelEvent(db: Db, id: string, canceled: boolean): Promise<AdminResult> {
  const { data } = await db
    .from("events")
    .update({ canceled_at: canceled ? new Date().toISOString() : null })
    .eq("id", id)
    .select("id");
  return data?.length ? ok : notFound;
}

const eventEdit = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida"),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Horário inválido"),
  ticket_url: z.string().optional(),
  price_min: z.number().min(0).nullable().optional(),
  price_max: z.number().min(0).nullable().optional(),
  is_free: z.boolean().optional(),
});

/** A free slug for a new band: "nome", else "nome-2", "nome-3"… */
async function freeBandSlug(db: Db, name: string): Promise<string> {
  const base = toSlug(name) || "sem-nome";
  const { data } = await db.from("bands").select("slug").like("slug", `${base}%`);
  const taken = new Set((data ?? []).map((r) => r.slug));
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

/** Replace a show's lineup (flyer order). New names reuse a band with the same name (accents and
 * case ignored) or create it, approved, since an admin typed it. One transaction (replace_lineup). */
export async function updateLineup(
  db: Db,
  id: string,
  lineup: LineupEntry[],
): Promise<AdminResult> {
  const ids: string[] = [];
  for (const e of lineup) {
    if ("id" in e) {
      ids.push(e.id);
      continue;
    }
    const { data: found } = await db
      .from("bands")
      .select("id")
      .eq("search_name", searchKey(e.name))
      .neq("status", "rejected")
      .limit(1)
      .maybeSingle();
    if (found) {
      ids.push(found.id);
      continue;
    }
    const { data: created, error } = await db
      .from("bands")
      .insert({ name: e.name, slug: await freeBandSlug(db, e.name), status: "approved" })
      .select("id")
      .single();
    if (error) return fail(`Não deu para criar a banda "${e.name}"`);
    ids.push(created.id);
  }
  const unique = [...new Set(ids)];
  const { error } = await db.rpc("replace_lineup", { p_event_id: id, p_band_ids: unique });
  return error ? fail(error.message) : ok;
}

/** Edit when and how much (the lineup has its own editor: updateLineup). */
export async function updateEvent(db: Db, id: string, input: unknown): Promise<AdminResult> {
  const parsed = eventEdit.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const e = parsed.data;
  if (e.price_min != null && e.price_max != null && e.price_min > e.price_max)
    return fail("O preço máximo não pode ser menor que o mínimo");
  const { data } = await db
    .from("events")
    .update({
      starts_at: `${e.date}T${e.time}:00-03:00`,
      ticket_url: urlOrNull(e.ticket_url),
      price_min: e.is_free ? null : (e.price_min ?? null),
      price_max: e.is_free ? null : (e.price_max ?? null),
      is_free: e.is_free ?? false,
    })
    .eq("id", id)
    .select("id");
  return data?.length ? ok : notFound;
}

export async function reviewBand(db: Db, id: string, decision: Decision): Promise<AdminResult> {
  const { data } = await db.from("bands").update({ status: decision }).eq("id", id).select("id");
  return data?.length ? ok : notFound;
}

async function replaceAliases(
  db: Db,
  kind: "band" | "venue",
  id: string,
  aliases: string[],
): Promise<AdminResult> {
  const clean = [...new Set(aliases.map(normalizeName).filter(Boolean))];
  // One transaction in Postgres: if any alias is taken, nothing changes.
  const { error } = await db.rpc("replace_aliases", { p_kind: kind, p_id: id, p_aliases: clean });
  return error ? fail(`Apelido já usado por outra ${kind === "band" ? "banda" : "casa"}`) : ok;
}

export async function updateBand(
  db: Db,
  id: string,
  f: {
    name: string;
    instagram?: string;
    listen_url?: string;
    lastfm_url?: string;
    aliases?: string[];
  },
): Promise<AdminResult> {
  const name = normalizeName(f.name);
  if (!name) return fail("Nome vazio");
  const { data } = await db
    .from("bands")
    .update({
      name,
      instagram: urlOrNull(f.instagram),
      listen_url: urlOrNull(f.listen_url),
      lastfm_url: urlOrNull(f.lastfm_url),
    })
    .eq("id", id)
    .select("id");
  if (!data?.length) return notFound;
  return replaceAliases(db, "band", id, f.aliases ?? []);
}

/** Approve or reject a venue. A venue can't go live without a dot on the map (its coordinates). */
export async function reviewVenue(db: Db, id: string, decision: Decision): Promise<AdminResult> {
  if (decision === "approved") {
    const { data } = await db.from("venues").select("map_x").eq("id", id).single();
    if (!data) return notFound;
    if (data.map_x === null) return fail("Cole as coordenadas da casa antes de aprovar");
  }
  const { data } = await db.from("venues").update({ status: decision }).eq("id", id).select("id");
  return data?.length ? ok : notFound;
}

export async function updateVenue(
  db: Db,
  id: string,
  f: {
    name: string;
    neighborhood?: string;
    region?: string | null;
    /** A municipality on the venue's state map (any spelling of accents/case); empty keeps the
     * current city. A chosen region sets the city instead. */
    city?: string;
    address?: string;
    /** "lat, lng" copied from Google Maps: sets lat/lng and the dot on the venue's state map. */
    coordinates: string;
    instagram?: string;
    website?: string;
    aliases?: string[];
  },
): Promise<AdminResult> {
  const name = normalizeName(f.name);
  if (!name) return fail("Nome vazio");
  const point = parseCoordinates(f.coordinates);
  if (!point)
    return fail("Coordenadas inválidas: cole as do Google Maps (ex.: -23.5580, -46.6868)");
  const region = REGION_LIST.find((r) => r.id === f.region);
  const { data: current } = await db
    .from("venues")
    .select("state, city")
    .eq("id", id)
    .maybeSingle();
  if (!current) return notFound;
  // The region picks the state and city; with no region the venue keeps its state, and its city
  // unless one is typed. Cities outside the region list (Piracicaba…) come from the state's map, so
  // the name matches it: that's what makes the city's border animate when it has shows.
  const state = region?.state ?? current.state;
  const uf = ufOfState(state);
  let city = region?.city ?? current.city;
  const typedCity = f.city ? normalizeName(f.city) : "";
  if (!region && typedCity) {
    const found = cityByName(uf, typedCity);
    if (!found)
      return fail(`Cidade não encontrada no mapa de ${STATES[uf].name}: confira a grafia`);
    city = found.name;
  }
  const { x, y } = latLngToMap(point.lat, point.lng, MAPS[uf]);
  const { data } = await db
    .from("venues")
    .update({
      name,
      neighborhood: f.neighborhood ? normalizeName(f.neighborhood) : null,
      region: region?.id ?? null,
      city,
      state,
      address: f.address ? normalizeName(f.address) : null,
      lat: point.lat,
      lng: point.lng,
      map_x: x,
      map_y: y,
      instagram: urlOrNull(f.instagram),
      website: urlOrNull(f.website),
    })
    .eq("id", id)
    .select("id");
  if (!data?.length) return notFound;
  return replaceAliases(db, "venue", id, f.aliases ?? []);
}

/** Removes a venue that no longer exists, with its shows (past and upcoming) and its aliases.
 * Bands stay. Shows first: the database won't delete a venue that still has shows. */
export async function deleteVenue(db: Db, id: string): Promise<AdminResult> {
  const { data: venue } = await db.from("venues").select("id").eq("id", id).maybeSingle();
  if (!venue) return notFound;
  const { error } = await db.from("events").delete().eq("venue_id", id);
  if (error) return fail("Não deu para apagar os shows da casa");
  const { data } = await db.from("venues").delete().eq("id", id).select("id");
  return data?.length ? ok : notFound;
}

/** A sheet name we didn't recognize belongs to an existing venue: remember it as an alias. */
export async function resolveUnmatchedVenue(
  db: Db,
  name: string,
  venueId: string,
): Promise<AdminResult> {
  const { error } = await db
    .from("venue_aliases")
    .upsert({ alias: normalizeName(name), venue_id: venueId }, { onConflict: "alias_key" });
  if (error) return fail("Não deu para salvar o apelido");
  await db.from("unmatched_venues").delete().eq("name", name);
  return ok;
}

/** Approve a visitor's band correction (applied to the band) or reject it. Spotify links go into
 * listen_url, the band page's "Ouvir" link. The value was validated when it was submitted. */
export async function reviewSuggestion(
  db: Db,
  email: string,
  id: string,
  decision: Decision,
): Promise<AdminResult> {
  const { data: s } = await db
    .from("band_suggestions")
    .select("band_id, field, fields, value, status")
    .eq("id", id)
    .maybeSingle();
  if (!s) return notFound;
  if (s.status !== "pending") return fail("Essa sugestão já foi revisada");
  // Older suggestions named one field and are applied here; newer ones are free text (topics in
  // `fields`), applied by the admin in the band's form, so approving just marks them done.
  if (decision === "approved" && s.field) {
    const change =
      s.field === "name"
        ? { name: normalizeName(s.value) }
        : s.field === "instagram"
          ? { instagram: s.value }
          : s.field === "spotify"
            ? { listen_url: s.value }
            : { founded_year: Number(s.value) };
    const { data, error } = await db.from("bands").update(change).eq("id", s.band_id).select("id");
    if (error || !data?.length) return fail("Não deu para aplicar a sugestão na banda");
  }
  const { data } = await db
    .from("band_suggestions")
    .update({ status: decision, reviewed_by: email, reviewed_at: new Date().toISOString() })
    .eq("id", id)
    .select("id");
  return data?.length ? ok : notFound;
}
