import { Board } from './Board';
import { PieceKind, Pos } from './types';

export type ExtendResult = 'added' | 'removed' | 'ignored';

/** Tracks the player's in-progress finger path. Rules: 8-way adjacency, unique cells, same type (gold = wildcard), backtrack by returning to the previous cell. */
export class ConnectionManager {
  path: Pos[] = [];
  constructor(private board: Board) {}

  start(p: Pos): boolean {
    this.path = [];
    if (!this.board.in(p) || !this.board.selectable(p)) return false;
    this.path.push(p);
    return true;
  }

  extend(p: Pos): ExtendResult {
    const n = this.path.length;
    if (!n || !this.board.in(p)) return 'ignored';
    const prev = this.path[n - 2];
    if (prev && prev.r === p.r && prev.c === p.c) { this.path.pop(); return 'removed'; }
    if (this.path.some((q) => q.r === p.r && q.c === p.c)) return 'ignored';
    if (!Board.adjacent(this.path[n - 1], p) || !this.board.selectable(p)) return 'ignored';
    const kinds = [...this.path, p].map((q) => this.board.at(q).piece!.kind);
    if (!Board.chainType(kinds)) return 'ignored';
    this.path.push(p);
    return 'added';
  }

  type(): PieceKind | null { return Board.chainType(this.path.map((q) => this.board.at(q).piece!.kind)); }
  isValid(): boolean { return this.path.length >= 3 && !!this.type(); }
  clear() { this.path = []; }
}
