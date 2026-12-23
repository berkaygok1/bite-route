import { IngredientId } from '../core/types';
import COUNTRY_PROPS from './countryProps.json';

export interface CourierDef { id: string; name: string; species: string; unlock: number; ability: string; portrait: string; scene: string }
/** names are common first/last names from the game's countries: Italy, France, Japan, USA, Brazil, Türkiye, India */
export const COURIERS: CourierDef[] = [
  { id: 'gigi', name: 'GIGI', species: 'white cat', unlock: 0, ability: 'ability_gigi', portrait: 'gigi_idle', scene: 'gigi_vehicle' },
  { id: 'piko', name: 'MARIE', species: 'pigeon', unlock: 5, ability: 'ability_piko', portrait: 'piko_idle', scene: 'piko_vehicle' },
  { id: 'miso', name: 'YUKI', species: 'cat', unlock: 10, ability: 'ability_miso', portrait: 'miso_idle', scene: 'miso_vehicle' },
  { id: 'turbo', name: 'JAMES', species: 'rabbit', unlock: 20, ability: 'ability_turbo', portrait: 'turbo_idle', scene: 'turbo_vehicle' },
  { id: 'bruno', name: 'SILVA', species: 'bear', unlock: 30, ability: 'ability_bruno', portrait: 'bruno_idle', scene: 'bruno_vehicle' },
  { id: 'foxy', name: 'MEHMET', species: 'fox', unlock: 40, ability: 'ability_foxy', portrait: 'foxy_idle', scene: 'foxy_vehicle' },
  { id: 'vip', name: 'PRIYA', species: 'white cat', unlock: 41, ability: 'ability_vip', portrait: 'vip_idle', scene: 'vip_vehicle' },
];

/** Restaurant renovation: 15 tasks, each with 3 visual options. `layer` drives the restaurant renderer. */
export interface RenovationTask { id: string; cost: number; layer: string; room?: 'inside'; country?: string; options: { label: string; tint: number; texture?: string }[] }
const opts3 = (a: string, b: string, c: string, tints = [0xffffff, 0xffd36b, 0x9be37b]) =>
  [a, b, c].map((label, i) => ({ label, tint: tints[i] }));
export const RENOVATION: RenovationTask[] = [
  { id: 'clean', cost: 1, layer: 'dirt', options: opts3('opt_pink', 'opt_yellow', 'opt_white') },
  { id: 'walls', cost: 2, layer: 'walls', options: opts3('opt_stone', 'opt_cream', 'opt_terracotta', [0xfff1d6, 0xffe7b0, 0xffc29a]) },
  { id: 'door', cost: 2, layer: 'door', options: opts3('opt_green', 'opt_red', 'opt_wood', [0x3fae5a, 0xd8392b, 0xa0652e]) },
  { id: 'windows', cost: 2, layer: 'windows', options: opts3('opt_classic', 'opt_green', 'opt_flower') },
  {
    id: 'sign', cost: 3, layer: 'sign', options: [
      { label: 'opt_sign_red', tint: 0xffffff, texture: 'sign_red' },
      { label: 'opt_sign_wood', tint: 0xffffff, texture: 'sign_wood' },
      { label: 'opt_sign_blue', tint: 0xffffff, texture: 'sign_blue' },
    ],
  },
  { id: 'awning', cost: 3, layer: 'awning', options: opts3('opt_red', 'opt_green', 'opt_blue', [0xf52b21, 0x13c832, 0x1689f8]) },
  { id: 'plants', cost: 3, layer: 'plants', options: opts3('opt_pink', 'opt_yellow', 'opt_white', [0xf31fc9, 0xffc52b, 0xffffff]) },
  { id: 'tables', cost: 3, layer: 'tables', options: opts3('opt_red', 'opt_blue', 'opt_green', [0xf52b21, 0x1689f8, 0x13c832]) },
  { id: 'oven', cost: 4, layer: 'oven', options: opts3('opt_brick', 'opt_stone', 'opt_copper') },
  { id: 'counter', cost: 3, layer: 'counter', options: opts3('opt_wood', 'opt_marble', 'opt_tile') },
  { id: 'lights', cost: 3, layer: 'lights', options: opts3('opt_warm', 'opt_gold', 'opt_color', [0xffd36b, 0xffc52b, 0xff7bd5]) },
  { id: 'kitchen', cost: 4, layer: 'kitchen', options: opts3('opt_classic', 'opt_modern', 'opt_rustic') },
  { id: 'garden', cost: 4, layer: 'garden', options: opts3('opt_roses', 'opt_lavender', 'opt_lemon', [0xf31fc9, 0xa67bff, 0xffe14d]) },
  { id: 'fountain', cost: 4, layer: 'fountain', options: opts3('opt_stone', 'opt_marble', 'opt_gold') },
  { id: 'grand', cost: 5, layer: 'grand', options: opts3('opt_classic', 'opt_festive', 'opt_night') },
  // second stage: the dining room inside (one prop each, the options recolour it)
  ...(['dining', 'chandelier', 'painting', 'bar', 'aquarium', 'piano', 'jukebox', 'cakes'] as const).map((id, i) => ({
    id: `in_${id}`, cost: 4 + Math.floor(i / 3), layer: id, room: 'inside' as const,
    options: opts3('opt_classic', 'opt_gold', 'opt_color', [0xffffff, 0xffe08a, 0xffb3e6]),
  })),
];
// every other country has its own restaurant with six sidewalk decorations (<country>_<prop>)
RENOVATION.push(...Object.entries(COUNTRY_PROPS as Record<string, string[]>).flatMap(([c, list]) => list.map((k, i) => ({
  id: `${c}_${k}`, cost: 3 + (i % 3), layer: k, country: c,
  options: opts3('opt_classic', 'opt_gold', 'opt_color', [0xffffff, 0xffe08a, 0xffb3e6]),
}))));
export { COUNTRY_PROPS };
export const INTERIOR = ['dining', 'chandelier', 'painting', 'bar', 'aquarium', 'piano', 'jukebox', 'cakes'] as const;

