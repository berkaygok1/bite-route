import { CHEST_CONTENTS, ECONOMY, RewardItem } from '../config/economyConfig';
import { BoosterId } from '../core/types';
import { ACH_TRACKS, achDone, achGoal, achReward, ACHIEVEMENTS, COUNTRIES, COURIERS, RENOVATION, VEHICLES } from '../data/gameData';
import { LAST_PLAYABLE } from '../data/levels';
import { leagueReward, leagueTable, rankOf, WEEK, weekId, weekStart } from './League';

export const SAVE_VERSION = 3;
const KEY = 'biteroute.save';

export interface SaveData {
  version: number;
  currentLevel: number;
  completed: Record<string, number>;
  stars: number;
  coins: number;
  gems: number;
  lives: number;
  streak: number; // levels cleared for the first time in a row
  livesTs: number; // when the refill timer for the next life started (ms epoch)
  livesInfUntil: number; // unlimited lives until this time (ms epoch), from timed gifts
  boosters: Record<BoosterId, number>;
  couriers: { unlocked: string[]; selected: string };
  vehicles: { owned: string[]; selected: string };
  restaurantName: string;
  league: { week: number; points: number; lastRank: number; lastGems: number }; // weekly league (see systems/League.ts)
  renovation: { done: string[]; choices: Record<string, number> };
  countries: string[];
  daily: { next: number; last: string };
  events: { race: number; raceAi: number[]; raceClaimed: boolean; chef: number; chefClaimed: number; rushBest: number; vipDone: boolean; giantDone: boolean };
  settings: { lang: 'tr' | 'en'; sound: boolean; vibration: boolean; reducedFx: boolean };
  tutorials: string[];
  achievements: string[];
  stats: { levelsWon: number; pizzas: number; longestChain: number; renovations: number; customers: number; minigames: number };
  achTier: Record<string, number>; // endless achievement tracks: next tier to claim
  mini: MiniDay; // side-game plays today
}

export const MINI_KINDS = ['wheel', 'memory', 'dash', 'catch', 'stack', 'slice', 'simon'] as const;
export type MiniKind = (typeof MINI_KINDS)[number];
/** free plays per day for each side game (an ad gives one more) */
export const MINI_FREE: Record<MiniKind, number> = { wheel: 1, memory: 3, dash: 3, catch: 3, stack: 3, slice: 3, simon: 3 };
/** plays used today and the one ad bonus, per side game */
export type MiniDay = { day: string } & Record<MiniKind, number> & Record<`${MiniKind}Bonus`, number>;
const freshMini = (day: string) => Object.fromEntries([['day', day], ...MINI_KINDS.flatMap((k) => [[k, 0], [`${k}Bonus`, 0]])]) as MiniDay;

export function defaults(): SaveData {
  return {
    version: SAVE_VERSION,
    currentLevel: 1,
    completed: {},
    stars: ECONOMY.startStars,
    coins: ECONOMY.startCoins,
    gems: ECONOMY.startGems,
    lives: ECONOMY.maxLives,
    streak: 0,
    livesTs: 0,
    livesInfUntil: 0,
    boosters: { ...ECONOMY.startBoosters },
    couriers: { unlocked: ['gigi'], selected: 'gigi' },
    vehicles: { owned: ['classic'], selected: 'classic' },
    restaurantName: '',
    league: { week: 0, points: 0, lastRank: 0, lastGems: 0 },
    renovation: { done: [], choices: {} },
    countries: ['italy'],
    daily: { next: 0, last: '' },
    events: { race: 0, raceAi: [0, 0, 0], raceClaimed: false, chef: 0, chefClaimed: 0, rushBest: 0, vipDone: false, giantDone: false },
    settings: { lang: 'tr', sound: true, vibration: true, reducedFx: false },
    tutorials: [],
    achievements: [],
    stats: { levelsWon: 0, pizzas: 0, longestChain: 0, renovations: 0, customers: 0, minigames: 0 },
    achTier: {},
    mini: freshMini(''),
  };
}

