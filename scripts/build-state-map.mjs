// Builds the illustrated map of a state from its IBGE municipalities shapefile.
//   node scripts/build-state-map.mjs path/to/SP_Municipios_2025.shp sp
//   node scripts/build-state-map.mjs path/to/RJ_Municipios_2025.shp rj --capital-only
// --capital-only draws the capital alone, plus the state's `alsoDraw` cities (states with no shows
// outside them yet).
// Writes, for state <uf>:
//   src/components/map/states/<uf>/map-meta.json       size, projection, capital, tile grid (client-safe)
//   src/components/map/states/<uf>/state-geometry.json borders and cities (large; server only)
//   src/components/map/states/<uf>/state-outline.json  the map's outer border (browser, on demand)
//   public/map/tiles/<uf>/<col>-<row>.json             borders and names far from the capital
//
// How: read the polygons (lat/lng, SIRGAS 2000) and project them to map units at the scale the
// Greater SP map used (377 units per degree of latitude). Borders shared by two cities become one
// "arc", drawn once, so neighbors never show doubled lines. Each arc is simplified (Douglas–Peucker)
// with a tolerance that grows with distance from the capital (detail near the venues, coarse in the
// interior); detailed arcs are also smoothed once (Chaikin). Arc ends never move, so borders stay
// connected.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const [shpPath, uf] = process.argv.slice(2);
const capitalOnly = process.argv.includes("--capital-only");
// The capital (IBGE name), the latitude the projection is true at, and (--capital-only) other cities
// to draw with the capital, per state.
const STATES = {
  sp: { capital: "São Paulo", lat0: -23.55, alsoDraw: [] },
  rj: { capital: "Rio de Janeiro", lat0: -22.9, alsoDraw: ["Niterói"] },
  pr: { capital: "Curitiba", lat0: -25.43, alsoDraw: [] },
};
if (!shpPath || !STATES[uf])
  throw new Error(
    "usage: node scripts/build-state-map.mjs path/to/file.shp sp|rj|pr [--capital-only]",
  );
const dbfPath = shpPath.replace(/\.shp$/i, ".dbf");

// ── Read the shapefile (polygons) and its attribute table ──────────────────────────────────────
function readPolygons(buf) {
  const shapes = [];
  let o = 100;
  while (o < buf.length) {
    const len = buf.readInt32BE(o + 4) * 2;
    const c = o + 8;
    const type = buf.readInt32LE(c);
    if (type === 5) {
      const numParts = buf.readInt32LE(c + 36);
      const numPoints = buf.readInt32LE(c + 40);
      const parts = [];
      for (let i = 0; i < numParts; i++) parts.push(buf.readInt32LE(c + 44 + i * 4));
      const pts = c + 44 + numParts * 4;
      const rings = parts.map((start, i) => {
        const end = i + 1 < numParts ? parts[i + 1] : numPoints;
        const ring = [];
        for (let p = start; p < end; p++)
          ring.push([buf.readDoubleLE(pts + p * 16), buf.readDoubleLE(pts + p * 16 + 8)]);
        return ring;
      });
      shapes.push(rings);
    } else shapes.push([]);
    o = c + len;
  }
  return shapes;
}

function readDbf(buf) {
  const n = buf.readUInt32LE(4);
  const headerLen = buf.readUInt16LE(8);
  const recordLen = buf.readUInt16LE(10);
  const fields = [];
  for (let o = 32; buf[o] !== 0x0d; o += 32)
    fields.push({ name: buf.toString("latin1", o, o + 11).replace(/\0.*$/, ""), len: buf[o + 16] });
  const rows = [];
  for (let i = 0; i < n; i++) {
    let o = headerLen + i * recordLen + 1;
    const row = {};
    for (const f of fields) {
      row[f.name] = buf.toString("utf8", o, o + f.len).trim(); // .cpg says UTF-8
      o += f.len;
    }
    rows.push(row);
  }
  return rows;
}

let shapes = readPolygons(fs.readFileSync(shpPath));
let rows = readDbf(fs.readFileSync(dbfPath));
if (shapes.length !== rows.length) throw new Error("shp/dbf record counts differ");
if (capitalOnly) {
  const names = [STATES[uf].capital, ...STATES[uf].alsoDraw];
  const keep = names.map((n) => rows.findIndex((r) => r.NM_MUN === n));
  if (keep.includes(-1)) throw new Error(`not in the shapefile: ${names[keep.indexOf(-1)]}`);
  [shapes, rows] = [keep.map((i) => shapes[i]), keep.map((i) => rows[i])];
}

