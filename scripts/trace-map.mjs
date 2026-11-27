// Traces the hand-drawn map (assets/map-outline.png, transparent background) into one SVG path per
// enclosed area (city). Each area is grown to the middle of its drawn border so neighbors share edges.
//   node scripts/trace-map.mjs assets/map-outline.png src/components/map/cities.json
// Then name the areas in src/components/map/cities.ts (ids follow top-to-bottom, left-to-right order).
import { PNG } from "pngjs";
import fs from "node:fs";
import potrace from "potrace";
const png = PNG.sync.read(fs.readFileSync(process.argv[2]));
const { width: W, height: H, data } = png;
const OUT_W = 1000,
  S = OUT_W / W;
// 1) line mask, thickened by 2px to close tiny gaps between strokes
let line = new Uint8Array(W * H);
for (let i = 0; i < W * H; i++) line[i] = data[i * 4 + 3] > 100 ? 1 : 0;
const dilate = (m, r) => {
  // square dilation, separable
  const t = new Uint8Array(W * H),
    o = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    let run = -1e9;
    for (let x = 0; x < W; x++) {
      if (m[y * W + x]) run = x;
      t[y * W + x] = x - run <= r ? 1 : 0;
    }
    run = 1e9;
    for (let x = W - 1; x >= 0; x--) {
      if (m[y * W + x]) run = x;
      if (run - x <= r) t[y * W + x] = 1;
    }
  }
  for (let x = 0; x < W; x++) {
    let run = -1e9;
    for (let y = 0; y < H; y++) {
      if (t[y * W + x]) run = y;
      o[y * W + x] = y - run <= r ? 1 : 0;
    }
    run = 1e9;
    for (let y = H - 1; y >= 0; y--) {
      if (t[y * W + x]) run = y;
      if (run - y <= r) o[y * W + x] = 1;
    }
  }
  return o;
};
const wall = dilate(line, 2);
// 2) label open areas (4-connected)
const lab = new Int32Array(W * H).fill(-1);
const regions = [];
const q = new Int32Array(W * H);
for (let s = 0; s < W * H; s++) {
  if (wall[s] || lab[s] >= 0) continue;
  const id = regions.length;
  let h = 0,
    t = 0;
  q[t++] = s;
  lab[s] = id;
  let border = false,
    minx = W,
    miny = H,
    maxx = 0,
    maxy = 0,
    n = 0,
    sx = 0,
    sy = 0;
  while (h < t) {
    const p = q[h++];
    const x = p % W,
      y = (p / W) | 0;
    n++;
    sx += x;
    sy += y;
    if (x < minx) minx = x;
    if (x > maxx) maxx = x;
    if (y < miny) miny = y;
    if (y > maxy) maxy = y;
    if (x === 0 || y === 0 || x === W - 1 || y === H - 1) border = true;
    for (const nb of [p - 1, p + 1, p - W, p + W]) {
      if (nb < 0 || nb >= W * H) continue;
      if ((nb % W === 0 && p % W === W - 1) || (p % W === 0 && nb % W === W - 1)) continue;
      if (!wall[nb] && lab[nb] < 0) {
        lab[nb] = id;
        q[t++] = nb;
      }
    }
  }
  regions.push({ id, n, border, minx, miny, maxx, maxy, cx: sx / n, cy: sy / n });
}
const cities = regions.filter((r) => !r.border && r.n > 300);
console.error(
  "areas:",
  regions.length,
  "cities:",
  cities.length,
  "dropped small:",
  regions
    .filter((r) => !r.border && r.n <= 300)
    .map((r) => r.n)
    .join(","),
);
// 3) per city: grow to the line's middle (2px wall + ~3px half line), crop, potrace
const R = 5,
  PAD = R + 4;
const out = [];
for (const c of cities) {
  const x0 = Math.max(0, c.minx - PAD),
    y0 = Math.max(0, c.miny - PAD),
    x1 = Math.min(W - 1, c.maxx + PAD),
    y1 = Math.min(H - 1, c.maxy + PAD);
  const cw = x1 - x0 + 1,
    ch = y1 - y0 + 1;
  const img = new PNG({ width: cw, height: ch });
  // distance-limited growth: mark pixels within R (square) of the region
  for (let y = 0; y < ch; y++)
    for (let x = 0; x < cw; x++) {
      let inside = false;
      for (let dy = -R; dy <= R && !inside; dy++) {
        const yy = y + y0 + dy;
        if (yy < 0 || yy >= H) continue;
        for (let dx = -R; dx <= R; dx++) {
          const xx = x + x0 + dx;
          if (xx >= 0 && xx < W && lab[yy * W + xx] === c.id && dx * dx + dy * dy <= R * R) {
            inside = true;
            break;
          }
        }
      }
      const k = (y * cw + x) * 4;
      const v = inside ? 0 : 255;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = v;
      img.data[k + 3] = 255;
    }
  const buf = PNG.sync.write(img);
  const d = await new Promise((res, rej) =>
    potrace.trace(buf, { turdSize: 100, optTolerance: 1.5, alphaMax: 1.0 }, (err, svg) =>
      err ? rej(err) : res(svg.match(/ d="([^"]+)"/)[1]),
    ),
  );
  // offset into the full image, scale to OUT_W, round to 1 decimal
  let i = 0;
  const nd = d.replace(/-?\d+(\.\d+)?/g, (num) => {
    const v = Number(num) + (i++ % 2 === 0 ? x0 : y0);
    return String(Math.round(v * S));
  });
  out.push({
    n: out.length + 1,
    cx: Math.round(c.cx * S),
    cy: Math.round(c.cy * S),
    area: Math.round(c.n * S * S),
    d: nd,
  });
}
out.sort((a, b) => a.cy - b.cy || a.cx - b.cx).forEach((o, i) => (o.n = i + 1));
fs.writeFileSync(
  process.argv[3],
  JSON.stringify({ width: OUT_W, height: Math.round(H * S), cities: out }, null, 1),
);
console.error(
  "written",
  out.length,
  "paths, total d bytes",
  out.reduce((s, o) => s + o.d.length, 0),
);
