// Builds each country's long level map: the 10 generated segments are joined into one tall picture
// (roads aligned, scenery cut where it differs least), cut into 10 runtime tiles, and the 50 level nodes are placed on the road.
// Output: public/assets/backgrounds/v2/maps/<country>/tNN.webp + src/data/mapNodes.json
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const W = 1080, BLEND = 260, SEGS = 10, LEVELS = 50;
const SRC = { italy: 'art/generated/backgrounds/map', usa: 'art/generated/backgrounds/map_usa', japan: 'art/generated/backgrounds/map_japan', turkey: 'art/generated/backgrounds/map_turkey', mexico: 'art/generated/backgrounds/map_mexico', france: 'art/generated/backgrounds/map_france', china: 'art/generated/backgrounds/map_china', india: 'art/generated/backgrounds/map_india', brazil: 'art/generated/backgrounds/map_brazil', korea: 'art/generated/backgrounds/map_korea' };
const isRoad = (r, g, b) => r > 190 && g > 165 && b > 115 && r - b > 25 && r - b < 110 && r >= g && g - b > 10;

/** left/right edge of the road on every row (the run of road colour that continues the previous row), smoothed */
function roadEdges(px, h, fromBottom) {
  const L = new Float32Array(h), R = new Float32Array(h);
  let c = 0.5 * W, last = null;
  for (let k = 0; k < h; k++) {
    const y = fromBottom ? h - 1 - k : k;
    let best = null, start = -1, end = -1;
    const close = () => { if (start >= 0 && end - start > W * 0.12) { const d = Math.abs((start + end) / 2 - c); if (!best || d < best.d) best = { a: start, b: end, d }; } start = -1; };
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 3;
      if (isRoad(px[i], px[i + 1], px[i + 2])) { if (start < 0) start = x; end = x; } else if (start >= 0 && x - end > 14) close();
    }
    close();
    if (best && best.d < W * 0.12 && best.b - best.a < W * 0.36) { last = best; c = (best.a + best.b) / 2; }
    L[y] = last ? last.a : W * 0.4; R[y] = last ? last.b : W * 0.6;
  }
  const med = (v) => v.map((_, i) => { const w = Array.from(v.slice(Math.max(0, i - 9), i + 10)).sort((p, q) => p - q); return w[w.length >> 1]; });
  return { L: outerKerb(px, med(L), -1), R: outerKerb(px, med(R), 1) };
}

/** the colour test stops now inside, now outside the kerb: follow the kerb's outer rim instead (light stone against its dark shadow), as one unbroken line */
function outerKerb(px, E, dir) {
  const R = 45, K = 2 * R + 1, n = E.length, lum = (y, x) => { const i = (y * W + Math.max(0, Math.min(W - 1, x))) * 3; return px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11; };
  let prev = new Float32Array(K);
  const from = [];
  for (let y = 0; y < n; y++) {
    const c = Math.round(E[y]), shift = y ? c - Math.round(E[y - 1]) : 0, cost = new Float32Array(K), fr = new Int16Array(K);
    for (let j = 0; j < K; j++) {
      const x = c + j - R;
      let drop = 0;
      for (let k = 1; k <= 7; k++) drop += (lum(y, x - dir * k) - lum(y, x + dir * k)) / 7;
      let b = y ? Infinity : 0, bj = j;
      if (y) for (let d = -4; d <= 4; d++) { const q = j + shift + d; if (q >= 0 && q < K && prev[q] + Math.abs(d) * 3 < b) { b = prev[q] + Math.abs(d) * 3; bj = q; } }
      cost[j] = (b === Infinity ? 1e6 : b) - Math.max(0, Math.min(110, drop)) + Math.abs(j - R) * 0.15; fr[j] = bj;
    }
    from.push(fr); prev = cost;
  }
  let j = prev.indexOf(Math.min(...prev));
  const out = new Float32Array(n);
  for (let y = n - 1; y >= 0; y--) { out[y] = Math.round(E[y]) + j - R; j = from[y][j]; }
  return out.map((_, y) => { let v = 0, m = 0; for (let k = Math.max(0, y - 6); k <= Math.min(n - 1, y + 6); k++) { v += out[k]; m++; } return v / m; });
}

