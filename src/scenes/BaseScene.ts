import Phaser from 'phaser';
import { ECONOMY, RewardItem } from '../config/economyConfig';
import { audio } from '../systems/AudioManager';
import { t } from '../systems/Localization';
import { save } from '../systems/SaveManager';
import { Button, IconButton, banner, fit, ink, label, nine, NUMFONT, pressFx, valuePill } from '../ui/components';
import { layout, touchBoost } from '../utils/responsiveLayout';

const TOUCH = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0;

/** scenes with continuous motion: they need the full 60 fps (the arcade games stuttered at the menus' 30) */
const FAST_SCENES = new Set(['Gameplay', 'Dash', 'Catch', 'Stack', 'Slice', 'Simon', 'Wheel']);
import { IMAGES } from '../systems/assets';

export const REF_W = 557, REF_H = 941;

/** Shared scene helpers: reference-art backgrounds with coordinate mapping, HUD, transitions, popups, particles. */
export class BaseScene extends Phaser.Scene {
  W = 1080; H = 1920;
  bgS = 1; bgX0 = 0;
  hud?: Hud;

  get safeTop() { return layout.safeTop; }
  get safeBottom() { return layout.safeBottom; }

  init() {
    this.W = this.scale.width; this.H = this.scale.height;
    this.leaving = false;
    this.cameras.main.fadeIn(160, 6, 32, 75);
    const fast = FAST_SCENES.has(this.scene.key);
    this.input.on('pointerdown', () => touchBoost(this.game, fast));
    touchBoost(this.game, fast); // menus idle at 30 fps (battery) and go to 60 while they are touched
  }

  bgY0 = 0;
  /**
   * Draws a clean (UI-free) background covering the screen, bottom-aligned so the ground stays under the thumb controls.
   * P() maps the 557x941 reference layout frame (the mockups' screen composition) to world space for UI placement.
   */
  bg(key: string) {
    const s = Math.min(this.H / REF_H, (this.W / REF_W) * 1.12);
    this.bgS = s;
    this.bgX0 = this.W / 2 - (REF_W * s) / 2;
    this.bgY0 = this.H - REF_H * s;
    const img = this.add.image(this.W / 2, this.H, this.textures.exists(key) ? key : 'bg_main_menu').setOrigin(0.5, 1);
    img.setScale(Math.max(this.W / img.width, this.H / img.height));
    return img;
  }
  /** queue on-demand textures (call from a scene's preload) */
  loadLazy(keys: string[]) {
    const missing = keys.filter((k) => IMAGES[k] && !this.textures.exists(k));
    for (const k of missing) this.load.image(k, 'assets/' + IMAGES[k]);
    if (!missing.length || !this.textures.exists('logo')) return;
    const logo = this.add.image(this.W / 2, this.H / 2, 'logo'); // the logo instead of an empty blue screen while the art loads
    logo.setScale((this.W * 0.5) / logo.width);
    this.load.once('complete', () => logo.destroy());
  }

  /** texture key of the selected courier in a pose */
  ck(pose: 'stand' | 'happy' | 'sad') { return `${save().data.couriers.selected}_${pose}`; }

