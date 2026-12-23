/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { COUNTRY, CUSTOMERS, HOST, INSIDE, OUTSIDE, Spot, spotOf, VIEW } from '../data/restaurantLayout';
import COUNTRY_PROPS from '../data/countryProps.json';
import { CUSTOMER_IDS } from '../systems/assets';

type Box = { id: string; x0: number; x1: number; y0: number; y1: number };
const ON_WALL = ['sign', 'lights_0', 'lights_1', 'grand_0', 'grand_2']; // part of the building
const ratio = async (file: string) => { const m = await sharp(`public/assets/${file}.webp`).metadata(); return m.width! / m.height!; };
/** the picture's rectangle in art fractions (the art is 2 wide : 3 high) */
const box = async (id: string, file: string, s: Spot): Promise<Box> => {
  const r = await ratio(file), h = s.h ?? s.w! / r / 1.5, w = s.w ?? h * r * 1.5, y0 = s.y - h * (s.origin ?? 1);
  return { id, x0: s.x - w / 2, x1: s.x + w / 2, y0, y1: y0 + h };
};
const EPS = 0.006; // see-through corners of the pictures
const clashes = (list: Box[]) => list.flatMap((a, i) => list.slice(i + 1).filter((b) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > EPS && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > EPS).map((b) => `${a.id} x ${b.id}`));
const outOfView = (list: Box[]) => list.filter((b) => b.x0 < VIEW.x0 - EPS || b.x1 > VIEW.x1 + EPS || b.y1 > VIEW.bottom).map((b) => b.id);
const customers = async () => {
  const wide = await Promise.all(CUSTOMER_IDS.map((k) => ratio(`customers/${k}`))), w = Math.max(...wide) * CUSTOMERS.h * 1.5;
  return CUSTOMERS.spots.map((s, i) => ({ id: `customer${i}`, x0: s.x - w / 2, x1: s.x + w / 2, y0: s.y - CUSTOMERS.h, y1: s.y }));
};
/** the widest picture of all options of one piece */
const DOOR = { id: 'door', x0: 0.655, x1: 0.86, y0: 0.4, y1: 0.64 };

describe('restaurant layout', () => {
  it('Italy outside: no option of any piece covers another piece, the door or a customer', async () => {
    const all = await Promise.all(Object.entries(OUTSIDE).filter(([id]) => id !== 'sign').map(([id, def]) => Promise.all([0, 1, 2].map((o) => box(`${id}_${o}`, `props/${id}_${o}`, spotOf(def, o))))));
    const list = [...all.flat().filter((b) => !ON_WALL.includes(b.id)), ...await customers()];
    const kind = (s: string) => s.split('_')[0];
    // two options of one piece never show together; the balloons are tied to the arch
    const bad = clashes([...list, DOOR]).filter((c) => { const [a, b] = c.split(' x ').map(kind); return a !== b && !(a === 'grand' && b === 'garden') && !(a === 'garden' && b === 'grand') && !(b === 'door' && a.startsWith('customer')); });
    expect(bad).toEqual([]);
    expect(outOfView(list)).toEqual([]);
  });

  it('Italy inside: the eight pieces and the host keep clear of each other', async () => {
    const list = await Promise.all(Object.entries(INSIDE).map(([id, s]) => box(id, `interior/${id}`, s)));
    list.push(await box('host', 'characters/gigi/gigi_stand', HOST));
    expect(clashes(list)).toEqual([]);
    expect(outOfView(list)).toEqual([]);
  });

  it.each(Object.entries(COUNTRY_PROPS as Record<string, string[]>))('%s: six pieces and two customers side by side', async (c, props) => {
    expect(Object.keys(COUNTRY[c]).sort()).toEqual([...props].sort());
    const list = [...await Promise.all(props.map((k) => box(k, `cprops/${c}/${k}`, COUNTRY[c][k]))), ...await customers()];
    expect(clashes(list)).toEqual([]);
    expect(clashes([...list.slice(0, 6), DOOR])).toEqual([]);
    expect(outOfView(list)).toEqual([]);
  });
});
