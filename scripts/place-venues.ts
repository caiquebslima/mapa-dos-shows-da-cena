// Places venues on the map from data/venue-locations.json (address, neighborhood, geocoded lat/lng):
// stores the address, neighborhood and coordinates and sets map_x/map_y with the map's own projection, nudging dots that would
// overlap just far enough apart to tap one at full zoom. Re-run after editing the file.
// An entry with "name" and "region" (an id from src/lib/regions.ts) whose slug isn't in the database
// yet creates that venue, approved: that's how new venues with known coordinates are added.
//   npx tsx scripts/place-venues.ts
import "./env";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { MAPS, PX_PER_UNIT, type StateMap } from "../src/components/map/cities";
import { ufOfState } from "../src/lib/states";
import { MAX_ZOOM } from "../src/components/map/zoom";
import { latLngToMap } from "../src/lib/geo";
import { REGION_LIST } from "../src/lib/regions";

// Dots stay where they are unless they'd be closer than a fingertip at full zoom (32 screen px). Spacing
// them for the base zoom pushed close venues far apart (Vila Madalena ones landed in Butantã).
const MIN_GAP_PX = 32 / MAX_ZOOM;

const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  {
    auth: { persistSession: false },
  },
);
type Place = {
  address: string;
  neighborhood?: string;
  lat: number;
  lng: number;
  /** For venues not in the database yet: created with this name, in this region (city, state). */
  name?: string;
  region?: string;
};
const places: Record<string, Place> = JSON.parse(readFileSync("data/venue-locations.json", "utf8"));

type Dot = { x: number; y: number };

/** Pushes dots apart until every pair is at least MIN_GAP_PX apart on screen, moving each as little as
 * possible. Fixed dots (already placed venues not in this file) push but don't move. */
function spread(moving: Dot[], fixed: Dot[], map: StateMap) {
  const [MAP_WIDTH_PX, MAP_HEIGHT_PX] = [map.widthPx, map.viewbox.h * PX_PER_UNIT];
  const toPx = (p: Dot) => [(p.x / 100) * MAP_WIDTH_PX, (p.y / 100) * MAP_HEIGHT_PX];
  for (let iter = 0; iter < 300; iter++) {
    let moved = false;
    for (const a of moving)
      for (const b of [...moving, ...fixed]) {
        if (a === b) continue;
        const [ax, ay] = toPx(a);
        const [bx, by] = toPx(b);
        let [dx, dy] = [ax - bx, ay - by];
        let dist = Math.hypot(dx, dy);
        if (dist >= MIN_GAP_PX) continue;
        if (dist < 0.01) [dx, dy, dist] = [Math.cos(iter), Math.sin(iter), 1];
        const share = moving.includes(b) ? 2 : 1; // two movable dots split the distance
        const push = (MIN_GAP_PX - dist) / share + 0.5;
        a.x += ((dx / dist) * push * 100) / MAP_WIDTH_PX;
        a.y += ((dy / dist) * push * 100) / MAP_HEIGHT_PX;
        moved = true;
      }
    if (!moved) break;
  }
  for (const p of moving) [p.x, p.y] = [Math.round(p.x * 100) / 100, Math.round(p.y * 100) / 100];
}

async function main() {
  const slugs = Object.keys(places);
  // Each state has its own map, so venues are placed (and spread) per state.
  const [{ data: inFile }, { data: others }] = await Promise.all([
    db.from("venues").select("slug, state").in("slug", slugs),
    db
      .from("venues")
      .select("slug, state, map_x, map_y")
      .not("map_x", "is", null)
      .not("slug", "in", `(${slugs.join(",")})`),
  ]);
  const stateOf = new Map((inFile ?? []).map((v) => [v.slug, v.state]));
  for (const slug of slugs.filter((s) => !stateOf.has(s))) {
    const p = places[slug];
    const region = REGION_LIST.find((r) => r.id === p.region);
    if (!p.name || !region) {
      console.log(`? ${slug}: venue not found (add "name" and "region" to create it)`);
      continue;
    }
    const { error } = await db.from("venues").insert({
      slug,
      name: p.name,
      region: region.id,
      city: region.city,
      state: region.state,
      status: "approved",
    });
    if (error) console.log(`✗ ${slug}: ${error.message}`);
    else {
      console.log(`+ ${slug}: created (${region.label})`);
      stateOf.set(slug, region.state);
    }
  }

  for (const state of new Set(stateOf.values())) {
    const map = MAPS[ufOfState(state)];
    const group = slugs.filter((s) => stateOf.get(s) === state);
    const fixed = (others ?? [])
      .filter((o) => o.state === state)
      .map((o) => ({ x: Number(o.map_x), y: Number(o.map_y) }));
    const dots = group.map((slug) => latLngToMap(places[slug].lat, places[slug].lng, map));
    const exact = dots.map((d) => ({ ...d }));
    spread(dots, fixed, map);

    for (const [i, slug] of group.entries()) {
      const p = places[slug];
      const { x, y } = dots[i];
      const shift = Math.hypot(
        ((x - exact[i].x) / 100) * map.widthPx,
        ((y - exact[i].y) / 100) * map.viewbox.h * PX_PER_UNIT,
      );
      const { error } = await db
        .from("venues")
        .update({
          address: p.address,
          ...(p.neighborhood ? { neighborhood: p.neighborhood } : {}),
          lat: p.lat,
          lng: p.lng,
          map_x: x,
          map_y: y,
        })
        .eq("slug", slug);
      console.log(
        error
          ? `✗ ${slug}: ${error.message}`
          : `${slug} (${map.uf}): ${x}%, ${y}%${shift > 1 ? ` (nudged ${Math.round(shift)}px)` : ""}`,
      );
    }
  }
}

main().then(async () => {
  // Cached pages keep old positions until revalidated (same as the event import).
  if (!process.env.REVALIDATE_URL) return;
  const res = await fetch(process.env.REVALIDATE_URL, {
    method: "POST",
    headers: { "x-revalidate-secret": process.env.REVALIDATE_SECRET ?? "" },
  }).catch(() => null);
  console.log(
    res?.ok
      ? "Site atualizado."
      : "Não deu para atualizar o site agora: reinicie o servidor ou aguarde a meia-noite.",
  );
});
