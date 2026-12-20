import { LevelRunner } from '../core/LevelRunner';
import { LevelData } from '../core/types';

/** Greedy bot: prefers the longest chain of an ingredient the current order still needs. No boosters.
 *  It plays far worse than a person, so its win rate is a floor for how hard a level feels. */
export function botPlay(level: LevelData, seed: number): boolean {
  const run = new LevelRunner(level, seed);
  let guard = 0;
  while (run.state === 'playing' && guard++ < 300) {
    const need = new Set<string>(run.orders.neededTypes());
    const path = run.board.findMove(3, (t) => (need.has(t) ? 6 : t === 'gold' ? 4 : 0)) ?? run.board.findMove(3);
    if (!path) return false;
    run.release(path);
  }
  return run.state === 'deliver' || run.state === 'won';
}

export const seedsFor = (l: LevelData, n: number) => Array.from({ length: l.layout ? 1 : n }, (_, s) => l.seed + s * 31);

export function winRate(l: LevelData, n: number) {
  const seeds = seedsFor(l, n);
  return seeds.filter((s) => botPlay(l, s)).length / seeds.length;
}

/** Difficulty curve as the bot's intended win rate; every 10th level is a spike. */
export function targetRate(id: number) {
  // one continuous climb over all 400 levels: a new country never restarts easy (bot win rate; people do far better)
  const k = (id - 1) / 399;
  let r = 0.62 - 0.5 * Math.pow(k, 0.7); // 62% -> 12%
  if (id <= 10) r = Math.max(r, 0.8); // the first levels teach the game
  if (id % 10 === 0) r -= 0.08;
  return Math.max(0.1, r);
}