  /** place a character/prop sprite at reference-frame position (x, y = feet/bottom), h tall, with an idle breathing loop */
  actor(key: string, x: number, y: number, h: number, breathe = true) {
    const p = this.P(x, y);
    const img = this.add.image(p.x, p.y, key).setOrigin(0.5, 1);
    img.setScale(this.S(h) / img.height);
    if (breathe && !save().data.settings.reducedFx) {
      this.tweens.add({ targets: img, scaleY: img.scaleY * 1.025, scaleX: img.scaleX * 0.99, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
    return img;
  }
  P(x: number, y: number) { return { x: this.bgX0 + x * this.bgS, y: this.bgY0 + y * this.bgS }; }
  S(v: number) { return v * this.bgS; }

  private leaving = false;
  go(key: string, data?: object) {
    if (this.leaving) return; // a fast double tap used to start two transitions and leave a blank screen
    this.leaving = true;
    if (this.input) this.input.enabled = false;
    this.cameras.main.fadeEffect.start(true, 110, 6, 32, 75, true); // force: a fade-in still running must not swallow the transition
    // always pass an object: Phaser keeps a scene's PREVIOUS data when start() gets undefined, which made
    // e.g. the world tour's back button reopen the same country preview forever
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(key, data ?? {}));
  }

  addHud(mode: 'menu' | 'game' = 'menu', onGear?: () => void) {
    // screens opened from here get this screen's own data back when they return (a level preview without its level number crashed)
    const back = { back: this.scene.key, backData: this.sys.settings.data };
    this.hud = new Hud(this, mode, onGear ?? (() => this.go('Settings', back)), () => this.go('Shop', { ...(this.scene.key === 'Shop' ? back.backData : back), tab: 'packs' }));
    return this.hud;
  }

  /** widest a title banner may be in the top row: it must clear the 120px back/gear buttons at both edges */
  get titleW() { return this.W - 340; }

  /** start a story level, or ask for lives first when there are none */
  playLevel(data: object, start = (d: object) => this.go('Gameplay', d)) {
    save().syncLives();
    if (save().data.lives > 0 || save().infiniteLivesLeft() > 0) start(data);
    else this.livesPopup(() => start(data));
  }

  /** lives count, time to the next life and a gem refill; onReady runs once a life is available */
  livesPopup(onReady?: () => void) {
    const mmss = (ms: number) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
    let tick: Phaser.Time.TimerEvent | undefined;
    this.popup(760, 640, save().data.lives > 0 ? t('lives') : t('no_lives'), (c, close) => {
      const pill = valuePill(this, 0, -110, 300, 130, 'heart', '', { size: 76 });
      const info = ink(this, 0, 40, '', 44);
      const btn = new Button(this, 0, 190, 560, 120, t('refill_n', { n: ECONOMY.refillLivesCoins }), 'pink', () => {
        if (!save().refillLives()) { this.toast(save().data.lives >= ECONOMY.maxLives ? t('lives_full') : t('not_enough_coins'), '#FF8A7C'); return; }
        audio.play('coin'); close(); onReady?.();
      }, { size: 40 });
      c.add([pill, info, btn]);
      const update = () => {
        const wait = save().syncLives(), inf = save().infiniteLivesLeft();
        (pill.getData('text') as Phaser.GameObjects.Text).setText(inf ? '∞' : `${save().data.lives}/${ECONOMY.maxLives}`);
        info.setText(inf ? t('inf_lives', { t: mmss(inf) }) : wait ? t('next_life', { t: mmss(wait) }) : t('lives_full'));
        btn.setAlpha(wait && !inf ? 1 : 0.5);
      };
      update();
      tick = this.time.addEvent({ delay: 1000, loop: true, callback: update });
    }, { onClose: () => tick?.remove() });
  }

  backButton(onBack?: () => void) {
    const b = new IconButton(this, 80, this.safeTop + 230, 120, 'arrow', onBack ?? (() => this.go('Home')), { color: 'blue', iconScale: 0.4 });
    (b.list[1] as Phaser.GameObjects.Image).setFlipX(true);
    return b.setDepth(50);
  }

  toast(text: string, color = '#FFFFFF') {
    const tt = label(this, this.W / 2, this.H * 0.45, text, 70, color).setDepth(1000).setAlpha(0).setScale(0.6);
    if (tt.width > this.W - 60) tt.setFontSize(Math.floor((70 * (this.W - 60)) / tt.width)); // long hints stay on the screen
    this.tweens.add({ targets: tt, alpha: 1, scale: 1, duration: 200, ease: 'Back.out' });
    this.tweens.add({ targets: tt, alpha: 0, y: tt.y - 80, delay: 1000, duration: 350, onComplete: () => tt.destroy() });
  }

  /** modal popup: dim + scale/fade-in container. Returns close fn. */
  popup(w: number, h: number, title: string, build: (c: Phaser.GameObjects.Container, close: () => void) => void, opts: { y?: number; closable?: boolean; onClose?: () => void } = {}) {
    const dim = this.add.rectangle(this.W / 2, this.H / 2, this.W, this.H, 0x020b24, 0.6).setDepth(900).setInteractive();
    const c = this.add.container(this.W / 2, opts.y ?? this.H / 2).setDepth(901);
    c.add(nine(this, 0, 0, 'panel_ivory', w, h, 70));
    const bw = Math.min(w + 40, this.W - 40);
    if (title) c.add(banner(this, 0, -h / 2, bw, title, 76));
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      opts.onClose?.();
      this.tweens.add({ targets: c, scale: 0.85, alpha: 0, duration: 180, onComplete: () => c.destroy() });
      this.tweens.add({ targets: dim, alpha: 0, duration: 200, onComplete: () => dim.destroy() });
    };
    build(c, close);
    if (opts.closable !== false) {
      const x = this.add.container(Math.min(bw / 2, this.W / 2 - 60), -h / 2 - 118); // above the title's right end, never on it
      const circ = this.add.circle(0, 0, 44, 0xf52b21).setStrokeStyle(8, 0xffffff);
      x.add([circ, label(this, 0, -2, '✕', 50, '#FFFFFF', { stroke: '#6A0A06', font: 'Arial' })]);
      x.setSize(90, 90).setInteractive({ useHandCursor: true }).on('pointerup', () => { audio.play('button'); close(); });
      c.add(x);
    }
    c.setScale(0.7).setAlpha(0);
    dim.setAlpha(0);
    this.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 260, ease: 'Back.out' });
    this.tweens.add({ targets: dim, alpha: 1, duration: 200 });
    return close;
  }

  burst(x: number, y: number, tint = 0xffe680, count = 14, spread = 160) {
    if (save().data.settings.reducedFx) count = Math.ceil(count / 3);
    else if (TOUCH) count = Math.ceil(count * 0.6); // phones: fewer sparks, same look
    for (let i = 0; i < count; i++) {
      const p = this.add.image(x, y, i % 3 ? 'spark' : 'dot').setTint(tint).setBlendMode(Phaser.BlendModes.ADD).setScale(0.3 + Math.random() * 0.5).setDepth(800);
      const a = Math.random() * Math.PI * 2, d = spread * (0.4 + Math.random() * 0.6);
      this.tweens.add({ targets: p, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, alpha: 0, scale: 0.05, angle: 180, duration: 450 + Math.random() * 300, ease: 'Quad.out', onComplete: () => p.destroy() });
    }
  }

  confetti(count = 70) {
    if (save().data.settings.reducedFx) count = 15;
    audio.play('confetti');
    const colors = [0xf52b21, 0xffc52b, 0x13c832, 0x1689f8, 0xf31fc9, 0xffffff];
    for (let i = 0; i < count; i++) {
      const p = this.add.image(Math.random() * this.W, -40 - Math.random() * 300, 'confetti').setTint(colors[i % colors.length]).setDepth(950).setAngle(Math.random() * 360);
      this.tweens.add({ targets: p, y: this.H + 50, x: p.x + (Math.random() - 0.5) * 300, angle: p.angle + 720, duration: 1800 + Math.random() * 1400, ease: 'Sine.in', onComplete: () => p.destroy() });
    }
  }

  /** coins fly into the HUD counter */
  flyCoins(fromX: number, fromY: number, n = 8) {
    const target = this.hud?.coinPos() ?? { x: this.W / 2, y: 60 };
    for (let i = 0; i < n; i++) {
      const c = this.add.image(fromX + (Math.random() - 0.5) * 120, fromY + (Math.random() - 0.5) * 60, 'coin').setDepth(990);
      fit(c, 80);
      this.tweens.add({
        targets: c, x: target.x, y: target.y, scale: c.scale * 0.7, delay: i * 60, duration: 600, ease: 'Cubic.in',
        onComplete: () => { c.destroy(); audio.play('coin'); this.hud?.pulse(); },
      });
    }
  }

  /** chest opening popup (screen 38) */
  openChest(chestTex: string, items: RewardItem[], onDone?: () => void) {
    this.popup(860, 900, t('chest_open'), (c, close) => {
      const glow = this.add.image(0, -60, 'glow').setScale(2.6).setTint(0xffd84a).setAlpha(0.6).setBlendMode(Phaser.BlendModes.ADD);
      const chest = fit(this.add.image(0, -60, chestTex), 300);
      const chestS = chest.scale;
      const hint = ink(this, 0, 220, t('tap_to_open'), 46);
      c.add([glow, chest, hint]);
      this.tweens.add({ targets: chest, angle: { from: -4, to: 4 }, duration: 120, yoyo: true, repeat: -1 });
      this.tweens.add({ targets: glow, angle: 360, duration: 6000, repeat: -1 });
      chest.setInteractive({ useHandCursor: true }).once('pointerup', () => {
        audio.play('chest');
        this.tweens.killTweensOf(chest);
        chest.setAngle(0);
        this.tweens.add({ targets: chest, scale: chestS * 1.25, duration: 200, yoyo: true, ease: 'Quad.out' });
        this.burst(this.W / 2, c.y - 60, 0xffe680, 30, 300);
        hint.destroy();
        items.forEach((it, i) => {
          const x = (i - (items.length - 1) / 2) * 190, y = 200;
          const icon = it.coins ? 'coin' : it.gems ? 'gem' : `booster_${it.booster}`;
          const card = this.add.container(x, y).setScale(0);
          const img = this.add.image(0, -20, icon);
          img.setScale(110 / Math.max(img.width, img.height));
          card.add([nine(this, 0, 0, 'panel_blue', 170, 190, 50), img, label(this, 0, 60, `+${it.coins ?? it.gems ?? it.boosterCount ?? 1}`, 44, '#FFFFFF', { font: NUMFONT })]);
          c.add(card);
          this.tweens.add({ targets: card, scale: 1, delay: 250 + i * 120, duration: 300, ease: 'Back.out' });
        });
        c.add(new Button(this, 0, 360, 460, 140, t('collect'), 'green', () => { close(); onDone?.(); }));
      });
    }, { closable: false });
  }
}

