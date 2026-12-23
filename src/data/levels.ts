import { SeededRandom } from '../core/seededRandom';
import { BASE_INGREDIENTS, LevelData, Recipe } from '../core/types';
import chapter1 from './levels/chapter1.json';
import chapter2 from './levels/chapter2.json';
import chapter3 from './levels/chapter3.json';
import chapter4 from './levels/chapter4.json';
import chapter5 from './levels/chapter5.json';
import chapter6 from './levels/chapter6.json';
import chapter7 from './levels/chapter7.json';
import chapter8 from './levels/chapter8.json';
import chapter9 from './levels/chapter9.json';
import chapter10 from './levels/chapter10.json';

/** all 500 levels, 50 per country (Italy, USA, Japan, Türkiye, Mexico, France, China, India, Brazil, Korea) */
export const LEVELS = ([chapter1, chapter2, chapter3, chapter4, chapter5, chapter6, chapter7, chapter8, chapter9, chapter10] as unknown as { levels: LevelData[] }[]).flatMap((c) => c.levels);
export const LAST_PLAYABLE = LEVELS.length;

export const getLevel = (id: number): LevelData => LEVELS[Math.min(Math.max(id, 1), LEVELS.length) - 1];

/** a new random board for every start; a hand-made layout stays only until its lesson has been played */
export function freshBoard(l: LevelData, lessonsDone: readonly string[]): LevelData {
  if (l.layout && l.tutorial && !lessonsDone.includes(l.tutorial)) return l;
  return { ...l, layout: undefined, seed: 1 + Math.floor(Math.random() * 2 ** 31) };
}

/** what a dish already has by itself (bread, rice, noodles, acai...) or only a garnish/sauce: never a whole order */
const PLAIN = new Set(['bun', 'rice', 'lavash', 'tortilla', 'crepe', 'noodles', 'naan', 'acai', 'parsley', 'lemon', 'chili', 'springonion', 'curry_leaf', 'pepper', 'gochujang']);
export const isPlain = (r: Recipe) => Object.keys(r).every((k) => PLAIN.has(k));
/** gives a plain order a real filling from `pool` (`n` picks which one) */
export function withFilling(r: Recipe, pool: readonly string[], n: number): Recipe {
  if (!isPlain(r)) return r;
  const fillings = pool.filter((k) => !PLAIN.has(k)), filling = fillings[n % fillings.length], entries = Object.entries(r) as [string, number][];
  if (entries.length === 1) return { [entries[0][0]]: 3, [filling]: Math.max(3, entries[0][1] - 2) };
  return Object.fromEntries(entries.map(([k, v], i) => [i === entries.length - 1 ? filling : k, v]));
}

/** orders drawn only from `pool`: the ingredients that are actually on the board */
function recipes(seed: number, n: number, lo: number, hi: number, pool: readonly string[] = BASE_INGREDIENTS): Recipe[] {
  const rng = new SeededRandom(seed);
  return Array.from({ length: n }, () => {
    const a = rng.pick(pool);
    const r: Recipe = { [a]: lo + rng.int(hi - lo + 1) };
    if (rng.next() < 0.5) { const b = rng.pick(pool.filter((x) => x !== a)); r[b] = lo + rng.int(hi - lo + 1); }
    return withFilling(r, pool, rng.int(6));
  });
}

const day = () => Math.floor(Date.now() / 86400000);

/** a restaurant customer's quick order: two dishes of this country's food against the clock */
export function customerLevel(country: string, pool: readonly string[], seed: number): LevelData {
  const ings = pool.slice(0, 5);
  return {
    id: 0, country, restaurant: country, courier: 'gigi', size: 4, ingredients: [...ings], moves: 999, timer: 45,
    orders: recipes(seed, 2, 4, 6, ings), seed, boosters: [], coins: 0, difficulty: 3,
  };
}

/** Event levels are generated from the same data schema. */
export function eventLevel(kind: 'rush' | 'vip' | 'giant'): LevelData {
  const seed = 50000 + day() * 13 + kind.length;
  const base: LevelData = {
    id: 0, country: 'italy', restaurant: 'pizza', courier: 'piko', size: 5, ingredients: [...BASE_INGREDIENTS], moves: 30,
    orders: [], seed, boosters: ['cutter', 'magnet', 'mixer'], coins: 0, difficulty: 6,
  };
  if (kind === 'rush') return { ...base, courier: 'turbo', size: 4, ingredients: [...BASE_INGREDIENTS.slice(0, 5)], moves: 999, timer: 60, mode: 'rush', orders: recipes(seed, 40, 3, 3, BASE_INGREDIENTS.slice(0, 5)).map((r) => Object.fromEntries(Object.entries(r).slice(0, 1))) };
  if (kind === 'vip') return { ...base, courier: 'vip', mode: 'vip', moves: 26, orders: recipes(seed, 5, 4, 5), obstacles: [{ type: 'ice', r: 2, c: 2 }, { type: 'box', r: 1, c: 3, hp: 1 }] };
  return { ...base, courier: 'bruno', mode: 'giant', moves: 52, orders: recipes(seed, 10, 3, 4) };
}
