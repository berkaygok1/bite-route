// Finds the cream stone road in each generated map segment and writes 5 level-node positions per segment
// (fractions of width/height) to src/data/mapNodes.json, so nodes sit on the road whatever the art looks like.
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const ROWS = [0.83, 0.665, 0.5, 0.335, 0.17]; // evenly spaced inside the uncropped band (7% edges are cropped in-game) // bottom -> top, one level per row
const isRoad = (r, g, b) => r > 190 && g > 165 && b > 115 && r - b > 25 && r - b < 110 && r >= g && g - b > 10;

export async function roadNodes(file) {
  const { data, info } = await sharp(file).resize({ width: 256 }).raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h, channels: ch } = info;
  let prev = 0.5;
  return ROWS.map((fy) => {
    const runs = [];
    for (let dy = -3; dy <= 3; dy++) {
      const y = Math.round(fy * h) + dy;
      let start = -1, gap = 0;
      for (let x = 0; x <= w; x++) {
        const i = (y * w + x) * ch;
        const road = x < w && isRoad(data[i], data[i + 1], data[i + 2]);
        if (road) { if (start < 0) start = x; gap = 0; continue; }
        if (start >= 0 && x < w && ++gap <= 8) continue; // bridge stone joints and shadows
        if (start >= 0) { const end = x - gap; if (end - start >= w * 0.08) runs.push({ c: (start + end) / 2 / w, len: (end - start) / w }); start = -1; gap = 0; }
      }
    }
    // widest run, mildly preferring continuity with the previous node
    const best = runs.sort((a, b) => (b.len - Math.abs(b.c - prev) * 0.3) - (a.len - Math.abs(a.c - prev) * 0.3))[0]?.c;
    prev = best ?? prev;
    return { x: +prev.toFixed(3), y: fy };
  });
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  const out = {};
  for (let i = 1; i <= 10; i++) {
    const s = String(i).padStart(2, '0');
    const f = path.join(ROOT, `art/generated/backgrounds/map/seg${s}.png`);
    out[`map_seg${s}`] = fs.existsSync(f) ? await roadNodes(f) : ROWS.map((y) => ({ x: 0.5, y }));
  }
  fs.writeFileSync(path.join(ROOT, 'src/data/mapNodes.json'), JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out));
}
