import Phaser from 'phaser';
import { BoosterId } from '../core/types';
import { getLevel, LAST_PLAYABLE } from '../data/levels';
import MAP_NODES from '../data/mapNodes.json';
import { COUNTRIES, countryOf, COUNTRY_ART } from '../data/gameData';
import { audio } from '../systems/AudioManager';
import { rankOf } from '../systems/League';
import { APK_URL } from '../config/links';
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

/** uniform navigation button: blue sculpted plate, icon left, caption right (same format everywhere) */
export function navButton(scene: BaseScene, x: number, y: number, w: number, h: number, icon: string, caption: string, onClick: () => void) {
  const c = scene.add.container(x, y);
  c.add(nine(scene, 0, 0, 'btn_sq_blue', w, h, 50));
  c.add(fit(scene.add.image(-w / 2 + h * 0.52, -h * 0.04, icon), h * 0.68));
  const t2 = label(scene, -w / 2 + h * 0.98, -h * 0.05, caption, h * 0.24, '#FFFFFF').setOrigin(0, 0.5);
  const room = w - h * 1.08;
  if (t2.width > room) t2.setScale(room / t2.width);
  c.add(t2);
  c.setSize(w, h);
  pressFx(scene, c, onClick);
  return c;
}

/** 03/04 Home hub: the single main screen (logo, courier on the street, level button, uniform navigation) */
export class HomeScene extends BaseScene {
  constructor() { super('Home'); }
  create() {
    this.bg(countryOf(save().data.currentLevel).bg); // home follows the country the player is in
    this.addHud('menu');
    const d = save().data;
    const W = this.W, bottom = this.H - this.safeBottom;
    // layout from the bottom up so nothing overlaps on any screen height
    const navH = 150, gap = 16, cols = 3, rows = 2;
    const navW = (W - 60 - gap * (cols - 1)) / cols;
    const navTop = bottom - 24 - rows * navH - (rows - 1) * gap;
    const btnY = navTop - 40 - 85; // level button (170 tall)
    const logoTop = this.safeTop + 150;
    // logo: centred, never wider than 72% of the screen nor taller than the space above the courier
    const logo = this.add.image(W / 2, 0, 'logo').setOrigin(0.5, 0);
    logo.setScale(Math.min((W * 0.72) / logo.width, (this.H * 0.24) / logo.height));
    logo.y = logoTop;
    this.tweens.add({ targets: logo, scale: logo.scale * 1.02, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    // selected courier standing ON the plaza in front of the restaurant: scaled to the scene (a door is ~0.2 of the screen),
    // feet just behind the top edge of the level button, with a soft contact shadow so it never floats
    const id = save().data.couriers.selected;
    const key = this.textures.exists(`${id}_stand`) ? `${id}_stand` : this.ck('idle');
    const feetY = btnY - 85 - 6; // just above the level button
    const riderH = Math.min(this.H * 0.25, feetY - (logo.y + logo.displayHeight) - 10);
    const shadow = this.add.ellipse(W * 0.5, feetY - 4, riderH * 0.62, riderH * 0.09, 0x1a0f05, 0.38);
    const rider = this.add.image(W * 0.5, feetY, key).setOrigin(0.5, 1);
    rider.setScale(riderH / rider.height);
    if (!d.settings.reducedFx) {
      // breathing + a gentle weight shift; the shadow follows the squash so the feet stay planted
      this.tweens.add({ targets: rider, scaleY: rider.scaleY * 1.03, scaleX: rider.scaleX * 0.985, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      this.tweens.add({ targets: rider, angle: { from: -1.2, to: 1.2 }, duration: 2400, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      this.tweens.add({ targets: shadow, scaleX: 1.04, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
    const y0 = rider.y; // tap: a happy hop, the shadow shrinks while in the air
    rider.setInteractive({ useHandCursor: true }).on('pointerup', () => {
      audio.play('select');
      this.tweens.add({ targets: rider, y: y0 - 60, duration: 200, yoyo: true, ease: 'Quad.out' });
      this.tweens.add({ targets: shadow, scaleX: 0.7, scaleY: 0.7, alpha: 0.2, duration: 200, yoyo: true, ease: 'Quad.out' });
    });
    // warm light motes drifting through the air: gives the painted scene depth and life
    if (!d.settings.reducedFx) for (let i = 0; i < 12; i++) {
      const m = this.add.image(Math.random() * W, this.H * (0.25 + Math.random() * 0.5), 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff1c0).setAlpha(0).setScale(0.05 + Math.random() * 0.07);
      this.tweens.add({ targets: m, y: m.y - 220 - Math.random() * 200, x: m.x + (Math.random() - 0.5) * 120, duration: 5000 + Math.random() * 4000, delay: Math.random() * 4000, repeat: -1, ease: 'Sine.inOut' });
      this.tweens.add({ targets: m, alpha: { from: 0, to: 0.45 }, duration: 2500, delay: Math.random() * 4000, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
    // daily gift (left) and world tour (right) beside the logo
    const iconY = logoTop + 70;
    const gift = imgButton(this, 85, iconY, 'icon_gift', 110, () => this.go('Daily'), null);
    if (save().canClaimDaily()) { this.tweens.add({ targets: gift, angle: { from: -8, to: 8 }, duration: 160, yoyo: true, repeat: -1, repeatDelay: 1400 }); dot(this, 128, iconY - 45); }
    imgButton(this, W - 85, iconY, 'nav_world', 110, () => this.go('WorldTour'), null);
    // a newer version is out: offer the APK download (opens the system browser, Android installs it)
    const offerUpdate = () => {
      if (UPDATE_SHOWN.done || !(window as unknown as { __updateAvailable?: string }).__updateAvailable) return;
      UPDATE_SHOWN.done = true;
      this.popup(820, 760, t('update_title'), (box, close) => {
        if (this.textures.exists('ui_update')) box.add(fit(this.add.image(0, -170, 'ui_update'), 220));
        box.add(ink(this, 0, 10, t('update_body'), 36, '#0A2A66').setWordWrapWidth(680));
        box.add(new Button(this, 0, 170, 520, 120, t('update_now'), 'green', () => { window.location.href = APK_URL; close(); }, { primary: true, size: 44 }));
        box.add(new Button(this, 0, 300, 360, 90, t('later'), 'gray', () => close(), { size: 34 }));
      });
    };
    offerUpdate();
    const onUpd = () => offerUpdate();
    window.addEventListener('br-update', onUpd);
    this.events.once('shutdown', () => window.removeEventListener('br-update', onUpd));
    // side games for coins (left column under the gift)
    imgButton(this, 85, iconY + 150, this.textures.exists('mini_icon_wheel') ? 'mini_icon_wheel' : 'icon_gift', 110, () => this.go('Wheel'), null);
    imgButton(this, 85, iconY + 300, this.textures.exists('mini_icon_memory') ? 'mini_icon_memory' : 'icon_gift', 110, () => this.go('Memory'), null);
    const mt = save().miniToday();
    if (mt.wheel < 1) dot(this, 128, iconY + 105);
    // weekly league: trophy with the player's current rank
    const lg = imgButton(this, W - 85, iconY + 150, 'nav_trophy', 110, () => this.go('League'), null);
    const rk = rankOf(save().leagueRows());
    lg.add(label(this, 0, 52, `#${rk}`, 34, '#FFE680', { stroke: '#0A2A66', font: NUMFONT }));
    if (rk <= 3) this.tweens.add({ targets: lg, angle: { from: -6, to: 6 }, duration: 180, yoyo: true, repeat: -1, repeatDelay: 1600 });
    // level button
    const lvl = Math.min(d.currentLevel, LAST_PLAYABLE);
    const bw = W * 0.8;
    const b = new Button(this, W / 2, btnY, bw, 170, t('level_n', { n: lvl }), 'green', () => this.go('LevelIntro', { levelId: lvl }), { primary: true, size: 76 });
    b.add(fit(this.add.image(-bw / 2 + 80, -8, 'laurel'), 120));
    b.add(fit(this.add.image(bw / 2 - 80, -8, 'laurel'), 120).setFlipX(true));
    // uniform navigation: 3 x 2 large plates
    const items: [string, string, () => void, boolean?][] = [
      ['nav_shop', t('shop'), () => this.go('Shop')],
      ['nav_couriers', t('couriers'), () => this.go('Couriers')],
      ['nav_map', t('map'), () => this.go('LevelMap')],
      ['nav_restaurant', t('restaurant'), () => this.go('Restaurant')],
      ['icon_calendar', t('event'), () => this.go('Events'), true],
      ['nav_profile', t('profile'), () => this.go('Profile')],
    ];
    items.forEach(([icon, cap, fn, badge], i) => {
      const x = 30 + navW / 2 + (i % cols) * (navW + gap), y = navTop + navH / 2 + Math.floor(i / cols) * (navH + gap);
      navButton(this, x, y, navW, navH, icon, cap, fn);
      if (badge) dot(this, x + navW / 2 - 18, y - navH / 2 + 26); // lower: at +12 it poked into the button above
    });
  }
}

/** the update offer is shown once per app session */
const UPDATE_SHOWN = { done: false };

/** level each country's map last showed the courier at (this session), so progress can be animated */
const MAP_SEEN: Record<string, number> = {};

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
    this.country = data.country ?? countryOf(cur).id;
  }
  create() {
    const W = this.W;
    const tileS = 1.35; // node art scale: nodes stay smaller than the ~230 px spacing between levels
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
      }
      if (!locked) {
        c.setSize(140 * tileS, 120 * tileS).setInteractive({ useHandCursor: true });
        c.on('pointerup', () => { if (Math.abs(this.vel) < 4 && !this.moved) this.go('LevelIntro', { levelId: i }); });
      }
    }
    cam.scrollY = Phaser.Math.Clamp(currentY - this.H * 0.55, 0, worldH - this.H);
    // the courier stands beside the current level; after progress it hops along the road from the last level it was seen at
    const curLvl = Math.min(d.currentLevel, LAST_PLAYABLE);
    if (curLvl >= first && curLvl < first + info.nodes.length) {
      const id = d.couriers.selected, key = this.textures.exists(`${id}_stand`) ? `${id}_stand` : this.ck('idle');
      const side = (q: { x: number }) => (q.x > W / 2 ? -1 : 1) * 105; // stands on the open side of the node
      const at = (i: number) => { const q = posOf(i); return { x: q.x + side(q), y: q.y + 30 }; };
      const end = at(curLvl);
      const from = Math.max(first, Math.min(curLvl, MAP_SEEN[this.country] ?? curLvl));
      const start = at(from);
      const sh = this.add.ellipse(start.x, start.y, 90, 20, 0x000000, 0.3);
      const pin = this.add.image(start.x, start.y, key).setOrigin(0.5, 1);
      pin.setScale(170 / pin.height).setFlipX(end.x < start.x);
      MAP_SEEN[this.country] = curLvl;
      const idle = () => this.tweens.add({ targets: pin, scaleY: pin.scaleY * 1.04, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      if (from < curLvl) {
        // hop node by node (small arcs), the camera follows, then a little celebration at the new level
        const steps: { x: number; y: number }[] = [];
        for (let i = from + 1; i <= curLvl; i++) steps.push(at(i));
        cam.scrollY = Phaser.Math.Clamp(start.y - this.H * 0.55, 0, worldH - this.H);
        let k = 0;
        const hop = () => {
          if (k >= steps.length) { audio.play('star', 2); this.burst(pin.x, pin.y - 90, 0xffe680, 18, 160); idle(); return; }
          const q = steps[k++];
          pin.setFlipX(q.x < pin.x);
          audio.play('select', k);
          this.tweens.add({ targets: [pin, sh], x: q.x, duration: 520, ease: 'Sine.inOut' });
          this.tweens.add({ targets: sh, y: q.y, duration: 520, ease: 'Sine.inOut' });
          this.tweens.add({ targets: pin, y: Math.min(pin.y, q.y) - 90, duration: 260, ease: 'Quad.out', onComplete: () =>
            this.tweens.add({ targets: pin, y: q.y, duration: 260, ease: 'Quad.in', onComplete: () => { this.tweens.add({ targets: pin, scaleY: pin.scaleY * 0.88, duration: 70, yoyo: true }); hop(); } }) });
          this.tweens.add({ targets: cam, scrollY: Phaser.Math.Clamp(q.y - this.H * 0.55, 0, worldH - this.H), duration: 520, ease: 'Sine.inOut' });
        };
        this.time.delayedCall(450, hop);
      } else idle();
    }
    // fixed UI
    const hud = this.addHud('menu');
    hud.setScrollFactor(0);
    hud.each((o: any) => o.setScrollFactor?.(0));
    if (this.textures.exists(`flag_${this.country}`)) fit(this.add.image(W / 2 + this.titleW / 2 - 10, this.safeTop + 205, `flag_${this.country}`), 90).setScrollFactor(0).setDepth(401);
    const b = banner(this, W / 2, this.safeTop + 250, this.titleW, `${t(COUNTRIES.find((c) => c.id === this.country)!.name)} · ${t('level_n', { n: Math.min(d.currentLevel, LAST_PLAYABLE) })}`, 64).setScrollFactor(0).setDepth(400);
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
  preload() { const d = this.sys.settings.data as { levelId: number }; this.loadLazy([COUNTRY_ART(getLevel(d?.levelId ?? 1).country).dish]); }
  create(data: { levelId: number }) {
    const level = getLevel(data.levelId);
    this.bg(countryOf(level.id).bg);
    this.actor(this.ck('vehicle'), 280, 470, 270, false);
    this.addHud('menu');
    let p = this.P(278, 135);
    banner(this, p.x, p.y, Math.min(this.S(420), this.titleW), t('level_n', { n: level.id }), this.S(40));
    // goal
    p = this.P(278, 563);
    const goal = this.add.container(p.x, p.y);
    goal.add(nine(this, 0, 0, 'panel_ivory', this.S(495), this.S(140), 60));
    const pz = this.add.image(-this.S(120), this.S(4), COUNTRY_ART(level.country).dish); pz.setScale(Math.min(this.S(190) / pz.width, this.S(110) / pz.height));
    goal.add([pz, ink(this, this.S(90), 0, t('dish_n', { n: level.orders.length, dish: t(`dish_${level.country}`) }), this.S(40))]);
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
    new Button(this, p.x, p.y, this.S(480), this.S(102), t('play'), 'green', () => this.playLevel({ levelId: level.id, preBoosters: [...picks] }), { primary: true, size: this.S(54) });
    this.backButton(() => this.go('LevelMap')).setPosition(80, this.safeTop + 250);
  }
}