/** v1 -> v2: v1 stored `starsTotal` and `selectedCourier` at top level */
const MIGRATIONS: Record<number, (d: any) => any> = {
  1: (d) => ({ ...d, stars: d.starsTotal ?? 0, couriers: { unlocked: ['piko'], selected: d.selectedCourier ?? 'piko' }, version: 2 }),
  // v2 -> v3: Gigi (white cat) becomes the main character; Piko stays unlocked for existing players
  2: (d) => ({ ...d, couriers: { unlocked: ['gigi', ...(d.couriers?.unlocked ?? [])], selected: !d.couriers?.selected || d.couriers.selected === 'piko' ? 'gigi' : d.couriers.selected }, version: 3 }),
};

const num = (v: unknown, d: number, min = 0, max = 1e9) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.floor(v))) : d);

/** Merge untrusted stored JSON into safe defaults (type-checked, clamped, no negatives). */
export function validate(raw: any): SaveData {
  const d = defaults();
  if (!raw || typeof raw !== 'object') return d;
  let v = raw;
  while (typeof v.version === 'number' && v.version < SAVE_VERSION && MIGRATIONS[v.version]) v = MIGRATIONS[v.version](v);
  d.currentLevel = num(v.currentLevel, 1, 1, LAST_PLAYABLE);
  if (v.completed && typeof v.completed === 'object') for (const [k, s] of Object.entries(v.completed)) if (/^\d+$/.test(k)) d.completed[k] = num(s, 1, 1, 3);
  d.stars = num(v.stars, d.stars);
  d.coins = num(v.coins, d.coins);
  d.gems = num(v.gems, d.gems);
  d.lives = num(v.lives, d.lives, 0, ECONOMY.maxLives);
  d.streak = num(v.streak, 0, 0, 9999);
  d.livesTs = num(v.livesTs, 0, 0, 1e14);
  d.livesInfUntil = num(v.livesInfUntil, 0, 0, Date.now() + 7 * 86400000); // a gift never lasts longer than a week
  for (const b of Object.keys(d.boosters) as BoosterId[]) d.boosters[b] = num(v.boosters?.[b], d.boosters[b], 0, 999);
  const ids = COURIERS.map((c) => c.id);
  if (Array.isArray(v.couriers?.unlocked)) d.couriers.unlocked = [...new Set(['gigi', ...v.couriers.unlocked.filter((x: string) => ids.includes(x))])];
  if (d.couriers.unlocked.includes(v.couriers?.selected)) d.couriers.selected = v.couriers.selected;
  const lg = v.league ?? {};
  d.league = { week: num(lg.week, 0, 0, 1e6), points: num(lg.points, 0, 0, 1e7), lastRank: num(lg.lastRank, 0, 0, 20), lastGems: num(lg.lastGems, 0, 0, 100) };
  d.restaurantName = typeof v.restaurantName === 'string' ? v.restaurantName.replace(/[<>]/g, '').slice(0, 18) : '';
  const vids = VEHICLES.map((x) => x.id);
  if (Array.isArray(v.vehicles?.owned)) d.vehicles.owned = [...new Set(['classic', ...v.vehicles.owned.filter((x: string) => vids.includes(x))])];
  if (d.vehicles.owned.includes(v.vehicles?.selected)) d.vehicles.selected = v.vehicles.selected;
  const tasks = RENOVATION.map((t) => t.id);
  if (Array.isArray(v.renovation?.done)) d.renovation.done = v.renovation.done.filter((x: string) => tasks.includes(x));
  if (v.renovation?.choices) for (const t of tasks) if (v.renovation.choices[t] !== undefined) d.renovation.choices[t] = num(v.renovation.choices[t], 0, 0, 2);
  if (Array.isArray(v.countries)) d.countries = [...new Set(['italy', ...v.countries.filter((x: unknown) => typeof x === 'string')])];
  d.daily = { next: num(v.daily?.next, 0, 0, 6), last: typeof v.daily?.last === 'string' ? v.daily.last : '' };
  const e = v.events ?? {};
  d.events = {
    race: num(e.race, 0, 0, 99), raceAi: Array.isArray(e.raceAi) ? [0, 1, 2].map((i) => num(e.raceAi[i], 0, 0, 99)) : [0, 0, 0],
    raceClaimed: !!e.raceClaimed, chef: num(e.chef, 0, 0, 5), chefClaimed: num(e.chefClaimed, 0), rushBest: num(e.rushBest, 0),
    vipDone: !!e.vipDone, giantDone: !!e.giantDone,
  };
  const s = v.settings ?? {};
  d.settings = { lang: s.lang === 'en' ? 'en' : 'tr', sound: s.sound !== false, vibration: s.vibration !== false, reducedFx: !!s.reducedFx };
  if (Array.isArray(v.tutorials)) d.tutorials = v.tutorials.filter((x: unknown) => typeof x === 'string');
  if (Array.isArray(v.achievements)) d.achievements = v.achievements.filter((x: string) => ACHIEVEMENTS.some((a) => a.id === x));
  const st = v.stats ?? {};
  d.stats = { levelsWon: num(st.levelsWon, 0), pizzas: num(st.pizzas, 0), longestChain: num(st.longestChain, 0, 0, 99), renovations: num(st.renovations, 0), customers: num(st.customers, 0), minigames: num(st.minigames, 0) };
  const mi = v.mini ?? {};
  d.mini = freshMini(typeof mi.day === 'string' ? mi.day : '');
  for (const k of MINI_KINDS) { d.mini[k] = num(mi[k], 0, 0, 99); d.mini[`${k}Bonus`] = num(mi[`${k}Bonus`], 0, 0, 1); }
  for (const tr of ACH_TRACKS) if (v.achTier?.[tr.id] !== undefined) d.achTier[tr.id] = num(v.achTier[tr.id], 0, 0, 999);
  return d;
}

