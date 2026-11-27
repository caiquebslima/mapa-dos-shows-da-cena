import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/db/types";
import { searchKey, toSlug } from "@/lib/text";
import type { ImportRow } from "./events-csv";

type Db = SupabaseClient<Database>;

export type ImportReport = {
  created: number;
  updated: number;
  newBands: string[];
  unknownVenues: { line: number; name: string; suggestions: string[] }[];
  /** Upcoming shows imported earlier for the same venues and days that this file no longer has. */
  missingFromFile: { venue: string; starts_at: string }[];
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

/** Stable id of a spreadsheet show: the resolved venue (so aliases match) + day + time. */
const sourceRef = (venueId: string, r: ImportRow) =>
  "planilha:" + createHash("sha1").update(`${venueId}|${r.date}|${r.time}`).digest("hex");

/** Imports shows with a service-role client. Dry run unless `apply`; any unknown venue aborts without writing.
 * Each row is written atomically with its lineup (import_event); re-imports keep the show's review status. */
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
    missingFromFile: [],
    applied: false,
  };
  const { data: allVenues } = await db.from("venues").select("id, name").neq("status", "rejected");

  const venueIds = new Map<string, string>();
  for (const r of rows) {
    if (venueIds.has(r.casa)) continue;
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

  const importable = rows.filter((r) => venueIds.has(r.casa));
  const refs = importable.map((r) => sourceRef(venueIds.get(r.casa)!, r));
  const { data: existing } = refs.length
    ? await db.from("events").select("source_ref").eq("source", "admin").in("source_ref", refs)
    : { data: [] };
  const known = new Set((existing ?? []).map((e) => e.source_ref));
  for (const ref of refs) {
    if (known.has(ref)) report.updated++;
    else report.created++;
  }

  // Earlier imports for the same venues and days that this file no longer lists (e.g. a corrected time).
  if (importable.length) {
    const days = importable.map((r) => r.date).sort();
    const { data: earlier } = await db
      .from("events")
      .select("starts_at, source_ref, venues(name)")
      .eq("source", "admin")
      .like("source_ref", "planilha:%")
      .in("venue_id", [...new Set(importable.map((r) => venueIds.get(r.casa)!))])
      .gte("starts_at", `${days[0]}T00:00:00-03:00`)
      .lte("starts_at", `${days[days.length - 1]}T23:59:59-03:00`)
      .gte("starts_at", new Date().toISOString())
      .is("canceled_at", null);
    const inFile = new Set(refs);
    report.missingFromFile = (earlier ?? [])
      .filter((e) => !inFile.has(e.source_ref ?? ""))
      .map((e) => ({ venue: e.venues?.name ?? "?", starts_at: e.starts_at }));
  }

  if (!apply || report.unknownVenues.length > 0) return report;

  if (report.newBands.length) {
    const { data: taken } = await db.from("bands").select("slug");
    const used = new Set((taken ?? []).map((t) => t.slug));
    const rowsToInsert = report.newBands.map((name) => {
      const base = toSlug(name) || "sem-nome";
      let slug = base;
      for (let n = 2; used.has(slug); n++) slug = `${base}-${n}`;
      used.add(slug);
      return { name, slug, status: "approved" };
    });
    const { data: inserted, error } = await db
      .from("bands")
      .insert(rowsToInsert)
      .select("id, name");
    if (error) throw error;
    for (const b of inserted) bandIds.set(searchKey(b.name), b.id);
  }

  for (const r of importable) {
    const venueId = venueIds.get(r.casa)!;
    const { error } = await db.rpc("import_event", {
      p_venue_id: venueId,
      p_starts_at: r.starts_at,
      p_ticket_url: r.ticket_url as string, // nulls are fine in SQL; the generated type says string
      p_price_min: r.price_min as number,
      p_price_max: r.price_max as number,
      p_is_free: r.is_free,
      p_canceled: r.canceled,
      p_source_ref: sourceRef(venueId, r),
      p_raw: r as unknown as Json,
      p_band_ids: [...new Set(r.bands.map((b) => bandIds.get(searchKey(b))!))],
    });
    if (error) throw new Error(`linha ${r.line}: ${error.message}`);
  }
  report.applied = true;
  return report;
}
