import { Board } from './Board';
import { OrderManager } from './OrderManager';
import { SeededRandom } from './seededRandom';
import { BoosterId, IngredientId, LevelData, ObstacleType, Piece, PieceKind, Pos, Recipe } from './types';

export interface Collected { piece: Piece; from: Pos; byEffect: boolean }
export interface ObstacleHit { at: Pos; type: ObstacleType; destroyed: boolean; hpLeft: number }
export interface MoveResult {
  valid: boolean;
  chain: Pos[];
  chainType: PieceKind | null;
  collected: Collected[];
  effects: { kind: string; origin: Pos; cells: Pos[] }[];
  created?: { piece: Piece; at: Pos };
  hits: ObstacleHit[];
  keys: Pos[];
  unlocked: Pos[];
  sauceSpread?: Pos;
  spawned: { piece: Piece; to: Pos; spawnOffset: number }[];
  shuffled: boolean;
  conveyor: boolean;
  pizzasCompleted: number;
  finished: number[]; // counter slots whose dish was completed, in order
  burned: Pos[]; // cells scorched by a popcorn kettle whose fuse ran out
  thawed: boolean;
  coins: number;
  counts: Recipe;
}

const key = (p: Pos) => p.r * 100 + p.c;
const unkey = (k: number): Pos => ({ r: Math.floor(k / 100), c: k % 100 });

/** Orchestrates one level: move validation, effects, obstacles, gravity, orders, win/lose. Render-agnostic. */
export class LevelRunner {
  board: Board;
  orders: OrderManager;
  movesLeft: number;
  timeLeft?: number;
  state: 'playing' | 'deliver' | 'won' | 'lost' = 'playing';
  mistakes = 0;
  longestChain = 0;
  coinsEarned = 0;
  rng: SeededRandom;

  constructor(public level: LevelData, seed = level.seed) {
    this.rng = new SeededRandom(seed);
    this.orders = new OrderManager(level.orders, level.frozenOven);
    this.board = Board.fromLevel(level, this.rng);
    this.board.wanted = () => this.orders.neededTypes();
    this.movesLeft = level.moves;
    this.timeLeft = level.timer;
  }

  private empty(valid: boolean, chain: Pos[] = []): MoveResult {
    return { valid, chain, chainType: null, collected: [], effects: [], hits: [], keys: [], unlocked: [], spawned: [], shuffled: false, conveyor: false, pizzasCompleted: 0, finished: [], burned: [], thawed: false, coins: 0, counts: {} };
  }

  validate(path: Pos[]): PieceKind | null {
    if (path.length < 3) return null;
    const seen = new Set<number>();
    for (let i = 0; i < path.length; i++) {
      const p = path[i];
      if (!this.board.in(p) || !this.board.selectable(p) || seen.has(key(p))) return null;
      if (i && !Board.adjacent(path[i - 1], p)) return null;
      seen.add(key(p));
    }
    return Board.chainType(path.map((p) => this.board.at(p).piece!.kind));
  }

  /** Player released a connection. A wrong link (different ingredients) costs a move. */
  release(path: Pos[]): MoveResult {
    if (this.state !== 'playing') return this.empty(false, path);
    const type = this.validate(path);
    if (!type) {
      const kinds = new Set(path.map((p) => this.board.at(p).piece?.kind).filter((k) => k && k !== 'gold'));
      if (path.length > 1 && kinds.size > 1) { // mixed ingredients = a wrong link; a too-short drag of one kind is free
        this.mistakes++;
        if (!this.level.timer) { this.movesLeft--; if (this.movesLeft <= 0) this.state = 'lost'; }
      }
      return this.empty(false, path);
    }
    const res = this.empty(true, path);
    res.chainType = type;
    this.longestChain = Math.max(this.longestChain, path.length);
    this.resolve(res, path, type);
    this.movesLeft--;
    this.finish(res, true);
    return res;
  }

  useBooster(id: BoosterId, target?: Pos): MoveResult | null {
    if (this.state !== 'playing') return null;
    const res = this.empty(true);
    if (id === 'mixer') { this.board.shuffle(); res.shuffled = true; return res; }
    if (id === 'oven') {
      const done = this.orders.completeCurrent();
      res.pizzasCompleted = done.completed; res.finished = done.finished;
      this.finish(res, false);
      return res;
    }
    if (!target || !this.board.in(target)) return null;
    let cells: Pos[] = [];
    if (id === 'cutter') cells = Array.from({ length: this.board.size }, (_, c) => ({ r: target.r, c }));
    if (id === 'magnet') {
      const t = this.board.at(target).piece?.kind;
      if (!t || t === 'key') return null;
      cells = this.allCells().filter((p) => { const k = this.board.at(p).piece?.kind; return !!k && k !== 'key' && (t === 'gold' || k === t); });
    }
    res.effects.push({ kind: id, origin: target, cells });
    this.collectCells(res, cells, new Set(), 'gold');
    this.finish(res, false);
    return res;
  }

  addMoves(n: number) { this.movesLeft += n; if (this.state === 'lost') this.state = 'playing'; }

