// Builds src/components/map/cities.json from the raw trace (cities.raw.json):
//  1. fits lat/lng -> drawing coordinates (affine, least squares) from city centers in data/geo-control.json;
//  2. enlarges the capital with a smooth radial "magnifier" (monotonic, so shapes and shared borders stay intact);
//  3. picks a label point inside each city (the point farthest from its border).
// The projection is saved in the JSON so src/lib/geo.ts can place venues from their coordinates.
//   node scripts/warp-map.mjs
import fs from "node:fs";

const raw = JSON.parse(fs.readFileSync("src/components/map/cities.raw.json", "utf8"));
const control = JSON.parse(fs.readFileSync("data/geo-control.json", "utf8"));

// 1) affine fit: x = a*lng + b*lat + c, y = d*lng + e*lat + f
function solve3(M, v) {
  // Gaussian elimination with partial pivoting on the 3x3 normal equations.
  const m = M.map((r, i) => [...r, v[i]]);
  for (let i = 0; i < 3; i++) {
    let p = i;
    for (let k = i + 1; k < 3; k++) if (Math.abs(m[k][i]) > Math.abs(m[p][i])) p = k;
    [m[i], m[p]] = [m[p], m[i]];
    for (let k = i + 1; k < 3; k++) {
      const f = m[k][i] / m[i][i];
      for (let j = i; j < 4; j++) m[k][j] -= f * m[i][j];
    }
  }
  const x = [0, 0, 0];
  for (let i = 2; i >= 0; i--)
    x[i] =
      (m[i][3] -
        m[i][i + 1 <= 2 ? i + 1 : 0] * (i + 1 <= 2 ? x[i + 1] : 0) -
        (i + 2 <= 2 ? m[i][i + 2] * x[i + 2] : 0)) /
      m[i][i];
  return x;
}
const pts = Object.entries(control).map(([id, c]) => ({
  ...c,
  city: raw.cities.find((x) => x.n === Number(id)),
}));
const AtA = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ],
  Atx = [0, 0, 0],
  Aty = [0, 0, 0];
for (const p of pts) {
  const row = [p.lng, p.lat, 1];
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) AtA[i][j] += row[i] * row[j];
    Atx[i] += row[i] * p.city.cx;
    Aty[i] += row[i] * p.city.cy;
  }
}
const [a, b, c] = solve3(AtA, Atx),
  [d, e, f] = solve3(AtA, Aty);
const affine = { a, b, c, d, e, f };
const res = pts.map((p) =>
  Math.hypot(a * p.lng + b * p.lat + c - p.city.cx, d * p.lng + e * p.lat + f - p.city.cy),
);
console.error("affine fit residuals (map units):", res.map((r) => r.toFixed(1)).join(" "));

// 2) magnifiers, applied in order: one on the capital, a stronger one on the venue hub
//    (Pinheiros / Vila Madalena / Barra Funda). Each is r' = r * (1 + (k-1) * exp(-(r/R)^2)):
//    monotonic for k <= ~3.2, so each is a bijection and shapes/shared borders stay intact.
const capital = raw.cities.find((x) => x.n === 27);
const magnifyWith = (m) => (x, y) => {
  const dx = x - m.cx,
    dy = y - m.cy,
    r = Math.hypot(dx, dy);
  const s = 1 + (m.k - 1) * Math.exp(-((r / m.R) ** 2));
  return [m.cx + dx * s, m.cy + dy * s];
};
const warp = [{ cx: capital.cx, cy: capital.cy, R: 120, k: 1.7 }];
const HUB = { lat: -23.548, lng: -46.673 }; // between Pinheiros and Barra Funda
const hubRaw = [a * HUB.lng + b * HUB.lat + c, d * HUB.lng + e * HUB.lat + f];
const hubAfterCapital = magnifyWith(warp[0])(...hubRaw);
warp.push({ cx: hubAfterCapital[0], cy: hubAfterCapital[1], R: 28, k: 2.4 });
const magnify = (x, y) => warp.reduce((p, m) => magnifyWith(m)(...p), [x, y]);

// apply to every path coordinate (potrace output is absolute "x y" pairs)
const warped = raw.cities.map((ct) => {
  const nums = ct.d.match(/-?\d+(\.\d+)?/g).map(Number);
  const out = [];
  for (let i = 0; i < nums.length; i += 2) out.push(magnify(nums[i], nums[i + 1]));
  return { ...ct, pts: out };
});
const all = warped.flatMap((w) => w.pts);
const PAD = 10;
const minX = Math.min(...all.map((p) => p[0])) - PAD,
  minY = Math.min(...all.map((p) => p[1])) - PAD;
const width = Math.ceil(Math.max(...all.map((p) => p[0])) - minX + PAD);
const height = Math.ceil(Math.max(...all.map((p) => p[1])) - minY + PAD);
const offset = { x: -minX, y: -minY };

// 3) label point: farthest point from the border inside the polygon (path end points approximate it)
const inside = (poly, x, y) => {
  let inn = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i],
      [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inn = !inn;
  }
  return inn;
};
const distToPoly = (poly, x, y) => Math.min(...poly.map(([px, py]) => Math.hypot(px - x, py - y)));

const cities = warped.map((w) => {
  const shifted = w.pts.map(([x, y]) => [x + offset.x, y + offset.y]);
  let k = 0;
  const dOut = w.d.replace(/-?\d+(\.\d+)?/g, () => {
    const p = shifted[k >> 1];
    const v = k++ % 2 === 0 ? p[0] : p[1];
    return String(Math.round(v * 10) / 10);
  });
  const ends = shifted.filter((_, i) => i % 3 === 0 || i === 0); // curve end points (+ start)
  const xs = shifted.map((p) => p[0]),
    ys = shifted.map((p) => p[1]);
  let best = [shifted[0][0], shifted[0][1]],
    bestD = -1;
  const step = Math.max(1, (Math.max(...xs) - Math.min(...xs)) / 40);
  for (let x = Math.min(...xs); x <= Math.max(...xs); x += step)
    for (let y = Math.min(...ys); y <= Math.max(...ys); y += step) {
      if (!inside(shifted, x, y)) continue;
      const dd = distToPoly(ends, x, y);
      if (dd > bestD) {
        bestD = dd;
        best = [x, y];
      }
    }
  return { n: w.n, cx: Math.round(best[0]), cy: Math.round(best[1]), d: dOut };
});

fs.writeFileSync(
  "src/components/map/cities.json",
  JSON.stringify({ width, height, projection: { affine, warp, offset }, cities }, null, 1) + "\n",
);
console.error(`map ${width} x ${height} units, ${cities.length} cities`);
