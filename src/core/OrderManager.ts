import { IngredientId, Recipe } from './types';

export const PANTRY_CAP = 6;

export interface AddResult { completed: number; overflow: number; thawed: boolean }

/** Pizza order queue. Extra ingredients go to a capped pantry that auto-feeds the next pizza. */
export class OrderManager {
  index = 0;
  progress: Recipe = {};
  pantry: Recipe = {};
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
      const rest = n - take;
      const room = PANTRY_CAP - (this.pantry[ing] ?? 0);
      const toPantry = Math.min(room, rest);
      this.pantry[ing] = (this.pantry[ing] ?? 0) + toPantry;
      overflow += rest - toPantry;
    }
    return { completed: this.advance(), overflow, thawed };
  }

  /** move to next pizzas while satisfied (and oven working); pantry feeds new pizza */
  private advance(): number {
    let completed = 0;
    while (!this.done && !this.ovenFrozen && this.isCurrentSatisfied()) {
      this.index++; completed++;
      this.progress = {};
      const cur = this.current;
      if (!cur) break;
      for (const ing of Object.keys(cur) as IngredientId[]) {
        const take = Math.min(this.remaining(ing), this.pantry[ing] ?? 0);
        if (take) { this.progress[ing] = take; this.pantry[ing]! -= take; }
      }
    }
    return completed;
  }

  /** Super oven: finish the current pizza instantly */
  completeCurrent(): number {
    if (this.done) return 0;
    this.frozenNeed = 0;
    for (const ing of Object.keys(this.current!) as IngredientId[]) this.progress[ing] = this.current![ing];
    return this.advance();
  }
}