  tick(dt: number) {
    if (this.timeLeft === undefined || this.state !== 'playing') return;
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (this.timeLeft === 0) this.state = this.level.mode === 'rush' ? 'won' : 'lost';
  }

  private allCells(): Pos[] {
    const out: Pos[] = [];
    for (let r = 0; r < this.board.size; r++) for (let c = 0; c < this.board.size; c++) out.push({ r, c });
    return out;
  }

  private effectCells(origin: Pos, special: string): Pos[] {
    const n = this.board.size, out: Pos[] = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      if (special === 'cutter_h' && r === origin.r) out.push({ r, c });
      if (special === 'cutter_v' && c === origin.c) out.push({ r, c });
      if (special === 'cross' && (r === origin.r || c === origin.c)) out.push({ r, c });
      if (special === 'cheese' && Math.abs(r - origin.r) <= 1 && Math.abs(c - origin.c) <= 1) out.push({ r, c });
      if (special === 'cheese2' && Math.abs(r - origin.r) <= 2 && Math.abs(c - origin.c) <= 2) out.push({ r, c });
      if (special === 'bigcross' && (Math.abs(r - origin.r) <= 1 || Math.abs(c - origin.c) <= 1)) out.push({ r, c });
    }
    return out;
  }

  private resolve(res: MoveResult, path: Pos[], type: PieceKind) {
    const pieces = path.map((p) => this.board.at(p).piece!);
    const specials = path.map((p, i) => ({ p, s: pieces[i].special })).filter((x) => x.s);
    const golds = pieces.filter((p) => p.kind === 'gold').length;
    const last = path[path.length - 1];
    const chainSet = new Set(path.map(key));

    // combination effects
    const sTypes = specials.map((x) => (x.s!.startsWith('cutter') ? 'cutter' : x.s!));
    let combo: string | null = null;
    if (sTypes.filter((s) => s === 'cutter').length >= 2) combo = 'cross';
    if (sTypes.includes('cutter') && sTypes.includes('cheese')) combo = 'bigcross';
    if (sTypes.filter((s) => s === 'cheese').length >= 2) combo = 'cheese2';
    if (combo) res.effects.push({ kind: combo, origin: last, cells: this.effectCells(last, combo) });
    else for (const x of specials) res.effects.push({ kind: x.s!, origin: x.p, cells: this.effectCells(x.p, x.s!) });
    if (golds >= 2) {
      const t = type === 'gold' ? null : type;
      res.effects.push({ kind: 'gold2', origin: last, cells: this.allCells().filter((p) => { const k = this.board.at(p).piece?.kind; return !!k && k !== 'key' && (!t || k === t); }) });
    }

    // collect chain pieces (gold counts as the chain type)
    const counted = type === 'gold' ? (this.orders.neededTypes()[0] ?? this.board.types[0]) : (type as IngredientId);
    path.forEach((p, i) => {
      res.collected.push({ piece: pieces[i], from: p, byEffect: false });
      res.counts[counted] = (res.counts[counted] ?? 0) + 1;
      this.board.at(p).piece = null;
    });

    // effect cells (pieces and obstacle hits)
    const effectCells = res.effects.flatMap((e) => e.cells).filter((p) => !chainSet.has(key(p)));
    const hitOnce = new Set<number>();
    this.collectCells(res, effectCells, hitOnce, counted);

    // adjacent obstacle damage + keys
    for (const p of path) for (const q of this.board.ortho(p)) {
      if (chainSet.has(key(q))) continue;
      const cell = this.board.at(q);
      if (cell.obstacle && !hitOnce.has(key(q)) && cell.obstacle.type !== 'lock') { hitOnce.add(key(q)); this.hit(res, q); }
      else if (cell.piece?.kind === 'key' && !cell.obstacle) { res.keys.push(q); res.collected.push({ piece: cell.piece, from: q, byEffect: true }); cell.piece = null; }
    }
    this.useKeys(res);
    this.popPopcorn(res, hitOnce, counted);

    // power-up creation from long chains
    let special: Piece | null = null;
    const madeType = type === 'gold' ? this.rng.pick(this.board.types) : type;
    if (path.length >= 7) special = this.board.make('gold');
    else if (path.length === 6) special = this.board.make(madeType, 'cheese');
    else if (path.length === 5) special = this.board.make(madeType, this.rng.next() < 0.5 ? 'cutter_h' : 'cutter_v');
    if (special && !this.board.at(last).piece && !this.board.at(last).obstacle) {
      this.board.at(last).piece = special;
      res.created = { piece: special, at: last };
    }
    if (path.length === 4) res.coins += 5;
    if (path.length >= 5) res.coins += (path.length - 3) * 5;
  }

  private collectCells(res: MoveResult, cells: Pos[], hitOnce: Set<number>, goldAs: PieceKind) {
    const seen = new Set<number>();
    for (const p of cells) {
      if (seen.has(key(p))) continue;
      seen.add(key(p));
      const cell = this.board.at(p);
      if (cell.obstacle) { if (!hitOnce.has(key(p))) { hitOnce.add(key(p)); this.hit(res, p, true); } continue; }
      if (!cell.piece) continue;
      const piece = cell.piece;
      if (piece.kind === 'key') res.keys.push(p);
      else {
        const k = (piece.kind === 'gold' ? (goldAs === 'gold' ? this.orders.neededTypes()[0] ?? this.board.types[0] : goldAs) : piece.kind) as IngredientId;
        res.counts[k] = (res.counts[k] ?? 0) + 1;
      }
      res.collected.push({ piece, from: p, byEffect: true });
      cell.piece = null;
    }
    this.useKeys(res);
  }

  /** popcorn kettles destroyed this move burst and clear the 3x3 around them (chain reactions included) */
  private popPopcorn(res: MoveResult, hitOnce: Set<number>, goldAs: PieceKind) {
    const done = new Set<number>();
    for (let guard = 0; guard < 20; guard++) {
      const fresh = res.hits.filter((h) => h.type === 'popcorn' && h.destroyed && !done.has(key(h.at)));
      if (!fresh.length) return;
      for (const h of fresh) {
        done.add(key(h.at));
        const cells = this.effectCells(h.at, 'cheese');
        res.effects.push({ kind: 'popcorn', origin: h.at, cells });
        this.collectCells(res, cells.filter((q) => key(q) !== key(h.at)), hitOnce, goldAs);
      }
    }
  }

  /** every move the kettles heat up; one that reaches 0 bursts on its own and scorches two cells */
  private tickPopcorn(res: MoveResult) {
    for (const p of this.allCells()) {
      const o = this.board.at(p).obstacle;
      if (o?.type !== 'popcorn' || --o.fuse! > 0) continue;
      this.board.at(p).obstacle = null;
      res.hits.push({ at: p, type: 'popcorn', destroyed: true, hpLeft: 0 });
      const targets = this.allCells().filter((q) => { const c = this.board.at(q); return !c.obstacle && c.piece && c.piece.kind !== 'key' && !c.piece.special; });
      for (let i = 0; i < 2 && targets.length; i++) {
        const q = targets.splice(this.rng.int(targets.length), 1)[0];
        const cell = this.board.at(q);
        cell.piece = null;
        cell.obstacle = { type: 'burnt', hp: 1 };
        res.burned.push(q);
      }
    }
  }

  private hit(res: MoveResult, p: Pos, byBooster = false) {
    const cell = this.board.at(p);
    const o = cell.obstacle!;
    if (o.type === 'void') return; // not part of the board: nothing can touch it
    if (o.type === 'lock' && !byBooster) return;
    o.hp--;
    const destroyed = o.hp <= 0 || o.type === 'lock';
    res.hits.push({ at: p, type: o.type, destroyed, hpLeft: Math.max(0, o.hp) });
    if (destroyed) cell.obstacle = null;
  }

  private useKeys(res: MoveResult) {
    while (res.keys.length > res.unlocked.length) {
      const lock = this.allCells().find((p) => this.board.at(p).obstacle?.type === 'lock');
      if (!lock) break;
      this.board.at(lock).obstacle = null;
      res.unlocked.push(lock);
      res.hits.push({ at: lock, type: 'lock', destroyed: true, hpLeft: 0 });
    }
  }

  private finish(res: MoveResult, wasMove: boolean) {
    // sauce spreads when the player ignored all sauce this move
    if (wasMove && !res.hits.some((h) => h.type === 'sauce')) {
      const sauces = this.allCells().filter((p) => this.board.at(p).obstacle?.type === 'sauce');
      if (sauces.length) {
        const options = sauces.flatMap((s) => this.board.ortho(s)).filter((q) => {
          const c = this.board.at(q); return !c.obstacle && c.piece && c.piece.kind !== 'key' && c.piece.kind !== 'gold' && !c.piece.special;
        });
        if (options.length) {
          const q = this.rng.pick(options);
          const cell = this.board.at(q);
          res.collected.push({ piece: cell.piece!, from: q, byEffect: true });
          cell.piece = null;
          cell.obstacle = { type: 'sauce', hp: 1 };
          res.sauceSpread = q;
        }
      }
    }
    if (wasMove) this.tickPopcorn(res);
    const add = this.orders.add(res.counts);
    res.pizzasCompleted += add.completed; res.finished.push(...add.finished);
    res.thawed = add.thawed;
    res.coins += add.overflow;
    res.spawned = this.board.applyGravity();
    if (wasMove && this.level.conveyorRows?.length) { for (const r of this.level.conveyorRows) this.board.shiftRow(r); res.conveyor = true; }
    if (this.board.ensureMove()) res.shuffled = true;
    this.coinsEarned += res.coins;
    if (this.orders.done) this.state = this.level.mode === 'rush' ? 'playing' : 'deliver';
    else if (this.movesLeft <= 0 && this.level.mode !== 'rush') this.state = 'lost';
  }

  deliver() { if (this.state === 'deliver') this.state = 'won'; }

  /** 1-3 rating from remaining moves */
  rating(): number {
    const ratio = this.movesLeft / Math.max(1, this.level.moves);
    return ratio >= 0.3 ? 3 : ratio >= 0.12 ? 2 : 1;
  }
}

export { unkey };
