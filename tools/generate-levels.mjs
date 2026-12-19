// Generates src/data/levels/chapter1.json (Italy, levels 1-50). Data-driven: gameplay code never hardcodes levels.
// Re-run with `npm run levels`, then `npm test` (the simulation test validates completion rates).
import fs from 'node:fs';
import path from 'node:path';

const ALL = ['mushroom', 'olive', 'pepperoni', 'basil', 'cheese', 'tomato'];
let s = 1234567;
const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (a) => a[Math.floor(rnd() * a.length)];

function recipe(types, n, lo, hi) {
  const pool = [...types].sort(() => rnd() - 0.5).slice(0, n);
  return Object.fromEntries(pool.map((t) => [t, lo + Math.floor(rnd() * (hi - lo + 1))]));
}

const TUTORIAL = {
  1: { layout: ['MMMO', 'PBCP', 'OCPB', 'BMOC'], orders: [{ mushroom: 3 }], tutorial: 'connect' },
  2: { layout: ['OOCM', 'PBOC', 'CBPM', 'BCMO'], orders: [{ olive: 3 }, { cheese: 3 }], tutorial: 'diagonal' },
  6: { tutorial: 'boosters' },
  11: { layout: ['CCBT', 'CIIT', 'OBIT', 'MMCB'], orders: [{ mushroom: 5, cheese: 4 }], tutorial: 'ice' },
  16: { layout: ['TTTO', 'CLKL', 'OOBC', 'MCMT'], orders: [{ tomato: 6, olive: 4 }], tutorial: 'lock' },
  21: { layout: ['SBBB', 'MQSO', 'MMQC', 'TCOS'], orders: [{ mushroom: 5, basil: 5 }], tutorial: 'sauce' },
  26: { tutorial: 'box' },
  31: { tutorial: 'big' },
  36: { tutorial: 'conveyor' },
  38: { tutorial: 'oven' },
  41: { tutorial: 'vip' },
};

const levels = [];
for (let id = 1; id <= 50; id++) {
  const band = Math.ceil(id / 5); // 1..10
  const size = id >= 31 ? 5 : 4;
  const nTypes = id <= 3 ? 4 : id <= 10 ? 5 : size === 5 ? 6 : 5;
  const types = id <= 3 ? ['mushroom', 'olive', 'pepperoni', 'basil', 'cheese'].slice(0, 5) : ALL.slice(0, Math.max(nTypes, 5));
  if (id <= 3) types.splice(4); // 4 types early
  if (id === 2) types.splice(0, types.length, 'olive', 'cheese', 'pepperoni', 'basil', 'mushroom');
  if ([11, 16].includes(id)) types.splice(0, types.length, 'mushroom', 'olive', 'basil', 'cheese', 'tomato');
  if (id === 21) types.splice(0, types.length, 'mushroom', 'olive', 'basil', 'cheese', 'tomato');
  const nPizzas = id <= 2 ? id : id === 50 ? 6 : Math.min(5, 2 + Math.floor(band / 2) + (id % 5 === 0 ? 1 : 0));
  const orders = [];
  for (let i = 0; i < nPizzas; i++) {
    const per = id <= 5 ? 1 : rnd() < 0.55 ? 2 : 1;
    orders.push(recipe(types, per, 3, id <= 10 ? 4 : id <= 30 ? 5 : 6));
  }
  const obstacles = [];
  const cells = [];
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) cells.push({ r, c });
  const free = () => { const i = Math.floor(rnd() * cells.length); return cells.splice(i, 1)[0]; };
  const add = (type, n, hp) => { for (let i = 0; i < n; i++) obstacles.push({ type, ...free(), ...(hp ? { hp } : {}) }); };
  const T = TUTORIAL[id] ?? {};
  if (!T.layout) {
    if (id >= 12 && id <= 15) add('ice', 2 + (id % 3));
    if (id >= 17 && id <= 20) { add('lock', 1 + (id % 2)); }
    if (id >= 22 && id <= 25) add('sauce', 2 + (id % 2));
    if (id >= 26 && id <= 30) add('box', 2 + (id % 3), id >= 28 ? 2 : 1);
    if (id >= 32 && id <= 35) add('ice', 3);
    if (id >= 46 && id <= 50) { add('ice', 2); add('box', 2, 1); add('sauce', id >= 48 ? 2 : 1); if (id % 2 === 0) add('lock', 1); }
    if (id >= 42 && id <= 45) add('burnt', 2);
  }
  // locks need keys: put keys into a layout-free random cell via obstacles list is not possible, so mark via `keys`
  const keys = obstacles.filter((o) => o.type === 'lock').length;
  const total = orders.reduce((n, o) => n + Object.values(o).reduce((a, b) => a + b, 0), 0);
  const perMove = size === 5 ? 3.6 : 3.2;
  const slack = id <= 5 ? 2.0 : id <= 10 ? 1.7 : id <= 20 ? 1.6 : id <= 30 ? 1.5 : 1.45;
  let moves = Math.ceil((total / perMove) * slack + obstacles.length * 0.6 + 2);
  if (id === 1) moves = 15;
  const level = {
    id, country: 'italy', restaurant: 'pizza',
    courier: id >= 41 && id <= 45 ? 'vip' : 'piko',
    size, ingredients: types, moves, orders, seed: 1000 + id * 7919,
    boosters: id < 6 ? [] : id >= 36 ? ['cutter', 'magnet', 'mixer'] : ['cutter', 'oven', 'magnet'],
    coins: 50 + Math.min(70, id * 2),
    difficulty: Math.min(10, band + (obstacles.length ? 1 : 0)),
  };
  if (T.layout) level.layout = T.layout;
  if (T.orders) { level.orders = T.orders; level.moves = id === 1 ? 15 : Math.ceil(level.moves * 1.2); }
  if (T.tutorial) level.tutorial = T.tutorial;
  if (obstacles.length) level.obstacles = obstacles;
  if (keys) level.keys = keys;
  if (id >= 36 && id <= 40) level.conveyorRows = [size - 1];
  if (id >= 38 && id <= 40) level.frozenOven = { ingredient: pick(types), count: 4 };
  if (id >= 41 && id <= 45 && id % 2 === 1) { level.mode = 'vip'; level.moves += 3; }
  if (id === 50) { level.moves += 4; level.tutorial = level.tutorial ?? 'finale'; }
  levels.push(level);
}
const out = path.resolve(import.meta.dirname, '../src/data/levels/chapter1.json');
fs.writeFileSync(out, JSON.stringify({ chapter: 1, country: 'italy', levels }, null, 1));
console.log('wrote', levels.length, 'levels ->', out);

