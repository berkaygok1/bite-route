// Builds ASSET_MANIFEST.json: every runtime asset + every art asset still required for production.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const extracted = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/assets/extracted.json'), 'utf8'));

const screenOf = (p) =>
  p.includes('ingredients') || p.includes('obstacles') || p.includes('boosters') || p.includes('pizza') || p.includes('gameplay') ? 'gameplay'
  : p.includes('navigation') ? 'hud/navigation' : p.includes('portraits') ? 'couriers' : p.includes('decorations') || p.includes('restaurant') ? 'restaurant'
  : p.includes('rewards') ? 'daily/chest' : p.includes('backgrounds') ? path.basename(p).split('.')[0] : 'shared';

const assets = extracted.map((a) => ({
  id: a.id, path: a.path, width: a.width, height: a.height,
  anchor: a.path.includes('backgrounds') || a.path.includes('restaurant/') ? [0.5, 0] : [0.5, 0.5],
  screen: screenOf(a.path), state: 'normal', atlas: null,
  source: 'Extracted from the user-supplied Bite Route reference sheets (reference/*.webp) by tools/extract-assets.mjs',
  license: 'Owned by the project (user-supplied original artwork)',
  status: 'placeholder-extract: upscaled ~2x from mockup, replace with a high-res master (512px sprites / 1080x1920+ backgrounds)',
}));

const PROCEDURAL = ['btn_green', 'btn_blue', 'btn_gold', 'btn_red', 'btn_gray', 'btn_pink', 'btn_sq_green', 'btn_sq_blue', 'btn_sq_ivory', 'panel_ivory', 'panel_blue',
  'panel_board', 'hud_pill', 'hud_pill_ivory', 'hud_bar', 'banner', 'laurel', 'tile', 'tile_glow', 'star', 'star_empty', 'gem', 'check', 'glow', 'spark', 'dot',
  'confetti', 'shine', 'node_green', 'node_gray', 'node_gold', 'clip', 'ice', 'ice_crack', 'obs_burnt', 'arrow', 'hand', 'lock_small'];
for (const id of PROCEDURAL) assets.push({
  id, path: null, width: null, height: null, anchor: [0.5, 0.5], screen: 'shared', state: 'normal', atlas: 'runtime-canvas',
  source: 'Procedurally rendered at load (src/ui/textures.ts), nine-slice capable', license: 'Original (project code)',
  status: ['gem', 'ice', 'ice_crack', 'obs_burnt', 'hand', 'star', 'star_empty'].includes(id) ? 'procedural-placeholder: needs illustrated art' : 'final-procedural',
});

const MISSING = [
  ['piko_rig', 'characters/piko', 'Piko as a transparent rigged/sprite-sheet character (idle, blink, happy, waiting, excited, celebrate, surprised, sad, thinking, wave, riding, receive pizza, carry box, chef, victory, fail) 1024px'],
  ['couriers_full', 'characters/{miso,turbo,bruno,foxy,vip}', 'Full-body transparent courier sprites + vehicles (yellow scooter, racing scooter, 3-wheeler, green scooter, golden VIP) matching Piko proportions'],
  ['ingredients_master', 'ingredients/*', '512px masters for the 6 base ingredients + 8 unlockables (green pepper, onion, corn, garlic, mozzarella, pineapple, chicken, sausage)'],
  ['ingredient_states', 'ingredients/*', 'Selected/highlighted/collected/frozen/locked/special/disabled variants (currently runtime glow/tint)'],
  ['powerups', 'boosters/', 'Cheese explosion and golden ingredient tile art (currently tinted cheese + glow); super oven shop art'],
  ['obstacles', 'obstacles/', 'Ice cube with 2 crack stages, burnt ingredient, conveyor belt tile, frozen oven, box damage stage'],
  ['pizza_layers', 'food/pizza/', 'Top-down topping decals per ingredient for the pizza, cooking/steam frames, pizza box open/close frames'],
  ['restaurant_layers', 'restaurant/italy/', 'Aligned layered restaurant (base, walls x3, door x3, windows x3, awning x3, plants x3, tables x3, oven x3, counter x3, lights x3, kitchen x3, garden x3, fountain x3, grand opening x3)'],
  ['map_master', 'backgrounds/italy/map', 'Tall seamless coastal-road map art WITHOUT baked level numbers/pins'],
  ['clean_backgrounds', 'backgrounds/*', 'All screen backgrounds without baked UI/text (current extracts are covered by live UI)'],
  ['chapters_2_6', 'backgrounds/{usa,japan,turkey,mexico,france}', 'Environments, restaurants, food visuals, ingredients for chapters 2-6 (Türkiye, Mexico, France have no art yet)'],
  ['icons', 'ui/navigation', 'Gem currency icon, star currency icon, renovation task icons (15), achievement icons (7)'],
];
const missing = MISSING.map(([id, folder, description]) => ({ id, folder, description, status: 'missing' }));

fs.writeFileSync(path.join(ROOT, 'ASSET_MANIFEST.json'), JSON.stringify({ generated: new Date().toISOString().slice(0, 10), assets, missing }, null, 2));
console.log(`manifest: ${assets.length} assets, ${missing.length} missing art groups`);
