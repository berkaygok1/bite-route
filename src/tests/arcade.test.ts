import { describe, expect, it } from 'vitest';
import { arcadeCoins, LaneSwipe, segmentHitsCircle, simonStep, stackDrop } from '../core/arcade';

describe('arcade event rules', () => {
  it('pizza tower: overhang is cut, near-perfect snaps, a full miss ends', () => {
    expect(stackDrop(500, 300, 505, 300)).toMatchObject({ x: 500, w: 300, perfect: true, miss: false });
    const r = stackDrop(500, 300, 560, 300); // 60 px to the right: 60 px fall off
    expect(r.w).toBe(240);
    expect(r.cut).toBe(60);
    expect(r.x).toBe(530);
    expect(stackDrop(500, 200, 800, 200).miss).toBe(true);
  });
  it("chef's knife: a swipe through an item slices it, a swipe beside it does not", () => {
    expect(segmentHitsCircle(0, 0, 100, 0, 50, 10, 20)).toBe(true);
    expect(segmentHitsCircle(0, 0, 100, 0, 50, 40, 20)).toBe(false);
    expect(segmentHitsCircle(0, 0, 0, 0, 5, 0, 10)).toBe(true); // a tap on it
  });
  it("chef's recipe: right taps advance, the last one finishes the round, a wrong one ends", () => {
    expect(simonStep([2, 0, 3], 0, 2)).toBe('next');
    expect(simonStep([2, 0, 3], 2, 3)).toBe('round');
    expect(simonStep([2, 0, 3], 1, 1)).toBe('wrong');
  });
  it('courier run: one swipe is one lane, a tap goes to the tapped lane', () => {
    const s = new LaneSwipe(1000);
    s.down(200);
    let lane = 0;
    for (let x = 200; x <= 400; x += 10) lane = s.move(x, lane); // a normal swipe from the left lane
    expect(s.up(400, lane)).toBe(1); // stops in the middle
    s.down(200); lane = 0;
    for (let x = 200; x <= 700; x += 10) lane = s.move(x, lane); // a long drag goes on to the far lane
    expect(lane).toBe(2);
    s.down(500);
    expect(s.up(505, 2)).toBe(1);
    expect(new LaneSwipe(1000).up(900, 0)).toBe(0); // the finger that pressed PLAY does not steer
  });
  it('arcade coins are capped', () => {
    expect(arcadeCoins(370)).toBe(37);
    expect(arcadeCoins(99999)).toBe(250);
  });
});
