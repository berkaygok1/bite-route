/// <reference types="node" />
// Difficulty tuner, run on demand only:  TUNE=1 npx vitest run src/tests/tune.test.ts
// For every non-tutorial level it finds the FEWEST moves at which the bot still reaches targetRate(id),
// and writes them back into src/data/levels/chapterN.json. Re-run after `npm run levels`.
import fs from 'node:fs';
import { describe, it } from 'vitest';
import { LevelData } from '../core/types';
import { targetRate, winRate } from './bot';

const SEEDS = 24;

describe.skipIf(!process.env.TUNE)('tune level moves', () => {
  it('fits every level to the difficulty curve', { timeout: 1800000 }, () => {
    for (let ch = Number(process.env.TUNE_FROM ?? 1); ch <= 10; ch++) { // TUNE_FROM=9: only the newest chapters
      const file = `src/data/levels/chapter${ch}.json`;
      const data = JSON.parse(fs.readFileSync(file, 'utf8')) as { levels: LevelData[] };
      for (const l of data.levels) {
        if (l.layout) continue; // tutorials keep their hand-made, always-winnable setup
        const goal = targetRate(l.id);
        let lo = 6, hi = Math.max(l.moves * 2, 20);
        while (winRate({ ...l, moves: hi }, SEEDS) < goal && hi < 120) hi += 10;
        while (lo < hi) { // smallest move count that still meets the goal
          const m = (lo + hi) >> 1;
          if (winRate({ ...l, moves: m }, SEEDS) >= goal) hi = m; else lo = m + 1;
        }
        l.moves = hi;
      }
      fs.writeFileSync(file, JSON.stringify(data, null, 1) + '\n');
      console.log(`chapter ${ch} tuned`);
    }
  });
});
