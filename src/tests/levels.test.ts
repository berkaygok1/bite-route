import { describe, expect, it } from 'vitest';
import { seedsFor, botPlay, targetRate } from './bot';
import { LEVELS } from '../data/levels';

const levels = LEVELS;

describe('level data (6 countries)', () => {
  it('has 500 well-formed levels', { timeout: 60000 }, () => {
    expect(levels.length).toBe(500);
    levels.forEach((l, i) => {
      expect(l.id).toBe(i + 1);
      expect(l.orders.length).toBeGreaterThan(0);
      for (const o of l.orders) for (const ing of Object.keys(o)) expect(l.ingredients).toContain(ing);
    });
    expect(levels.some((l) => l.size === 5)).toBe(true);
  });

  it('every level follows the difficulty curve (simulation)', { timeout: 300000 }, () => {
    const report: string[] = [];
    const failed: string[] = [];
    const byCountry = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (const l of levels) {
      const seeds = seedsFor(l, 24); // same seeds the tuner used, so the check is exact
      const rate = seeds.filter((s) => botPlay(l, s)).length / seeds.length;
      byCountry[Math.floor((l.id - 1) / 50)] += rate / 50;
      report.push(`L${l.id}:${Math.round(rate * 100)}%`);
      // tutorials must always be winnable; others must meet the curve (re-run the tuner after gameplay changes)
      const floor = l.layout ? 1 : targetRate(l.id) - 1e-9;
      if (rate < floor) failed.push(`L${l.id} ${Math.round(rate * 100)}% < ${Math.round(floor * 100)}%`);
    }
    console.log('bot win rates', report.join(' '));
    console.log('avg per country', byCountry.map((r) => Math.round(r * 100) + '%').join(' '));
    expect(failed).toEqual([]);
    expect(byCountry[9]).toBeLessThan(byCountry[0]); // later countries are harder
  });
});
