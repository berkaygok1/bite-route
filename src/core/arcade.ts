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