export class Hud extends Phaser.GameObjects.Container {
  coinText: Phaser.GameObjects.Text;
  leftText: Phaser.GameObjects.Text;
  private coinIcon: Phaser.GameObjects.Image;
  private leftIcon!: Phaser.GameObjects.Image;
  private coinBase = 1;
  private lives?: Phaser.GameObjects.Container;
  private unsub: () => void;
  constructor(scene: BaseScene, public mode: 'menu' | 'game', onGear: () => void, onShop: () => void) {
    super(scene, 0, 0);
    const top = layout.safeTop, W = scene.W;
    const barH = top + 132;
    this.add(scene.add.image(W / 2, 0, 'hud_bar').setOrigin(0.5, 0).setDisplaySize(W, barH));
    const y = top + 64;
    // left pill: stopwatch (game: level/time) or gems (menu)
    const left = scene.add.container(190, y);
    left.add(nine(scene, 30, 0, 'hud_pill_ivory', 230, 92, 46));
    const leftIcon = (this.leftIcon = scene.add.image(-70, -4, mode === 'game' ? 'stopwatch' : 'gem'));
    leftIcon.setScale(110 / Math.max(leftIcon.width, leftIcon.height));
    this.leftText = ink(scene, 50, 2, '', 54);
    left.add([leftIcon, this.leftText]);
    // coins
    const mid = scene.add.container(W / 2 + 20, y);
    mid.add(nine(scene, 30, 0, 'hud_pill', 290, 92, 46));
    this.coinIcon = scene.add.image(-100, -2, 'coin');
    this.coinIcon.setScale(118 / Math.max(this.coinIcon.width, this.coinIcon.height));
    this.coinBase = this.coinIcon.scale;
    this.coinText = label(scene, 50, 0, '', 56, '#FFFFFF', { font: NUMFONT });
    mid.add([this.coinIcon, this.coinText]);
    // gear
    const gear = scene.add.image(W - 90, y, 'gear');
    gear.setScale(112 / Math.max(gear.width, gear.height));
    this.add([left, mid, gear]);
    if (mode === 'menu') {
      // lives: tap for the refill timer; the 1s tick lets lives come back while a menu is open
      this.lives = valuePill(scene, W - 250, y, 170, 92, 'heart', '');
      this.add(this.lives);
      this.lives.setSize(170, 92).setInteractive({ useHandCursor: true }).on('pointerup', () => { audio.play('button'); scene.livesPopup(); });
      const tick = scene.time.addEvent({ delay: 1000, loop: true, callback: () => { save().syncLives(); this.refresh(); } });
      this.once('destroy', () => tick.remove()); // a HUD removed mid-scene (memory game) kept updating its destroyed texts and froze the game
      // gems and coins open the store's packs
      for (const pill of [left, mid]) pressFx(scene, pill.setSize(300, 110), onShop);
    }
    gear.setInteractive({ useHandCursor: true }).on('pointerup', () => { audio.play('button'); onGear(); });
    this.setDepth(500);
    scene.add.existing(this);
    this.refresh();
    this.unsub = save().onChange(() => this.refresh());
    this.once('destroy', () => this.unsub());
    scene.events.once('shutdown', () => this.unsub());
  }
  refresh() {
    const d = save().data;
    this.coinText.setText(String(d.coins));
    if (this.mode === 'menu') this.leftText.setText(String(d.gems));
    const inf = save().infiniteLivesLeft();
    (this.lives?.getData('text') as Phaser.GameObjects.Text | undefined)?.setText(inf ? '∞' : String(d.lives)); // tap the pill for the time left
    const icon = this.lives?.list.find((o) => o instanceof Phaser.GameObjects.Image && (o.texture.key === 'heart' || o.texture.key === 'heart_inf')) as Phaser.GameObjects.Image | undefined;
    if (icon && this.scene.textures.exists('heart_inf')) icon.setTexture(inf ? 'heart_inf' : 'heart');
  }
  /** counters only: no gear, no shop (the result screen sits on top of a paused level that must not be left half open) */
  readOnly() { for (const o of this.list) { o.disableInteractive(); if (o instanceof Phaser.GameObjects.Image && o.texture.key === 'gear') o.setVisible(false); } }
  setLeft(s: string) { this.leftText.setText(s); }
  /** icon-less text badge (e.g. "BÖLÜM 14") centred in the left pill */
  setBadge(s: string) {
    this.leftIcon.setVisible(false);
    this.leftText.setText(s).setX(30).setFontSize(40);
  }
  coinPos() { return { x: this.coinIcon.parentContainer.x + this.coinIcon.x, y: this.coinIcon.parentContainer.y }; }
  pulse() {
    this.scene.tweens.killTweensOf(this.coinIcon);
    this.coinIcon.setScale(this.coinBase);
    this.scene.tweens.add({ targets: this.coinIcon, scale: this.coinBase * 1.2, duration: 80, yoyo: true });
  }
}
