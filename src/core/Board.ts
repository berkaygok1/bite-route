import { SeededRandom } from './seededRandom';
import { Cell, IngredientId, LETTER, LevelData, Obstacle, Piece, PieceKind, Pos } from './types';

const FIXED_TYPES = new Set(['ice', 'lock', 'box', 'sauce', 'burnt', 'popcorn', 'void']);

/** Pure board model: no rendering. Pieces carry stable ids so the view can animate moves. */
export class Board {
  cells: Cell[][];
  private nextId = 1;
  /** optional bias provider: ingredient types the current order still needs */
  wanted: () => IngredientId[] = () => [];

  constructor(public size: number, public types: IngredientId[], public rng: SeededRandom) {
    this.cells = Array.from({ length: size }, () => Array.from({ length: size }, () => ({ piece: null, obstacle: null })));
  }

  static fromLevel(level: LevelData, rng = new SeededRandom(level.seed)): Board {
    const b = new Board(level.size, level.ingredients, rng);
    for (let r = 0; r < b.size; r++) for (let c = 0; c < b.size; c++) {
      const ch = level.layout?.[r]?.[c] ?? '.';
      const cell = b.cells[r][c];
      if (level.shape?.[r]?.[c] === '#') { cell.obstacle = { type: 'void', hp: 1 }; continue; } // outside the board's outline
      if (LETTER[ch]) cell.piece = b.make(LETTER[ch]);
      else if (ch === 'K') cell.piece = b.make('key');
      else if (ch === 'S') cell.obstacle = { type: 'sauce', hp: 1 };
      else if (ch === 'X') cell.obstacle = { type: 'burnt', hp: 1 };
      else if (ch === 'I' || ch === 'L' || ch === 'Q') {
        cell.obstacle = { type: ch === 'I' ? 'ice' : ch === 'L' ? 'lock' : 'box', hp: ch === 'L' ? 1 : ch === 'Q' ? 1 : 2 };
        cell.piece = b.make(b.randomKind());
      } else cell.piece = b.make(b.randomKind());
    }
    for (const o of level.obstacles ?? []) {
      const cell = b.cells[o.r][o.c];
      if (cell.obstacle?.type === 'void') continue;
      cell.obstacle = { type: o.type, hp: o.hp ?? (o.type === 'ice' || o.type === 'box' ? 2 : 1) };
      if (o.type === 'popcorn') cell.obstacle.fuse = o.fuse ?? 6;
      if (o.type === 'sauce' || o.type === 'burnt' || o.type === 'popcorn') cell.piece = null;
      else if (!cell.piece || cell.piece.kind === 'key') cell.piece = b.make(b.randomKind());
    }
    for (let k = 0; k < (level.keys ?? 0); k++) {
      const free: Pos[] = [];
      b.cells.forEach((row, r) => row.forEach((cell, c) => { if (!cell.obstacle && cell.piece && cell.piece.kind !== 'key') free.push({ r, c }); }));
      if (free.length) b.at(rng.pick(free)).piece = b.make('key');
    }
    b.ensureMove();
    return b;
  }

  make(kind: PieceKind, special?: Piece['special']): Piece { return { id: this.nextId++, kind, special }; }

  randomKind(): IngredientId {
    const w = this.wanted().filter((t) => this.types.includes(t));
    if (w.length && this.rng.next() < 0.3) return this.rng.pick(w);
    return this.rng.pick(this.types);
  }

  in(p: Pos) { return p.r >= 0 && p.c >= 0 && p.r < this.size && p.c < this.size; }
  at(p: Pos): Cell { return this.cells[p.r][p.c]; }
  isVoid(p: Pos) { return this.cells[p.r][p.c].obstacle?.type === 'void'; }
  isFixed(cell: Cell) { return !!cell.obstacle && FIXED_TYPES.has(cell.obstacle.type); }
  selectable(p: Pos): boolean {
    const cell = this.at(p);
    return !!cell.piece && !cell.obstacle && cell.piece.kind !== 'key';
  }

  /** 8-neighbourhood (diagonals allowed for connections) */
  static adjacent(a: Pos, b: Pos) { return Math.max(Math.abs(a.r - b.r), Math.abs(a.c - b.c)) === 1; }
  ortho(p: Pos): Pos[] {
    return [{ r: p.r - 1, c: p.c }, { r: p.r + 1, c: p.c }, { r: p.r, c: p.c - 1 }, { r: p.r, c: p.c + 1 }].filter((q) => this.in(q));
  }

  /** chain ingredient type ignoring gold wildcards; null if mixed */
  static chainType(kinds: PieceKind[]): PieceKind | null {
    let t: PieceKind | null = null;
    for (const k of kinds) {
      if (k === 'gold') continue;
      if (k === 'key') return null;
      if (t && t !== k) return null;
      t = k;
    }
    return t ?? 'gold';
  }

  /** depth-first search for any chain of length >= 3 */
  hasValidMove(): boolean { return this.findMove(3) !== null; }