// ── Projection: equirectangular around the capital's latitude ──────────────────────────────────
const UNITS_PER_DEG = 377; // same scale as the previous Greater SP map
const LAT0 = STATES[uf].lat0;
const KX = UNITS_PER_DEG * Math.cos((LAT0 * Math.PI) / 180);
const KY = -UNITS_PER_DEG;
let [minLng, minLat, maxLng, maxLat] = [Infinity, Infinity, -Infinity, -Infinity];
for (const rings of shapes)
  for (const ring of rings)
    for (const [lng, lat] of ring) {
      minLng = Math.min(minLng, lng);
      maxLng = Math.max(maxLng, lng);
      minLat = Math.min(minLat, lat);
      maxLat = Math.max(maxLat, lat);
    }
const PAD = 10;
const affine = { a: KX, b: 0, c: -KX * minLng + PAD, d: 0, e: KY, f: -KY * maxLat + PAD };
const project = ([lng, lat]) => [affine.a * lng + affine.c, affine.e * lat + affine.f];
const width = Math.ceil(KX * (maxLng - minLng) + 2 * PAD);
const height = Math.ceil(-KY * (maxLat - minLat) + 2 * PAD);

// Quantize to 0.1 map unit (~30 m), so shared borders match exactly, and drop repeated points.
const Q = 10;
const key = ([x, y]) => `${x},${y}`;
const cityRings = shapes.map((rings) =>
  rings.map((ring) => {
    const out = [];
    for (const p of ring) {
      const [x, y] = project(p).map((v) => Math.round(v * Q));
      const last = out[out.length - 1];
      if (!last || last[0] !== x || last[1] !== y) out.push([x, y]);
    }
    if (out.length > 1 && key(out[0]) === key(out[out.length - 1])) out.pop(); // open ring
    return out;
  }),
);

// ── Topology: cut rings where the set of cities owning an edge changes ──────────────────────────
const edgeKey = (a, b) => (key(a) < key(b) ? `${key(a)}|${key(b)}` : `${key(b)}|${key(a)}`);
const owners = new Map();
cityRings.forEach((rings, city) =>
  rings.forEach((ring) =>
    ring.forEach((p, i) => {
      const k = edgeKey(p, ring[(i + 1) % ring.length]);
      const set = owners.get(k) ?? new Set();
      set.add(city);
      owners.set(k, set);
    }),
  ),
);
const ownerId = (a, b) => [...owners.get(edgeKey(a, b))].sort((x, y) => x - y).join(",");

const arcs = new Map(); // canonical key -> { pts, cities }
function addArc(pts) {
  // Canonical orientation, so the same border from both sides dedupes.
  const fwd = pts.map(key).join(" ");
  const rev = [...pts].reverse().map(key).join(" ");
  const k = fwd < rev ? fwd : rev;
  if (!arcs.has(k)) {
    const cities = ownerId(pts[0], pts[1]).split(",").map(Number);
    arcs.set(k, { pts: fwd < rev ? pts : [...pts].reverse(), cities });
  }
}
for (const rings of cityRings)
  for (const ring of rings) {
    const n = ring.length;
    if (n < 3) continue;
    const id = (i) => ownerId(ring[i % n], ring[(i + 1) % n]);
    const cuts = [];
    for (let i = 0; i < n; i++) if (id(i) !== id(i - 1 + n)) cuts.push(i);
    if (cuts.length === 0) {
      // One owner set all around (an island, or a city enclosed by a single neighbor): rotate the
      // ring to its smallest point so both sides produce the same closed arc.
      let m = 0;
      for (let i = 1; i < n; i++) if (key(ring[i]) < key(ring[m])) m = i;
      const rot = [...ring.slice(m), ...ring.slice(0, m), ring[m]];
      addArc(rot);
      continue;
    }
    for (let c = 0; c < cuts.length; c++) {
      const from = cuts[c];
      const to = c + 1 < cuts.length ? cuts[c + 1] : cuts[0] + n;
      const pts = [];
      for (let i = from; i <= to; i++) pts.push(ring[i % n]);
      addArc(pts);
    }
  }

