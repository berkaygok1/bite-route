// Copies generated art (art/generated, produced with Codex image generation from art/prompts) into public/assets,
// trimmed and resized for runtime. Re-run any time new art lands; missing sources are skipped.
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const SRC = path.join(ROOT, 'art/generated');
const OUT = path.join(ROOT, 'public/assets');
const COURIERS = ['gigi', 'piko', 'miso', 'turbo', 'bruno', 'foxy', 'vip'];

const jobs = []; // [src, dst, maxSide, format]
for (const id of COURIERS) {
  for (const pose of ['idle', 'happy', 'sad', 'vehicle']) {
    const src = id === 'piko' ? `characters/piko_${pose === 'vehicle' ? 'scooter' : pose}.png` : pose === 'idle' ? `couriers/${id}.png` : `couriers/${id}_${pose}.png`;
    jobs.push([src, `characters/${id}/${id}_${pose}.png`, 700, 'png']);
  }
}
for (const n of ['shop', 'trophy', 'friends', 'tasks', 'map', 'calendar', 'gift', 'helmet', 'kitchen', 'restaurant', 'profile', 'world']) jobs.push([`nav/${n}.png`, `ui/nav/${n}.png`, 256, 'png']);
for (const n of ['sign_red', 'sign_wood', 'sign_blue']) jobs.push([`decorations/${n}.png`, `decorations/${n}.png`, 600, 'png']);
jobs.push(['food/pizza_base.png', 'food/pizza/pizza_base.png', 700, 'png']);
jobs.push(['ui/heart.png', 'ui/heart.png', 256, 'png'], ['ui/laurel.png', 'ui/laurel.png', 300, 'png'], ['backgrounds/gameplay.png', 'backgrounds/v2/gameplay.webp', 1080, 'webp']);
for (const k of ['mushroom', 'olive', 'pepperoni', 'basil', 'cheese', 'tomato']) jobs.push([`toppings/${k}.png`, `toppings/${k}.png`, 256, 'png']);
for (const k of ['coins_s', 'coins_m', 'coins_l', 'gems_s', 'gems_m', 'gems_l']) jobs.push([`shop/${k}.png`, `shop/${k}.png`, 300, 'png']);
for (const k of ['plants', 'tables', 'lights', 'fountain', 'kitchen', 'counter', 'oven', 'garden', 'grand']) for (let i = 0; i < 3; i++) jobs.push([`props/${k}_${i}.png`, `props/${k}_${i}.png`, 600, 'png']);
for (const c of ['usa', 'japan', 'turkey', 'mexico', 'france']) jobs.push([`backgrounds/countries/${c}.png`, `backgrounds/v2/countries/${c}.webp`, 1080, 'webp']);

for (const id of ['bun', 'patty', 'lettuce', 'cheddar', 'onion', 'pickle', 'rice', 'salmon', 'tuna', 'nori', 'cucumber', 'shrimp', 'lavash', 'doner', 'parsley', 'green_pepper', 'lemon', 'tortilla', 'beans', 'chicken', 'avocado', 'chili', 'corn', 'crepe', 'strawberry', 'chocolate', 'banana', 'cream', 'blueberry']) jobs.push([`ingredients/${id}.png`, `ingredients/${id}.png`, 512, 'png']);
for (const c of ['usa', 'japan', 'turkey', 'mexico', 'france']) jobs.push([`dishes/${c}.png`, `food/${c}/dish.png`, 700, 'png'], [`packs/${c}.png`, `food/${c}/pack.png`, 512, 'png'], [`headers/${c}.png`, `backgrounds/v2/headers/${c}.webp`, 1080, 'webp']);

let done = 0, missing = [];
for (const [src, dst, max, fmt] of jobs) {
  const from = path.join(SRC, src);
  if (!fs.existsSync(from)) { missing.push(src); continue; }
  const to = path.join(OUT, dst);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  let img = sharp(from);
  if (fmt === 'webp') await img.resize({ width: max }).webp({ quality: 86, effort: 5 }).toFile(to);
  else await img.trim({ threshold: 1 }).resize(max, max, { fit: 'inside' }).webp({ quality: 90, alphaQuality: 95, effort: 5 }).toFile(to.replace(/\.png$/, '.webp'));
  done++;
}
console.log(`installed ${done}/${jobs.length}`);
if (missing.length) console.log('missing:', missing.join(', '));
