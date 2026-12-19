import { describe, expect, it } from 'vitest';
import { LevelRunner } from '../core/LevelRunner';
import { LevelData } from '../core/types';
import chapter from '../data/levels/chapter1.json';

const levels = chapter.levels as unknown as LevelData[];

/** Greedy bot: prefers the longest chain of an ingredient the current pizza still needs. No boosters. */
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

describe('chapter 1 data', () => {
  it('has 50 well-formed levels', () => {
    expect(levels.length).toBe(50);
    levels.forEach((l, i) => {
      expect(l.id).toBe(i + 1);
      expect(l.orders.length).toBeGreaterThan(0);
      for (const o of l.orders) for (const ing of Object.keys(o)) expect(l.ingredients).toContain(ing);
    });
    expect(levels.some((l) => l.size === 5)).toBe(true);
  });

  it('every level is completable by a simple bot (simulation)', () => {
    const report: string[] = [];
    const failed: number[] = [];
    for (const l of levels) {
      const seeds = 12;
      let wins = 0;
      for (let s = 0; s < seeds; s++) if (botPlay(l, l.seed + (l.layout ? 0 : s * 31))) wins++;
      report.push(`L${l.id}:${Math.round((wins / seeds) * 100)}%`);
      // tutorials must be winnable; others need a fair win rate for a weak greedy bot
      if (wins / seeds < (l.layout ? 1 : 0.5)) failed.push(l.id);
    }
    console.log('bot win rates', report.join(' '));
    expect(failed).toEqual([]);
  });
});
