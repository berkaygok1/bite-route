import { BoosterId } from '../core/types';

/** All balancing values live here (initial assumptions, tune freely). */
export const ECONOMY = {
  startCoins: 250,
  startGems: 20,
  startStars: 0,
  startBoosters: { cutter: 1, magnet: 1, mixer: 1, oven: 1 } as Record<BoosterId, number>,
  boosterPrices: { cutter: 100, magnet: 150, mixer: 200, oven: 250 } as Record<BoosterId, number>,
  extraMoves: { count: 5, gems: 10 },
  firstClearStars: 1,
  replayCoinFactor: 0.25,
  rushCoinsPerOrder: 15,
  vipChestCoins: 300,
  giantCoins: 400,
  raceFinish: 8,
  chefSteps: 5,
};

export type RewardItem = { coins?: number; gems?: number; booster?: BoosterId; boosterCount?: number; chest?: 'premium' | 'normal' };

export const DAILY_REWARDS: RewardItem[] = [
  { coins: 50 },
  { gems: 3 },
  { coins: 100 },
  { booster: 'cutter', boosterCount: 1 },
  { coins: 150 },
  { booster: 'magnet', boosterCount: 1 },
  { chest: 'premium' },
];

export const CHEST_CONTENTS: Record<'premium' | 'normal', RewardItem[]> = {
  normal: [{ coins: 120 }, { gems: 3 }, { booster: 'mixer', boosterCount: 1 }],
  premium: [{ coins: 300 }, { gems: 10 }, { booster: 'oven', boosterCount: 1 }, { booster: 'magnet', boosterCount: 1 }],
};
