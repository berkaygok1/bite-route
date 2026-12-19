// Extracts runtime sprites/backgrounds from the user's Bite Route reference sheets.
// Source panels: reference/panels/sXX_pY.png (557x941 each, produced from reference/*.webp).
// shortcut: these are upscaled extracts (~2-2.5x) of mockup art, replace with high-res masters (see ASSET_MANIFEST.json).
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'public/assets');
const PANELS = path.join(ROOT, 'reference/panels');

// ---------- splitting sheets into panels ----------
async function splitPanels() {
  fs.mkdirSync(PANELS, { recursive: true });
  for (let i = 1; i <= 12; i++) {
    const src = path.join(ROOT, 'reference', `${i}.webp`);
    const m = await sharp(src).metadata();
    const w = Math.floor(m.width / 3);
    for (let p = 0; p < 3; p++) {
      const out = path.join(PANELS, `s${String(i).padStart(2, '0')}_p${p + 1}.png`);
      if (!fs.existsSync(out)) await sharp(src).extract({ left: p * w, top: 0, width: w, height: m.height }).png().toFile(out);
    }
  }
}

const luma = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
const PRED = {
  blue: (r, g, b) => b > r + 22 && b > g + 4 && luma(r, g, b) < 175,
  strongBlue: (r, g, b) => b > r + 45 && b > g + 18 && luma(r, g, b) < 150,
  green: (r, g, b) => g > r + 22 && g > b + 12,
  ivory: (r, g, b) => r > 205 && g > 185 && b > 140 && r - b < 95 && Math.abs(r - g) < 45,
  warmLight: (r, g, b) => (luma(r, g, b) > 165 && r - b > 12) || (r > 225 && g > 215 && b > 180),
  goldGlow: (r, g, b) => luma(r, g, b) < 80 || (b > r + 22 && luma(r, g, b) < 175) || (r - b > 60 && luma(r, g, b) < 150),
  sky: (r, g, b) => (b > r + 15 && b > g - 10) || (r > 200 && g > 200 && b > 200 && Math.max(r, g, b) - Math.min(r, g, b) < 40) || (g > r + 10 && g > b),
  darkOrBlue: (r, g, b) => luma(r, g, b) < 70 || (b > r + 22 && b > g + 4 && luma(r, g, b) < 175),
};

async function loadRegion(panel, x, y, w, h) {
  const { data, info } = await sharp(path.join(PANELS, `${panel}.png`))
    .extract({ left: x, top: y, width: w, height: h }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
}

// Remove background pixels connected to the crop border (flood fill), optionally also remove globally-matching pixels.
function keyOut(img, pred, globalPred, island) {
  const { data, w, h } = img;
  const bg = new Uint8Array(w * h);
  const q = [];
  const isBg = (i) => pred(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
  for (let x = 0; x < w; x++) { q.push(x, (h - 1) * w + x); }
  for (let y = 0; y < h; y++) { q.push(y * w, y * w + w - 1); }
  while (q.length) {
    const i = q.pop();
    if (bg[i] || !isBg(i)) continue;
    bg[i] = 1;
    const x = i % w, y = (i / w) | 0;
    if (x > 0) q.push(i - 1); if (x < w - 1) q.push(i + 1);
    if (y > 0) q.push(i - w); if (y < h - 1) q.push(i + w);
  }
  if (globalPred) for (let i = 0; i < w * h; i++) if (globalPred(data[i * 4], data[i * 4 + 1], data[i * 4 + 2])) bg[i] = 1;
  keepLargest(bg, w, h, island);
  // soft 1px edge
  const a = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0, n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
      s += bg[yy * w + xx] ? 0 : 1; n++;
    }
    a[y * w + x] = bg[y * w + x] ? 0 : Math.round(255 * Math.min(1, (s / n) * 1.25));
  }
  for (let i = 0; i < w * h; i++) data[i * 4 + 3] = a[i];
  return img;
}

