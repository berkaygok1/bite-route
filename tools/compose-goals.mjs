// Finished dish of each country for the level start card, stacked from the game's own dish, topping and burger layer art.
// Italy's is a drawn picture (art/generated/goals/italy.png, see install-art.mjs). Run: node tools/compose-goals.mjs
import sharp from 'sharp';
import fs from 'node:fs';

const A = 'public/assets/', W = 900, H = 900;
const pic = (k) => [`${A}toppings/${k}.webp`, `${A}ingredients/${k}.webp`].find((f) => fs.existsSync(f));
/** [ingredient, x, y, width]: x, y = centre as fractions of the dish picture's width, from its middle */
const D = {
  japan: [['nori', -0.31, -0.13, 0.2], ['cucumber', -0.11, -0.14, 0.2], ['nori', 0.09, -0.14, 0.2], ['salmon', -0.3, 0.03, 0.25], ['shrimp', -0.08, 0.02, 0.25], ['tuna', 0.14, 0.02, 0.25]],
  turkey: [['tomato', -0.2, -0.11, 0.2], ['doner', 0.02, -0.1, 0.27], ['green_pepper', 0.25, -0.08, 0.2], ['doner', -0.24, 0.05, 0.27], ['parsley', 0, 0.04, 0.22], ['lemon', 0.24, 0.07, 0.2], ['tomato', 0.05, 0.15, 0.18]],
  mexico: [['chicken', -0.18, -0.1, 0.25], ['corn', 0.04, -0.12, 0.19], ['avocado', 0.22, -0.05, 0.22], ['beans', -0.2, 0.06, 0.2], ['chicken', 0.02, 0.04, 0.25], ['chili', 0.2, 0.1, 0.18], ['avocado', -0.06, 0.13, 0.2]],
  france: [['banana', -0.2, -0.09, 0.22], ['strawberry', 0.02, -0.11, 0.22], ['blueberry', 0.23, -0.06, 0.18], ['chocolate', -0.2, 0.08, 0.19], ['cream', 0.02, 0.02, 0.25], ['strawberry', 0.22, 0.09, 0.2], ['blueberry', 0.02, 0.15, 0.15]],
  china: [['bokchoy', -0.25, -0.13, 0.23], ['shiitake', 0.02, -0.17, 0.2], ['egg', 0.25, -0.12, 0.22], ['dumpling', -0.13, -0.02, 0.25], ['dumpling', 0.12, -0.02, 0.25], ['springonion', 0, -0.07, 0.15]],
  india: [['naan', -0.27, 0, 0.32], ['paneer', 0, 0.0, 0.26], ['chickpea', 0.24, -0.02, 0.24], ['mango', 0.27, 0.11, 0.19], ['curry_leaf', -0.1, 0.12, 0.17], ['pepper', 0.1, 0.13, 0.17]],
  brazil: [['papaya', -0.25, -0.13, 0.22], ['coconut', 0, -0.17, 0.2], ['kiwi', 0.24, -0.13, 0.21], ['granola', -0.12, -0.03, 0.24], ['passionfruit', 0.12, -0.03, 0.22]],
  korea: [['sprouts', -0.18, -0.13, 0.19], ['bulgogi', 0.03, -0.16, 0.22], ['kimchi', 0.21, -0.11, 0.2], ['carrot', -0.17, -0.01, 0.2], ['gochujang', 0.18, 0, 0.14], ['fried_egg', 0.02, -0.03, 0.24]],
};
const scaled = async (f, w) => { const { data, info } = await sharp(f).trim({ threshold: 1 }).resize({ width: Math.round(w) }).png().toBuffer({ resolveWithObject: true }); return { data, w: info.width, h: info.height }; };
const save = (layers, out) => sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(layers).png().toBuffer()
  .then((b) => sharp(b).trim({ threshold: 1 }).resize(500, 500, { fit: 'inside' }).webp({ quality: 90, alphaQuality: 95, effort: 5 }).toFile(`${A}food/${out}/goal.webp`));
const at = (p, x, y) => ({ input: p.data, left: Math.round(W / 2 + x - p.w / 2), top: Math.round(H / 2 + y - p.h / 2) });
const shade = (w) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(w)}" height="${Math.round(w * 0.5)}"><defs><radialGradient id="g"><stop offset=".4" stop-color="#2a1006" stop-opacity=".45"/><stop offset="1" stop-color="#2a1006" stop-opacity="0"/></radialGradient></defs><ellipse cx="50%" cy="50%" rx="50%" ry="50%" fill="url(#g)"/></svg>`);

for (const [c, tops] of Object.entries(D)) {
  const bw = 800, layers = [at(await scaled(`${A}food/${c}/dish.webp`, bw), 0, 0)];
  for (const [k, x, y, w] of tops) {
    const p = await scaled(pic(k), w * bw), sw = p.w * 1.05;
    layers.push({ input: shade(sw), left: Math.round(W / 2 + x * bw - sw / 2), top: Math.round(H / 2 + y * bw + p.h * 0.36 - sw * 0.25) }, at(p, x * bw, y * bw));
  }
  await save(layers, c);
}
// burger: a tall stack, bottom bun to top bun
const stack = [['patty', 620], ['cheddar', 640], ['pickle', 540], ['onion', 560], ['lettuce', 660], ['bun_top', 620]];
let y = 100; const burger = [at(await scaled(`${A}food/usa/dish_base.webp`, 720), 0, 190)];
for (const [k, w] of stack) { const p = await scaled(`${A}layers/usa/${k}.webp`, w); burger.push(at(p, 0, y)); y -= k === 'patty' ? 58 : k === 'lettuce' ? 88 : 42; }
await save(burger, 'usa');
