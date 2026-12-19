// Writes the Codex image-generation prompt files for the current art wave into art/prompts/wave3/.
import fs from 'node:fs';
import path from 'node:path';

const DIR = path.resolve(import.meta.dirname, '../art/prompts/wave3');
fs.mkdirSync(DIR, { recursive: true });
const STYLE = 'in the SAME glossy stylized 3D cartoon render style, thin dark outline, warm top-left light and rich saturation as ingredients/, couriers/ and backgrounds/ in this folder';
const SAVE = 'Save each file at exactly the path given (relative to the current directory), copying each finished image there immediately after it is generated. Then reply only with the saved paths.';
const write = (name, body) => fs.writeFileSync(path.join(DIR, `${name}.txt`), body.trim() + '\n');

// --- restaurant props: transparent, storefront perspective of backgrounds/restaurant_new.png
const PROPS = {
  plants: ['a terracotta pot overflowing with pink bougainvillea', 'a tall blue ceramic pot with a small lemon tree', 'a wooden planter box with red geraniums'],
  tables: ['a café table with a red-white checkered cloth and two wicker chairs', 'a round blue mosaic table with two wrought-iron chairs', 'a small wooden bistro table with two green chairs and a candle'],
  lights: ['a long garland of warm glowing round bulbs hanging in a gentle curve (very wide landscape)', 'a pair of glowing wrought-iron wall lanterns side by side', 'a vintage glowing street lamp post'],
  fountain: ['a small round stone fountain with splashing water', 'a white marble tiered fountain with water', 'an ornate golden fountain with sparkling water'],
  kitchen: ['a wooden garden bench with red cushions', 'an elegant white wrought-iron bench', 'a stone bench framed by two flower boxes'],
  counter: ['a chalkboard A-frame stand showing a drawn pizza (no letters)', 'a standing wooden board showing a pizza illustration (no letters)', 'a red framed easel showing a pizza painting (no letters)'],
  oven: ['an outdoor brick dome wood-fired pizza oven with glowing fire', 'a stone pizza oven with a chimney and glowing fire', 'a copper-clad pizza oven with glowing fire'],
  garden: ['an arch covered in pink roses', 'an arch covered in purple lavender and vines', 'a wooden pergola with lemons and grape vines'],
  grand: ['a colourful bunting flag garland (no letters, very wide landscape)', 'a cluster of red and gold balloons', 'a golden ribbon swag with a big bow (no letters, wide landscape)'],
};
const propKeys = Object.keys(PROPS);
for (let b = 0; b < 3; b++) {
  const items = propKeys.slice(b * 3, b * 3 + 3).flatMap((k) => PROPS[k].map((d, i) => `props/${k}_${i}.png - ${d}`));
  write(`props_${b}`, `Use your image generation tool. Create ${items.length} separate brand-new decoration props for the restaurant renovation screen of the mobile game "Bite Route", ${STYLE}. Same eye-level storefront perspective and lighting as backgrounds/restaurant_new.png so they can be placed in front of that building.
Each: one object, fully visible, TRANSPARENT background, no ground plate, no cast shadow, NO characters, NO text. Square 1:1 unless noted.
${items.map((t, i) => `${i + 1}. ${t}`).join('\n')}
${SAVE}`);
}

write('misc_a', `Use your image generation tool. Create EIGHT separate brand-new assets for the mobile game "Bite Route", ${STYLE}. TRANSPARENT background unless noted, no text.
Pizza toppings, seen straight from ABOVE (top-down), as they lie on a pizza, small group of cut pieces, square 1:1:
1. toppings/mushroom.png - three thin cut mushroom slices
2. toppings/olive.png - three black olive rings
3. toppings/pepperoni.png - two pepperoni slices
4. toppings/basil.png - two fresh basil leaves
5. toppings/cheese.png - a small pile of shredded yellow cheese
6. toppings/tomato.png - two round tomato slices with seeds
7. ui/laurel.png - ONE golden laurel branch curving upward (the left branch of a pair), polished gold, portrait 2:3
8. backgrounds/gameplay.png - NOT transparent, portrait 2:3: a calm royal-blue backdrop of glossy kitchen wall tiles with a soft vignette and gentle light from the top; no objects, very low detail so a game board reads clearly on top
${SAVE}`);

