import { describe, expect, it } from 'vitest';
import { DAILY_REWARDS, ECONOMY } from '../config/economyConfig';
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
  it('saves with the retired couriers fall back to Gigi; bought mascots are kept', () => {
    for (const version of [2, 3]) expect(validate({ version, coins: 900, couriers: { unlocked: ['gigi', 'piko', 'miso'], selected: 'miso' } })).toMatchObject({ coins: 900, couriers: { unlocked: ['gigi'], selected: 'gigi' } });
    expect(validate({ version: 3, couriers: { unlocked: ['gigi', 'wolf'], selected: 'wolf' } }).couriers).toEqual({ unlocked: ['gigi', 'wolf'], selected: 'wolf' });
  });
  it('lives: losing costs one, they refill over time, gems refill all', () => {
    const s = new SaveManager(memory());
    const step = ECONOMY.lifeRegenMin * 60000, t0 = 1_000_000;
    expect(s.data.lives).toBe(ECONOMY.maxLives);
    s.loseLife(t0); s.loseLife(t0 + 1000);
    expect(s.data.lives).toBe(ECONOMY.maxLives - 2);
    expect(s.syncLives(t0 + step - 1)).toBe(1); // timer started at the first loss
    s.syncLives(t0 + step);
    expect(s.data.lives).toBe(ECONOMY.maxLives - 1);
    expect(s.syncLives(t0 + 10 * step)).toBe(0); // capped at max
    expect(s.data.lives).toBe(ECONOMY.maxLives);
    for (let i = 0; i < 9; i++) s.loseLife(t0 + 11 * step);
    expect(s.data.lives).toBe(0);
    s.data.coins = ECONOMY.refillLivesCoins;
    expect(s.refillLives()).toBe(true);
    expect(s.data.lives).toBe(ECONOMY.maxLives);
    expect(s.data.coins).toBe(0);
    expect(validate({ version: 3, lives: 99 }).lives).toBe(ECONOMY.maxLives);
    s.failLevel(false);
    expect(s.data.lives).toBe(ECONOMY.maxLives); // events do not cost lives
    // timed gift: unlimited lives stack, losing is free while active, the gift then simply expires
    s.data.lives = 2;
    s.grantInfiniteLives(15, t0);
    s.grantInfiniteLives(30, t0);
    expect(s.infiniteLivesLeft(t0)).toBe(45 * 60000);
    expect(s.data.lives).toBe(ECONOMY.maxLives);
    s.loseLife(t0 + 1000);
    expect(s.data.lives).toBe(ECONOMY.maxLives);
    expect(s.infiniteLivesLeft(t0 + 46 * 60000)).toBe(0);
    s.loseLife(t0 + 46 * 60000);
    expect(s.data.lives).toBe(ECONOMY.maxLives - 1);
  });
  it('rewards: gems for 3 stars and every 10th level, a booster every 3 first clears in a row', () => {
    const s = new SaveManager(memory());
    const gems0 = s.data.gems, boosters = () => Object.values(s.data.boosters).reduce((a, b) => a + b, 0), b0 = boosters();
    expect(s.completeLevel(8, 3, 100, 1, 3).gems).toBe(ECONOMY.gemsFor3Stars);
    expect(s.completeLevel(9, 1, 100, 1, 3).booster).toBeUndefined();
    const r = s.completeLevel(10, 2, 100, 1, 3);
    expect(r.gems).toBe(ECONOMY.gemsPerMilestone);
    expect(r.booster).toBe('oven'); // floor(10 / 3) % 4
    expect(r.coinReward).toBe(150);
    expect(s.data.gems).toBe(gems0 + ECONOMY.gemsFor3Stars + ECONOMY.gemsPerMilestone);
    expect(boosters()).toBe(b0 + 1);
    expect(s.completeLevel(10, 3, 100, 1, 3).gems).toBe(0); // replays give no gems and do not extend the streak
    s.completeLevel(11, 1, 100, 1, 3); s.failLevel(); // streak broken
    s.completeLevel(12, 1, 100, 1, 3); s.completeLevel(13, 1, 100, 1, 3);
    expect(boosters()).toBe(b0 + 1);
    expect(s.completeLevel(14, 1, 100, 1, 3).booster).toBe('cutter'); // floor(14 / 3) % 4
    expect(boosters()).toBe(b0 + 2);
  });
  it('prevents negative balances', () => {
    const s = new SaveManager(memory());
    expect(s.spendCoins(10000)).toBe(false);
    expect(s.buyBooster('cutter')).toBe(false); // dearer than the starting coins
    s.grant({ coins: ECONOMY.boosterPrices.oven - s.data.coins });
    expect(s.buyBooster('oven')).toBe(true);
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
    expect(b.coinReward).toBe(Math.round(100 * ECONOMY.replayCoinFactor * ECONOMY.levelCoinFactor));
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
  it('level 50 opens the next country but no mascot: those are bought with coins, once', () => {
    const s = new SaveManager(memory());
    s.completeLevel(50, 3, 50, 6, 4);
    expect(s.data.countries).toContain('usa');
    expect(s.data.couriers).toEqual({ unlocked: ['gigi'], selected: 'gigi' });
    s.data.coins = 1200;
    expect(s.buyCourier('bear')).toBe(false); // too expensive
    expect(s.buyCourier('nobody')).toBe(false);
    expect(s.buyCourier('eagle')).toBe(true);
    expect(s.data).toMatchObject({ coins: 200, couriers: { unlocked: ['gigi', 'eagle'], selected: 'eagle' } });
    expect(s.buyCourier('gigi')).toBe(true); // switching back and forth is free
    expect(s.buyCourier('eagle')).toBe(true);
    expect(s.data.coins).toBe(200);
  });
  it('achievements claim once', () => {
    const s = new SaveManager(memory());
    expect(s.claimAchievement('ach_first_win')).toBe(false);
    s.completeLevel(1, 2, 10, 1, 3);
    expect(s.claimAchievement('ach_first_win')).toBe(true);
    expect(s.claimAchievement('ach_first_win')).toBe(false);
  });
});