export interface Storage { getItem(k: string): string | null; setItem(k: string, v: string): void }

/** Single source of truth for persistent state + all currency transactions (no negative balances, no duplicate rewards). */
export class SaveManager {
  data: SaveData;
  private listeners: (() => void)[] = [];
  constructor(private store: Storage = localStorage) { this.data = this.load(); }

  load(): SaveData {
    try {
      const raw = this.store.getItem(KEY);
      return raw ? validate(JSON.parse(raw)) : defaults();
    } catch {
      try { const bad = this.store.getItem(KEY); if (bad) this.store.setItem(KEY + '.corrupt', bad); } catch { /* ignore */ }
      return defaults();
    }
  }

  save() {
    try { this.store.setItem(KEY, JSON.stringify(this.data)); } catch { /* storage full/blocked: keep playing in memory */ }
    this.listeners.forEach((f) => f());
  }
  onChange(f: () => void) { this.listeners.push(f); return () => (this.listeners = this.listeners.filter((x) => x !== f)); }

  spendCoins(n: number): boolean { if (n < 0 || this.data.coins < n) return false; this.data.coins -= n; this.save(); return true; }
  spendGems(n: number): boolean { if (n < 0 || this.data.gems < n) return false; this.data.gems -= n; this.save(); return true; }
  spendStars(n: number): boolean { if (n < 0 || this.data.stars < n) return false; this.data.stars -= n; this.save(); return true; }
  useBooster(b: BoosterId): boolean { if (this.data.boosters[b] <= 0) return false; this.data.boosters[b]--; this.save(); return true; }
  buyBooster(b: BoosterId): boolean {
    if (!this.spendCoins(ECONOMY.boosterPrices[b])) return false;
    this.data.boosters[b]++; this.save(); return true;
  }

  grant(r: RewardItem) {
    if (r.coins) this.data.coins += r.coins;
    if (r.gems) this.data.gems += r.gems;
    if (r.booster) this.data.boosters[r.booster] += r.boosterCount ?? 1;
    if (r.chest) for (const x of CHEST_CONTENTS[r.chest]) this.grant(x);
    if (r.infLives) this.grantInfiniteLives(r.infLives);
    this.save();
  }

