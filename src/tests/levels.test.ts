import { describe, expect, it } from 'vitest';
import { seedsFor, botPlay, targetRate, winRate } from './bot';
import { freshBoard, isPlain, LEVELS } from '../data/levels';

const levels = LEVELS;

/** bot win rate per level of country n (1-10), on the same seeds the tuner used, so the check is exact */
const cache = new Map<number, number[]>();
function rates(n: number) {
  if (!cache.has(n)) cache.set(n, levels.slice((n - 1) * 50, n * 50).map((l) => { const seeds = seedsFor(l, 24); return seeds.filter((s) => botPlay(l, s)).length / seeds.length; }));
  return cache.get(n)!;
}
const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;

describe('level data (10 countries)', () => {
  it('has 500 well-formed levels', { timeout: 60000 }, () => {
    expect(levels.length).toBe(500);
    levels.forEach((l, i) => {
      expect(l.id).toBe(i + 1);
      expect(l.orders.length).toBeGreaterThan(0);
      expect(l.orders.some(isPlain), `L${l.id} has a dish without a filling`).toBe(false);
      for (const o of l.orders) for (const ing of Object.keys(o)) expect(l.ingredients).toContain(ing);
    });
    expect(levels.some((l) => l.size === 5)).toBe(true);
  });

  it('boosters are locked only before their lesson (Italy 1-5), never at the start of a new country', () => {
    expect(levels.filter((l) => !l.boosters.length).map((l) => l.id)).toEqual([1, 2, 3, 4, 5]);
  });

  it('every start deals a new board; a lesson keeps its hand-made one until it has been played', () => {
    const lesson = levels.find((l) => l.layout && l.tutorial)!;
    expect(freshBoard(lesson, [])).toBe(lesson);
    const again = freshBoard(lesson, [lesson.tutorial!]);
    expect(again.layout).toBeUndefined();
    expect(new Set(Array.from({ length: 20 }, () => freshBoard(levels[150], []).seed)).size).toBeGreaterThan(15);
    // without the hand-made board those levels must stay as easy as their neighbours
    for (const l of levels.filter((x) => x.layout)) expect(winRate({ ...l, layout: undefined }, 24), `L${l.id}`).toBeGreaterThanOrEqual(targetRate(l.id) - 1e-9);
  });

  // one test per country: `vitest -t "country (2|3|4)$"` runs a part, so the slow simulation can be split over processes
  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])('difficulty curve (simulation) country %i', { timeout: 300000 }, (n) => {
    const r = rates(n);
    // tutorials must always be winnable; others must meet the curve (re-run the tuner after gameplay changes)
    const failed = levels.slice((n - 1) * 50, n * 50).flatMap((l, i) => { const floor = l.layout ? 1 : targetRate(l.id) - 1e-9; return r[i] < floor ? [`L${l.id} ${Math.round(r[i] * 100)}% < ${Math.round(floor * 100)}%`] : []; });
    console.log(`country ${n} average bot win rate ${Math.round(avg(r) * 100)}%`);
    expect(failed).toEqual([]);
  });

  it('the last country is harder than the first', { timeout: 300000 }, () => { expect(avg(rates(10))).toBeLessThan(avg(rates(1))); });
});
