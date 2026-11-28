// Copies shows entered by mistake on localhost (the local Supabase) to another database, usually
// production, with any venues and bands they need that aren't there yet (matched by slug).
//   ENV_FILE=.env.prod npx tsx scripts/copy-shows.ts --since 2026-11-28T15:00         (shows the plan)
//   ENV_FILE=.env.prod npx tsx scripts/copy-shows.ts --since 2026-11-28T15:00 --yes   (copies)
//   … --only <show id>,<show id>   only these local shows (ids from the plan)
// Reads always come from .env.local; writes go to ENV_FILE. A show already at the same venue and time
// in the target is skipped, so running it twice copies nothing twice.
import "./env";
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/db/types";

const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const since = arg("--since");
const only = arg("--only")?.split(",");
const apply = process.argv.includes("--yes");
if (!since && !only) throw new Error("Diga quais shows: --since 2026-11-28T15:00 ou --only <ids>.");

const local = parseEnv(readFileSync(".env.local", "utf8"));
if (!local.NEXT_PUBLIC_SUPABASE_URL?.includes("127.0.0.1"))
  throw new Error(".env.local não aponta para o Supabase local (127.0.0.1).");
if (process.env.NEXT_PUBLIC_SUPABASE_URL === local.NEXT_PUBLIC_SUPABASE_URL)
  throw new Error("Origem e destino são o mesmo banco: rode com ENV_FILE=.env.prod.");

const opts = { auth: { persistSession: false } };
const from = createClient<Database>(
  local.NEXT_PUBLIC_SUPABASE_URL,
  local.SUPABASE_SERVICE_ROLE_KEY!,
  opts,
);
const to = createClient<Database>(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  opts,
);

type Venue = Database["public"]["Tables"]["venues"]["Row"];
type Band = Database["public"]["Tables"]["bands"]["Row"];

/** The row without `keys` (what the target database generates itself, or joined rows). */
function without<T extends object, K extends keyof T>(row: T, keys: K[]): Omit<T, K> {
  const copy = { ...row };
  for (const k of keys) delete copy[k];
  return copy;
}
const copyable = <T extends { id: string; search_name: unknown; created_at: unknown }>(row: T) =>
  without(row, ["id", "search_name", "created_at"]);

async function venueId(v: Venue): Promise<{ id: string; created: boolean }> {
  const { data } = await to.from("venues").select("id").eq("slug", v.slug).maybeSingle();
  if (data) return { id: data.id, created: false };
  if (!apply) return { id: "", created: true };
  const { data: made, error } = await to.from("venues").insert(copyable(v)).select("id").single();
  if (error) throw error;
  return { id: made.id, created: true };
}

async function bandId(b: Band): Promise<{ id: string; created: boolean }> {
  const { data } = await to.from("bands").select("id").eq("slug", b.slug).maybeSingle();
  if (data) return { id: data.id, created: false };
  if (!apply) return { id: "", created: true };
  const { data: made, error } = await to.from("bands").insert(copyable(b)).select("id").single();
  if (error) throw error;
  return { id: made.id, created: true };
}

async function main() {
  let q = from
    .from("events")
    .select("*, venues(*), event_bands(position, bands(*))")
    .order("starts_at");
  if (since) q = q.gte("submitted_at", new Date(since).toISOString());
  if (only) q = q.in("id", only);
  const { data: shows, error } = await q;
  if (error) throw error;
  if (!shows.length) return console.log("Nenhum show local nesse filtro.");

  console.log(apply ? "Copiando:" : "Plano (nada foi gravado; repita com --yes para copiar):");
  for (const s of shows) {
    const lineup = [...s.event_bands].sort((a, b) => a.position - b.position);
    const label = `${s.starts_at} ${s.venues!.name}: ${lineup.map((l) => l.bands!.name).join(" + ")}`;
    const venue = await venueId(s.venues!);
    if (!venue.created) {
      const { data: same } = await to
        .from("events")
        .select("id")
        .eq("venue_id", venue.id)
        .eq("starts_at", s.starts_at)
        .maybeSingle();
      if (same) {
        console.log(`  = ${label} (já existe, pulado)`);
        continue;
      }
    }
    const bands = [];
    for (const l of lineup) bands.push({ ...(await bandId(l.bands!)), name: l.bands!.name });
    const created = [
      ...(venue.created ? [`casa nova "${s.venues!.name}"`] : []),
      ...bands.filter((b) => b.created).map((b) => `banda nova "${b.name}"`),
    ];
    console.log(`  + ${label}${created.length ? ` (com ${created.join(", ")})` : ""}  [${s.id}]`);
    if (!apply) continue;

    const event = without(s, ["id", "venues", "event_bands"]);
    const { data: made, error: e1 } = await to
      .from("events")
      .insert({ ...event, venue_id: venue.id })
      .select("id")
      .single();
    if (e1) throw e1;
    const { error: e2 } = await to
      .from("event_bands")
      .insert(bands.map((b, position) => ({ event_id: made.id, band_id: b.id, position })));
    if (e2) throw e2;
  }
}

main().then(async () => {
  // Cached pages show the new shows only after a revalidation (same as the event import).
  if (!apply || !process.env.REVALIDATE_URL) return;
  const res = await fetch(process.env.REVALIDATE_URL, {
    method: "POST",
    headers: { "x-revalidate-secret": process.env.REVALIDATE_SECRET ?? "" },
  }).catch(() => null);
  console.log(
    res?.ok
      ? "Site atualizado."
      : "Não deu para atualizar o site agora: aguarde a meia-noite ou rode a revalidação.",
  );
});