/** rows of plain grass painted as a border at the top/bottom of a segment (Italy and USA): a calm green strip at the right edge */
function borderRows(px, fromBottom) {
  let last = 0;
  for (let k = 0; k < 330; k += 5) {
    const y = fromBottom ? 1619 - k : k, m = [0, 0, 0], x0 = 800, n = W - x0;
    for (let x = x0; x < W; x++) for (let c = 0; c < 3; c++) m[c] += px[(y * W + x) * 3 + c] / n;
    let dev = 0;
    for (let x = x0; x < W; x++) for (let c = 0; c < 3; c++) dev += Math.abs(px[(y * W + x) * 3 + c] - m[c]) / n;
    if (m[1] > m[0] + 15 && m[1] > m[2] + 60 && dev < 70) last = k; else if (k - last > 25) break;
  }
  return last > 60 ? last + 14 : 0;
}

/** one row of src stretched so its road edges (l, r) land on (tl, tr); the picture's own edges stay put */
function warpRow(src, y, l, r, tl, tr, out) {
  for (let x = 0; x < W; x++) {
    const sx = x < tl ? (x * l) / tl : x <= tr ? l + ((x - tl) * (r - l)) / (tr - tl) : r + ((x - tr) * (W - 1 - r)) / (W - 1 - tr);
    const x0 = Math.max(0, Math.min(W - 2, Math.floor(sx))), f = Math.max(0, Math.min(1, sx - x0)), i = (y * W + x0) * 3;
    for (let k = 0; k < 3; k++) out[x * 3 + k] = src[i + k] * (1 - f) + src[i + 3 + k] * f;
  }
}

/** Joins an upper and a lower segment over BLEND rows without a cross-fade (that showed both pictures at once and a kinked road):
 *  the two roads are bent onto each other, and the scenery is cut along the line where the pictures differ least. */
function join(up, lo) {
  const N = BLEND, U = new Float32Array(N * W * 3), D = new Float32Array(N * W * 3), eu = roadEdges(up.px, up.h, true), ed = roadEdges(lo.px, lo.h, false);
  const row = new Float32Array(W * 3), TL = [], TR = [];
  for (let y = 0; y < N; y++) {
    const q = y / (N - 1), s = q * q * (3 - 2 * q), yu = up.h - N + y;
    const tl = eu.L[yu] * (1 - s) + ed.L[y] * s, tr = eu.R[yu] * (1 - s) + ed.R[y] * s;
    TL.push(tl); TR.push(tr);
    warpRow(up.px, yu, eu.L[yu], eu.R[yu], tl, tr, row); U.set(row, y * W * 3);
    warpRow(lo.px, y, ed.L[y], ed.R[y], tl, tr, row); D.set(row, y * W * 3);
  }
  // cheapest left-to-right path through the difference picture
  const cost = new Float32Array(N * W), from = new Int8Array(N * W), M = 24;
  const diff = (y, x) => { const i = (y * W + x) * 3; return Math.abs(U[i] - D[i]) + Math.abs(U[i + 1] - D[i + 1]) + Math.abs(U[i + 2] - D[i + 2]) + 4; };
  for (let x = 0; x < W; x++) for (let y = M; y < N - M; y++) {
    if (!x) { cost[y * W] = diff(y, 0); continue; }
    let b = Infinity, bd = 0;
    for (let d = -2; d <= 2; d++) { const yy = y + d; if (yy < M || yy >= N - M) continue; const v = cost[yy * W + x - 1] + Math.abs(d) * 3; if (v < b) { b = v; bd = d; } }
    cost[y * W + x] = b + diff(y, x); from[y * W + x] = bd;
  }
  let y = M; for (let k = M; k < N - M; k++) if (cost[k * W + W - 1] < cost[y * W + W - 1]) y = k;
  const cut = new Int16Array(W);
  for (let x = W - 1; x >= 0; x--) { cut[x] = y; y += from[y * W + x]; }
  const out = Buffer.alloc(N * W * 3);
  for (let yy = 0; yy < N; yy++) for (let x = 0; x < W; x++) {
    const inRoad = x > TL[yy] + 12 && x < TR[yy] - 12, f = inRoad ? 40 : 5; // paving may melt softly, scenery is cut crisp
    const a = Math.max(0, Math.min(1, (yy - cut[x]) / (2 * f) + 0.5)), i = (yy * W + x) * 3;
    for (let k = 0; k < 3; k++) out[i + k] = U[i + k] * (1 - a) + D[i + k] * a;
  }
  return out;
}