// ── Simplify and smooth each arc (ends fixed) ───────────────────────────────────────────────────
const capitalIndex = rows.findIndex((r) => r.NM_MUN === STATES[uf].capital);
function ringCentroid(ring) {
  let [a, cx, cy] = [0, 0, 0];
  for (let i = 0; i < ring.length; i++) {
    const [x0, y0] = ring[i];
    const [x1, y1] = ring[(i + 1) % ring.length];
    const f = x0 * y1 - x1 * y0;
    a += f;
    cx += (x0 + x1) * f;
    cy += (y0 + y1) * f;
  }
  return a === 0 ? ring[0] : [cx / (3 * a), cy / (3 * a)];
}
const largestRing = (rings) =>
  rings.reduce((best, r) => (r.length > best.length ? r : best), rings[0]);
const [capX, capY] = ringCentroid(largestRing(cityRings[capitalIndex])).map((v) => v / Q);

/** Tolerance in map units: 0.35 around Greater SP (~80 units from the capital's center), growing to
 * 5 in the far interior, which is mostly seen zoomed out. */
function tolerance([x, y]) {
  const d = Math.hypot(x / Q - capX, y / Q - capY);
  const t = Math.min(1, Math.max(0, (d - 80) / 600));
  return 0.35 + t * (5 - 0.35);
}

function douglasPeucker(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [s, e] = stack.pop();
    const [ax, ay] = pts[s];
    const [bx, by] = pts[e];
    const len = Math.hypot(bx - ax, by - ay);
    let [maxD, idx] = [0, -1];
    for (let i = s + 1; i < e; i++) {
      const [px, py] = pts[i];
      const dist =
        len === 0
          ? Math.hypot(px - ax, py - ay)
          : Math.abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / len;
      if (dist > maxD) [maxD, idx] = [dist, i];
    }
    if (maxD > tol && idx > 0) {
      keep[idx] = 1;
      stack.push([s, idx], [idx, e]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

/** One Chaikin pass: rounder corners, ends unchanged. */
function chaikin(pts) {
  if (pts.length < 3) return pts;
  const out = [pts[0]];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    if (i > 0) out.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]]);
    if (i < pts.length - 2) out.push([0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]]);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

const round1 = (v) => Math.round(v * 10) / 10;
const outArcs = [];
for (const { pts, cities } of arcs.values()) {
  const units = pts.map(([x, y]) => [x / Q, y / Q]);
  const tol = tolerance(pts[Math.floor(pts.length / 2)]);
  // Smoothing doubles the points; only the detailed borders near the capital need it.
  const simple = tol < 1.5 ? chaikin(douglasPeucker(units, tol)) : douglasPeucker(units, tol);
  // Flat list [x0, y0, x1, y1, ...] rounded to 0.1 unit; c = the cities on each side (1 or 2).
  outArcs.push({ p: simple.flatMap(([x, y]) => [round1(x), round1(y)]), c: cities });
}

