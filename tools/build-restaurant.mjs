// Cuts the renovated storefront into one see-through layer per repair, so each bought repair shows on the old building at once.
// Output: public/assets/backgrounds/v2/restaurant/<task>_<option>.webp, <task>wall_<wall option>.webp + src/data/restLayers.json (place of each layer, fractions of the art)
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..'), BG = path.join(ROOT, 'public/assets/backgrounds/v2'), OUT = path.join(BG, 'restaurant');
const W = 1080, H = 1620;
const poly = (...p) => `<polygon points="${p.map(([x, y]) => `${x * W},${y * H}`).join(' ')}"/>`;
const box = (x0, y0, x1, y1, r = 0) => `<rect x="${x0 * W}" y="${y0 * H}" width="${(x1 - x0) * W}" height="${(y1 - y0) * H}" rx="${r * W}"/>`;
const AWNING = poly([0.12, 0.35], [0.26, 0.262], [0.94, 0.195], [0.965, 0.22], [0.915, 0.335], [0.6, 0.388], [0.13, 0.412]);
const WINDOW = box(0.262, 0.385, 0.555, 0.555, 0.02);
const DOOR = box(0.645, 0.335, 0.865, 0.63, 0.1);
const CLEAN = box(0, 0.56, 1, 0.7) + box(0.225, 0.528, 0.305, 0.58) + box(0.435, 0.528, 0.51, 0.58) + box(0.57, 0.515, 0.665, 0.6) + box(0.868, 0.49, 1, 0.6);
const WALLS = poly([0.185, 0.135], [0.62, 0.02], [1, 0.02], [1, 0.6], [0.185, 0.6]);
const cut = (shape) => shape.replaceAll('/>', ' fill="#000"/>');
const MASKS = { clean: CLEAN + cut(DOOR), walls: WALLS + cut(CLEAN + AWNING + WINDOW + DOOR), door: DOOR, windows: WINDOW + cut(AWNING), awning: AWNING };

const hsl = (r, g, b) => { r /= 255; g /= 255; b /= 255; const M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m; if (!d) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1)); return [(M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60, s, l]; };
const rgb = (h, s, l) => { const f = (n) => { const k = (n + h / 30) % 12; return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }; return [f(0), f(8), f(4)]; };
/** colour options: [hue range, least saturation, what those pixels become]; null = as painted */
const WALL = [(h, s, l) => [40, s * 0.28, Math.min(0.95, l * 1.22)], (h, s, l) => [44, s * 0.62, Math.min(0.95, l * 1.3)], (h, s, l) => [h - 19, s * 0.82, l * 0.98]].map((to) => [28.5, 52, 0.62, to]);
const OPTIONS = {
  clean: [null, [290, 357, 0.3, (h, s, l) => [46, Math.min(1, s * 1.2), l * 0.92]], [290, 357, 0.3, (h, s, l) => [40, s * 0.25, Math.min(0.97, l * 1.25)]]],
  walls: WALL,
  door: [null, [62, 175, 0.2, (h, s, l) => [4, Math.min(1, s), l * 1.35]], [62, 175, 0.2, (h, s, l) => [26, s * 0.75, l * 1.4]]],
  windows: [null, [6, 21, 0.4, (h, s, l) => (l < 0.6 ? [135, s * 0.8, l] : [h, s, l])], null],
  awning: [null, [340, 380, 0.45, (h, s, l) => [138, s * 0.85, l * 0.85]], [340, 380, 0.45, (h, s, l) => [212, s, l]]],
};

