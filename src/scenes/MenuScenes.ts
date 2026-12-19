import Phaser from 'phaser';
import { BoosterId } from '../core/types';
import { getLevel, LAST_PLAYABLE } from '../data/levels';
import MAP_NODES from '../data/mapNodes.json';
import { COUNTRIES } from '../data/gameData';
import { t } from '../systems/Localization';
import { save } from '../systems/SaveManager';
import { banner, Button, fit, ink, label, nine, NUMFONT, pressFx } from '../ui/components';
import { BaseScene } from './BaseScene';

/** icon on a sculpted square button (base = null: bare floating icon) */
export function imgButton(scene: BaseScene, x: number, y: number, key: string, w: number, onClick: () => void, base: string | null = 'btn_sq_blue') {
  const c = scene.add.container(x, y);
  const h = base ? w * 0.82 : w;
  if (base) c.add(nine(scene, 0, 0, base, w, h, 50));
  c.add(fit(scene.add.image(0, base ? -h * 0.04 : 0, key), h * (base ? 0.72 : 1)));
  c.setSize(w, h);
  pressFx(scene, c, onClick);
  return c;
}

export function dot(scene: Phaser.Scene, x: number, y: number, text = '!') {
  const c = scene.add.container(x, y);
  c.add([scene.add.circle(0, 0, 30, 0xf52b21).setStrokeStyle(6, 0xffffff), label(scene, 0, -2, text, 38, '#FFFFFF', { stroke: '#6A0A06' })]);
  scene.tweens.add({ targets: c, scale: 1.15, duration: 500, yoyo: true, repeat: -1 });
  return c;
}

/** uniform bottom-navigation button: blue sculpted square, icon and caption (same format everywhere) */
export function navButton(scene: BaseScene, x: number, y: number, size: number, icon: string, caption: string, onClick: () => void) {
  const c = scene.add.container(x, y);
  c.add(nine(scene, 0, 0, 'btn_sq_blue', size, size, 50));
  c.add(fit(scene.add.image(0, -size * 0.09, icon), size * 0.58));
  const t2 = label(scene, 0, size * 0.3, caption, size * 0.15, '#FFFFFF');
  if (t2.width > size * 0.92) t2.setScale((size * 0.92) / t2.width);
  c.add(t2);
  c.setSize(size, size);
  pressFx(scene, c, onClick);
  return c;
}