export interface CountryDef { id: string; name: string; levels: [number, number]; restaurant: string; bg: string; playable: boolean; accent: number }
export const COUNTRIES: CountryDef[] = [
  { id: 'italy', name: 'country_italy', levels: [1, 50], restaurant: 'pizza', bg: 'bg_italy', playable: true, accent: 0x13c832 },
  { id: 'usa', name: 'country_usa', levels: [51, 100], restaurant: 'burger', bg: 'bg_usa', playable: true, accent: 0xf52b21 },
  { id: 'japan', name: 'country_japan', levels: [101, 150], restaurant: 'sushi', bg: 'bg_japan', playable: true, accent: 0xf31fc9 },
  { id: 'turkey', name: 'country_turkey', levels: [151, 200], restaurant: 'doner', bg: 'bg_turkey', playable: true, accent: 0xf52b21 },
  { id: 'mexico', name: 'country_mexico', levels: [201, 250], restaurant: 'taco', bg: 'bg_mexico', playable: true, accent: 0x13c832 },
  { id: 'france', name: 'country_france', levels: [251, 300], restaurant: 'bakery', bg: 'bg_france', playable: true, accent: 0x1689f8 },
  { id: 'china', name: 'country_china', levels: [301, 350], restaurant: 'noodles', bg: 'bg_china', playable: true, accent: 0xf52b21 },
  { id: 'india', name: 'country_india', levels: [351, 400], restaurant: 'curry', bg: 'bg_india', playable: true, accent: 0xff9a1a },
  { id: 'brazil', name: 'country_brazil', levels: [401, 450], restaurant: 'acai', bg: 'bg_brazil', playable: true, accent: 0x13c832 },
  { id: 'korea', name: 'country_korea', levels: [451, 500], restaurant: 'bibimbap', bg: 'bg_korea', playable: true, accent: 0x1689f8 },
];

/** the country a level belongs to */
export const countryOf = (level: number) => COUNTRIES.find((c) => level >= c.levels[0] && level <= c.levels[1]) ?? COUNTRIES[COUNTRIES.length - 1];

/** endless achievement tracks: each claim moves the track to its next, higher goal (past the list: +step forever) */
export interface AchTrack { id: string; stat: string; goals: number[]; step: number; max?: number }
export const ACH_TRACKS: AchTrack[] = [
  { id: 'ach_t_wins', stat: 'levelsWon', goals: [1, 10, 25, 50, 100, 150, 200, 300, 400, 500], step: 100, max: 500 },
  { id: 'ach_t_dishes', stat: 'pizzas', goals: [25, 100, 250, 500, 1000, 2000], step: 1500 },
  { id: 'ach_t_chain', stat: 'longestChain', goals: [5, 6, 7, 8, 9, 10, 12], step: 2, max: 49 },
  { id: 'ach_t_decor', stat: 'renovations', goals: [3, 10, 20, 40, 60], step: 10, max: 65 },
  { id: 'ach_t_customers', stat: 'customers', goals: [1, 10, 30, 75, 150], step: 100 },
  { id: 'ach_t_minigames', stat: 'minigames', goals: [1, 10, 25, 50, 100], step: 100 },
];
export const achGoal = (tr: AchTrack, tier: number) => Math.min(tr.max ?? Infinity, tier < tr.goals.length ? tr.goals[tier] : tr.goals[tr.goals.length - 1] + tr.step * (tier - tr.goals.length + 1));
/** a track is finished only when its capped goal is already claimed */
export const achDone = (tr: AchTrack, tier: number) => tr.max !== undefined && tier > 0 && achGoal(tr, tier - 1) >= tr.max;
export const achReward = (tier: number) => ({ coins: 60 * (tier + 1), gems: (tier + 1) % 3 === 0 ? 5 : 0 });