  findMove(minLen = 3, prefer?: (t: PieceKind) => number): Pos[] | null {
    let best: Pos[] | null = null, bestScore = -Infinity;
    const dfs = (path: Pos[], type: PieceKind | null) => {
      if (path.length >= minLen) {
        const score = path.length + (prefer && type ? prefer(type) : 0);
        if (score > bestScore) { best = [...path]; bestScore = score; }
        if (!prefer) return true;
      }
      if (path.length >= 7) return false;
      const last = path[path.length - 1];
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const q = { r: last.r + dr, c: last.c + dc };
        if ((dr === 0 && dc === 0) || !this.in(q) || !this.selectable(q) || path.some((p) => p.r === q.r && p.c === q.c)) continue;
        const k = this.at(q).piece!.kind;
        const t = Board.chainType([type ?? 'gold', k]);
        if (!t) continue;
        path.push(q);
        if (dfs(path, t === 'gold' ? type : t)) return true;
        path.pop();
      }
      return false;
    };
    for (let r = 0; r < this.size; r++) for (let c = 0; c < this.size; c++) {
      if (!this.selectable({ r, c })) continue;
      const k = this.at({ r, c }).piece!.kind;
      if (dfs([{ r, c }], k === 'gold' ? null : k)) return best;
    }
    return best;
  }

  /**
   * Gravity: movable pieces in a column fall to the lowest free (non-fixed, empty) slots, skipping over
   * fixed obstacles so no permanent holes appear. Remaining top slots are refilled.
   * Returns spawned pieces with how many slots above the board they start (for drop animation).
   */
  applyGravity(): { piece: Piece; to: Pos; spawnOffset: number }[] {
    const spawned: { piece: Piece; to: Pos; spawnOffset: number }[] = [];
    for (let c = 0; c < this.size; c++) {
      const slots: number[] = [];
      const pieces: Piece[] = [];
      for (let r = this.size - 1; r >= 0; r--) {
        const cell = this.cells[r][c];
        if (this.isFixed(cell)) continue;
        slots.push(r);
        if (cell.piece) pieces.push(cell.piece);
        cell.piece = null;
      }
      slots.forEach((r, i) => {
        if (i < pieces.length) this.cells[r][c].piece = pieces[i];
        else {
          const p = this.make(this.randomKind());
          this.cells[r][c].piece = p;
          spawned.push({ piece: p, to: { r, c }, spawnOffset: i - pieces.length + 1 });
        }
      });
    }
    return spawned;
  }

  /** Shuffle movable pieces (fixed obstacles, their contents and goals are preserved). */
  shuffle(): void {
    const free: Pos[] = [];
    for (let r = 0; r < this.size; r++) for (let c = 0; c < this.size; c++) {
      const cell = this.cells[r][c];
      if (!cell.obstacle && cell.piece) free.push({ r, c });
    }
    for (let attempt = 0; attempt < 60; attempt++) {
      const pieces = this.rng.shuffle(free.map((p) => this.at(p).piece!));
      free.forEach((p, i) => (this.at(p).piece = pieces[i]));
      if (this.hasValidMove()) return;
    }
    this.forceMove();
  }

  /** guarantee at least one valid connection exists */
  ensureMove(): boolean {
    if (this.hasValidMove()) return false;
    this.shuffle();
    return true;
  }

  /** last resort: paint a 3-long path of free cells with one type */
  private forceMove() {
    for (let r = 0; r < this.size; r++) for (let c = 0; c < this.size; c++) {
      const path: Pos[] = [{ r, c }];
      const grow = (): boolean => {
        if (path.length === 3) return true;
        const last = path[path.length - 1];
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
          const q = { r: last.r + dr, c: last.c + dc };
          if (!this.in(q) || !this.selectable(q) || path.some((p) => p.r === q.r && p.c === q.c)) continue;
          path.push(q); if (grow()) return true; path.pop();
        }
        return false;
      };
      if (!this.selectable({ r, c })) continue;
      if (grow()) {
        const kind = this.rng.pick(this.types);
        for (const p of path) this.at(p).piece = this.make(kind);
        return;
      }
    }
  }

  /** conveyor rows shift one step to the right (wrapping), including obstacles */
  shiftRow(r: number) {
    const row = this.cells[r];
    row.unshift(row.pop()!);
  }

  snapshot(): string[] {
    const ch: Record<string, string> = { mushroom: 'M', olive: 'O', pepperoni: 'P', basil: 'B', cheese: 'C', tomato: 'T', gold: 'G', key: 'K' };
    const ob: Record<string, string> = { ice: 'I', lock: 'L', box: 'Q', sauce: 'S', burnt: 'X', popcorn: '*', void: '#' };
    return this.cells.map((row) => row.map((cell) => (cell.obstacle ? ob[cell.obstacle.type] : cell.piece ? ch[cell.piece.kind] : '_')).join(''));
  }
}

export type { Obstacle };