// Drop small islands so stray speckles of the old background vanish.
function keepLargest(bg, w, h, frac = 0.08) {
  const lab = new Int32Array(w * h).fill(-1);
  const sizes = [];
  for (let s = 0; s < w * h; s++) {
    if (bg[s] || lab[s] >= 0) continue;
    const id = sizes.length; let n = 0; const st = [s]; lab[s] = id;
    while (st.length) {
      const i = st.pop(); n++;
      const x = i % w, y = (i / w) | 0;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1]) {
        if (j >= 0 && !bg[j] && lab[j] < 0) { lab[j] = id; st.push(j); }
      }
    }
    sizes.push(n);
  }
  if (!sizes.length) return;
  const max = Math.max(...sizes);
  for (let i = 0; i < w * h; i++) if (!bg[i] && sizes[lab[i]] < max * frac) bg[i] = 1;
}

function maskShape(img, shape, feather = 6, radius = 24) {
  const { data, w, h } = img;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let d; // signed distance inside (positive = inside)
    if (shape === 'ellipse') {
      const nx = (x + 0.5 - w / 2) / (w / 2), ny = (y + 0.5 - h / 2) / (h / 2);
      d = (1 - Math.sqrt(nx * nx + ny * ny)) * Math.min(w, h) / 2;
    } else {
      const qx = Math.abs(x + 0.5 - w / 2) - (w / 2 - radius), qy = Math.abs(y + 0.5 - h / 2) - (h / 2 - radius);
      d = radius - (Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0));
    }
    const a = Math.max(0, Math.min(1, d / feather));
    data[(y * w + x) * 4 + 3] = Math.round(data[(y * w + x) * 4 + 3] * a);
  }
  return img;
}

function trimAlpha(img, pad = 2) {
  const { data, w, h } = img;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 10) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  if (x1 < 0) return img;
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
  const nw = x1 - x0 + 1, nh = y1 - y0 + 1, out = Buffer.alloc(nw * nh * 4);
  for (let y = 0; y < nh; y++) data.copy(out, y * nw * 4, ((y + y0) * w + x0) * 4, ((y + y0) * w + x1 + 1) * 4);
  return { data: out, w: nw, h: nh };
}