  /** Level finished: first clear gives renovation stars once; replays give reduced coins and never stars. */
  completeLevel(id: number, rating: number, coins: number, pizzas: number, longestChain: number) {
    const key = String(id);
    const first = !this.data.completed[key];
    this.data.completed[key] = Math.max(this.data.completed[key] ?? 0, rating);
    const coinReward = Math.round((first ? coins : coins * ECONOMY.replayCoinFactor) * ECONOMY.levelCoinFactor);
    this.data.coins += coinReward;
    let gems = 0;
    let booster: BoosterId | undefined;
    let infLives = 0;
    if (first) {
      if (rating === 3) gems += ECONOMY.gemsFor3Stars;
      if (id % 10 === 0) gems += ECONOMY.gemsPerMilestone;
      this.data.gems += gems;
      this.data.streak++;
      if (id % 50 === 0) { infLives = ECONOMY.countryInfLives; this.grantInfiniteLives(infLives); } // a whole country done
      if (this.data.streak % ECONOMY.streakForBooster === 0) {
        const cycle: BoosterId[] = ['cutter', 'magnet', 'mixer', 'oven'];
        booster = cycle[Math.floor(id / ECONOMY.streakForBooster) % cycle.length]; // rotates as the player advances
        this.data.boosters[booster]++;
      }
    }
    let stars = 0;
    if (first) { stars = ECONOMY.firstClearStars; this.data.stars += stars; this.data.stats.levelsWon++; }
    this.data.currentLevel = Math.max(this.data.currentLevel, id + 1);
    this.data.stats.pizzas += pizzas;
    this.data.stats.longestChain = Math.max(this.data.stats.longestChain, longestChain);
    // events progress on any win
    this.data.events.chef = Math.min(ECONOMY.chefSteps, this.data.events.chef + 1);
    this.data.events.race++;
    this.data.events.raceAi = this.data.events.raceAi.map((v, i) => v + ((id * 7 + i * 3) % 10 < 4 + i ? 1 : 0));
    // finishing a country's last level opens the next country
    for (const c of COUNTRIES) if (id >= c.levels[0] - 1 && !this.data.countries.includes(c.id)) this.data.countries.push(c.id);
    this.save();
    return { coinReward, stars, first, gems, booster, streak: this.data.streak, infLives };
  }

  /** a lost story level costs a life; event levels are free */
  failLevel(costsLife = true) { this.data.events.chef = 0; if (costsLife) { this.data.streak = 0; this.loseLife(); } else this.save(); }

  /** refills one life per ECONOMY.lifeRegenMin while below the max; returns ms until the next life (0 when full) */
  syncLives(now = Date.now()): number {
    const d = this.data, max = ECONOMY.maxLives, step = ECONOMY.lifeRegenMin * 60000;
    if (d.lives >= max) return 0;
    if (now < d.livesTs) d.livesTs = now; // clock moved back: restart the timer instead of stalling it
    const gained = Math.floor((now - d.livesTs) / step);
    if (gained > 0) { d.lives = Math.min(max, d.lives + gained); d.livesTs += gained * step; this.save(); }
    return d.lives >= max ? 0 : step - (now - d.livesTs);
  }
  /** ms of unlimited lives left (0 when none) */
  infiniteLivesLeft(now = Date.now()) { return Math.max(0, this.data.livesInfUntil - now); }
  grantInfiniteLives(minutes: number, now = Date.now()) {
    this.data.livesInfUntil = Math.min(Math.max(now, this.data.livesInfUntil) + minutes * 60000, now + ECONOMY.maxInfLivesMin * 60000); // gifts stack, capped
    this.data.lives = ECONOMY.maxLives;
    this.save();
  }
  loseLife(now = Date.now()) {
    if (this.infiniteLivesLeft(now) > 0) return; // unlimited lives: losing is free
    this.syncLives(now);
    if (this.data.lives >= ECONOMY.maxLives) this.data.livesTs = now; // timer starts with the first missing life
    this.data.lives = Math.max(0, this.data.lives - 1);
    this.save();
  }
  /** the player's line in the league table */
  leagueName() { return this.data.restaurantName || COURIERS.find((c) => c.id === this.data.couriers.selected)!.name; }
  leagueRows(now = Date.now()) { this.rollLeague(now); return leagueTable(this.data.league.week, this.data.league.points, now, this.leagueName(), this.data.couriers.selected); }
  /** a new week: the finished week pays out by final rank, then points start from zero */
  rollLeague(now = Date.now()) {
    const lg = this.data.league, cur = weekId(now);
    if (lg.week === cur) return;
    if (lg.week && lg.points > 0) {
      const rank = rankOf(leagueTable(lg.week, lg.points, weekStart(lg.week) + WEEK, this.leagueName(), this.data.couriers.selected));
      lg.lastRank = rank; lg.lastGems = leagueReward(rank); this.data.gems += lg.lastGems;
      if (rank <= 3) this.grantInfiniteLives(ECONOMY.leagueInfLives[rank - 1], now);
    }
    lg.week = cur; lg.points = 0;
    this.save();
  }
  /** league points for a win; returns the rank before and after */
  addLeaguePoints(n: number, now = Date.now()) {
    const before = rankOf(this.leagueRows(now));
    this.data.league.points += n;
    this.save();
    return { points: n, before, after: rankOf(this.leagueRows(now)) };
  }

