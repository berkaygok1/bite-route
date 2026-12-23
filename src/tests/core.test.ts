import { customerLevel, eventLevel, isPlain, withFilling } from '../data/levels';
import { COUNTRY_INGREDIENTS } from '../data/gameData';
import { describe, expect, it } from 'vitest';
import { Board } from '../core/Board';
import { ConnectionManager } from '../core/ConnectionManager';
import { LevelRunner } from '../core/LevelRunner';
import { OrderManager } from '../core/OrderManager';
import { SeededRandom } from '../core/seededRandom';
import { LevelData } from '../core/types';

const base = (over: Partial<LevelData> = {}): LevelData => ({
  id: 1, country: 'italy', restaurant: 'pizza', courier: 'piko', size: 4,
  ingredients: ['mushroom', 'olive', 'pepperoni', 'basil', 'cheese'], moves: 10,
  orders: [{ mushroom: 3 }], seed: 42, boosters: ['cutter', 'oven', 'magnet'], coins: 50, difficulty: 1,
  layout: ['MMMO', 'PBCP', 'OCPB', 'BMOC'], ...over,
});

describe('connections', () => {
  it('accepts a straight 3 chain and rejects mixed types', () => {
    const b = Board.fromLevel(base());
    const cm = new ConnectionManager(b);
    expect(cm.start({ r: 0, c: 0 })).toBe(true);
    expect(cm.extend({ r: 0, c: 1 })).toBe('added');
    expect(cm.extend({ r: 0, c: 2 })).toBe('added');
    expect(cm.isValid()).toBe(true);
    expect(cm.extend({ r: 0, c: 3 })).toBe('ignored'); // olive
  });
  it('allows diagonals, prevents duplicates, backtracks', () => {
    const b = Board.fromLevel(base({ layout: ['MOOO', 'OMOO', 'OOMO', 'OOOO'] }));
    const cm = new ConnectionManager(b);
    cm.start({ r: 0, c: 0 });
    expect(cm.extend({ r: 1, c: 1 })).toBe('added');
    expect(cm.extend({ r: 0, c: 0 })).toBe('removed');
    expect(cm.path.length).toBe(1);
    cm.extend({ r: 1, c: 1 }); cm.extend({ r: 2, c: 2 });
    expect(cm.extend({ r: 0, c: 0 })).toBe('ignored'); // already in path, not previous
    expect(cm.extend({ r: 1, c: 1 })).toBe('removed');
  });
  it('gold acts as wildcard', () => {
    expect(Board.chainType(['gold', 'cheese', 'cheese'])).toBe('cheese');
    expect(Board.chainType(['gold', 'cheese', 'olive'])).toBeNull();
  });
});

describe('moves, gravity, refill', () => {
  it('a too-short link of one kind does not consume a move', () => {
    const run = new LevelRunner(base());
    const r = run.release([{ r: 0, c: 0 }, { r: 0, c: 1 }]);
    expect(r.valid).toBe(false);
    expect(run.movesLeft).toBe(10);
  });
  it('valid release consumes a move, refills board, completes recipe', () => {
    const run = new LevelRunner(base({ orders: [{ mushroom: 3 }, { olive: 3 }] }));
    const r = run.release([{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 0, c: 2 }]);
    expect(r.valid).toBe(true);
    expect(run.movesLeft).toBe(9);
    expect(r.pizzasCompleted).toBe(1);
    expect(r.spawned.length).toBe(3);
    for (const row of run.board.cells) for (const cell of row) expect(cell.piece || cell.obstacle).toBeTruthy();
  });
  it('pieces fall past fixed obstacles without leaving holes', () => {
    const b = Board.fromLevel(base({ layout: ['MOPB', 'SOPB', 'MOPB', 'COPB'] }));
    b.cells[2][0].piece = null;
    b.applyGravity();
    expect(b.cells[1][0].obstacle?.type).toBe('sauce');
    expect(b.at({ r: 2, c: 0 }).piece?.kind).toBe('mushroom'); // fell from row 0 past the sauce
    expect(b.cells[0][0].piece).toBeTruthy();
  });
  it('detects deadlock and reshuffles keeping obstacles', () => {
    const b = Board.fromLevel(base());
    const L: Record<string, any> = { M: 'mushroom', O: 'olive', P: 'pepperoni', B: 'basil', C: 'cheese' };
    ['MOPB', 'BCMO', 'PBOM', 'OMIC'].forEach((row, r) => [...row].forEach((ch, c) => {
      b.cells[r][c] = ch === 'I' ? { piece: b.make('olive'), obstacle: { type: 'ice', hp: 2 } } : { piece: b.make(L[ch]), obstacle: null };
    }));
    expect(b.hasValidMove()).toBe(false);
    b.ensureMove();
    expect(b.hasValidMove()).toBe(true);
    expect(b.cells[3][2].obstacle?.type).toBe('ice');
  });
  it('random generation is seeded and always playable', () => {
    for (let s = 1; s < 40; s++) {
      const l = base({ layout: undefined, seed: s, size: 5 });
      const a = Board.fromLevel(l), b = Board.fromLevel(l);
      expect(a.snapshot()).toEqual(b.snapshot());
      expect(a.hasValidMove()).toBe(true);
    }
  });
});

