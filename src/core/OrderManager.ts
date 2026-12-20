import { IngredientId, Recipe } from './types';

export interface AddResult { completed: number; overflow: number; thawed: boolean }

/** Order queue. Only the front order takes ingredients; extras become coins and never carry over to the next order. */
export class OrderManager {
  index = 0;
  progress: Recipe = {};
  frozenNeed: number;

  constructor(public orders: Recipe[], public frozen?: { ingredient: IngredientId; count: number }) {
    this.frozenNeed = frozen?.count ?? 0;
  }

  get current(): Recipe | undefined { return this.orders[this.index]; }
  get done() { return this.index >= this.orders.length; }
  get ovenFrozen() { return this.frozenNeed > 0; }

  remaining(ing: IngredientId): number {
    const r = this.current?.[ing] ?? 0;
    return Math.max(0, r - (this.progress[ing] ?? 0));
  }

  neededTypes(): IngredientId[] {
    const types = Object.keys(this.current ?? {}) as IngredientId[];
    const out = types.filter((t) => this.remaining(t) > 0);
    if (this.frozen && this.frozenNeed > 0) out.push(this.frozen.ingredient);
    return out;
  }

  isCurrentSatisfied(): boolean {
    const cur = this.current;
    return !!cur && (Object.keys(cur) as IngredientId[]).every((t) => this.remaining(t) === 0);
  }

  add(counts: Recipe): AddResult {
    let overflow = 0, thawed = false;
    for (const [ing, n0] of Object.entries(counts) as [IngredientId, number][]) {
      let n = n0;
      if (this.frozen && this.frozenNeed > 0 && ing === this.frozen.ingredient) {
        const take = Math.min(this.frozenNeed, n);
        this.frozenNeed -= take; n -= take;
        if (this.frozenNeed === 0) thawed = true;
      }
      if (this.done) { overflow += n; continue; }
      const take = Math.min(this.remaining(ing), n);
      this.progress[ing] = (this.progress[ing] ?? 0) + take;
      overflow += n - take;
    }
    return { completed: this.advance(), overflow, thawed };
  }

  /** move to the next order once the current one is full (and the oven works); the next order starts empty */
  private advance(): number {
    if (this.done || this.ovenFrozen || !this.isCurrentSatisfied()) return 0;
    this.index++;
    this.progress = {};
    return 1;
  }

  /** Super oven: finish the current pizza instantly */
  completeCurrent(): number {
    if (this.done) return 0;
    this.frozenNeed = 0;
    for (const ing of Object.keys(this.current!) as IngredientId[]) this.progress[ing] = this.current![ing];
    return this.advance();
  }
}
