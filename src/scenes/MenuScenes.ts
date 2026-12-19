import Phaser from 'phaser';
import { BoosterId } from '../core/types';
import { getLevel, LAST_PLAYABLE } from '../data/levels';
import MAP_NODES from '../data/mapNodes.json';
import { MAP_SEGMENTS } from '../systems/assets';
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

/** 03 Main menu */
export class MainMenuScene extends BaseScene {
  constructor() { super('MainMenu'); }
  create() {
    this.bg('bg_main_menu');
    const lp = this.P(280, 228);
    const logo = this.add.image(lp.x, lp.y, 'logo');
    logo.setScale(this.S(450) / logo.width);
    this.tweens.add({ targets: logo, scale: logo.scale * 1.03, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    const piko = this.actor(this.ck('vehicle'), 270, 690, 300, false);
    this.tweens.add({ targets: piko, y: piko.y - 10, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.addHud('menu');
    const p = this.P(283, 758);
    new Button(this, p.x, p.y, this.S(372), this.S(118), t('play'), 'green', () => this.go('Home'), { primary: true, size: this.S(56) });
    const nav: [number, string, () => void][] = [
      [86, 'nav_shop', () => this.go('Shop')],
      [216, 'nav_trophy', () => this.go('Profile', { tab: 'achievements' })],
      [345, 'nav_friends', () => this.go('Couriers')],
      [471, 'nav_tasks', () => this.go('Restaurant')],
    ];
    for (const [x, key, fn] of nav) { const q = this.P(x, 872); imgButton(this, q.x, q.y, key, this.S(116), fn); }
    if (save().canClaimDaily()) { const q = this.P(126, 845); dot(this, q.x, q.y); }
    // gentle idle life on the scene
    const sparkle = () => { const q = this.P(80 + Math.random() * 400, 120 + Math.random() * 200); this.burst(q.x, q.y, 0xfff2a4, 3, 40); };
    this.time.addEvent({ delay: 900, loop: true, callback: sparkle });
  }
}

/** 04 Restaurant home */
export class HomeScene extends BaseScene {
  constructor() { super('Home'); }
  create() {
    this.bg('bg_home');
    this.actor(this.ck('happy'), 150, 560, 300);
    const pzp = this.P(330, 500);
    const pz = this.add.image(pzp.x, pzp.y, 'pizza_base');
    pz.setScale(this.S(330) / pz.width);
    (['mushroom', 'olive', 'pepperoni', 'basil', 'olive', 'pepperoni', 'mushroom'] as const).forEach((k, i) => {
      const a = i * 0.9, r = i ? this.S(70) : 0;
      const tp = this.add.image(pzp.x + Math.cos(a) * r * 1.6, pzp.y + Math.sin(a) * r * 0.55 - this.S(4), 'ing_' + k);
      tp.setScale(this.S(52) / tp.width, (this.S(52) / tp.width) * 0.78);
    });
    this.addHud('menu');
    const d = save().data;
    const lvl = Math.min(d.currentLevel, LAST_PLAYABLE);
    const p = this.P(275, 612);
    const b = new Button(this, p.x, p.y, this.S(456), this.S(110), t('level_n', { n: lvl }), 'green', () => this.go('LevelIntro', { levelId: lvl }), { primary: true, size: this.S(52) });
    b.add(this.add.image(-this.S(456) / 2 + 70, -10, 'laurel').setScale(0.55));
    b.add(this.add.image(this.S(456) / 2 - 70, -10, 'laurel').setScale(0.55).setFlipX(true));
    const g = this.P(497, 555);
    const gift = imgButton(this, g.x, g.y, 'icon_gift', this.S(84), () => this.go('Daily'), null);
    if (save().canClaimDaily()) { this.tweens.add({ targets: gift, angle: { from: -8, to: 8 }, duration: 160, yoyo: true, repeat: -1, repeatDelay: 1400 }); dot(this, g.x + 40, g.y - 40); }
    const card = (x: number, icon: string, text: string, fn: () => void, badge = false) => {
      const q = this.P(x, 739);
      const c = this.add.container(q.x, q.y);
      c.add(nine(this, 0, 0, 'btn_sq_ivory', this.S(210), this.S(116), 50));
      const im = this.add.image(0, -this.S(18), icon); im.setScale(this.S(80) / im.height);
      c.add([im, ink(this, 0, this.S(32), text, this.S(21), '#0A2A66')]);
      c.setSize(this.S(210), this.S(116));
      pressFx(this, c, fn);
      if (badge) c.add(dot(this, this.S(90), -this.S(46)));
    };
    card(165, 'icon_calendar', t('event'), () => this.go('Events'), true);
    card(393, 'icon_tasks', t('tasks'), () => this.go('Restaurant'));
    const nav: [number, string, number, () => void][] = [
      [107, 'nav_map', 172, () => this.go('LevelMap')],
      [280, 'nav_kitchen', 166, () => this.go('Restaurant')],
      [450, 'nav_couriers', 172, () => this.go('Couriers')],
    ];
    for (const [x, key, w, fn] of nav) { const q = this.P(x, x === 280 ? 868 : 871); imgButton(this, q.x, q.y, key, this.S(w), fn, x === 280 ? 'btn_sq_ivory' : 'btn_sq_blue'); }
    // world tour shortcut + shop above the nav
    const wt = new Button(this, this.W - 150, this.safeTop + 230, 250, 100, t('world_tour'), 'blue', () => this.go('WorldTour'), { size: 30 });
    wt.setDepth(10);
    const sh = new Button(this, 150, this.safeTop + 230, 250, 100, t('shop'), 'gold', () => this.go('Shop'), { size: 34, textColor: '#7A3E05' });
    sh.text.setStroke('#FFF2A4', 6);
  }
}

/** 05 Level map: scrollable coastal road, nodes are live objects (not baked numbers). */
export class LevelMapScene extends BaseScene {
  constructor() { super('LevelMap'); }
  private dragY = 0; private vel = 0; private dragging = false; private lastY = 0;
  create() {
    const W = this.W;
    const tileS = 2; // node art scale
    // 10 hand-painted, non-repeating segments stacked bottom (seg01) to top (seg10); 5 levels per segment
    const segS = W / this.textures.get('map_seg01').getSourceImage().width;
    const segH = this.textures.get('map_seg01').getSourceImage().height * segS;
    const EDGE = 0.07; // plain grass strip at the top/bottom of every segment: cropped so segments join road-to-road
    const step = segH * (1 - 2 * EDGE);
    const worldH = step * MAP_SEGMENTS;
    const top = (si: number) => worldH - (si + 1) * step - EDGE * segH;
    const cam = this.cameras.main;
    cam.setBounds(0, 0, W, worldH);
    const d = save().data;
    let currentY = worldH - 400;
    const key = (si: number) => `map_seg${String(si + 1).padStart(2, '0')}`;
    const posOf = (i: number) => {
      const si = Math.min(MAP_SEGMENTS - 1, Math.floor((i - 1) / 5));
      const n = (MAP_NODES as Record<string, { x: number; y: number }[]>)[key(si)][(i - 1) % 5];
      return { x: n.x * W, y: top(si) + n.y * segH };
    };
    for (let si = 0; si < MAP_SEGMENTS; si++) {
      const img = this.add.image(0, top(si), key(si)).setOrigin(0, 0).setScale(segS);
      img.setCrop(0, img.height * EDGE, img.width, img.height * (1 - 2 * EDGE));
    }
    for (let i = 1; i <= LAST_PLAYABLE; i++) {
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
    const b = banner(this, W / 2, this.safeTop + 250, W - 120, t('level_n', { n: Math.min(d.currentLevel, LAST_PLAYABLE) }), 80).setScrollFactor(0).setDepth(400);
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