export interface AchievementDef { id: string; stat: 'levelsWon' | 'pizzas' | 'longestChain' | 'renovations' | 'stars'; goal: number; coins: number }
export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'ach_first_win', stat: 'levelsWon', goal: 1, coins: 50 },
  { id: 'ach_ten_wins', stat: 'levelsWon', goal: 10, coins: 100 },
  { id: 'ach_chapter', stat: 'levelsWon', goal: 50, coins: 500 },
  { id: 'ach_pizzas', stat: 'pizzas', goal: 50, coins: 150 },
  { id: 'ach_chain7', stat: 'longestChain', goal: 7, coins: 120 },
  { id: 'ach_renovate', stat: 'renovations', goal: 5, coins: 150 },
  { id: 'ach_all_stars', stat: 'stars', goal: 120, coins: 300 },
];

/** texture key for any board piece kind */
export const INGREDIENT_TEX = new Proxy({} as Record<string, string>, {
  get: (_, k) => (k === 'key' ? 'obs_key' : k === 'gold' ? 'ing_salt' : `ing_${String(k)}`),
});

/** what each country cooks, and its 6 board ingredients (same slot order as Italy's pizza set) */
export const COUNTRY_INGREDIENTS: Record<string, IngredientId[]> = {
  italy: ['mushroom', 'olive', 'pepperoni', 'basil', 'cheese', 'tomato'],
  usa: ['bun', 'patty', 'lettuce', 'cheddar', 'onion', 'pickle'],
  japan: ['rice', 'salmon', 'tuna', 'nori', 'cucumber', 'shrimp'],
  turkey: ['lavash', 'doner', 'parsley', 'green_pepper', 'lemon', 'tomato'],
  mexico: ['tortilla', 'beans', 'chicken', 'avocado', 'chili', 'corn'],
  france: ['crepe', 'strawberry', 'chocolate', 'banana', 'cream', 'blueberry'],
  china: ['noodles', 'dumpling', 'bokchoy', 'egg', 'springonion', 'shiitake'],
  india: ['naan', 'paneer', 'chickpea', 'curry_leaf', 'mango', 'pepper'],
  brazil: ['acai', 'granola', 'kiwi', 'coconut', 'papaya', 'passionfruit'],
  korea: ['kimchi', 'bulgogi', 'sprouts', 'carrot', 'gochujang', 'fried_egg'],
};

/** delivery scooters: bought with coins in the garage, shown on deliveries */
export const VEHICLES: { id: string; price: number }[] = [
  { id: 'classic', price: 0 }, { id: 'mint', price: 800 }, { id: 'sport', price: 1500 },
  { id: 'pizza', price: 2200 }, { id: 'electric', price: 3500 }, { id: 'gold', price: 6000 },
];
/** dish base, finished-order package and counter header per country (Italy uses the pizza art) */
/** how ordered ingredients are laid on the dish: ring = pizza-style toppings, stack = burger layers, rows = pieces lined up */
export type DishLayout = { kind: 'ring'; cy: number; rx: number; ry: number } | { kind: 'stack'; baseY: number } | { kind: 'rows'; rowY: [number, number] };
// y offsets are measured on each dish image at 470 px wide (bun top, board surface, tortilla centre, bowl opening)
const LAYOUT: Record<string, DishLayout> = {
  usa: { kind: 'stack', baseY: -22 },
  china: { kind: 'ring', cy: -46, rx: 145, ry: 48 },
  india: { kind: 'ring', cy: 16, rx: 140, ry: 48 },
  brazil: { kind: 'ring', cy: -50, rx: 145, ry: 46 },
  korea: { kind: 'ring', cy: -58, rx: 122, ry: 38 },
  japan: { kind: 'rows', rowY: [-74, -44] },
  mexico: { kind: 'rows', rowY: [-45, 25] },
};
export const COUNTRY_ART = (c: string) => ({
  ...(c === 'italy' || !c
    ? { dish: 'pizza_base', pack: 'obs_box', header: 'bg_gameplay_header' }
    : { dish: `dish_${c}`, pack: `pack_${c}`, header: `hdr_${c}` }),
  layout: LAYOUT[c] ?? ({ kind: 'ring', cy: -6, rx: 137, ry: 60 } as DishLayout),
});
