import { IngredientId, Recipe } from './types';

export interface AddResult { completed: number; overflow: number; thawed: boolean; finished: number[] }
export interface Slot { order: number; progress: Recipe }

/** dishes on the counter at once */
export const SLOTS = 3;

/**
 * Order queue with SLOTS dishes on the counter, all active: ingredients go to the leftmost dish that still
 * needs them. A finished dish is replaced by the next queued order, which starts empty. Extras become coins
 * and never carry over to orders that are not on the counter yet.
 */
export class OrderManager {
  index = 0; // orders finished
  slots: (Slot | null)[];
  private next: number;
  frozenNeed: number;

  constructor(public orders: Recipe[], public frozen?: { ingredient: IngredientId; count: number }) {
    this.frozenNeed = frozen?.count ?? 0;
    this.slots = Array.from({ length: SLOTS }, (_, i) => (i < orders.length ? { order: i, progress: {} } : null));
    this.next = Math.min(SLOTS, orders.length);
  }

  get done() { return this.index >= this.orders.length; }
  get ovenFrozen() { return this.frozenNeed > 0; }

  /** how many of `ing` the dish in slot `s` still needs */
  need(s: number, ing: IngredientId): number {
    const sl = this.slots[s];
    if (!sl) return 0;
    return Math.max(0, (this.orders[sl.order][ing] ?? 0) - (sl.progress[ing] ?? 0));
  }

  /** total still needed on the counter */
  remaining(ing: IngredientId): number {
    return this.slots.reduce((a, _, s) => a + this.need(s, ing), 0);
  }

  neededTypes(): IngredientId[] {
    const out = new Set<IngredientId>();
    this.slots.forEach((sl, s) => { if (sl) for (const t of Object.keys(this.orders[sl.order]) as IngredientId[]) if (this.need(s, t) > 0) out.add(t); });
    if (this.frozen && this.frozenNeed > 0) out.add(this.frozen.ingredient);
    return [...out];
  }

  private full(s: number) {
    const sl = this.slots[s];
    return !!sl && (Object.keys(this.orders[sl.order]) as IngredientId[]).every((t) => this.need(s, t) === 0);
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
      for (let s = 0; s < SLOTS && n > 0; s++) {
        const take = Math.min(this.need(s, ing), n);
        if (!take) continue;
        const p = this.slots[s]!.progress;
        p[ing] = (p[ing] ?? 0) + take;
        n -= take;
      }
      overflow += n;
    }
    const finished = this.advance();
    return { completed: finished.length, overflow, thawed, finished };
  }

  /** every full dish leaves (unless the oven is frozen); the next queued order takes its place, empty */
  private advance(): number[] {
    if (this.ovenFrozen) return [];
    const finished: number[] = [];
    for (let s = 0; s < SLOTS; s++) {
      if (!this.full(s)) continue;
      finished.push(s);
      this.index++;
      this.slots[s] = this.next < this.orders.length ? { order: this.next++, progress: {} } : null;
    }
    return finished;
  }

  /** Super oven: finish the leftmost dish instantly */
  completeCurrent(): AddResult {
    const s = this.slots.findIndex(Boolean);
    if (s < 0) return { completed: 0, overflow: 0, thawed: false, finished: [] };
    this.frozenNeed = 0;
    const sl = this.slots[s]!;
    sl.progress = { ...this.orders[sl.order] };
    const finished = this.advance();
    return { completed: finished.length, overflow: 0, thawed: false, finished };
  }
}
