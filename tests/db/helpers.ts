import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = () => process.env.NEXT_PUBLIC_SUPABASE_URL!;

export const service = () =>
  createClient(url(), process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
export const anon = () =>
  createClient(url(), process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
  });

/** Wipes app tables (not auth) so each test file starts clean. */
export async function resetTables(db: SupabaseClient = service()) {
  for (const t of [
    "event_bands",
    "events",
    "band_aliases",
    "bands",
    "venue_aliases",
    "venues",
    "unmatched_venues",
    "admins",
  ]) {
    const { error } = await db
      .from(t)
      .delete()
      .not(
        t === "admins"
          ? "email"
          : t === "unmatched_venues"
            ? "name"
            : t.endsWith("aliases")
              ? "alias"
              : t === "event_bands"
                ? "position"
                : "id",
        "is",
        null,
      );
    if (error) throw new Error(`${t}: ${error.message}`);
  }
}

/** A signed-in client for a throwaway user; pass admin=true to allowlist its email. */
export async function signedIn(email: string, admin = false) {
  const db = service();
  await db.from("dev_settings").upsert({ key: "allow_password_admins", value: "true" });
  const password = "test-password-123";
  await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (admin) await db.from("admins").upsert({ email });
  const client = anon();
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return client;
}

let n = 0;
export async function insertVenue(fields: Record<string, unknown> = {}) {
  n++;
  const { data, error } = await service()
    .from("venues")
    .insert({ slug: `venue-${n}-${Date.now()}`, name: `Venue ${n}`, status: "approved", ...fields })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function insertBand(fields: Record<string, unknown> = {}) {
  n++;
  const { data, error } = await service()
    .from("bands")
    .insert({ slug: `band-${n}-${Date.now()}`, name: `Band ${n}`, status: "approved", ...fields })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function insertEvent(venue_id: string, fields: Record<string, unknown> = {}) {
  const { data, error } = await service()
    .from("events")
    .insert({
      venue_id,
      starts_at: "2030-01-01T21:00:00-03:00",
      source: "admin",
      review_status: "approved",
      ...fields,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}
