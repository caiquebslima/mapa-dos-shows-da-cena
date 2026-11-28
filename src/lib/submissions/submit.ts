import "server-only";
import { createHash } from "node:crypto";
import { REGION_LIST } from "@/lib/regions";
import type { Json } from "@/lib/db/types";
import { createAdminClient } from "@/lib/supabase/admin";
import { toSlug } from "@/lib/text";
import { submissionSchema, type Submission } from "./schema";

export type SubmissionResult =
  { ok: true; status: "pending" | "approved" } | { ok: false; errors: Record<string, string> };

export type SubmissionContext = {
  ip: string | null;
  isAdmin: boolean;
  verifyCaptcha: (token: string, ip: string | null) => Promise<boolean>;
  /** Called after an admin's submission is published, to refresh cached pages. */
  onPublished: () => void;
};

const RATE_LIMIT = 5; // per IP per hour
type Db = ReturnType<typeof createAdminClient>;

const fail = (errors: Record<string, string>): SubmissionResult => ({ ok: false, errors });

async function uniqueSlug(db: Db, table: "bands" | "venues", name: string): Promise<string> {
  const base = toSlug(name) || "sem-nome";
  const { data } = await db.from(table).select("slug").like("slug", `${base}%`);
  const taken = new Set((data ?? []).map((r) => r.slug));
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

/** At most RATE_LIMIT public submissions (shows and band suggestions) per IP per hour; records this one
 * and deletes entries older than 24 hours. */
export async function underRateLimit(db: Db, ip: string | null): Promise<boolean> {
  const ipHash = createHash("sha256")
    .update(`${ip ?? "unknown"}${process.env.REVALIDATE_SECRET}`)
    .digest("hex");
  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await db
    .from("submission_log")
    .select("*", { count: "exact", head: true })
    .eq("ip_hash", ipHash)
    .gte("created_at", since);
  if ((count ?? 0) >= RATE_LIMIT) return false;
  await db.from("submission_log").insert({ ip_hash: ipHash });
  // Hashed IPs are only needed for the last hour; keep none older than a day (see /sobre#privacidade).
  const dayAgo = new Date(Date.now() - 24 * 3600_000).toISOString();
  await db.from("submission_log").delete().lt("created_at", dayAgo);
  return true;
}

async function resolveVenue(
  db: Db,
  v: Submission["venue"],
): Promise<{ id: string; pending: boolean } | null> {
  if (v.kind === "existing") {
    const { data } = await db
      .from("venues")
      .select("id")
      .eq("id", v.id)
      .eq("status", "approved")
      .maybeSingle();
    return data ? { id: data.id, pending: false } : null;
  }
  const { data: found } = await db.rpc("venue_id_by_name", { n: v.name });
  if (found) {
    const { data } = await db.from("venues").select("status").eq("id", found).single();
    return { id: found, pending: data?.status !== "approved" };
  }
  const region = REGION_LIST.find((r) => r.id === v.region);
  const city = region?.city ?? v.city ?? null;
  const { data, error } = await db
    .from("venues")
    .insert({
      name: v.name,
      slug: await uniqueSlug(db, "venues", v.name),
      region: v.region ?? null,
      city,
      state: region?.state ?? v.state,
      instagram: v.instagram ?? null,
      address: v.address ?? null,
      status: "pending",
    })
    .select("id")
    .single();
  if (error) throw error;
  return { id: data.id, pending: true };
}

async function resolveBand(
  db: Db,
  b: Submission["bands"][number],
  isAdmin: boolean,
): Promise<string | null> {
  if (b.kind === "existing") {
    const { data } = await db
      .from("bands")
      .select("id")
      .eq("id", b.id)
      .neq("status", "rejected")
      .maybeSingle();
    return data?.id ?? null;
  }
  const { data: found } = await db.rpc("band_id_by_name", { n: b.name });
  if (found) return found;
  const { data, error } = await db
    .from("bands")
    .insert({
      name: b.name,
      slug: await uniqueSlug(db, "bands", b.name),
      status: isAdmin ? "approved" : "pending",
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id;
}

/** The events row for a submission. Price is only taken from admins (the public form doesn't ask for
 * it, and a crafted request can't add it). `raw` keeps the validated fields only: never the captcha
 * token or anything extra a client sends. */
export function eventRow(s: Submission, venueId: string, isAdmin: boolean) {
  const { venue, date, time, bands, ticket_url } = s;
  const price = isAdmin
    ? {
        price_min: s.price_min ?? null,
        price_max: s.price_max ?? null,
        is_free: s.is_free ?? false,
      }
    : { price_min: null, price_max: null, is_free: false };
  return {
    venue_id: venueId,
    starts_at: `${date}T${time}:00-03:00`,
    ticket_url: ticket_url || null,
    ...price,
    source: isAdmin ? ("admin" as const) : ("submission" as const),
    review_status: isAdmin ? ("approved" as const) : ("pending" as const),
    raw: { venue, date, time, bands, ticket_url, ...(isAdmin ? price : {}) } as Json,
  };
}

/** Validates and stores a show from the public form. Admin submissions are published immediately. */
export async function handleSubmission(
  input: unknown,
  ctx: SubmissionContext,
): Promise<SubmissionResult> {
  const parsed = submissionSchema.safeParse(input);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues)
      errors[String(issue.path[0] ?? "form")] ??= issue.message;
    return fail(errors);
  }
  const s = parsed.data;
  const db = createAdminClient();

  if (!ctx.isAdmin) {
    if (!(await ctx.verifyCaptcha(s.turnstileToken, ctx.ip)))
      return fail({ form: "Não deu para confirmar que você não é um robô. Tente de novo." });
    if (!(await underRateLimit(db, ctx.ip)))
      return fail({ form: "Muitos envios seguidos. Espere um pouco e tente de novo." });
  }

  const venue = await resolveVenue(db, s.venue);
  if (!venue) return fail({ venue: "Casa não encontrada" });

  const bandIds: string[] = [];
  for (const b of s.bands) {
    const id = await resolveBand(db, b, ctx.isAdmin);
    if (!id) return fail({ bands: "Banda não encontrada" });
    if (!bandIds.includes(id)) bandIds.push(id);
  }

  const row = eventRow(s, venue.id, ctx.isAdmin);
  const { data: event, error } = await db.from("events").insert(row).select("id").single();
  if (error) throw error;
  const lineup = await db
    .from("event_bands")
    .insert(bandIds.map((band_id, position) => ({ event_id: event.id, band_id, position })));
  if (lineup.error) throw lineup.error;

  if (ctx.isAdmin) ctx.onPublished();
  return { ok: true, status: row.review_status };
}