async function build(country, dir) {
  const files = Array.from({ length: SEGS }, (_, i) => path.join(ROOT, dir, `seg${String(i + 1).padStart(2, '0')}.png`));
  if (!files.every((f) => fs.existsSync(f))) return null;
  const segs = [];
  for (const f of files) {
    const px = await sharp(f).resize(W, 1620, { fit: 'cover' }).removeAlpha().raw().toBuffer();
    const top = borderRows(px, false), bottom = borderRows(px, true);
    segs.push({ px: px.subarray(top * W * 3, (1620 - bottom) * W * 3), h: 1620 - top - bottom });
  }
  segs.reverse(); // top of the map first (segment 1 is the bottom one)
  const parts = [];
  segs.forEach((g, i) => {
    const a = i ? BLEND : 0, b = i < SEGS - 1 ? g.h - BLEND : g.h;
    parts.push(g.px.subarray(a * W * 3, b * W * 3));
    if (i < SEGS - 1) parts.push(join(g, segs[i + 1]));
  });
  const raw = Buffer.concat(parts), TOTAL = raw.length / (W * 3);
  const out = path.join(ROOT, 'public/assets/backgrounds/v2/maps', country);
  fs.mkdirSync(out, { recursive: true });
  const tileH = Math.ceil(TOTAL / SEGS);
  await Promise.all(Array.from({ length: SEGS }, async (_, t) => { // t = 0 is the TOP tile
    const top = t * tileH, h = Math.min(tileH, TOTAL - top);
    const webp = await sharp(raw.subarray(top * W * 3, (top + h) * W * 3), { raw: { width: W, height: h, channels: 3 } }).webp({ quality: 74, effort: 4 }).toBuffer();
    for (let k = 0; ; k++) { // the running dev server can hold a file for a moment
      try { fs.writeFileSync(path.join(out, `t${String(t + 1).padStart(2, '0')}.webp`), webp); break; } catch (e) { if (k > 30) throw e; await new Promise((r) => setTimeout(r, 200)); }
    }
  }));
  // nodes: one per level, evenly spaced bottom -> top, centred on the detected road
  const { data, info } = await sharp(raw, { raw: { width: W, height: TOTAL, channels: 3 } }).resize({ width: 256 }).raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height, ch = info.channels;
  let prev = 0.5;
  const nodes = [];
  for (let k = 0; k < LEVELS; k++) {
    const fy = 1 - (k + 0.5) / LEVELS;
    const runs = [];
    for (let dy = -2; dy <= 2; dy++) {
      const y = Math.min(h - 1, Math.max(0, Math.round(fy * h) + dy));
      let start = -1, gap = 0;
      for (let x = 0; x <= w; x++) {
        const i = (y * w + x) * ch;
        if (x < w && isRoad(data[i], data[i + 1], data[i + 2])) { if (start < 0) start = x; gap = 0; continue; }
        if (start >= 0 && x < w && ++gap <= 8) continue;
        if (start >= 0) { const end = x - gap; if (end - start >= w * 0.08) runs.push({ c: (start + end) / 2 / w, len: (end - start) / w }); start = -1; gap = 0; }
      }
    }
    const best = runs.sort((a, b) => (b.len - Math.abs(b.c - prev) * 0.6) - (a.len - Math.abs(a.c - prev) * 0.6))[0]?.c;
    prev = best ?? prev;
    nodes.push({ x: +prev.toFixed(3), y: +fy.toFixed(4) });
  }
  return { tiles: SEGS, tileH, total: TOTAL, nodes };
}

const result = {};
const ONLY = process.argv.slice(2); // optional: node tools/build-maps.mjs brazil korea
const queue = Object.entries(SRC).filter(([c]) => !ONLY.length || ONLY.includes(c));
await Promise.all([0, 1].map(async () => { // two at a time: each finished map is ~45 MB of pixels
  for (let job; (job = queue.shift());) {
    const [c, dir] = job, r = await build(c, dir);
    if (r) { result[c] = r; console.log(c, 'ok', r.total); } else console.log(c, 'segments missing');
  }
}));
const file = path.join(ROOT, 'src/data/mapNodes.json');
const prevData = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
const merged = { ...(prevData.italy ? prevData : {}), ...result };
for (const k of Object.keys(merged)) if (k.startsWith('map_seg')) delete merged[k];
fs.writeFileSync(file, JSON.stringify(merged));
