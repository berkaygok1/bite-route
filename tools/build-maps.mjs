// Builds each country's long level map: the 10 generated segments are cross-faded into one tall picture
// (smooth hand-over between landmarks), cut into 10 runtime tiles, and the 50 level nodes are placed on the road.
// Output: public/assets/backgrounds/v2/maps/<country>/tNN.webp + src/data/mapNodes.json
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const W = 1080, BLEND = 260, SEGS = 10, LEVELS = 50;
// italy's segments were painted with plain grass strips at top/bottom: crop them so seams blend landscape-to-landscape
const CROP = { italy: 0.07 };
const SRC = { italy: 'art/generated/backgrounds/map', usa: 'art/generated/backgrounds/map_usa', japan: 'art/generated/backgrounds/map_japan', turkey: 'art/generated/backgrounds/map_turkey', mexico: 'art/generated/backgrounds/map_mexico', france: 'art/generated/backgrounds/map_france', china: 'art/generated/backgrounds/map_china', india: 'art/generated/backgrounds/map_india', brazil: 'art/generated/backgrounds/map_brazil', korea: 'art/generated/backgrounds/map_korea' };
const isRoad = (r, g, b) => r > 190 && g > 165 && b > 115 && r - b > 25 && r - b < 110 && r >= g && g - b > 10;

// alpha ramp for the bottom BLEND rows of an upper segment: 0 at its bottom edge -> 1 above
const fadeMask = (SEG_H) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${SEG_H}">
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="${1 - BLEND / SEG_H}" stop-color="#fff" stop-opacity="1"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
  <rect width="${W}" height="${SEG_H}" fill="url(#g)"/></svg>`);

async function build(country, dir) {
  const crop = CROP[country] ?? 0;
  const SEG_H = Math.round(1620 * (1 - 2 * crop));
  const TOTAL = SEGS * SEG_H - (SEGS - 1) * BLEND;
  const mask = fadeMask(SEG_H);
  const files = Array.from({ length: SEGS }, (_, i) => path.join(ROOT, dir, `seg${String(i + 1).padStart(2, '0')}.png`));
  if (!files.every((f) => fs.existsSync(f))) return null;
  const layers = [];
  for (let i = 0; i < SEGS; i++) { // i = 0 is the bottom segment; later (upper) layers are drawn over the lower ones
    const src = sharp(await sharp(files[i]).resize(W, 1620, { fit: 'cover' }).png().toBuffer());
    let seg = crop ? sharp(await src.extract({ left: 0, top: Math.round(1620 * crop), width: W, height: SEG_H }).png().toBuffer()) : src;
    if (i > 0) seg = sharp(await seg.png().toBuffer()).composite([{ input: mask, blend: 'dest-in' }]);
    layers.push({ input: await seg.png().toBuffer(), left: 0, top: TOTAL - SEG_H - i * (SEG_H - BLEND) });
  }
  const tall = await sharp({ create: { width: W, height: TOTAL, channels: 4, background: '#3f8f3a' } }).composite(layers).png().toBuffer();
  const out = path.join(ROOT, 'public/assets/backgrounds/v2/maps', country);
  fs.mkdirSync(out, { recursive: true });
  const tileH = Math.ceil(TOTAL / SEGS);
  for (let t = 0; t < SEGS; t++) { // t = 0 is the TOP tile
    const top = t * tileH, h = Math.min(tileH, TOTAL - top);
    await sharp(tall).extract({ left: 0, top, width: W, height: h }).webp({ quality: 74, effort: 5 }).toFile(path.join(out, `t${String(t + 1).padStart(2, '0')}.webp`));
  }
  // nodes: one per level, evenly spaced bottom -> top, centred on the detected road
  const { data, info } = await sharp(tall).resize({ width: 256 }).raw().toBuffer({ resolveWithObject: true });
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
const only = process.argv[2];
const ONLY = process.argv.slice(2); // optional: node tools/build-maps.mjs brazil korea
for (const [c, dir] of Object.entries(SRC).filter(([c]) => !ONLY.length || ONLY.includes(c))) {
  if (only && c !== only) continue;
  const r = await build(c, dir);
  if (r) { result[c] = r; console.log(c, 'ok', r.total); } else console.log(c, 'segments missing');
}
const file = path.join(ROOT, 'src/data/mapNodes.json');
const prevData = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
const merged = { ...(prevData.italy ? prevData : {}), ...result };
for (const k of Object.keys(merged)) if (k.startsWith('map_seg')) delete merged[k];
fs.writeFileSync(file, JSON.stringify(merged));