describe('weekly league', () => {
  it('table is deterministic, rivals grow through the week, the week pays out by rank and resets', async () => {
    const { leagueTable, rankOf, weekStart, WEEK, weekId } = await import('../systems/League');
    const w = 3000, t0 = weekStart(w);
    expect(weekId(t0 + 1000)).toBe(w);
    const early = leagueTable(w, 0, t0 + 3600000, 'me', 'gigi'), late = leagueTable(w, 0, t0 + WEEK - 1, 'me', 'gigi');
    expect(JSON.stringify(leagueTable(w, 0, t0 + 3600000, 'me', 'gigi'))).toBe(JSON.stringify(early));
    expect(late[0].points).toBeGreaterThan(early[0].points);
    expect(rankOf(leagueTable(w, 1e6, t0 + WEEK - 1, 'me', 'gigi'))).toBe(1);
    const s = new SaveManager(memory());
    s.data.league = { week: w, points: 1e6, lastRank: 0, lastGems: 0 };
    const gems = s.data.gems;
    s.rollLeague(t0 + WEEK + 1000);
    expect(s.data.league).toMatchObject({ week: w + 1, points: 0, lastRank: 1, lastGems: 50 });
    expect(s.data.gems).toBe(gems + 50);
  });
});

describe('endless achievements', () => {
  it('claims tier by tier, goals keep rising, rewards grow', async () => {
    const { ACH_TRACKS, achGoal } = await import('../data/gameData');
    const s = new SaveManager(memory());
    const wins = ACH_TRACKS.find((x) => x.id === 'ach_t_wins')!;
    expect(s.claimTrack('ach_t_wins')).toBeNull(); // 0 wins < 1
    s.data.stats.levelsWon = 30;
    expect(s.claimTrack('ach_t_wins')?.coins).toBe(60);
    expect(s.claimTrack('ach_t_wins')?.coins).toBe(120);
    expect(s.claimTrack('ach_t_wins')?.gems).toBe(5); // every third tier also pays gems
    expect(s.claimTrack('ach_t_wins')).toBeNull(); // next goal is 50
    expect(achGoal(wins, 20)).toBe(500); // capped at the number of levels
    const dishes = ACH_TRACKS.find((x) => x.id === 'ach_t_dishes')!;
    expect(achGoal(dishes, 8)).toBeGreaterThan(achGoal(dishes, 7)); // never runs out
  });
});
