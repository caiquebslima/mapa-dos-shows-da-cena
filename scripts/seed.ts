// Loads venues (CSV + newsletter map + data/extra-venues.json) and bands (CSV) into Supabase. Safe to re-run: only inserts slugs
// that don't exist yet, so admin edits (names, status, map position, aliases) are never overwritten.
import "./env";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { REGION_LIST } from "../src/lib/regions";
import { mergeVenueSeeds } from "../src/lib/seed/merge";
import { assignSlugs } from "../src/lib/seed/slugs";
import { parseNovaCena, type VenueSeed } from "../src/lib/seed/nova-cena";
import { normalizeName, toSlug } from "../src/lib/text";

const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  {
    auth: { persistSession: false },
  },
);

function uniqueSlugs<T extends { name: string }>(items: T[], report: string[]) {
  const out = assignSlugs(items);
  for (const item of out)
    if (/-\d+$/.test(item.slug) && item.slug !== toSlug(item.name))
      report.push(`slug collision: "${item.name}" -> ${item.slug}`);
  return out;
}

async function main() {
  const report: string[] = [];
  const { bands, venues: csvVenues } = parseNovaCena(
    readFileSync("assets/Nova cena BR - SP.csv", "utf8"),
  );
  const newsletterRaw: { n: number; name: string; region: string | null; alias_of?: string }[] =
    JSON.parse(readFileSync("data/newsletter-venues.json", "utf8"));
  // Entries with alias_of are the same venue spelled differently on the newsletter map: stored as aliases.
  const newsletter: VenueSeed[] = newsletterRaw
    .filter((v) => !v.alias_of)
    .map((v) => ({
      name: normalizeName(v.name),
      region: v.region,
      city: REGION_LIST.find((r) => r.id === v.region)?.city ?? null,
      state: "SP",
      instagram: null,
    }));
  const merged = mergeVenueSeeds(csvVenues, newsletter);
  const added = merged.slice(csvVenues.length).map((v) => v.name);
  // Venues in neither source (outside Greater SP, added by hand): name and region, the city follows.
  const extraRaw: { name: string; region: string }[] = JSON.parse(
    readFileSync("data/extra-venues.json", "utf8"),
  );
  const extra: VenueSeed[] = extraRaw.map((v) => ({
    name: normalizeName(v.name),
    region: v.region,
    city: REGION_LIST.find((r) => r.id === v.region)?.city ?? null,
    state: "SP",
    instagram: null,
  }));
  const venues = mergeVenueSeeds(merged, extra);

  const venueRows = uniqueSlugs(venues, report).map((v) => ({ ...v, status: "approved" }));
  const bandRows = uniqueSlugs(bands, report).map((b) => ({ ...b, status: "approved" }));

  const v = await db
    .from("venues")
    .upsert(venueRows, { onConflict: "slug", ignoreDuplicates: true });
  if (v.error) throw v.error;
  const b = await db.from("bands").upsert(bandRows, { onConflict: "slug", ignoreDuplicates: true });
  if (b.error) throw b.error;

  const slugByName = new Map(venueRows.map((r) => [r.name, r.slug]));
  for (const a of newsletterRaw.filter((x) => x.alias_of)) {
    const slug = slugByName.get(normalizeName(a.alias_of!));
    if (!slug) {
      report.push(`alias target not found: "${a.alias_of}" for "${a.name}"`);
      continue;
    }
    const { data } = await db.from("venues").select("id").eq("slug", slug).single();
    const res = await db
      .from("venue_aliases")
      .upsert({ alias: normalizeName(a.name), venue_id: data!.id }, { onConflict: "alias_key" });
    if (res.error) throw res.error;
  }

  console.log(
    `venues: ${venueRows.length} (${csvVenues.length} from CSV, ${added.length} only on the newsletter map, ${venues.length - merged.length} from extra-venues.json)`,
  );
  console.log(`bands: ${bandRows.length}`);
  if (added.length)
    console.log(`newsletter-only venues (check spelling/region): ${added.join(", ")}`);
  const noRegion = venueRows.filter((r) => !r.region).map((r) => r.name);
  if (noRegion.length)
    console.log(`venues without a region/city (fix in admin): ${noRegion.join(", ")}`);
  report.forEach((line) => console.log(line));
  console.log("all venues start without a map position: place them in /admin");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