async function save(img, file, { maxSide, scale, format = 'png' }) {
  const target = path.join(OUT, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  let s = sharp(img.data, { raw: { width: img.w, height: img.h, channels: 4 } });
  const k = maxSide ? maxSide / Math.max(img.w, img.h) : scale ?? 2;
  const W = Math.round(img.w * k), H = Math.round(img.h * k);
  s = s.resize(W, H, { kernel: 'lanczos3' }).sharpen({ sigma: 0.7 });
  if (format === 'jpg') await s.flatten({ background: '#062B75' }).webp({ quality: 84, effort: 5 }).toFile(target);
  else await s.png({ compressionLevel: 9 }).toFile(target);
  manifest.push({ id: path.basename(file, path.extname(file)), path: `assets/${file}`, width: W, height: H });
}

const manifest = [];
// [panel, x, y, w, h, mode, outFile, opts]
const JOBS = [
  // ingredients (board tiles of the 4x4 gameplay refs)
  ['s01_p2', 55, 408, 100, 86, 'tile', 'ingredients/pepperoni.png'],
  ['s01_p2', 172, 408, 100, 86, 'tile', 'ingredients/mushroom.png'],
  ['s01_p2', 290, 404, 100, 86, 'tile', 'ingredients/cheese.png'],
  ['s01_p2', 405, 406, 100, 86, 'tile', 'ingredients/olive.png'],
  ['s01_p2', 55, 503, 100, 86, 'tile', 'ingredients/basil.png'],
  ['s09_p1', 62, 358, 100, 88, 'tile', 'ingredients/tomato.png'],
  // obstacles
  ['s09_p2', 186, 452, 80, 94, 'goldGlow', 'obstacles/lock.png'],
  ['s09_p2', 296, 462, 82, 78, 'goldGlow', 'obstacles/key.png'],
  ['s09_p3', 62, 358, 100, 88, 'tile', 'obstacles/sauce.png'],
  ['s09_p3', 175, 455, 100, 92, 'tile', 'obstacles/box.png'],
  // boosters
  ['s01_p2', 58, 822, 106, 80, 'green', 'boosters/hammer.png'],
  ['s01_p2', 228, 824, 106, 78, 'green', 'boosters/oven.png'],
  ['s01_p2', 398, 818, 106, 84, 'green', 'boosters/rocket.png'],
  ['s12_p2', 72, 318, 168, 150, 'warm', 'boosters/cutter.png'],
  ['s12_p2', 72, 495, 168, 150, 'warm', 'boosters/magnet.png'],
  ['s12_p2', 72, 660, 168, 155, 'warm', 'boosters/mixer.png'],
  // currencies / hud icons
  ['s01_p2', 255, 4, 56, 54, 'blue', 'currencies/coin.png'],
  ['s01_p2', 25, 0, 60, 62, 'blue', 'ui/navigation/stopwatch.png'],
  ['s01_p2', 478, 4, 58, 54, 'blue', 'ui/navigation/gear.png'],
  // rewards
  ['s12_p1', 175, 480, 104, 96, 'ivory', 'rewards/chest_red.png'],
  ['s12_p1', 295, 480, 104, 96, 'ivory', 'rewards/chest_gold.png'],
  ['s12_p1', 412, 480, 104, 96, 'ivory', 'rewards/chest_blue.png'],
  ['s12_p1', 180, 665, 104, 96, 'ivory', 'rewards/chest_purple.png'],
  // courier portrait cards (rounded masks)
  ['s08_p1', 24, 627, 103, 148, 'round', 'characters/portraits/piko.png', { radius: 14 }],
  ['s08_p1', 134, 627, 97, 148, 'round', 'characters/portraits/miso.png', { radius: 14 }],
  ['s08_p1', 237, 627, 97, 148, 'round', 'characters/portraits/turbo.png', { radius: 14 }],
  ['s08_p1', 339, 627, 97, 148, 'round', 'characters/portraits/bruno.png', { radius: 14 }],
  ['s08_p1', 441, 627, 98, 148, 'round', 'characters/portraits/foxy.png', { radius: 14 }],
  // restaurant sign options (renovation)
  ['s05_p2', 34, 615, 152, 158, 'ivory', 'decorations/sign_red.png'],
  ['s05_p2', 213, 615, 140, 158, 'ivory', 'decorations/sign_wood.png'],
  ['s05_p2', 385, 615, 140, 158, 'ivory', 'decorations/sign_blue.png'],
  // navigation buttons (whole sculpted buttons from the menu/home references)
  ['s07_p1', 30, 826, 112, 92, 'round', 'ui/navigation/nav_shop.png', { radius: 22 }],
  ['s07_p1', 160, 826, 112, 92, 'round', 'ui/navigation/nav_trophy.png', { radius: 22 }],
  ['s07_p1', 288, 826, 113, 92, 'round', 'ui/navigation/nav_friends.png', { radius: 22 }],
  ['s07_p1', 415, 826, 112, 92, 'round', 'ui/navigation/nav_tasks.png', { radius: 22 }],
  ['s07_p2', 22, 816, 172, 110, 'round', 'ui/navigation/nav_map.png', { radius: 30 }],
  ['s07_p2', 197, 806, 166, 124, 'round', 'ui/navigation/nav_kitchen.png', { radius: 30 }],
  ['s07_p2', 364, 816, 172, 110, 'round', 'ui/navigation/nav_couriers.png', { radius: 30 }],
  ['s07_p2', 113, 688, 100, 72, 'ivory', 'ui/navigation/icon_calendar.png'],
  ['s07_p2', 350, 685, 92, 77, 'ivory', 'ui/navigation/icon_tasks.png'],
  ['s07_p2', 456, 515, 84, 82, 'round', 'ui/navigation/icon_gift.png', { radius: 40, feather: 6 }],
  // brand logo (app icon / splash)
  ['s07_p1', 58, 78, 416, 288, 'sky', 'ui/logo.png'],
  // food
  ['s01_p1', 132, 233, 312, 114, 'ellipse', 'food/pizza/pizza_base.png', { feather: 4 }],
  // gameplay header pieces
  ['s01_p1', 0, 58, 557, 286, 'rect', 'backgrounds/italy/gameplay_header.webp', { jpg: true }],
  ['s01_p3', 0, 60, 245, 205, 'round', 'characters/piko/piko_header_celebrate.png', { radius: 60, feather: 30 }],
  // full screen backgrounds (live UI is drawn over the baked mockup UI)
  ['s07_p1', 0, 0, 557, 941, 'rect', 'backgrounds/italy/main_menu.webp', { jpg: true }],
  ['s07_p2', 0, 0, 557, 941, 'rect', 'backgrounds/italy/home.webp', { jpg: true }],
  ['s07_p3', 0, 196, 557, 745, 'rect', 'backgrounds/italy/map_tile.webp', { jpg: true }],
  ['s04_p1', 0, 0, 557, 941, 'rect', 'backgrounds/italy/level_intro.webp', { jpg: true }],
  ['s04_p2', 0, 0, 557, 941, 'rect', 'backgrounds/italy/level_fail.webp', { jpg: true }],
  ['s04_p3', 0, 0, 557, 941, 'rect', 'backgrounds/italy/level_win.webp', { jpg: true }],
  ['s05_p1', 0, 0, 557, 941, 'rect', 'restaurant/italy_stage0.webp', { jpg: true }],
  ['s05_p2', 0, 0, 557, 941, 'rect', 'restaurant/italy_stage1.webp', { jpg: true }],
  ['s05_p3', 0, 0, 557, 941, 'rect', 'restaurant/italy_stage2.webp', { jpg: true }],
  ['s03_p1', 0, 0, 557, 941, 'rect', 'backgrounds/world/world_tour.webp', { jpg: true }],
  ['s03_p2', 0, 0, 557, 941, 'rect', 'backgrounds/usa/usa_preview.webp', { jpg: true }],
  ['s03_p3', 0, 0, 557, 941, 'rect', 'backgrounds/japan/japan_preview.webp', { jpg: true }],
  ['s06_p1', 0, 0, 557, 941, 'rect', 'backgrounds/events/rush_hour.webp', { jpg: true }],
  ['s06_p2', 0, 0, 557, 941, 'rect', 'backgrounds/events/courier_race.webp', { jpg: true }],
  ['s06_p3', 0, 0, 557, 941, 'rect', 'backgrounds/events/chef_challenge.webp', { jpg: true }],
  ['s08_p1', 0, 0, 557, 941, 'rect', 'backgrounds/couriers/collection.webp', { jpg: true }],
  ['s08_p2', 0, 0, 557, 941, 'rect', 'backgrounds/events/vip_order.webp', { jpg: true }],
  ['s08_p3', 0, 0, 557, 941, 'rect', 'backgrounds/events/giant_order.webp', { jpg: true }],
  ['s10_p2', 0, 0, 557, 941, 'rect', 'backgrounds/italy/shop.webp', { jpg: true }],
  ['s12_p1', 0, 0, 557, 941, 'rect', 'backgrounds/italy/daily.webp', { jpg: true }],
  ['s10_p3', 0, 0, 557, 941, 'rect', 'backgrounds/italy/settings.webp', { jpg: true }],
  ['s09_p1', 0, 0, 557, 941, 'rect', 'backgrounds/italy/street.webp', { jpg: true }],
];

await splitPanels();
for (const [panel, x, y, w, h, mode, file, opts = {}] of JOBS) {
  let img = await loadRegion(panel, x, y, w, h);
  if (mode === 'tile') img = trimAlpha(keyOut(img, PRED.blue, PRED.strongBlue));
  else if (mode === 'blue') img = trimAlpha(keyOut(img, PRED.blue));
  else if (mode === 'green') img = trimAlpha(keyOut(img, PRED.green));
  else if (mode === 'ivory') img = trimAlpha(keyOut(img, PRED.ivory));
  else if (mode === 'warm') img = trimAlpha(keyOut(img, PRED.warmLight, null, 0.5));
  else if (mode === 'goldGlow') img = trimAlpha(keyOut(img, PRED.goldGlow, null, 0.5));
  else if (mode === 'sky') img = trimAlpha(keyOut(img, PRED.sky, null, 0.5));
  else if (mode === 'dark') img = trimAlpha(keyOut(img, PRED.darkOrBlue));
  else if (mode === 'ellipse') img = maskShape(img, 'ellipse', opts.feather ?? 4);
  else if (mode === 'round') img = maskShape(img, 'round', opts.feather ?? 2, opts.radius ?? 20);
  const isBg = mode === 'rect';
  await save(img, file, isBg ? { scale: 1080 / 557 * 1.04, format: 'jpg' } : { maxSide: mode === 'tile' || mode === 'dark' ? 256 : undefined, scale: 2.2 });
  console.log('ok', file);
}
fs.writeFileSync(path.join(OUT, 'extracted.json'), JSON.stringify(manifest, null, 2));
