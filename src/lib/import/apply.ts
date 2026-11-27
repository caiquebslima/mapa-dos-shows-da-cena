import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/db/types";
import { assignSlugs } from "@/lib/seed/slugs";
import { searchKey } from "@/lib/text";
import type { ImportRow } from "./events-csv";

type Db = SupabaseClient<Database>;

export type ImportReport = {
  created: number;
  updated: number;
  newBands: string[];
  unknownVenues: { line: number; name: string; suggestions: string[] }[];
  applied: boolean;
};

function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(
        d[i - 1][j] + 1,
        d[i][j - 1] + 1,
        d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
  return d[a.length][b.length];
}

/** Imports shows (service-role client). Dry run unless apply; any unknown venue aborts without writing. */
export async function importEvents(
  db: Db,
  rows: ImportRow[],
  { apply }: { apply: boolean },
): Promise<ImportReport> {
  const report: ImportReport = {
    created: 0,
    updated: 0,
    newBands: [],
    unknownVenues: [],
    applied: false,
  };
  const { data: allVenues } = await db.from("venues").select("name").neq("status", "rejected");

  const venueIds = new Map<string, string>();
  for (const r of rows) {
    const { data: id } = await db.rpc("venue_id_by_name", { n: r.casa });
    if (id) venueIds.set(r.casa, id);
    else {
      const key = searchKey(r.casa);
      const suggestions = (allVenues ?? [])
        .map((v) => ({ name: v.name, d: distance(key, searchKey(v.name)) }))
        .filter((v) => v.d <= Math.max(3, Math.floor(key.length / 3)))
        .sort((a, b) => a.d - b.d)
        .slice(0, 3)
        .map((v) => v.name);
      report.unknownVenues.push({ line: r.line, name: r.casa, suggestions });
    }
  }

  const bandIds = new Map<string, string>();
  for (const name of new Set(rows.flatMap((r) => r.bands))) {
    const { data: id } = await db.rpc("band_id_by_name", { n: name });
    if (id) bandIds.set(searchKey(name), id);
    else if (!report.newBands.some((b) => searchKey(b) === searchKey(name)))
      report.newBands.push(name);
  }

  const refs = rows.map((r) => r.source_ref);
  const { data: existing } = await db
    .from("events")
    .select("source_ref")
    .eq("source", "admin")
    .in("source_ref", refs);
  const known = new Set((existing ?? []).map((e) => e.source_ref));
  for (const r of rows) {
    if (known.has(r.source_ref)) report.updated++;
    else report.created++;
  }

  if (!apply || report.unknownVenues.length > 0) return report;

  if (report.newBands.length) {
    const { data: taken } = await db.from("bands").select("slug");
    const used = new Set((taken ?? []).map((t) => t.slug));
    const slugged = assignSlugs([
      ...(taken ?? []).map((t) => ({ name: t.slug, existing: true })),
      ...report.newBands.map((name) => ({ name, existing: false })),
    ]).filter((b) => !b.existing && !used.has(b.slug));
    const { data: inserted, error } = await db
      .from("bands")
      .insert(slugged.map((b) => ({ name: b.name, slug: b.slug, status: "approved" })))
      .select("id, name");
    if (error) throw error;
    for (const b of inserted) bandIds.set(searchKey(b.name), b.id);
  }

  for (const r of rows) {
    const { data: ev, error } = await db
      .from("events")
      .upsert(
        {
          venue_id: venueIds.get(r.casa)!,
          starts_at: r.starts_at,
          ticket_url: r.ticket_url,
          price_min: r.price_min,
          price_max: r.price_max,
          is_free: r.is_free,
          canceled_at: r.canceled ? new Date().toISOString() : null,
          review_status: "approved",
          source: "admin",
          source_ref: r.source_ref,
          raw: r as unknown as Json,
        },
        { onConflict: "source,source_ref" },
      )
      .select("id")
      .single();
    if (error) throw error;
    await db.from("event_bands").delete().eq("event_id", ev.id);
    const ids = [...new Set(r.bands.map((b) => bandIds.get(searchKey(b))!))];
    const lineup = await db
      .from("event_bands")
      .insert(ids.map((band_id, position) => ({ event_id: ev.id, band_id, position })));
    if (lineup.error) throw lineup.error;
  }
  report.applied = true;
  return report;
}
