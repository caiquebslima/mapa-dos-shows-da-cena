// Admin operations. They take the signed-in admin's Supabase client, so RLS (is_admin()) is the
// last line of defense even if a caller forgot requireAdmin().
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/lib/db/types";
import { REGION_LIST } from "@/lib/regions";
import { cleanUrl, normalizeName } from "@/lib/text";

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

/** Edit when and how much. Venue and lineup are fixed after submission in v1. */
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
  let error: unknown = null;
  if (kind === "band") {
    await db.from("band_aliases").delete().eq("band_id", id);
    if (clean.length)
      ({ error } = await db
        .from("band_aliases")
        .insert(clean.map((alias) => ({ alias, band_id: id }))));
  } else {
    await db.from("venue_aliases").delete().eq("venue_id", id);
    if (clean.length)
      ({ error } = await db
        .from("venue_aliases")
        .insert(clean.map((alias) => ({ alias, venue_id: id }))));
  }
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

/** Approve or reject a venue. A venue can't go live without a dot on the map. */
export async function reviewVenue(db: Db, id: string, decision: Decision): Promise<AdminResult> {
  if (decision === "approved") {
    const { data } = await db.from("venues").select("map_x").eq("id", id).single();
    if (!data) return notFound;
    if (data.map_x === null) return fail("Posicione a casa no mapa antes de aprovar");
  }
  const { data } = await db.from("venues").update({ status: decision }).eq("id", id).select("id");
  return data?.length ? ok : notFound;
}

export async function setVenuePosition(
  db: Db,
  id: string,
  x: number,
  y: number,
): Promise<AdminResult> {
  if (![x, y].every((n) => Number.isFinite(n) && n >= 0 && n <= 100))
    return fail("Posição fora do mapa");
  const round = (n: number) => Math.round(n * 100) / 100;
  const { data } = await db
    .from("venues")
    .update({ map_x: round(x), map_y: round(y) })
    .eq("id", id)
    .select("id");
  return data?.length ? ok : notFound;
}

export async function updateVenue(
  db: Db,
  id: string,
  f: {
    name: string;
    neighborhood?: string;
    region?: string | null;
    address?: string;
    lat?: number | null;
    lng?: number | null;
    instagram?: string;
    website?: string;
    aliases?: string[];
  },
): Promise<AdminResult> {
  const name = normalizeName(f.name);
  if (!name) return fail("Nome vazio");
  const region = REGION_LIST.find((r) => r.id === f.region);
  const { data } = await db
    .from("venues")
    .update({
      name,
      neighborhood: f.neighborhood ? normalizeName(f.neighborhood) : null,
      region: region?.id ?? null,
      city: region?.city ?? null,
      address: f.address ? normalizeName(f.address) : null,
      lat: f.lat ?? null,
      lng: f.lng ?? null,
      instagram: urlOrNull(f.instagram),
      website: urlOrNull(f.website),
    })
    .eq("id", id)
    .select("id");
  if (!data?.length) return notFound;
  return replaceAliases(db, "venue", id, f.aliases ?? []);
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
