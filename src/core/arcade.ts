/** Pure rules of the arcade events (no rendering), unit-tested in tests/arcade.test.ts */

/** Pizza Tower: drop a layer centred at curX (width curW) onto the previous one. The overhang is cut off;
 *  a near-perfect drop (within `snap`) snaps into place and keeps the full width. */
export function stackDrop(prevX: number, prevW: number, curX: number, curW: number, snap = 10) {
  const d = curX - prevX;
  if (Math.abs(d) <= snap) return { x: prevX, w: Math.min(prevW, curW), cut: 0, perfect: true, miss: false };
  const left = Math.max(prevX - prevW / 2, curX - curW / 2), right = Math.min(prevX + prevW / 2, curX + curW / 2);
  const w = right - left;
  if (w <= 0) return { x: curX, w: 0, cut: curW, perfect: false, miss: true };
  return { x: (left + right) / 2, w, cut: curW - w, perfect: false, miss: false };
}

/** Courier Run steering over a screen `w` wide: a swipe moves one lane as soon as it is long enough, the same finger must travel
 *  much further for a second lane (so a normal swipe always stops in the middle lane), and a tap picks the lane it touches */
export class LaneSwipe {
  private x: number | null = null; private steps = 0;
  constructor(private w: number) {}
  down(x: number) { this.x = x; this.steps = 0; }
  move(x: number, lane: number) {
    if (this.x === null) return lane;
    const dx = x - this.x;
    if (Math.abs(dx) < this.w * (this.steps ? 0.3 : 0.045)) return lane;
    this.x = x; this.steps++;
    return Math.max(0, Math.min(2, lane + Math.sign(dx)));
  }
  up(x: number, lane: number) {
    if (this.x === null) return lane; // this finger went down before the run started
    const next = this.move(x, lane), tap = this.steps === 0;
    this.x = null;
    return tap ? Math.max(0, Math.min(2, Math.floor((x / this.w) * 3))) : next;
  }
}

/** Chef's Knife: does the swipe segment (x1,y1)-(x2,y2) pass through the circle at (cx,cy) with radius r? */
export function segmentHitsCircle(x1: number, y1: number, x2: number, y2: number, cx: number, cy: number, r: number) {
  const dx = x2 - x1, dy = y2 - y1, len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((cx - x1) * dx + (cy - y1) * dy) / len2));
  const px = x1 + t * dx - cx, py = y1 + t * dy - cy;
  return px * px + py * py <= r * r;
}

/** Chef's Recipe (memory sequence): result of the player's i-th tap */
export function simonStep(sequence: number[], index: number, tapped: number): 'wrong' | 'next' | 'round' {
  if (sequence[index] !== tapped) return 'wrong';
  return index === sequence.length - 1 ? 'round' : 'next';
}

/** coins for an arcade score: capped so the side games never outweigh the levels */
export const arcadeCoins = (score: number) => Math.min(250, Math.floor(score / 10));
