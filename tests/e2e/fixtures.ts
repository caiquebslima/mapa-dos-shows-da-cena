// Resets the local database to a small, known data set before the e2e build. Run
// ./scripts/pull-prod-data.sh afterwards to get real venues back for manual checks.
import { createClient } from "@supabase/supabase-js";
import { normalizeName, toSlug } from "../../src/lib/text";

process.loadEnvFile(".env.local");
const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  {
    auth: { persistSession: false },
  },
);

const hours = (h: number) => new Date(Date.now() + h * 3600_000).toISOString();
// "YYYY-MM-DD" in São Paulo, `days` from today; used for agenda shows at fixed local times.
export const spDay = (days: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(
    new Date(Date.now() + days * 86400_000),
  );
const at = (days: number, time: string) => `${spDay(days)}T${time}:00-03:00`;

async function main() {
  for (const [t, col] of [
    ["event_bands", "position"],
    ["events", "id"],
    ["band_aliases", "alias"],
    ["bands", "id"],
    ["venue_aliases", "alias"],
    ["venues", "id"],
    ["submission_log", "id"],
  ] as const) {
    const { error } = await db.from(t).delete().not(col, "is", null);
    if (error) throw error;
  }
  const venues = await db
    .from("venues")
    .insert(
      [
        {
          slug: "casa-rockambole",
          name: "Casa Rockambole",
          neighborhood: "Pinheiros",
          region: "zona-oeste",
          city: "São Paulo",
          status: "approved",
          map_x: 30,
          map_y: 45,
          instagram: "https://www.instagram.com/casarockambole/",
        },
        {
          slug: "picles",
          name: "Picles",
          region: "zona-oeste",
          city: "São Paulo",
          status: "approved",
          map_x: 22,
          map_y: 52,
          lat: -23.55,
          lng: -46.69,
        },
        {
          slug: "bolor",
          name: "Bolor",
          region: "centro",
          city: "São Paulo",
          status: "approved",
          map_x: 62,
          map_y: 37,
        },
        {
          slug: "fim-do-mapa",
          name: "Fim do Mapa",
          region: "mogi-das-cruzes",
          city: "Mogi das Cruzes",
          status: "approved",
          map_x: 88,
          map_y: 92,
        },
        {
          slug: "densa-1",
          name: "Densa 1",
          region: "zona-sul",
          city: "São Paulo",
          status: "approved",
          map_x: 30.0,
          map_y: 75,
        },
        {
          slug: "densa-2",
          name: "Densa 2",
          region: "zona-sul",
          city: "São Paulo",
          status: "approved",
          map_x: 31.3,
          map_y: 75,
        },
        {
          slug: "densa-3",
          name: "Densa 3",
          region: "zona-sul",
          city: "São Paulo",
          status: "approved",
          map_x: 32.6,
          map_y: 75,
        },
        {
          slug: "densa-4",
          name: "Densa 4",
          region: "zona-sul",
          city: "São Paulo",
          status: "approved",
          map_x: 33.9,
          map_y: 75,
        },
        {
          slug: "densa-5",
          name: "Densa 5",
          region: "zona-sul",
          city: "São Paulo",
          status: "approved",
          map_x: 35.2,
          map_y: 75,
        },
        {
          slug: "densa-6",
          name: "Densa 6",
          region: "zona-sul",
          city: "São Paulo",
          status: "approved",
          map_x: 36.5,
          map_y: 75,
        },
        {
          slug: "densa-7",
          name: "Densa 7",
          region: "zona-sul",
          city: "São Paulo",
          status: "approved",
          map_x: 37.8,
          map_y: 75,
        },
        {
          slug: "densa-8",
          name: "Densa 8",
          region: "zona-sul",
          city: "São Paulo",
          status: "approved",
          map_x: 39.1,
          map_y: 75,
        },
        { slug: "sem-posicao", name: "Sem Posição", status: "approved" },
        {
          slug: "agenda-bar",
          name: "Agenda Bar",
          region: "zona-leste",
          city: "São Paulo",
          status: "approved",
          map_x: 84,
          map_y: 40,
        },
      ],
      { defaultToNull: false },
    )
    .select("id, slug");
  if (venues.error) throw venues.error;
  const v = Object.fromEntries(venues.data.map((r) => [r.slug, r.id]));
  const bands = await db
    .from("bands")
    .insert(
      [
        // Typed with a decomposed ü (as some keyboards produce) to check normalization end to end.
        {
          slug: toSlug("Gu\u0308rgel"),
          name: normalizeName("Gu\u0308rgel"),
          status: "approved",
          instagram: "https://www.instagram.com/gurgelemo/",
        },
        { slug: toSlug("Bar & Lanches d'Água"), name: "Bar & Lanches d'Água", status: "approved" },
        { slug: toSlug("Banda 🎸"), name: "Banda 🎸", status: "approved" },
        { slug: "banda-pendente", name: "Banda Pendente", status: "pending" },
        {
          slug: "schlop",
          name: "Schlop",
          status: "approved",
          lastfm_url: "https://www.last.fm/music/Schlop",
        },
        { slug: "lotico", name: "Lotico", status: "approved" },
      ],
      { defaultToNull: false },
    )
    .select("id, slug");
  if (bands.error) throw bands.error;
  const b = Object.fromEntries(bands.data.map((r) => [r.slug, r.id]));
  const events = await db
    .from("events")
    .insert(
      [
        {
          venue_id: v["casa-rockambole"],
          starts_at: hours(30),
          ticket_url: "https://example.com/ingresso-1",
          price_min: 20,
          price_max: 40,
          source: "admin",
          review_status: "approved",
          source_ref: "e1",
        },
        {
          venue_id: v["casa-rockambole"],
          starts_at: hours(78),
          is_free: true,
          source: "admin",
          review_status: "approved",
          source_ref: "e2",
        },
        {
          venue_id: v["casa-rockambole"],
          starts_at: hours(120),
          canceled_at: hours(-1),
          source: "admin",
          review_status: "approved",
          source_ref: "e3",
        },
        {
          venue_id: v["picles"],
          starts_at: hours(54),
          source: "admin",
          review_status: "approved",
          source_ref: "e4",
        },
        {
          venue_id: v["fim-do-mapa"],
          starts_at: hours(100),
          source: "admin",
          review_status: "approved",
          source_ref: "e5",
        },
        {
          venue_id: v["picles"],
          starts_at: hours(-200),
          source: "admin",
          review_status: "approved",
          source_ref: "e6",
        },
        {
          venue_id: v["agenda-bar"],
          starts_at: at(0, "23:59"),
          source: "admin",
          review_status: "approved",
          source_ref: "a-today",
        },
        {
          venue_id: v["agenda-bar"],
          starts_at: at(1, "00:30"),
          source: "admin",
          review_status: "approved",
          source_ref: "a-late",
        },
        {
          venue_id: v["agenda-bar"],
          starts_at: at(5, "20:00"),
          source: "admin",
          review_status: "approved",
          source_ref: "a-later",
        },
      ],
      { defaultToNull: false },
    )
    .select("id, source_ref");
  if (events.error) throw events.error;
  const e = Object.fromEntries(events.data.map((r) => [r.source_ref, r.id]));
  const lineups = await db.from("event_bands").insert([
    { event_id: e.e1, band_id: b.gurgel, position: 0 },
    { event_id: e.e1, band_id: b.schlop, position: 1 },
    { event_id: e.e2, band_id: b.lotico, position: 0 },
    { event_id: e.e3, band_id: b.schlop, position: 0 },
    { event_id: e.e4, band_id: b.schlop, position: 0 },
    { event_id: e.e5, band_id: b.lotico, position: 0 },
    { event_id: e.e6, band_id: b.gurgel, position: 0 },
    { event_id: e["a-today"], band_id: b.lotico, position: 0 },
    { event_id: e["a-late"], band_id: b.gurgel, position: 0 },
    { event_id: e["a-later"], band_id: b.schlop, position: 0 },
  ]);
  if (lineups.error) throw lineups.error;
  console.log("e2e fixtures loaded");
}

if (process.argv[1]?.endsWith("fixtures.ts"))
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
