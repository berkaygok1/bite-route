import { describe, expect, it } from 'vitest';
import { DAILY_REWARDS } from '../config/economyConfig';
import { SaveManager, validate } from '../systems/SaveManager';

const memory = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m }; };

describe('save system and economy', () => {
  it('starts with configured defaults and survives reload', () => {
    const store = memory();
    const a = new SaveManager(store);
    expect(a.data.coins).toBe(250);
    expect(a.data.gems).toBe(20);
    a.data.coins = 999; a.save();
    expect(new SaveManager(store).data.coins).toBe(999);
  });
  it('recovers from corrupted saves and keeps a backup', () => {
    const store = memory();
    store.setItem('biteroute.save', '{not json');
    const s = new SaveManager(store);
    expect(s.data.coins).toBe(250);
    expect(store.getItem('biteroute.save.corrupt')).toBe('{not json');
  });
  it('validates and clamps tampered values, migrates v1', () => {
    const d = validate({ version: 1, coins: -50, gems: 'x', starsTotal: 7, selectedCourier: 'miso', couriers: undefined, completed: { 3: 9, bad: 2 } });
    expect(d.coins).toBe(0);
    expect(d.gems).toBe(20);
    expect(d.stars).toBe(7);
    expect(d.couriers.selected).toBe('gigi'); // miso not unlocked; Gigi is the main character since v3
    expect(d.completed).toEqual({ 3: 3 });
  });
  it('v2 saves switch from Piko to Gigi but keep their couriers', () => {
    const d = validate({ version: 2, couriers: { unlocked: ['piko', 'miso'], selected: 'piko' } });
    expect(d.couriers.selected).toBe('gigi');
    expect(d.couriers.unlocked).toEqual(expect.arrayContaining(['gigi', 'piko', 'miso']));
    expect(validate({ version: 2, couriers: { unlocked: ['piko', 'miso'], selected: 'miso' } }).couriers.selected).toBe('miso');
  });
  it('prevents negative balances', () => {
    const s = new SaveManager(memory());
    expect(s.spendCoins(10000)).toBe(false);
    expect(s.buyBooster('oven')).toBe(true); // 250
    expect(s.data.coins).toBe(0);
    expect(s.buyBooster('cutter')).toBe(false);
    expect(s.spendGems(21)).toBe(false);
  });
  it('renovation stars only on first clear; replay gives reduced coins', () => {
    const s = new SaveManager(memory());
    const a = s.completeLevel(1, 3, 100, 1, 3);
    const b = s.completeLevel(1, 3, 100, 1, 3);
    expect(a.stars).toBe(1);
    expect(b.stars).toBe(0);
    expect(b.coinReward).toBe(25);
    expect(s.data.stars).toBe(1);
  });
  it('daily reward cannot be claimed twice per day', () => {
    const s = new SaveManager(memory());
    expect(s.claimDaily(DAILY_REWARDS[0], '2026-12-19')).toBe(true);
    expect(s.claimDaily(DAILY_REWARDS[1], '2026-12-19')).toBe(false);
    expect(s.claimDaily(DAILY_REWARDS[1], '2026-12-20')).toBe(true);
    expect(s.data.daily.next).toBe(2);
  });
  it('decoration choice persists; renovation needs stars and cannot repeat', () => {
    const store = memory();
    const s = new SaveManager(store);
    expect(s.renovate('sign', 2)).toBe(false);
    s.data.stars = 5;
    expect(s.renovate('sign', 2)).toBe(true);
    expect(s.renovate('sign', 1)).toBe(false);
    const r = new SaveManager(store);
    expect(r.data.renovation.choices.sign).toBe(2);
    expect(r.data.stars).toBe(2);
  });
  it('unlocks couriers by level and the next chapter after level 50', () => {
    const s = new SaveManager(memory());
    const r = s.completeLevel(10, 3, 50, 2, 4);
    expect(r.unlocked).toContain('miso');
    s.completeLevel(50, 3, 50, 6, 4);
    expect(s.data.countries).toContain('usa');
    expect(s.data.couriers.unlocked).toEqual(expect.arrayContaining(['bruno', 'foxy', 'vip']));
  });
  it('achievements claim once', () => {
    const s = new SaveManager(memory());
    expect(s.claimAchievement('ach_first_win')).toBe(false);
    s.completeLevel(1, 2, 10, 1, 3);
    expect(s.claimAchievement('ach_first_win')).toBe(true);
    expect(s.claimAchievement('ach_first_win')).toBe(false);
  });
});