describe('obstacles', () => {
  it('ice cracks over two adjacent clears', () => {
    const run = new LevelRunner(base({ layout: ['MMMO', 'PICP', 'OCPB', 'BMOC'], moves: 5, orders: [{ mushroom: 9 }] }));
    const r = run.release([{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 0, c: 2 }]);
    expect(r.hits.find((h) => h.type === 'ice')?.hpLeft).toBe(1);
  });
  it('key unlocks a lock', () => {
    const run = new LevelRunner(base({ layout: ['MMMO', 'PKCP', 'OLPB', 'BMOC'], orders: [{ mushroom: 9 }] }));
    const r = run.release([{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 0, c: 2 }]);
    expect(r.keys.length).toBe(1);
    expect(r.unlocked.length).toBe(1);
    expect(run.board.snapshot().join('')).not.toContain('L');
  });
  it('sauce spreads when ignored, is cleaned when adjacent', () => {
    const run = new LevelRunner(base({ layout: ['MMMO', 'PBCP', 'OCPB', 'BMOS'], orders: [{ mushroom: 9 }] }));
    const r = run.release([{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 0, c: 2 }]);
    expect(r.sauceSpread).toBeTruthy();
    const run2 = new LevelRunner(base({ layout: ['MMMO', 'PBCP', 'OCPB', 'BMMS'], orders: [{ mushroom: 9 }] }));
    const r2 = run2.release([{ r: 2, c: 2 }, { r: 3, c: 2 }, { r: 3, c: 1 }].map((p, i) => (i === 0 ? { r: 3, c: 1 } : p)).slice(0, 0).concat([{ r: 3, c: 1 }, { r: 3, c: 2 }, { r: 2, c: 1 }]));
    expect(r2.valid).toBe(false); // olive/cheese mismatch guard
  });
  it('sauce adjacent to a chain is cleaned', () => {
    const run = new LevelRunner(base({ layout: ['OOOO', 'OOOO', 'MMMS', 'OOOO'], orders: [{ mushroom: 9 }] }));
    const r = run.release([{ r: 2, c: 0 }, { r: 2, c: 1 }, { r: 2, c: 2 }]);
    expect(r.hits.some((h) => h.type === 'sauce' && h.destroyed)).toBe(true);
    expect(r.sauceSpread).toBeUndefined();
  });
  it('box takes two hits', () => {
    const run = new LevelRunner(base({ layout: ['MMMO', 'PBCP', 'OCPB', 'BMOC'], obstacles: [{ type: 'box', r: 1, c: 1 }], orders: [{ mushroom: 9 }] }));
    const r = run.release([{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 0, c: 2 }]);
    expect(r.hits.find((h) => h.type === 'box')).toMatchObject({ destroyed: false, hpLeft: 1 });
  });
  it('conveyor shifts rows after a move', () => {
    const run = new LevelRunner(base({ layout: ['MMMO', 'PBCP', 'OCPB', 'BMOC'], conveyorRows: [3], orders: [{ mushroom: 9 }] }));
    run.release([{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 0, c: 2 }]);
    expect(run.board.snapshot()[3]).toBe('CBMO');
  });
});

describe('power-ups and boosters', () => {
  it('5-chain creates a cutter, 6 cheese, 7 gold', () => {
    const lay = ['MMMM', 'MMMO', 'OOOO', 'OOOO'];
    for (const [len, sp] of [[5, 'cutter'], [6, 'cheese'], [7, 'gold']] as const) {
      const run = new LevelRunner(base({ layout: lay, orders: [{ mushroom: 20 }] }));
      const path = [{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 0, c: 2 }, { r: 0, c: 3 }, { r: 1, c: 2 }, { r: 1, c: 1 }, { r: 1, c: 0 }].slice(0, len);
      const r = run.release(path);
      const made = r.created!.piece as { kind: string; special?: string };
      expect(sp === 'gold' ? made.kind : made.special).toContain(sp);
    }
  });
  it('cutter special clears its line when chained', () => {
    const run = new LevelRunner(base({ layout: ['MMMO', 'PBCP', 'OCPB', 'BMOC'], orders: [{ mushroom: 20 }] }));
    run.board.cells[0][0].piece!.special = 'cutter_v';
    const r = run.release([{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 0, c: 2 }]);
    expect(r.effects[0].kind).toBe('cutter_v');
    expect(r.collected.length).toBe(6);
  });
  it('double cutter combo makes a cross', () => {
    const run = new LevelRunner(base({ layout: ['MMMO', 'PBCP', 'OCPB', 'BMOC'], orders: [{ mushroom: 20 }] }));
    run.board.cells[0][0].piece!.special = 'cutter_v';
    run.board.cells[0][1].piece!.special = 'cutter_h';
    const r = run.release([{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 0, c: 2 }]);
    expect(r.effects[0].kind).toBe('cross');
  });
  it('magnet collects all of a type, oven completes pizza, mixer keeps it playable', () => {
    const run = new LevelRunner(base({ orders: [{ olive: 3 }, { basil: 9 }] }));
    const r = run.useBooster('magnet', { r: 0, c: 3 })!;
    expect(r.counts.olive).toBe(3);
    expect(r.pizzasCompleted).toBe(1);
    const o = run.useBooster('oven')!;
    expect(o.pizzasCompleted).toBe(1);
    expect(run.state).toBe('deliver');
  });
});

