/* Dev-only QA harness (loaded only in `npm run dev`): run from the browser console or tooling.
 *   await __qa.nav()       -> taps through every screen and back button, reports wrong destinations
 *   await __qa.overlaps()  -> visits every screen, reports UI elements that partially overlap or leave the screen
 * It never writes the save: the save string is snapshotted first and restored afterwards. */
import type Phaser from 'phaser';
import { save } from './systems/SaveManager';

(window as unknown as { __save: typeof save }).__save = save; // dev only: in-memory save access for manual checks (nothing is written unless a scene saves)

type Game = Phaser.Game;
type Obj = Phaser.GameObjects.GameObject & { getBounds?: () => Phaser.Geom.Rectangle; list?: Obj[]; texture?: { key: string }; text?: string; visible?: boolean; alpha?: number; input?: { enabled: boolean } | null; scrollFactorX?: number };
const KEY = 'biteroute.save';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function game(): Game { return (window as unknown as { __game: Game }).__game; }
function active() { const s = game().scene.getScenes(true)[0] as Phaser.Scene & { W: number; H: number }; return s; }
function current() { const s = active(); const d = s?.sys.settings.data as Record<string, unknown>; return s ? s.scene.key + (d && Object.keys(d).length ? JSON.stringify(d) : '') : '?'; }

/** condition-based waiting: resolve when the scene is RUNNING (status 5) and has finished its fade-in */
async function until(cond: () => boolean, ms = 8000) {
  const t0 = performance.now();
  while (!cond()) { if (performance.now() - t0 > ms) return false; await wait(50); }
  return true;
}
const running = (key: string) => { const s = game()?.scene.getScene(key); return !!s && s.sys.settings.status === 5 && !s.cameras.main.fadeEffect.isRunning; };
const settled = async () => { await until(() => { const s = active(); return !!s && running(s.scene.key); }); await wait(250); };

async function open(key: string, data: object = {}) {
  await until(() => running('Home') || game().scene.getScenes(true).some((s) => s.scene.key !== 'Boot' && s.scene.key !== 'Preload'), 30000); // game loaded
  // go through the active scene's plugin exactly like the game does (stop+start in one frame races in Phaser)
  const cur = active();
  if (cur.scene.key === key) cur.scene.restart(data); else cur.scene.start(key, data);
  await wait(100);
  await until(() => running(key));
  await wait(300);
}

const name = (o: Obj): string => {
  const t = o.list?.find((c) => c.type === 'Text') ?? (o.type === 'Text' ? o : null);
  return String((t as Obj | null)?.text ?? o.list?.find((c) => c.texture && c.texture.key.length < 30)?.texture?.key ?? o.texture?.key ?? o.type).slice(0, 18);
};

/** tap the centre of the first top-level object whose name matches */
async function tap(match: string | RegExp) {
  const s = active();
  const list = s.children.list as Obj[];
  const o = list.find((x) => x.input?.enabled && (typeof match === 'string' ? name(x) === match || x.list?.some((c) => c.texture?.key === match) : match.test(name(x))));
  if (!o?.getBounds) return false;
  const b = o.getBounds(), cam = s.cameras.main;
  const sx = o.scrollFactorX === 0 ? 0 : cam.scrollX, sy = o.scrollFactorX === 0 ? 0 : cam.scrollY;
  const canvas = game().canvas, r = canvas.getBoundingClientRect(), k = r.width / s.W;
  const X = r.left + (b.centerX - sx) * k, Y = r.top + (b.centerY - sy) * k;
  canvas.dispatchEvent(new MouseEvent('mousedown', { clientX: X, clientY: Y, bubbles: true, buttons: 1 }));
  await wait(70);
  window.dispatchEvent(new MouseEvent('mouseup', { clientX: X, clientY: Y, bubbles: true }));
  await wait(450); // fade-out
  await settled();
  return true;
}

async function nav() {
  const backup = localStorage.getItem(KEY);
  const fails: string[] = [];
  const expect = async (label: string, start: [string, object?], target: string | RegExp, want: string) => {
    await open(start[0], start[1]);
    const ok = await tap(target);
    const got = current();
    if (!ok || got !== want) fails.push(`${label}: tapped=${ok} got=${got} want=${want}`);
  };
  // home navigation and the back button of every screen it reaches
  for (const [icon, scene] of [['nav_shop', 'Shop'], ['nav_couriers', 'Couriers'], ['nav_map', 'LevelMap'], ['nav_restaurant', 'Restaurant'], ['icon_calendar', 'Events'], ['nav_profile', 'Profile'], ['nav_world', 'WorldTour'], ['icon_gift', 'Daily']]) {
    await expect(`home->${scene}`, ['Home'], icon, scene);
    await expect(`${scene} back`, [scene], 'arrow', 'Home');
  }
  await expect('world->country', ['WorldTour'], /AMER/, 'WorldTour{"country":"usa"}');
  await expect('country preview back', ['WorldTour', { country: 'usa' }], 'arrow', 'WorldTour');
  await expect('country map back', ['LevelMap', { country: 'japan' }], 'arrow', 'Home');
  for (const kind of ['rush', 'race', 'chef']) await expect(`event ${kind} back`, ['Events', { kind }], 'arrow', 'Events');
  await expect('level intro back', ['LevelIntro', { levelId: 3 }], 'arrow', 'LevelMap');
  await expect('settings continue', ['Settings'], /DEVAM/, 'Home');
  await expect('shop tab', ['Shop'], /PAKET/, 'Shop{"tab":"packs"}');
  if (backup !== null) localStorage.setItem(KEY, backup);
  await open('Home');
  return fails.length ? fails : 'ALL NAVIGATION OK';
}

