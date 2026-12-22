import { BoosterId } from '../core/types';

/** All balancing values live here (initial assumptions, tune freely). */
export const ECONOMY = {
  startCoins: 250,
  startGems: 20,
  startStars: 0,
  startBoosters: { cutter: 1, magnet: 1, mixer: 1, oven: 1 } as Record<BoosterId, number>,
  boosterPrices: { cutter: 450, magnet: 600, mixer: 750, oven: 900 } as Record<BoosterId, number>, // a win pays ~75-200 coins: one booster = 3 to 6 wins
  extraMoves: { count: 5, coins: 300 }, // out of moves: +5 for coins (doubles per pack in the same attempt)
  adMoves: 3, // or watch a rewarded ad for +3 (once per attempt)
  firstClearStars: 1,
  replayCoinFactor: 0.25,
  rushCoinsPerOrder: 15,
  vipChestCoins: 300,
  giantCoins: 400,
  raceFinish: 8,
  chefSteps: 5,
  levelCoinFactor: 1.5,
  gemsFor3Stars: 2, // first clear with 3 stars
  gemsPerMilestone: 10, // first clear of every 10th level
  streakForBooster: 3, // first clears in a row (a lost level resets the streak)
  maxLives: 5,
  lifeRegenMin: 30, // one life back every 30 minutes
  refillLivesCoins: 500, // lives are bought with coins, not gems
  // unlimited lives are a rare, earned treat (as in the big match games), never a daily handout:
  countryInfLives: 60, // finishing a country (each 50th level, first clear): 1 hour
  leagueInfLives: [60, 30, 15], // weekly league podium
  maxInfLivesMin: 120, // gifts stack up to 2 hours at most
};

/** infLives: minutes of unlimited lives (a timed gift: 15 min, 30 min, 1 hour...) */
export type RewardItem = { coins?: number; gems?: number; booster?: BoosterId; boosterCount?: number; chest?: 'premium' | 'normal'; infLives?: number };

export const DAILY_REWARDS: RewardItem[] = [
  { coins: 50 },
  { gems: 3 },
  { coins: 100 },
  { booster: 'cutter', boosterCount: 1 },
  { coins: 150 },
  { booster: 'magnet', boosterCount: 1 },
  { chest: 'premium', infLives: 30 },
];

export const CHEST_CONTENTS: Record<'premium' | 'normal', RewardItem[]> = {
  normal: [{ coins: 120 }, { gems: 3 }, { booster: 'mixer', boosterCount: 1 }],
  premium: [{ coins: 300 }, { gems: 10 }, { booster: 'oven', boosterCount: 1 }, { booster: 'magnet', boosterCount: 1 }],
};

/** real-money packs: listed in the shop, purchasing stays disabled until store billing is integrated */
export const IAP_ENABLED = false;
export const PACKS: { id: string; icon: string; coins?: number; gems?: number; price: string }[] = [
  { id: 'coins_s', icon: 'coins_s', coins: 500, price: '₺29,99' },
  { id: 'coins_m', icon: 'coins_m', coins: 1500, price: '₺79,99' },
  { id: 'coins_l', icon: 'coins_l', coins: 5000, price: '₺199,99' },
  { id: 'gems_s', icon: 'gems_s', gems: 50, price: '₺39,99' },
  { id: 'gems_m', icon: 'gems_m', gems: 150, price: '₺99,99' },
  { id: 'gems_l', icon: 'gems_l', gems: 500, price: '₺249,99' },
];
