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
  // the bot's win rate; people play far better. Levels 1-10 teach, 11-50 ramp up, past 50 it gets very hard and keeps climbing
  let r: number;
  if (id <= 10) r = 0.8;
  else if (id <= 50) r = 0.6 - ((id - 11) / 39) * 0.3; // 60% -> 30%
  else r = 0.2 - 0.14 * Math.pow((id - 51) / 449, 0.6); // 20% -> 6% at level 500
  if (id % 10 === 0) r -= id > 50 ? 0.04 : 0.08;
  return Math.max(0.05, r);
}