/** overlaps that are the design, each with its reason */
const DESIGNED = [
  /^icon_gift x !$/, // notification badge on the gift's corner
  /^ETKİNLİK x !$/, // notification badge on the events button's corner
  /^mini_icon_wheel x !$/, // "free spin today" badge on the wheel button's corner
  /x HEDEF$/, // 'goal' tab sits on the goal panel's top edge
  /tile_glow/, // hint glow drawn over its board cell
  /^Container x (Container|\d+)$/, // board layers (pieces, obstacles with their countdowns) share the board area
  /^Container x (Mısır kazanının|Match next to the)/, // the popcorn tip bubble sits over the board for a few seconds
];

/** bounds without additive-blend children (soft glows around the current item are decoration, not layout) */
function layoutBounds(o: Obj): Phaser.Geom.Rectangle {
  const kids = (o.list ?? []).filter((c) => c.visible !== false && (c as unknown as { blendMode: number }).blendMode !== 1 && c.getBounds);
  if (!kids.length) return o.getBounds!();
  const r = layoutBounds(kids[0]);
  for (const k of kids.slice(1)) { const b = layoutBounds(k); const x0 = Math.min(r.x, b.x), y0 = Math.min(r.y, b.y); r.width = Math.max(r.right, b.right) - x0; r.height = Math.max(r.bottom, b.bottom) - y0; r.x = x0; r.y = y0; }
  return r;
}

/** top-level UI widgets that partially overlap (neither contains the other) or stick out of the screen */
function overlapReport() {
  const s = active();
  const W = s.W, H = s.H, cam = s.cameras.main;
  const items = (s.children.list as Obj[])
    .filter((o) => o.visible !== false && (o.alpha ?? 1) > 0.05 && o.getBounds && (o.type === 'Container' || o.type === 'Text' || o.input?.enabled))
    .map((o) => {
      const b = layoutBounds(o);
      const sy = o.scrollFactorX === 0 ? 0 : cam.scrollY;
      return { n: name(o), x0: b.left, y0: b.top - sy, x1: b.right, y1: b.bottom - sy, fixed: o.scrollFactorX === 0 };
    })
    .filter((b) => b.x1 - b.x0 < W * 0.98 || b.y1 - b.y0 < H * 0.5) // ignore full-screen layers
    .filter((b) => b.y1 > 0 && b.y0 < H); // only what is on screen
  const hits: string[] = [];
  const inside = (a: typeof items[0], b: typeof items[0]) => a.x0 >= b.x0 - 6 && a.x1 <= b.x1 + 6 && a.y0 >= b.y0 - 6 && a.y1 <= b.y1 + 6;
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const a = items[i], b = items[j];
    if (a.fixed !== b.fixed) continue; // scrolling map content passes under the fixed header by design
    if (DESIGNED.some((r) => r.test(a.n + ' x ' + b.n))) continue;
    const ix = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), iy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
    if (ix <= 4 || iy <= 4 || inside(a, b) || inside(b, a)) continue;
    hits.push(`${a.n} x ${b.n} (${Math.round(ix)}x${Math.round(iy)})`);
  }
  // text spilling out of its own plate (first child of a widget is its background)
  for (const o of s.children.list as Obj[]) {
    if (!o.list || o.visible === false || !o.list[0]?.getBounds) continue;
    const plate = o.list[0].getBounds!();
    if (plate.width < 60) continue;
    for (const tx of o.list.filter((c) => c.type === 'Text' && c.visible !== false)) {
      const b = tx.getBounds!();
      if (b.left < plate.left - 4 || b.right > plate.right + 4) hits.push(`text '${tx.text}' spills out of its plate`);
    }
  }
  const off = items.filter((b) => b.x0 < -4 || b.x1 > W + 4).map((b) => `${b.n} off-screen x`);
  return [...hits, ...off];
}

async function overlaps() {
  const backup = localStorage.getItem(KEY);
  const visits: [string, object?][] = [['Home'], ['LevelMap'], ['LevelMap', { country: 'turkey' }], ['LevelIntro', { levelId: 5 }], ['Gameplay', { levelId: 7 }], ['Gameplay', { levelId: 120 }], ['Restaurant'], ['Couriers'], ['Shop'], ['Shop', { tab: 'packs' }], ['Daily'], ['Settings'], ['WorldTour'], ['WorldTour', { country: 'usa' }], ['Events'], ['Events', { kind: 'rush' }], ['Events', { kind: 'race' }], ['Events', { kind: 'chef' }], ['Events', { kind: 'vip' }], ['Events', { kind: 'giant' }], ['Profile'], ['League'], ['Wheel'], ['Memory'], ['Dash'], ['Catch'], ['Stack'], ['Slice'], ['Simon']];
  const out: Record<string, string[]> = {};
  for (const [k, d] of visits) {
    await open(k, d ?? {});
    if (k === 'Gameplay') await wait(1600); // let the opening piece drop settle before measuring
    const r = overlapReport();
    if (r.length) out[k + (d ? JSON.stringify(d) : '')] = r;
  }
  if (backup !== null) localStorage.setItem(KEY, backup);
  await open('Home');
  return Object.keys(out).length ? out : 'NO OVERLAPS';
}

(window as unknown as { __qa: object }).__qa = { nav, overlaps, overlapReport, current };