// chapters 2-6: same 50-level structure per country (no tutorials), new seeds, slightly tighter move budgets
const COUNTRIES = ['usa', 'japan', 'turkey', 'mexico', 'france'];
// same slot order as src/data/gameData.ts COUNTRY_INGREDIENTS (italy pizza set -> country set)
const ITALY = ['mushroom', 'olive', 'pepperoni', 'basil', 'cheese', 'tomato'];
const SETS = {
  usa: ['bun', 'patty', 'lettuce', 'cheddar', 'onion', 'pickle'],
  japan: ['rice', 'salmon', 'tuna', 'nori', 'cucumber', 'shrimp'],
  turkey: ['lavash', 'doner', 'parsley', 'green_pepper', 'lemon', 'tomato'],
  mexico: ['tortilla', 'beans', 'chicken', 'avocado', 'chili', 'corn'],
  france: ['crepe', 'strawberry', 'chocolate', 'banana', 'cream', 'blueberry'],
};
COUNTRIES.forEach((country, ci) => {
  const ch = ci + 2;
  const tight = 1 - 0.012 * (ci + 1);
  const list = levels.map((l) => {
    const id = l.id + 50 * (ch - 1);
    const { tutorial, layout, ...rest } = l;
    const swap = (k) => SETS[country][ITALY.indexOf(k)] ?? k;
    rest.ingredients = rest.ingredients.map(swap);
    rest.orders = rest.orders.map((o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [swap(k), v])));
    if (rest.frozenOven) rest.frozenOven = { ...rest.frozenOven, ingredient: swap(rest.frozenOven.ingredient) };
    const lv = { ...rest, id, country, seed: 1000 + id * 7919, moves: Math.max(8, Math.round(l.moves * tight)), coins: l.coins + 10 * (ci + 1), difficulty: Math.min(10, l.difficulty + ci + 1) };
    return lv;
  });
  const file = path.resolve(import.meta.dirname, `../src/data/levels/chapter${ch}.json`);
  fs.writeFileSync(file, JSON.stringify({ chapter: ch, country, levels: list }, null, 1));
  console.log('wrote', list.length, 'levels ->', file);
});