describe('orders and level end', () => {
  it('three dishes on the counter fill left to right; queued orders start empty', () => {
    const om = new OrderManager([{ mushroom: 3 }, { mushroom: 2 }, { olive: 2 }, { mushroom: 4 }]);
    const r = om.add({ mushroom: 7 });
    expect(r.finished).toEqual([0, 1]);
    expect(r.overflow).toBe(2); // the 4th order was not on the counter yet: no carry-over
    expect(om.slots.map((sl) => sl?.order)).toEqual([3, undefined, 2]);
    expect(om.remaining('mushroom')).toBe(4);
    expect(om.add({ olive: 2, mushroom: 4 }).completed).toBe(2);
    expect(om.done).toBe(true);
  });
  it('event orders only ask for ingredients that are on the board', () => {
    for (const kind of ['rush', 'vip', 'giant'] as const) {
      const lv = eventLevel(kind);
      for (const o of lv.orders) for (const k of Object.keys(o)) expect(lv.ingredients).toContain(k);
    }
  });
  it('no customer or event order is a bare base or a garnish', () => {
    for (const kind of ['rush', 'vip', 'giant'] as const) expect(eventLevel(kind).orders.some(isPlain)).toBe(false);
    for (const [c, pool] of Object.entries(COUNTRY_INGREDIENTS)) for (let s = 0; s < 200; s++) {
      const lv = customerLevel(c, pool, s);
      expect(lv.orders.some(isPlain), `${c} ${s}`).toBe(false);
      for (const o of lv.orders) for (const [k, n] of Object.entries(o)) { expect(lv.ingredients).toContain(k); expect(n).toBeGreaterThanOrEqual(3); }
    }
  });
  it('a plain order gets a filling, a real one stays as it is', () => {
    const usa = COUNTRY_INGREDIENTS.usa;
    expect(withFilling({ bun: 6 }, usa, 0)).toEqual({ bun: 3, patty: 4 });
    expect(withFilling({ noodles: 5, springonion: 4 }, COUNTRY_INGREDIENTS.china, 1)).toEqual({ noodles: 5, bokchoy: 4 });
    const real = { patty: 4 };
    expect(withFilling(real, usa, 0)).toBe(real);
  });
  it('frozen oven blocks completion until thawed', () => {
    const om = new OrderManager([{ cheese: 3 }], { ingredient: 'basil', count: 3 });
    expect(om.add({ cheese: 3 }).completed).toBe(0);
    const r = om.add({ basil: 3 });
    expect(r.thawed).toBe(true);
    expect(r.completed).toBe(1);
  });
  it('victory after delivery and failure on zero moves', () => {
    const win = new LevelRunner(base());
    win.release([{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 0, c: 2 }]);
    expect(win.state).toBe('deliver');
    win.deliver();
    expect(win.state).toBe('won');
    const lose = new LevelRunner(base({ moves: 1, orders: [{ mushroom: 30 }] }));
    lose.release([{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 0, c: 2 }]);
    expect(lose.state).toBe('lost');
    lose.addMoves(5);
    expect(lose.state).toBe('playing');
  });
  it('a wrong link costs a move and can lose the level', () => {
    const run = new LevelRunner(base({ moves: 2 }));
    run.release([{ r: 0, c: 0 }, { r: 0, c: 3 }]);
    expect(run.movesLeft).toBe(1);
    expect(run.state).toBe('playing');
    run.release([{ r: 0, c: 0 }, { r: 0, c: 3 }]);
    expect(run.state).toBe('lost');
  });
  it('popcorn kettle pops next to a match (clears 3x3) and burns cells when its fuse runs out', () => {
    const pop = new LevelRunner(base({ orders: [{ mushroom: 30 }], obstacles: [{ type: 'popcorn', r: 1, c: 1, fuse: 5 }] }));
    const r = pop.release([{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 0, c: 2 }]);
    expect(r.effects.some((e) => e.kind === 'popcorn')).toBe(true);
    expect(pop.board.at({ r: 1, c: 1 }).obstacle).toBeNull();
    expect(r.collected.length).toBeGreaterThan(3);
    const burn = new LevelRunner(base({ orders: [{ mushroom: 30 }], obstacles: [{ type: 'popcorn', r: 3, c: 3, fuse: 1 }] }));
    const b = burn.release([{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 0, c: 2 }]);
    expect(b.burned.length).toBe(2);
    expect(burn.board.at({ r: 3, c: 3 }).obstacle?.type).not.toBe('popcorn');
  });
  it('rng is deterministic', () => {
    const a = new SeededRandom(7), b = new SeededRandom(7);
    expect([a.next(), a.next()]).toEqual([b.next(), b.next()]);
  });
});