write('misc_b', `Use your image generation tool. Create NINE separate brand-new icons for the mobile game "Bite Route", ${STYLE}. One subject, centered, TRANSPARENT background, no text, no numbers, square 1:1.
1. shop/coins_s.png - a small stack of gold star coins
2. shop/coins_m.png - a bigger pile of gold star coins
3. shop/coins_l.png - an overflowing sack of gold star coins
4. shop/gems_s.png - three pink gems
5. shop/gems_m.png - a heap of pink gems
6. shop/gems_l.png - an open treasure chest full of pink gems
7. nav/restaurant.png - a tiny pizzeria storefront with a red-white awning
8. nav/profile.png - a golden medal with a star on a red ribbon
9. nav/world.png - a glossy globe with a small red airplane
${SAVE}`);

// --- country level maps: 10 segments each, landmark themes, road enters bottom-centre and exits top-centre
const MAPS = {
  usa: ['a small-town main street with a chrome diner', 'Route 66 desert road with cacti and mesas', 'the Grand Canyon rim', 'a viewpoint over a red suspension bridge in fog', 'green hills above a sunny city', 'geysers and hot springs in a national park', 'a lake with pine forests and a log cabin', 'a harbour with a green statue on an island', 'a big city park with a lake and rowing boats', 'a city skyline rooftop plaza with a grand burger diner'],
  japan: ['terraced rice fields', 'a bamboo forest', 'a path of red torii gates', 'a river lined with cherry blossoms', 'a traditional temple street with lanterns', 'a lake below a snow-capped volcano', 'a zen garden with a koi pond and a red bridge', 'a white Japanese castle on stone walls', 'a neon-lit city street at dusk (no letters)', 'a grand sushi restaurant plaza with paper lanterns'],
  turkey: ['fairy chimneys with hot-air balloons', 'white travertine terraces with blue pools', 'ancient marble ruins with columns', 'an Aegean olive coast with turquoise sea', 'green tea plantations on hills', 'an old town of half-timbered Ottoman houses', 'a Mediterranean beach with palms', 'a stone tower above a steep old street', 'a covered bazaar lane with lamps and carpets (no letters)', 'a Bosphorus waterfront with domes, minarets and a grand kebab house'],
  mexico: ['blue agave fields', 'a desert with giant saguaro cacti', 'a stepped Mayan pyramid', 'a colourful hillside town with painted houses', 'a turquoise cenote in the jungle', 'a plaza decorated with marigolds and papel picado (no letters)', 'a Pacific beach with palm trees', 'jungle-covered stone ruins', 'a grand cathedral plaza', 'a festive plaza with a grand taqueria and string lights'],
  france: ['purple lavender fields in Provence', 'rolling vineyards with a château', 'a tidal island abbey', 'a fairy-tale castle on a river', 'a Riviera coast with yachts', 'an alpine village below snowy peaks', 'white chalk cliffs above the sea', 'stone bridges over a river with bookstalls', 'formal palace gardens with fountains', 'a plaza near an iron lattice tower with a grand patisserie'],
};
for (const [c, themes] of Object.entries(MAPS)) {
  write(`map_${c}`, `Use your image generation tool. Create TEN separate background segments of a long vertical level-progression map for the mobile game "Bite Route", ${STYLE}, seen from above at a steep angle, set in ${c.toUpperCase()}.
Every segment: portrait 2:3; ONE wide cream stone road winds through it in an S-curve. CRITICAL: the road enters at the BOTTOM edge exactly in the horizontal centre and exits at the TOP edge exactly in the horizontal centre, same width (about 18% of the image width) at both edges.
STRICT: NO characters, NO text, NO letters, NO numbers, NO level markers, NO pins, NO UI.
${themes.map((t, i) => `${i + 1}. backgrounds/map_${c}/seg${String(i + 1).padStart(2, '0')}.png - ${t}`).join('\n')}
${SAVE}`);
}
console.log(fs.readdirSync(DIR).join(' '));
