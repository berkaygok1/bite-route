export const BASE_INGREDIENTS = ['mushroom', 'olive', 'pepperoni', 'basil', 'cheese', 'tomato'] as const;
/** ingredient ids are per-country (see COUNTRY_INGREDIENTS); Italy's pizza set is BASE_INGREDIENTS */
export type IngredientId = string;
export type PieceKind = IngredientId | 'gold' | 'key';
export type SpecialKind = 'cutter_h' | 'cutter_v' | 'cheese';
export type ObstacleType = 'ice' | 'lock' | 'box' | 'sauce' | 'burnt' | 'popcorn' | 'void';
export type BoosterId = 'cutter' | 'magnet' | 'mixer' | 'oven';

export interface Piece { id: number; kind: PieceKind; special?: SpecialKind }
/** popcorn: a kettle with a fuse (moves); a match next to it pops it (clears 3x3), letting the fuse run out burns cells */
export interface Obstacle { type: ObstacleType; hp: number; fuse?: number }
export interface Cell { piece: Piece | null; obstacle: Obstacle | null }
export interface Pos { r: number; c: number }

export type Recipe = Partial<Record<IngredientId, number>>;

export interface LevelData {
  id: number;
  country: string;
  restaurant: string;
  courier: string;
  size: number;
  ingredients: IngredientId[];
  moves: number;
  timer?: number;
  orders: Recipe[];
  /** rows of the board; '.' random, letters = ingredient, I=ice, L=lock, K=key, S=sauce, Q=box, X=burnt (obstacle cells hold a random ingredient) */
  layout?: string[];
  /** board outline: '#' marks a cell that is not part of the board (shaped boards: diamond, ring, heart...) */
  shape?: string[];
  obstacles?: { type: ObstacleType; r: number; c: number; hp?: number; fuse?: number }[];
  keys?: number;
  conveyorRows?: number[];
  frozenOven?: { ingredient: IngredientId; count: number };
  seed: number;
  boosters: BoosterId[];
  tutorial?: string;
  coins: number;
  difficulty: number;
  mode?: 'normal' | 'vip' | 'giant' | 'rush';
}

export const LETTER: Record<string, IngredientId> = { M: 'mushroom', O: 'olive', P: 'pepperoni', B: 'basil', C: 'cheese', T: 'tomato' };
