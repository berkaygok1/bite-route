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
  jobs.push([`couriers/${id}_stand.png`, `characters/${id}/${id}_stand.png`, 700, 'png'], [`couriers/${id}_ride1.png`, `characters/${id}/${id}_ride.png`, 700, 'png']);
  for (const pose of ['idle', 'happy', 'sad', 'vehicle']) {
    const src = id === 'piko' ? `characters/piko_${pose === 'vehicle' ? 'scooter' : pose}.png` : pose === 'idle' ? `couriers/${id}.png` : `couriers/${id}_${pose === 'vehicle' && (id === 'gigi' || id === 'vip') ? 'vehicle2' : pose}.png`; // vehicle2: one paw on each handlebar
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
for (const c of ['usa', 'japan', 'turkey', 'mexico', 'france', 'china', 'india', 'brazil', 'korea']) jobs.push([`backgrounds/countries/${c}.png`, `backgrounds/v2/countries/${c}.webp`, 1080, 'webp']);
jobs.push(['backgrounds/league.png', 'backgrounds/v2/league.webp', 1080, 'webp'], ['ui/cup_gold.png', 'ui/cup_gold.png', 300, 'png'], ['ui/cup_silver.png', 'ui/cup_silver.png', 300, 'png'], ['ui/cup_bronze.png', 'ui/cup_bronze.png', 300, 'png']);
jobs.push(['ingredients/salt.png', 'ingredients/salt.png', 512, 'png'], ['specials/saltburst.png', 'specials/saltburst.png', 256, 'png']); // the joker and its blast
jobs.push(['specials/popcorn.png', 'specials/popcorn.png', 360, 'png'], ['fx/kernel.png', 'fx/kernel.png', 128, 'png'], ['ui/heart_inf.png', 'ui/heart_inf.png', 256, 'png']);
const CPROPS = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/countryProps.json'), 'utf8'));
for (const [c, list] of Object.entries(CPROPS)) { jobs.push([`backgrounds/restaurants/${c}.png`, `backgrounds/v2/restaurants/${c}.webp`, 1080, 'webp']); for (const k of list) jobs.push([`cprops/${c}/${k}.png`, `cprops/${c}/${k}.png`, 500, 'png']); }
for (const k of ['panda', 'dog', 'sheep', 'raccoon', 'owl', 'hippo']) jobs.push([`customers/${k}.png`, `customers/${k}.png`, 600, 'png']);
for (const v of ['classic', 'mint', 'sport', 'pizza', 'electric', 'gold']) jobs.push([`vehicles/${v}.png`, `vehicles/${v}.png`, 640, 'png']);
for (const k of ['bun_top', 'patty', 'cheddar', 'lettuce', 'onion', 'pickle']) jobs.push([`layers/usa/${k}.png`, `layers/usa/${k}.png`, 600, 'png']);
jobs.push(['dishes/usa_base.png', 'food/usa/dish_base.png', 700, 'png'], ['backgrounds/restaurant_interior.png', 'backgrounds/v2/restaurant_interior.webp', 1080, 'webp']);
for (const k of ['dining', 'chandelier', 'painting', 'bar', 'aquarium', 'piano', 'jukebox', 'cakes']) jobs.push([`interior/${k}.png`, `interior/${k}.png`, 600, 'png']);
for (const k of ['rice', 'salmon', 'tuna', 'nori', 'cucumber', 'shrimp', 'lavash', 'doner', 'parsley', 'green_pepper', 'lemon', 'tortilla', 'beans', 'chicken', 'avocado', 'chili', 'corn', 'crepe', 'strawberry', 'chocolate', 'banana', 'cream', 'blueberry']) jobs.push([`toppings/${k}.png`, `toppings/${k}.png`, 256, 'png']);

for (const id of ['bun', 'patty', 'lettuce', 'cheddar', 'onion', 'pickle', 'rice', 'salmon', 'tuna', 'nori', 'cucumber', 'shrimp', 'lavash', 'doner', 'parsley', 'green_pepper', 'lemon', 'tortilla', 'beans', 'chicken', 'avocado', 'chili', 'corn', 'crepe', 'strawberry', 'chocolate', 'banana', 'cream', 'blueberry', 'noodles', 'dumpling', 'bokchoy', 'egg', 'springonion', 'shiitake', 'naan', 'paneer', 'chickpea', 'curry_leaf', 'mango', 'pepper', ...['acai', 'granola', 'kiwi', 'coconut', 'papaya', 'passionfruit', 'kimchi', 'bulgogi', 'sprouts', 'carrot', 'gochujang', 'fried_egg']]) jobs.push([`ingredients/${id}.png`, `ingredients/${id}.png`, 512, 'png']);
for (const c of ['usa', 'japan', 'turkey', 'mexico', 'france', 'china', 'india', 'brazil', 'korea']) jobs.push([`dishes/${c}.png`, `food/${c}/dish.png`, 700, 'png'], [`packs/${c}.png`, `food/${c}/pack.png`, 512, 'png'], [`headers/${c}.png`, `backgrounds/v2/headers/${c}.webp`, 1080, 'webp']);

// Codex replacements for the old code-drawn UI pieces: same pixel size as the drawn ones, so every existing scale stays right
for (const [k, max] of [['check', 100], ['clip', 110], ['ice_crack', 200], ['arrow', 60], ['hand', 170], ['lock', 96], ['node_green', 180], ['node_gold', 180], ['node_gray', 180]]) jobs.push([`ui/${k}.png`, `ui/cx/${k}.png`, max, 'png']);
for (const k of ['ad', 'medal_bronze', 'medal_silver', 'medal_gold', 'update']) jobs.push([`ui/${k}.png`, `ui/${k}.png`, 256, 'png']);
for (const c of ['italy', 'usa', 'japan', 'turkey', 'mexico', 'france', 'china', 'india', 'brazil', 'korea']) jobs.push([`flags2/${c}.png`, `flags/${c}.png`, 200, 'png']);
for (const k of ['wheel', 'wheel_stand']) jobs.push([`mini/${k}.png`, `mini/${k}.png`, 900, 'png']);
for (const k of ['wheel_pointer', 'icon_wheel', 'icon_memory', 'card_back', 'card_front']) jobs.push([`mini/${k}.png`, `mini/${k}.png`, 400, 'png']);
jobs.push(['backgrounds/mini.png', 'backgrounds/v2/mini.webp', 1080, 'webp']);
jobs.push(['arcade/road.png', 'arcade/road.webp', 1080, 'webp']);
for (const k of ['rider', 'cone', 'puddle', 'crate', 'icon_dash', 'pan', 'bone', 'rotten', 'chili_bomb', 'icon_catch', 'icon_stack', 'icon_slice', 'icon_simon', 'tray', 'dough', 'knife']) jobs.push([`arcade/${k}.png`, `arcade/${k}.png`, 400, 'png']);
jobs.push(['currencies/gigi_token.png', 'currencies/coin.png', 512, 'png']); // the main gold coin carries Gigi's silhouette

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