fs.mkdirSync(OUT, { recursive: true });
const art = await sharp(path.join(BG, 'restaurant_new.webp')).resize(W, H, { fit: 'fill' }).removeAlpha().raw().toBuffer();
const old = await sharp(path.join(BG, 'restaurant_old.webp')).resize(W, H, { fit: 'fill' }).removeAlpha().raw().toBuffer();
const isWall = (px, i) => { const [h, s, l] = hsl(px[i * 3], px[i * 3 + 1], px[i * 3 + 2]); return h > 26 && h < 48 && s > 0.6 && l > 0.2; };
const under = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#000"/><g fill="#fff">${poly([0.19, 0.36], [0.9, 0.29], [0.9, 0.43], [0.19, 0.43])}${cut(WINDOW + DOOR)}</g></svg>`)).removeAlpha().extractChannel(0).raw().toBuffer();
const place = {};
await Promise.all(Object.entries(MASKS).map(async ([id, shape]) => {
  const mask = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#000"/><g fill="#fff">${shape}</g></svg>`)).blur(5).removeAlpha().extractChannel(0).raw().toBuffer();
  if (id === 'walls') { // plus the wall showing below the old awning's torn edge
    const m = Buffer.alloc(W * H);
    for (let i = 0; i < W * H; i++) if (under[i] && isWall(old, i) && isWall(art, i)) m[i] = 255;
    const soft = await sharp(m, { raw: { width: W, height: H, channels: 1 } }).blur(2).extractChannel(0).raw().toBuffer();
    for (let i = 0; i < W * H; i++) mask[i] = Math.max(mask[i], soft[i]);
  }
  let x0 = W, x1 = 0, y0 = H, y1 = 0;
  for (let i = 0; i < W * H; i++) if (mask[i] > 2) { const x = i % W, y = (i / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  place[id] = { x: +(x0 / W).toFixed(4), y: +(y0 / H).toFixed(4), w: +(w / W).toFixed(4), h: +(h / H).toFixed(4) };
  const cut = async (name, o, only) => { // only: keep nothing but the repainted pixels
    const out = Buffer.alloc(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const s = (y + y0) * W + x + x0, d = (y * w + x) * 4;
      let c = [art[s * 3], art[s * 3 + 1], art[s * 3 + 2]], k = 0;
      if (o) {
        const [hh, ss, ll] = hsl(...c), hue = hh < o[0] && o[1] > 360 ? hh + 360 : hh;
        k = Math.max(0, Math.min(1, (hue - o[0]) / 2 + 0.5, (o[1] - hue) / 2 + 0.5, (ss - o[2]) / 0.08 + 0.5)); // soft edge: no speckles
        if (k && !only) { const n = rgb(...o[3](hh, ss, ll)); c = c.map((v, i) => v + (n[i] - v) * k); } else if (k) c = rgb(...o[3](hh, ss, ll));
      }
      out[d] = c[0]; out[d + 1] = c[1]; out[d + 2] = c[2]; out[d + 3] = only ? mask[s] * k * (y + y0 < 0.6 * H && x + x0 > 0.19 * W ? 1 : 0) : mask[s];
    }
    let img = sharp(out, { raw: { width: w, height: h, channels: 4 } });
    if (name === 'windows_2') { // the flower box from the upstairs window, on this sill too
      const bx = Math.round(0.36 * W), by = Math.round(0.155 * H), bw = Math.round(0.2 * W), bh = Math.round(0.092 * H);
      const box = Buffer.alloc(bw * bh * 4);
      for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
        const s = (y + by) * W + x + bx, d = (y * bw + x) * 4, [hh, ss, ll] = hsl(art[s * 3], art[s * 3 + 1], art[s * 3 + 2]);
        const flower = (hh < 21 || hh > 345 || (hh > 65 && hh < 130 && y > bh * 0.35 && y < bh * 0.75)) && ss > 0.55 && ll > 0.12;
        box[d] = art[s * 3]; box[d + 1] = art[s * 3 + 1]; box[d + 2] = art[s * 3 + 2]; box[d + 3] = flower ? 255 : 0;
      }
      img = sharp(await img.composite([{ input: await sharp(box, { raw: { width: bw, height: bh, channels: 4 } }).png().toBuffer(), left: Math.round(w * 0.19), top: Math.round(h * 0.42) }]).png().toBuffer());
    }
    fs.writeFileSync(path.join(OUT, `${name}.webp`), await img.webp({ quality: 84, alphaQuality: 88, effort: 4 }).toBuffer());
  };
  await Promise.all(OPTIONS[id].map((o, k) => cut(`${id}_${k}`, o)));
  // the bit of wall painted inside these two layers, in each wall colour (shown once both repairs are done)
  if (id === 'clean' || id === 'awning') await Promise.all(WALL.map((o, k) => cut(`${id}wall_${k}`, id === 'awning' ? [o[0], 41, o[2], o[3]] : o, true))) // 41: leaves the light bulbs alone;
}));
fs.writeFileSync(path.join(ROOT, 'src/data/restLayers.json'), JSON.stringify(place, null, 1) + '\n');
console.log(place);
