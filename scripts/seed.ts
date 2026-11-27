// Loads venues (CSV + newsletter map) and bands (CSV) into Supabase. Safe to re-run: upserts by slug and
// never touches fields set later by the admin (map position, status of rejected rows, aliases).
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { REGION_LIST } from "../src/lib/regions";
import { mergeVenueSeeds } from "../src/lib/seed/merge";
import { parseNovaCena, type VenueSeed } from "../src/lib/seed/nova-cena";
import { normalizeName, toSlug } from "../src/lib/text";

try {
  process.loadEnvFile(".env.local");
} catch {
  // No .env.local: rely on the environment (CI, prod run).
}

const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  {
    auth: { persistSession: false },
  },
);

function uniqueSlugs<T extends { name: string }>(items: T[], report: string[]) {
  const used = new Map<string, number>();
  return items.map((item) => {
    const base = toSlug(item.name) || "sem-nome";
    const n = (used.get(base) ?? 0) + 1;
    used.set(base, n);
    if (n > 1) report.push(`slug collision: "${item.name}" -> ${base}-${n}`);
    return { ...item, slug: n > 1 ? `${base}-${n}` : base };
  });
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
  const venues = mergeVenueSeeds(csvVenues, newsletter);
  const added = venues.slice(csvVenues.length).map((v) => v.name);

  const venueRows = uniqueSlugs(venues, report).map((v) => ({ ...v, status: "approved" }));
  const bandRows = uniqueSlugs(bands, report).map((b) => ({ ...b, status: "approved" }));

  const v = await db.from("venues").upsert(venueRows, { onConflict: "slug" });
  if (v.error) throw v.error;
  const b = await db.from("bands").upsert(bandRows, { onConflict: "slug" });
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
    `venues: ${venueRows.length} (${csvVenues.length} from CSV, ${added.length} only on the newsletter map)`,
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