// ── Cities: name, code and a label point inside (pole of inaccessibility, coarse grid search) ──
function pointInRing([x, y], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function distToRing([x, y], ring) {
  let best = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const [ax, ay] = ring[i];
    const [bx, by] = ring[(i + 1) % ring.length];
    const [dx, dy] = [bx - ax, by - ay];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return best;
}
function labelPoint(ring) {
  const c = ringCentroid(ring);
  let best = pointInRing(c, ring) ? { p: c, d: distToRing(c, ring) } : { p: ring[0], d: -1 };
  const xs = ring.map((p) => p[0]);
  const ys = ring.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const N = 14;
  for (let i = 1; i < N; i++)
    for (let j = 1; j < N; j++) {
      const p = [x0 + ((x1 - x0) * i) / N, y0 + ((y1 - y0) * j) / N];
      if (!pointInRing(p, ring)) continue;
      const d = distToRing(p, ring);
      // Prefer the centroid unless a grid point is clearly roomier.
      if (d > best.d * 1.25) best = { p, d };
    }
  return best.p;
}

const cities = rows.map((r, i) => {
  const ring = largestRing(cityRings[i]);
  const [lx, ly] = labelPoint(ring).map((v) => round1(v / Q));
  return { id: Number(r.CD_MUN), name: r.NM_MUN, cx: lx, cy: ly };
});

// ── Core (inline) vs tiles (loaded on demand) ────────────────────────────────────────────────────
// The core is Greater SP: its borders and names are rendered into the page. Everything else goes into
// a grid of tiles in public/map/tiles, fetched by the browser when that part of the map comes near the
// screen. Tiles hold every non-core border; the page skips the ones it already draws (active cities).
const CORE = { x0: capX - 220, x1: capX + 340, y0: capY - 150, y1: capY + 200 };
const inCore = (x, y) => x >= CORE.x0 && x <= CORE.x1 && y >= CORE.y0 && y <= CORE.y1;
const COLS = 6;
const ROWS = 4;
const tileW = width / COLS;
const tileH = height / ROWS;
const tileOf = (x, y) =>
  `${Math.min(COLS - 1, Math.floor(x / tileW))}-${Math.min(ROWS - 1, Math.floor(y / tileH))}`;

const f1 = (n) => String(Math.round(n * 10) / 10);
function toPath(p) {
  let d = `M${f1(p[0])} ${f1(p[1])}l`;
  for (let i = 2; i < p.length; i += 2) d += `${f1(p[i] - p[i - 2])} ${f1(p[i + 1] - p[i - 1])} `;
  return d.trimEnd();
}

const tiles = new Map();
const tile = (key) => {
  if (!tiles.has(key)) tiles.set(key, { arcs: [], labels: [] });
  return tiles.get(key);
};
outArcs.forEach((arc, i) => {
  const core = arc.p.some((v, j) => j % 2 === 0 && inCore(v, arc.p[j + 1]));
  arc.k = core ? 1 : 0;
  if (core) return;
  const m = Math.floor(arc.p.length / 4) * 2; // a middle point
  tile(tileOf(arc.p[m], arc.p[m + 1])).arcs.push([i, toPath(arc.p)]);
});
for (const c of cities) {
  c.k = inCore(c.cx, c.cy) ? 1 : 0;
  if (!c.k) tile(tileOf(c.cx, c.cy)).labels.push([c.id, c.name, c.cx, c.cy]);
}

// ── Write ───────────────────────────────────────────────────────────────────────────────────────
const outDir = `src/components/map/states/${uf}`;
const tileDir = `public/map/tiles/${uf}`;
fs.mkdirSync(outDir, { recursive: true });
fs.rmSync(tileDir, { recursive: true, force: true });
fs.mkdirSync(tileDir, { recursive: true });
let tileBytes = 0;
const tileList = [];
for (const [key, t] of tiles) {
  const body = JSON.stringify(t);
  tileBytes += body.length;
  fs.writeFileSync(path.join(tileDir, `${key}.json`), body);
  const [c, r] = key.split("-").map(Number);
  tileList.push({ key, x: c * tileW, y: r * tileH, w: tileW, h: tileH });
}
const capital = cities[capitalIndex];
const geometry = JSON.stringify({ cities, arcs: outArcs });
const meta = {
  width,
  height,
  projection: { affine, warp: [], offset: { x: 0, y: 0 } },
  capital: { id: capital.id, name: capital.name, cx: capital.cx, cy: capital.cy },
  // Busts the browser cache of the tiles whenever the geometry changes.
  tilesVersion: crypto.createHash("sha1").update(geometry).digest("hex").slice(0, 8),
  tiles: tileList.map((t) => ({
    ...t,
    x: round1(t.x),
    y: round1(t.y),
    w: round1(t.w),
    h: round1(t.h),
  })),
};
fs.writeFileSync(path.join(outDir, "map-meta.json"), JSON.stringify(meta, null, 1) + "\n");
fs.writeFileSync(path.join(outDir, "state-geometry.json"), geometry + "\n");
// The map's outer border alone (arcs with a city on one side only), for "Perto de mim" (outline.ts).
fs.writeFileSync(
  path.join(outDir, "state-outline.json"),
  JSON.stringify(outArcs.filter((a) => a.c.length === 1).map((a) => a.p)) + "\n",
);
const points = outArcs.reduce((n, a) => n + a.p.length / 2, 0);
const core = outArcs.filter((a) => a.k).length;
console.error(
  `${cities.length} cities, ${outArcs.length} borders (${core} inline), ${points} points; ` +
    `${tiles.size} tiles, ${Math.round(tileBytes / 1024)} KB; map ${width}×${height} units`,
);
