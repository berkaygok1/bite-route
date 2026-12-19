import { IngredientId } from '../core/types';

export interface CourierDef { id: string; name: string; species: string; unlock: number; ability: string; portrait: string; scene: string }
export const COURIERS: CourierDef[] = [
  { id: 'piko', name: 'PİKO', species: 'pigeon', unlock: 0, ability: 'ability_piko', portrait: 'portrait_piko', scene: 'bg_main_menu' },
  { id: 'miso', name: 'MİSO', species: 'cat', unlock: 10, ability: 'ability_miso', portrait: 'portrait_miso', scene: 'bg_usa_preview' },
  { id: 'turbo', name: 'TURBO', species: 'rabbit', unlock: 20, ability: 'ability_turbo', portrait: 'portrait_turbo', scene: 'bg_rush_hour' },
  { id: 'bruno', name: 'BRUNO', species: 'bear', unlock: 30, ability: 'ability_bruno', portrait: 'portrait_bruno', scene: 'bg_giant_order' },
  { id: 'foxy', name: 'FOXY', species: 'fox', unlock: 40, ability: 'ability_foxy', portrait: 'portrait_foxy', scene: 'bg_collection' },
  { id: 'vip', name: 'VIP', species: 'white cat', unlock: 41, ability: 'ability_vip', portrait: '', scene: 'bg_vip_order' },
];

/** Restaurant renovation: 15 tasks, each with 3 visual options. `layer` drives the restaurant renderer. */
export interface RenovationTask { id: string; cost: number; layer: string; options: { label: string; tint: number; texture?: string }[] }
const opts3 = (a: string, b: string, c: string, tints = [0xffffff, 0xffd36b, 0x9be37b]) =>
  [a, b, c].map((label, i) => ({ label, tint: tints[i] }));
export const RENOVATION: RenovationTask[] = [
  { id: 'clean', cost: 1, layer: 'dirt', options: opts3('opt_basic', 'opt_shiny', 'opt_fresh') },
  { id: 'walls', cost: 2, layer: 'walls', options: opts3('opt_stone', 'opt_cream', 'opt_terracotta', [0xfff1d6, 0xffe7b0, 0xffc29a]) },
  { id: 'door', cost: 2, layer: 'door', options: opts3('opt_green', 'opt_red', 'opt_wood', [0x3fae5a, 0xd8392b, 0xa0652e]) },
  { id: 'windows', cost: 2, layer: 'windows', options: opts3('opt_classic', 'opt_arched', 'opt_flower') },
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
];

export interface CountryDef { id: string; name: string; levels: [number, number]; restaurant: string; bg: string; playable: boolean; accent: number }
export const COUNTRIES: CountryDef[] = [
  { id: 'italy', name: 'country_italy', levels: [1, 50], restaurant: 'pizza', bg: 'bg_world_tour', playable: true, accent: 0x13c832 },
  { id: 'usa', name: 'country_usa', levels: [51, 100], restaurant: 'burger', bg: 'bg_usa_preview', playable: false, accent: 0xf52b21 },
  { id: 'japan', name: 'country_japan', levels: [101, 150], restaurant: 'sushi', bg: 'bg_japan_preview', playable: false, accent: 0xf31fc9 },
  { id: 'turkey', name: 'country_turkey', levels: [151, 200], restaurant: 'doner', bg: 'bg_world_tour', playable: false, accent: 0xf52b21 },
  { id: 'mexico', name: 'country_mexico', levels: [201, 250], restaurant: 'taco', bg: 'bg_world_tour', playable: false, accent: 0x13c832 },
  { id: 'france', name: 'country_france', levels: [251, 300], restaurant: 'bakery', bg: 'bg_world_tour', playable: false, accent: 0x1689f8 },
];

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

export const INGREDIENT_TEX: Record<IngredientId | 'gold' | 'key', string> = {
  mushroom: 'ing_mushroom', olive: 'ing_olive', pepperoni: 'ing_pepperoni', basil: 'ing_basil', cheese: 'ing_cheese', tomato: 'ing_tomato', gold: 'ing_cheese', key: 'obs_key',
};
