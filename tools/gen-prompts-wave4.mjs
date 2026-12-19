// Codex image prompts, wave 4: Gigi (new main character), per-country ingredients, dishes, packaging, counter headers.
import fs from 'node:fs';
import path from 'node:path';

const DIR = path.resolve(import.meta.dirname, '../art/prompts/wave4');
fs.mkdirSync(DIR, { recursive: true });
const STYLE = 'in the SAME glossy stylized 3D cartoon render style, thin dark outline, warm top-left light and rich saturation as ingredients/ and couriers/ in this folder';
const SAVE = 'Save each file at exactly the path given (relative to the current directory), copying each finished image there immediately after it is generated. Then reply only with the saved paths.';
const write = (name, body) => fs.writeFileSync(path.join(DIR, `${name}.txt`), body.trim() + '\n');

const GIGI = 'Gigi, the main character: a small chubby WHITE cat with big glossy YELLOW (golden-amber) eyes, pink nose and inner ears, rosy cheeks, wearing a red delivery helmet with a white star and small white feather wings, and a red scarf; same chubby proportions as couriers/miso.png';
write('gigi', `Use your image generation tool. Create FIVE brand-new images of ${GIGI}, ${STYLE}. Gigi must look identical in all five.
Characters: full body, centered, fully visible, TRANSPARENT background, no ground, no shadow, no text. Portrait 2:3 except the vehicle (landscape 3:2, facing right).
1. couriers/gigi.png - standing, smiling, one paw waving hello
2. couriers/gigi_happy.png - celebrating, both paws raised, eyes closed with joy
3. couriers/gigi_sad.png - sad, ears down, a small tear
4. couriers/gigi_vehicle.png - riding a mint-green retro scooter with a red delivery box on the back
5. brand/app_icon_gigi.png - square 1:1 app icon, NOT transparent: Gigi's head with helmet, happy, on a royal-blue radial background with a small slice of pizza, rounded composition that survives circle cropping
${SAVE}`);

const ING = {
  usa: ['bun - a sesame burger bun top', 'patty - a juicy grilled beef patty', 'lettuce - a fresh green lettuce leaf', 'cheddar - a melting cheddar cheese slice', 'onion - a red onion ring slice', 'pickle - two green pickle slices'],
  japan: ['rice - a small mound of white sushi rice', 'salmon - a slice of fresh salmon', 'tuna - a slice of red tuna', 'nori - a dark green nori seaweed sheet folded', 'cucumber - three cucumber slices', 'shrimp - a pink cooked shrimp'],
  turkey: ['lavash - a folded round lavash flatbread', 'doner - a pile of sliced döner kebab meat', 'parsley - a bunch of fresh parsley', 'green_pepper - a long green Turkish pepper', 'lemon - a lemon wedge'],
  mexico: ['tortilla - a folded flour tortilla', 'beans - a small bowl of refried beans', 'chicken - grilled chicken strips', 'avocado - half an avocado with the pit', 'chili - a red chili pepper', 'corn - a yellow corn cob'],
  france: ['crepe - a folded golden crêpe', 'strawberry - a red strawberry', 'chocolate - a piece of a chocolate bar', 'banana - a peeled banana with slices', 'cream - a swirl of whipped cream', 'blueberry - a small cluster of blueberries'],
};
for (const [c, list] of Object.entries(ING)) {
  write(`ing_${c}`, `Use your image generation tool. Create ${list.length} separate brand-new match-puzzle ingredient tiles for the mobile game "Bite Route" (${c.toUpperCase()} level set), ${STYLE}. They must look like the same family as ingredients/mushroom.png and ingredients/tomato.png: same scale filling ~85% of the canvas, same slight top-down 3/4 view, strong readable silhouette at small size.
Each: one subject, centered, fully visible, square 1:1, TRANSPARENT background, no plate, no shadow, no text.
${list.map((t, i) => { const [id, d] = t.split(' - '); return `${i + 1}. ingredients/${id}.png - ${d}`; }).join('\n')}
${SAVE}`);
}

write('dishes', `Use your image generation tool. Create TEN separate brand-new assets for the mobile game "Bite Route", ${STYLE}. TRANSPARENT background, no text, no letters.
Dish bases, empty and ready for toppings, seen from a 3/4 top view as on a counter, landscape 2:1 (they replace food/pizza_base.png in other countries):
1. dishes/usa.png - an open burger: the bottom half of a toasted sesame bun on a small wooden board
2. dishes/japan.png - an empty long wooden sushi geta board with a dab of wasabi and pickled ginger
3. dishes/turkey.png - a round thin lahmacun flatbread with spiced minced-meat topping
4. dishes/mexico.png - a big open flour tortilla laid flat on paper
5. dishes/france.png - a golden round crêpe on a white plate
Packaging, closed, square 1:1, 3/4 view (they replace obstacles/box.png for finished orders):
6. packs/usa.png - a red-white striped burger box with a burger emblem (no letters)
7. packs/japan.png - a black-red lacquered bento box tied with a ribbon
8. packs/turkey.png - a wrapped lahmacun roll in paper with a blue tile-pattern band
9. packs/mexico.png - a burrito wrapped in shiny foil with a colourful band
10. packs/france.png - a pastel pink pastry box tied with a golden ribbon
${SAVE}`);

write('headers', `Use your image generation tool. Create FIVE separate brand-new LANDSCAPE 2:1 backgrounds for the gameplay header of the mobile game "Bite Route", in the same composition and style as backgrounds/header.png: a warm empty wooden or stone counter top across the bottom third (calm, empty centre where food is placed, calm left third where a character stands), behind it a sunny scene of the country.
STRICT: NO characters, NO people, NO text, NO letters, NO logos.
1. headers/usa.png - inside a retro chrome diner with red stools and a city skyline through the window
2. headers/japan.png - a wooden sushi bar with paper lanterns and cherry blossoms outside
3. headers/turkey.png - a kebab shop counter with blue tiles and a view of the Bosphorus with domes and minarets
4. headers/mexico.png - a colourful taqueria counter with papel picado (no letters) and desert hills outside
5. headers/france.png - a Parisian bakery counter with pastries and the Eiffel Tower outside
${SAVE}`);
console.log(fs.readdirSync(DIR).join(' '));