  /** garage: buy a scooter with coins (selects it), or select one already owned */
  buyVehicle(id: string): boolean {
    const v = VEHICLES.find((x) => x.id === id);
    if (!v) return false;
    if (!this.data.vehicles.owned.includes(id)) { if (!this.spendCoins(v.price)) return false; this.data.vehicles.owned.push(id); }
    this.data.vehicles.selected = id; this.save(); return true;
  }

  /** couriers: buy one with coins (selects it), or select one already owned */
  buyCourier(id: string): boolean {
    const c = COURIERS.find((x) => x.id === id), own = this.data.couriers;
    if (!c) return false;
    if (!own.unlocked.includes(id)) { if (!this.spendCoins(c.price)) return false; own.unlocked.push(id); }
    own.selected = id; this.save(); return true;
  }

  refillLives(): boolean {
    if (this.data.lives >= ECONOMY.maxLives || !this.spendCoins(ECONOMY.refillLivesCoins)) return false;
    this.data.lives = ECONOMY.maxLives; this.save(); return true;
  }

  totalRatingStars() { return Object.values(this.data.completed).reduce((a, b) => a + b, 0); }

  statValue(stat: string): number {
    if (stat === 'stars') return this.totalRatingStars();
    if (stat === 'renovations') return this.data.renovation.done.length;
    return (this.data.stats as any)[stat] ?? 0;
  }

  /** daily: one claim per calendar day, 7-day cycle */
  canClaimDaily(today = new Date().toISOString().slice(0, 10)) { return this.data.daily.last !== today; }
  claimDaily(reward: RewardItem, today = new Date().toISOString().slice(0, 10)): boolean {
    if (!this.canClaimDaily(today)) return false;
    this.data.daily.last = today;
    this.data.daily.next = (this.data.daily.next + 1) % 7;
    this.grant(reward);
    return true;
  }

  /** mini-game plays today (resets at midnight) */
  miniToday(today = new Date().toISOString().slice(0, 10)) {
    if (this.data.mini.day !== today) this.data.mini = freshMini(today);
    return this.data.mini;
  }
  /** spend one play (free ones + one bonus from an ad); false when none left today */
  useMini(kind: MiniKind) {
    const m = this.miniToday(), free = MINI_FREE[kind];
    if (m[kind] >= free + m[`${kind}Bonus`]) return false;
    m[kind]++; this.save(); return true;
  }
  addMiniBonus(kind: MiniKind) { this.miniToday()[`${kind}Bonus`] = 1; this.save(); }

  /** claim the current tier of an endless track; returns the reward or null */
  claimTrack(id: string) {
    const tr = ACH_TRACKS.find((x) => x.id === id);
    if (!tr) return null;
    const tier = this.data.achTier[id] ?? 0;
    if (achDone(tr, tier) || this.statValue(tr.stat) < achGoal(tr, tier)) return null;
    const r = achReward(tier);
    this.data.achTier[id] = tier + 1;
    this.data.coins += r.coins; this.data.gems += r.gems;
    this.save();
    return r;
  }

  claimAchievement(id: string): boolean {
    const a = ACHIEVEMENTS.find((x) => x.id === id);
    if (!a || this.data.achievements.includes(id) || this.statValue(a.stat) < a.goal) return false;
    this.data.achievements.push(id);
    this.data.coins += a.coins;
    this.save();
    return true;
  }

  renovate(taskId: string, option: number): boolean {
    const t = RENOVATION.find((x) => x.id === taskId);
    if (!t || this.data.renovation.done.includes(taskId)) return false;
    if (!this.spendStars(t.cost)) return false;
    this.data.renovation.done.push(taskId);
    this.data.renovation.choices[taskId] = option;
    this.data.stats.renovations = this.data.renovation.done.length;
    this.save();
    return true;
  }

  reset() { this.data = defaults(); this.save(); }
}

let instance: SaveManager | null = null;
export const save = () => (instance ??= new SaveManager());