/** 03/04 Home hub: the single main screen (logo, courier on the street, level button, uniform bottom nav) */
export class HomeScene extends BaseScene {
  constructor() { super('Home'); }
  create() {
    const art = this.bg('bg_home');
    const at = (fx: number, fy: number) => ({ x: art.x + (fx - 0.5) * art.displayWidth, y: art.y - (1 - fy) * art.displayHeight });
    this.addHud('menu');
    const d = save().data;
    const W = this.W, bottom = this.H - this.safeBottom;
    // logo
    const logo = this.add.image(W / 2, this.safeTop + 330, 'logo');
    logo.setScale((W * 0.62) / logo.width);
    this.tweens.add({ targets: logo, scale: logo.scale * 1.03, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    // selected courier on its vehicle, standing on the cobblestone street
    const road = at(0.48, 0.8);
    const rider = this.add.image(road.x, road.y, this.ck('vehicle')).setOrigin(0.5, 0.96);
    rider.setScale((this.H * 0.2) / rider.height);
    this.tweens.add({ targets: rider, y: rider.y - 8, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    // floating shortcuts under the HUD: daily gift (left), world tour (right)
    const gift = imgButton(this, 110, this.safeTop + 220, 'icon_gift', 120, () => this.go('Daily'), null);
    if (save().canClaimDaily()) { this.tweens.add({ targets: gift, angle: { from: -8, to: 8 }, duration: 160, yoyo: true, repeat: -1, repeatDelay: 1400 }); dot(this, 160, this.safeTop + 170); }
    imgButton(this, W - 110, this.safeTop + 220, 'nav_world', 120, () => this.go('WorldTour'), null);
    // level button
    const lvl = Math.min(d.currentLevel, LAST_PLAYABLE);
    const bw = W * 0.78;
    const b = new Button(this, W / 2, bottom - 330, bw, 170, t('level_n', { n: lvl }), 'green', () => this.go('LevelIntro', { levelId: lvl }), { primary: true, size: 76 });
    b.add(fit(this.add.image(-bw / 2 + 80, -8, 'laurel'), 120));
    b.add(fit(this.add.image(bw / 2 - 80, -8, 'laurel'), 120).setFlipX(true));
    // uniform bottom nav
    const items: [string, string, () => void, boolean?][] = [
      ['nav_shop', t('shop'), () => this.go('Shop')],
      ['nav_couriers', t('couriers'), () => this.go('Couriers')],
      ['nav_map', t('map'), () => this.go('LevelMap')],
      ['nav_restaurant', t('restaurant'), () => this.go('Restaurant')],
      ['icon_calendar', t('event'), () => this.go('Events'), true],
      ['nav_profile', t('profile'), () => this.go('Profile')],
    ];
    const slot = (W - 40) / items.length, size = Math.min(160, slot - 12);
    items.forEach(([icon, cap, fn, badge], i) => {
      const x = 20 + slot * (i + 0.5), y = bottom - 110;
      navButton(this, x, y, size, icon, cap, fn);
      if (badge) dot(this, x + size * 0.4, y - size * 0.42);
    });
  }
}

/** 05 Level map: scrollable coastal road, nodes are live objects (not baked numbers). */
export class LevelMapScene extends BaseScene {
  constructor() { super('LevelMap'); }
  private dragY = 0; private vel = 0; private dragging = false; private lastY = 0;
  country = 'italy';
  /** level map tiles are loaded only when that country's map is opened */
  preload() {
    for (let t = 1; t <= 10; t++) {
      const k = `map_${this.country}_t${String(t).padStart(2, '0')}`;
      if (!this.textures.exists(k)) this.load.image(k, `assets/backgrounds/v2/maps/${this.country}/t${String(t).padStart(2, '0')}.webp`);
    }
  }
  init(data: { country?: string } = {}) {
    super.init();
    const cur = save().data.currentLevel;
    this.country = data.country ?? (COUNTRIES.find((c) => cur >= c.levels[0] && cur <= c.levels[1]) ?? COUNTRIES[0]).id;
  }
  create() {
    const W = this.W;
    const tileS = 2; // node art scale
    const info = (MAP_NODES as Record<string, { tiles: number; tileH: number; total: number; nodes: { x: number; y: number }[] }>)[this.country];
    const scale = W / 1080;
    const worldH = info.total * scale;
    const cam = this.cameras.main;
    cam.setBounds(0, 0, W, worldH);
    const d = save().data;
    const first = COUNTRIES.find((c) => c.id === this.country)!.levels[0];
    let currentY = worldH - 400;
    for (let t = 0; t < info.tiles; t++) this.add.image(0, t * info.tileH * scale, `map_${this.country}_t${String(t + 1).padStart(2, '0')}`).setOrigin(0, 0).setScale(scale);
    const posOf = (i: number) => { const n = info.nodes[i - first]; return { x: n.x * W, y: n.y * worldH }; };
    for (let i = first; i < first + info.nodes.length; i++) {
      const { x, y } = posOf(i);
      const done = d.completed[String(i)];
      const current = i === Math.min(d.currentLevel, LAST_PLAYABLE);
      const locked = i > d.currentLevel;
      const c = this.add.container(x, y);
      const node = this.add.image(0, 0, locked ? 'node_gray' : current ? 'node_gold' : 'node_green').setScale(tileS * 0.95);
      const num = label(this, 0, -10 * tileS, String(i), 46 * tileS, locked ? '#E6EAF0' : '#FFFFFF', { font: NUMFONT, stroke: locked ? '#3A4250' : '#0C3A12' });
      c.add([node, num]);
      if (done || !locked) for (let s = 0; s < 3; s++) {
        const st = this.add.image((s - 1) * 30 * tileS, 52 * tileS, s < (done ?? 0) ? 'star' : 'star_empty');
        fit(st, 30 * tileS);
        c.add(st);
      }
      if (locked) c.add(this.add.image(62 * tileS, 8 * tileS, 'lock_small').setScale(0.5 * tileS));
      if (current) {
        currentY = y;
        const glow = this.add.image(0, 0, 'glow').setTint(0xffd84a).setScale(1.6).setAlpha(0.7).setBlendMode(Phaser.BlendModes.ADD);
        c.addAt(glow, 0);
        this.tweens.add({ targets: glow, alpha: 0.3, duration: 700, yoyo: true, repeat: -1 });
        const pin = this.add.container(0, -90 * tileS);
        pin.add([this.add.circle(0, 0, 30 * tileS, 0xf52b21).setStrokeStyle(8, 0xffffff), this.add.triangle(0, 34 * tileS, -18, 0, 18, 0, 0, 30, 0xf52b21)]);
        c.add(pin);
        this.tweens.add({ targets: pin, y: pin.y - 18, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      }
      if (!locked) {
        c.setSize(150 * tileS, 120 * tileS).setInteractive({ useHandCursor: true });
        c.on('pointerup', () => { if (Math.abs(this.vel) < 4 && !this.moved) this.go('LevelIntro', { levelId: i }); });
      }
    }
    cam.scrollY = Phaser.Math.Clamp(currentY - this.H * 0.55, 0, worldH - this.H);
    // fixed UI
    const hud = this.addHud('menu');
    hud.setScrollFactor(0);
    hud.each((o: any) => o.setScrollFactor?.(0));
    const b = banner(this, W / 2, this.safeTop + 250, W - 120, `${t(COUNTRIES.find((c) => c.id === this.country)!.name)} · ${t('level_n', { n: Math.min(d.currentLevel, LAST_PLAYABLE) })}`, 64).setScrollFactor(0).setDepth(400);
    b.each((o: any) => o.setScrollFactor?.(0));
    const back = this.backButton(); back.setScrollFactor(0); back.each((o: any) => o.setScrollFactor?.(0));
    // drag scrolling with inertia
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { this.dragging = true; this.moved = false; this.lastY = p.y; this.vel = 0; });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!this.dragging || !p.isDown) return;
      const dy = p.y - this.lastY; this.lastY = p.y;
      if (Math.abs(p.y - p.downY) > 12) this.moved = true;
      cam.scrollY = Phaser.Math.Clamp(cam.scrollY - dy, 0, worldH - this.H);
      this.vel = dy;
    });
    this.input.on('pointerup', () => { this.dragging = false; });
    void this.dragY;
  }
  moved = false;
  update() {
    if (this.dragging || Math.abs(this.vel) < 0.3) return;
    const cam = this.cameras.main;
    cam.scrollY = Phaser.Math.Clamp(cam.scrollY - this.vel, 0, cam.getBounds().height - this.H);
    this.vel *= 0.92;
  }
}

/** 06 Level introduction + 07 booster selection */
export class LevelIntroScene extends BaseScene {
  constructor() { super('LevelIntro'); }
  create(data: { levelId: number }) {
    const level = getLevel(data.levelId);
    this.bg('bg_level_intro');
    this.actor(this.ck('vehicle'), 280, 470, 270, false);
    this.addHud('menu');
    let p = this.P(278, 135);
    banner(this, p.x, p.y, this.S(420), t('level_n', { n: level.id }), this.S(40));
    // goal
    p = this.P(278, 563);
    const goal = this.add.container(p.x, p.y);
    goal.add(nine(this, 0, 0, 'panel_ivory', this.S(495), this.S(140), 60));
    const pz = this.add.image(-this.S(120), this.S(4), 'pizza_base'); pz.setScale(this.S(190) / pz.width);
    goal.add([pz, ink(this, this.S(90), 0, t('pizza_n', { n: level.orders.length }), this.S(44))]);
    const tagP = this.P(278, 488);
    const tag = this.add.container(tagP.x, tagP.y);
    tag.add([nine(this, 0, 0, 'hud_pill', this.S(190), this.S(44), 40), label(this, 0, 0, t('goal'), this.S(24))]);
    // boosters (pre-level): cutter -> start with a pizza-cutter tile, magnet -> cheese blast tile, mixer -> golden ingredient
    const picks = new Set<BoosterId>();
    const ids: BoosterId[] = ['cutter', 'magnet', 'mixer'];
    ids.forEach((id, i) => {
      const q = this.P(117 + i * 162, 722);
      const c = this.add.container(q.x, q.y);
      const bgc = nine(this, 0, 0, 'panel_ivory', this.S(140), this.S(132), 50);
      const ic = this.add.image(0, -this.S(6), `booster_${id}`); ic.setScale(this.S(100) / Math.max(ic.width, ic.height));
      const n = save().data.boosters[id];
      const badge = this.add.container(this.S(50), this.S(46));
      const bc = this.add.circle(0, 0, this.S(20), n > 0 ? 0x13c832 : 0x1689f8).setStrokeStyle(this.S(3), 0xffffff);
      const bt = label(this, 0, -2, n > 0 ? String(n) : '+', this.S(22), '#FFFFFF', { font: NUMFONT });
      badge.add([bc, bt]);
      const check = this.add.image(-this.S(48), -this.S(46), 'check').setScale(this.S(0.4)).setVisible(false);
      c.add([bgc, ic, badge, check]);
      c.setSize(this.S(140), this.S(132));
      pressFx(this, c, () => {
        if (save().data.boosters[id] <= 0) { this.go('Shop', { back: 'LevelIntro', levelId: level.id }); return; }
        if (picks.has(id)) picks.delete(id); else picks.add(id);
        check.setVisible(picks.has(id));
        bgc.setTint(picks.has(id) ? 0xfff2a4 : 0xffffff);
      });
    });
    p = this.P(278, 857);
    new Button(this, p.x, p.y, this.S(480), this.S(102), t('play'), 'green', () => this.go('Gameplay', { levelId: level.id, preBoosters: [...picks] }), { primary: true, size: this.S(54) });
    this.backButton(() => this.go('LevelMap')).setPosition(80, this.safeTop + 250);
  }
}
