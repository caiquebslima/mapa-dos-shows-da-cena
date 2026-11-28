// Places venues on the map from data/venue-locations.json (address, neighborhood, geocoded lat/lng):
// stores the address, neighborhood and coordinates and sets map_x/map_y with the map's own projection, nudging dots that would
// overlap just far enough apart to tap one at full zoom. Re-run after editing the file.
//   npx tsx scripts/place-venues.ts
import "./env";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { MAP_WIDTH_PX, PX_PER_UNIT, VIEWBOX } from "../src/components/map/cities";
import { MAX_ZOOM } from "../src/components/map/zoom";
import { latLngToMap } from "../src/lib/geo";

const MAP_HEIGHT_PX = VIEWBOX.h * PX_PER_UNIT;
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
const places: Record<string, { address: string; neighborhood?: string; lat: number; lng: number }> =
  JSON.parse(readFileSync("data/venue-locations.json", "utf8"));

type Dot = { x: number; y: number };

/** Pushes dots apart until every pair is at least MIN_GAP_PX apart on screen, moving each as little as
 * possible. Fixed dots (already placed venues not in this file) push but don't move. */
function spread(moving: Dot[], fixed: Dot[]) {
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
  const { data: others } = await db
    .from("venues")
    .select("slug, map_x, map_y")
    .not("map_x", "is", null)
    .not("slug", "in", `(${slugs.join(",")})`);
  const fixed = (others ?? []).map((o) => ({ x: Number(o.map_x), y: Number(o.map_y) }));
  const dots = slugs.map((slug) => latLngToMap(places[slug].lat, places[slug].lng));
  const exact = dots.map((d) => ({ ...d }));
  spread(dots, fixed);

  for (const [i, slug] of slugs.entries()) {
    const p = places[slug];
    const { x, y } = dots[i];
    const shift = Math.hypot(
      ((x - exact[i].x) / 100) * MAP_WIDTH_PX,
      ((y - exact[i].y) / 100) * MAP_HEIGHT_PX,
    );
    const { error, count } = await db
      .from("venues")
      .update(
        {
          address: p.address,
          ...(p.neighborhood ? { neighborhood: p.neighborhood } : {}),
          lat: p.lat,
          lng: p.lng,
          map_x: x,
          map_y: y,
        },
        { count: "exact" },
      )
      .eq("slug", slug);
    console.log(
      error
        ? `✗ ${slug}: ${error.message}`
        : count
          ? `${slug}: ${x}%, ${y}%${shift > 1 ? ` (nudged ${Math.round(shift)}px)` : ""}`
          : `? ${slug}: venue not found`,
    );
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
