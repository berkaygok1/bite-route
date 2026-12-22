import Phaser from 'phaser';
import { COUNTRY_ART, COUNTRY_INGREDIENTS, countryOf, INGREDIENT_TEX } from '../data/gameData';
import { showRewardedAd } from '../systems/Ads';
import { audio, haptic } from '../systems/AudioManager';
import { t } from '../systems/Localization';
import { MINI_FREE, MiniKind, save } from '../systems/SaveManager';
import { banner, Button, fit, ink, label, NUMFONT } from '../ui/components';
import { BaseScene } from './BaseScene';
import { arcadeCoins, LaneSwipe, segmentHitsCircle, simonStep, stackDrop } from '../core/arcade';

/**
 * Arcade side games (Arcade Physics: velocity-driven bodies, pooled groups, overlaps registered once in create).
 * Each has a start card with today's plays, a 3-heart run, a score, and coins for the score (capped).
 */
type Body = Phaser.Physics.Arcade.Body;
const FALLBACK: Record<string, string> = { arc_puddle: 'obs_sauce', arc_crate: 'obs_box', arc_bone: 'obs_burnt', arc_rotten: 'obs_burnt', arc_chili_bomb: 'obs_burnt' };
const tex = (s: Phaser.Scene, key: string, fallback: string) => (s.textures.exists(key) ? key : s.textures.exists(FALLBACK[key] ?? '') ? FALLBACK[key] : fallback);

abstract class ArcadeScene extends BaseScene {
  protected abstract kind: MiniKind;
  protected abstract titleKey: string;
  protected abstract helpKey: string;
  protected score = 0; protected lives = 3; protected over = false;
  protected scoreText!: Phaser.GameObjects.Text;
  protected hearts: Phaser.GameObjects.Image[] = [];
  /** per-frame step of the running game. A field, not an events.on('update') listener: those outlive the scene, and on the
   *  second play the old listener touched destroyed objects, which threw every frame and froze the whole game */
  protected tick?: (dt: number) => void;
  update(_t: number, dt: number) { if (!this.over) this.tick?.(dt); }

  /** clears the start card and starts one run; input listeners are dropped first so a run can never be wired up twice */
  private begin() {
    this.children.removeAll(true); this.tweens.killAll(); this.time.removeAllEvents();
    for (const e of ['pointerdown', 'pointermove', 'pointerup']) this.input.off(e);
    this.run();
  }

  /** start card: today's plays, the rules, PLAY (or an ad for one more play) */
  protected startCard() {
    this.tick = undefined; this.over = false;
    this.addHud('menu');
    this.backButton(() => this.go('Events'));
    banner(this, this.W / 2, this.safeTop + 370, this.titleW, t(this.titleKey), 64);
    const m = save().miniToday();
    const left = MINI_FREE[this.kind] + m[`${this.kind}Bonus`] - m[this.kind];
    label(this, this.W / 2, this.safeTop + 500, left > 0 ? t('plays_left', { n: left }) : t('come_back_tomorrow'), 36, '#FFFFFF', { stroke: '#0A2A66' });
    ink(this, this.W / 2, this.H * 0.5, t(this.helpKey), 40, '#FFFFFF').setWordWrapWidth(this.W - 160).setStroke('#0A2A66', 8);
    new Button(this, this.W / 2, this.H * 0.78, this.W * 0.62, 150, left > 0 ? t('play') : m[`${this.kind}Bonus`] ? t('come_back_tomorrow') : t('watch_ad_play'), left > 0 ? 'green' : m[`${this.kind}Bonus`] ? 'gray' : 'blue', () => {
      if (save().useMini(this.kind)) { this.begin(); return; }
      if (m[`${this.kind}Bonus`]) { this.toast(t('come_back_tomorrow'), '#FF8A7C'); return; }
      void showRewardedAd(this).then((ok) => { if (ok) { save().addMiniBonus(this.kind); this.scene.restart(); } });
    }, { primary: left > 0, size: 46 });
  }

  protected abstract run(): void;

  /** shared in-run HUD: score at the top, three hearts */
  protected runHud() {
    this.score = 0; this.lives = 3; this.over = false; this.hearts = [];
    this.scoreText = label(this, this.W / 2, this.safeTop + 120, '0', 84, '#FFE680', { font: NUMFONT, stroke: '#0A2A66' }).setDepth(100);
    for (let i = 0; i < 3; i++) this.hearts.push(fit(this.add.image(80 + i * 90, this.safeTop + 120, 'heart'), 76).setDepth(100));
  }
  protected addScore(n: number, x: number, y: number, quiet = false) {
    this.score += n;
    this.scoreText.setText(String(this.score));
    if (quiet) return; // distance ticks: no pop, no floating text (creating text every half second made the run stutter)
    this.tweens.add({ targets: this.scoreText, scale: 1.15, duration: 80, yoyo: true });
    const f = label(this, x, y, `+${n}`, 48, '#FFFFFF', { stroke: '#0A2A66' }).setDepth(90);
    this.tweens.add({ targets: f, y: y - 90, alpha: 0, duration: 600, onComplete: () => f.destroy() });
  }
  protected hurt(x: number, y: number) {
    this.lives--;
    audio.play('invalid'); haptic(40);
    this.cameras.main.shake(save().data.settings.reducedFx ? 0 : 200, 0.01);
    this.burst(x, y, 0xff4a3a, 16, 140);
    const h = this.hearts[this.lives];
    if (h) this.tweens.add({ targets: h, scale: 0, alpha: 0, duration: 250, ease: 'Back.in' });
    if (this.lives <= 0) this.end();
  }
  /** game over: coins for the score (capped so the side games never outweigh the levels) */
  protected end() {
    if (this.over) return;
    this.over = true;
    this.physics.pause();
    const coins = arcadeCoins(this.score);
    save().grant({ coins });
    save().data.stats.minigames++; save().save();
    audio.play(coins >= 100 ? 'chest' : 'coin');
    if (coins >= 100) this.confetti(50);
    this.time.delayedCall(350, () => this.popup(760, 700, t('game_over'), (box) => {
      box.add(ink(this, 0, -160, t('score_n', { n: this.score }), 48));
      box.add(ink(this, 0, -80, t('won_coins', { n: coins }), 56, '#B75C05'));
      box.add(new Button(this, 0, 70, 460, 120, t('play_again'), 'green', () => this.scene.restart(), { size: 44 }));
      box.add(new Button(this, 0, 220, 460, 110, t('quit'), 'blue', () => this.go('Events'), { size: 40 }));
    }, { closable: false })); // closing it with the X left the player on a dead board
  }
}

/** Kurye Koşusu: a three-lane delivery run. Swipe or tap a side to change lane, dodge cones/puddles/crates, grab coins and boxes. */
export class DashScene extends ArcadeScene {
  protected kind: MiniKind = 'dash'; protected titleKey = 'ev_dash'; protected helpKey = 'dash_help';
  constructor() { super('Dash'); }
  preload() {
    const art = COUNTRY_ART(countryOf(save().data.currentLevel).id);
    this.loadLazy(['arc_road', 'arc_rider', 'arc_cone', 'arc_puddle', 'arc_crate', art.pack]);
  }
  private lane = 1; private speed = 900; private player!: Phaser.Physics.Arcade.Image; private road?: Phaser.GameObjects.TileSprite;
  private lanes: number[] = [];
  private obstacles?: Phaser.Physics.Arcade.Group; private pickups?: Phaser.Physics.Arcade.Group;
  create() { this.bg('bg_home'); this.add.rectangle(this.W / 2, this.H / 2, this.W, this.H, 0x06204b, 0.55); this.startCard(); }

  protected run() {
    const W = this.W, H = this.H;
    this.lanes = [W * 0.24, W * 0.5, W * 0.76];
    this.lane = 1; this.speed = 900;
    if (this.textures.exists('arc_road')) {
      const src = this.textures.get('arc_road').getSourceImage() as HTMLImageElement;
      this.road = this.add.tileSprite(W / 2, H / 2, W, H, 'arc_road').setTileScale(W / src.width);
    } else this.add.rectangle(W / 2, H / 2, W, H, 0x555a66);
    this.runHud();
    this.player = this.physics.add.image(this.lanes[1], H * 0.8, tex(this, 'arc_rider', `${save().data.couriers.selected}_vehicle`)).setDepth(50);
    this.player.setScale((W * 0.24) / this.player.width);
    (this.player.body as Body).setSize(this.player.width * 0.5, this.player.height * 0.6); // forgiving hitbox
    const obstacles = this.physics.add.group({ maxSize: 24 }), pickups = this.physics.add.group({ maxSize: 24 });
    this.obstacles = obstacles; this.pickups = pickups;
    let invuln = 0;
    this.physics.add.overlap(this.player, obstacles, (_p, o) => {
      const ob = o as Phaser.Physics.Arcade.Image;
      if (this.over || this.time.now < invuln) return;
      invuln = this.time.now + 1000;
      this.tweens.add({ targets: this.player, alpha: 0.3, duration: 100, yoyo: true, repeat: 4 });
      this.hurt(ob.x, ob.y);
      ob.disableBody(true, true);
    });
    this.physics.add.overlap(this.player, pickups, (_p, o) => {
      const pk = o as Phaser.Physics.Arcade.Image;
      if (this.over) return;
      const big = pk.getData('box');
      audio.play(big ? 'box' : 'coin');
      this.addScore(big ? 25 : 10, pk.x, pk.y);
      this.burst(pk.x, pk.y, 0xffe680, 5, 80);
      pk.disableBody(true, true);
    });
    const art = COUNTRY_ART(countryOf(save().data.currentLevel).id);
    const spawn = () => {
      if (this.over) return;
      // never block all three lanes: one lane always stays open
      const open = Phaser.Math.Between(0, 2);
      for (let l = 0; l < 3; l++) {
        const r = Math.random();
        if (l === open) { if (r < 0.55) this.spawnItem(pickups, l, r < 0.15 ? art.pack : 'coin', r < 0.15); continue; }
        if (r < 0.45) this.spawnItem(obstacles, l, ['arc_cone', 'arc_puddle', 'arc_crate'][Phaser.Math.Between(0, 2)], false);
        else if (r < 0.65) this.spawnItem(pickups, l, 'coin', false);
      }
      this.time.delayedCall(Math.max(380, 900 - (this.speed - 900) * 0.4), spawn);
    };
    this.time.delayedCall(700, spawn);
    // speed builds up, distance scores
    this.time.addEvent({ delay: 500, loop: true, callback: () => {
      if (this.over) return;
      this.speed = Math.min(2000, this.speed + 22);
      this.addScore(1, 0, 0, true);
      for (const g of [obstacles, pickups]) for (const go of g.getChildren() as Phaser.Physics.Arcade.Image[]) if (go.active) (go.body as Body).setVelocityY(this.speed); // speed-ups only when the speed changes
    } });
    // the lane changes while the finger is still moving (not on release); a tap goes straight to the tapped lane
    const track = new LaneSwipe(W);
    const to = (lane: number) => {
      if (this.over || lane === this.lane) return;
      this.player.setAngle(Math.sign(lane - this.lane) * 10);
      this.lane = lane;
      audio.play('select', 2);
    };
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => track.down(p.x));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => { if (p.isDown) to(track.move(p.x, this.lane)); });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => to(track.up(p.x, this.lane)));
    this.tick = (dt) => this.step(dt);
  }

  private spawnItem(group: Phaser.Physics.Arcade.Group, lane: number, key: string, box: boolean) {
    const it = group.get(this.lanes[lane], -120, tex(this, key, 'obs_box')) as Phaser.Physics.Arcade.Image | null;
    if (!it) return;
    it.setTexture(tex(this, key, 'obs_box')).enableBody(true, this.lanes[lane], -120, true, true).setDepth(40).setData('box', box);
    it.setScale((this.W * (key === 'coin' ? 0.1 : 0.16)) / it.width);
    (it.body as Body).setVelocityY(this.speed);
  }

  private step(dtMs: number) {
    if (this.road) this.road.tilePositionY -= (this.speed * dtMs) / 1000 / this.road.tileScaleY;
    // glide to the target lane: the same speed at any frame rate, and it can never shoot past the middle lane
    const k = 1 - Math.exp(-dtMs / 45);
    this.player.x += (this.lanes[this.lane] - this.player.x) * k; // the body has no velocity, so it follows the sprite
    this.player.angle -= this.player.angle * k * 0.5;
    // recycle what left the screen (the groups' own arrays: no per-frame allocation)
    for (const g of [this.obstacles, this.pickups]) {
      if (!g) continue;
      const kids = g.getChildren() as Phaser.Physics.Arcade.Image[];
      for (let i = 0; i < kids.length; i++) if (kids[i].active && kids[i].y > this.H + 150) kids[i].disableBody(true, true);
    }
  }
}

/** Malzeme Yağmuru: drag the board to catch falling ingredients (combo for a streak), avoid fish bones, rotten tomatoes and hot chili. */
export class CatchScene extends ArcadeScene {
  protected kind: MiniKind = 'catch'; protected titleKey = 'ev_catch'; protected helpKey = 'catch_help';
  constructor() { super('Catch'); }
  preload() {
    const c = countryOf(save().data.currentLevel).id;
    this.loadLazy(['bg_mini', 'arc_pan', 'arc_bone', 'arc_rotten', 'arc_chili_bomb', COUNTRY_ART(c).dish, ...(COUNTRY_INGREDIENTS[c] ?? []).map((i) => INGREDIENT_TEX[i])]);
  }
  create() { this.bg(this.textures.exists('bg_mini') ? 'bg_mini' : 'bg_home'); this.add.rectangle(this.W / 2, this.H / 2, this.W, this.H, 0x06204b, 0.35); this.startCard(); }

  protected run() {
    const W = this.W, H = this.H;
    this.bg(this.textures.exists('bg_mini') ? 'bg_mini' : 'bg_home');
    this.runHud();
    const pan = this.physics.add.image(W / 2, H * 0.84, tex(this, 'arc_pan', COUNTRY_ART(countryOf(save().data.currentLevel).id).dish)).setDepth(50);
    pan.setScale((W * 0.3) / pan.width);
    (pan.body as Body).setSize(pan.width * 0.9, pan.height * 0.35).setOffset(pan.width * 0.05, 0);
    const items = this.physics.add.group({ maxSize: 30 });
    const pool = COUNTRY_INGREDIENTS[countryOf(save().data.currentLevel).id] ?? COUNTRY_INGREDIENTS.italy;
    let combo = 0, time = 45, fall = 520;
    const timer = label(this, W - 110, this.safeTop + 120, '45', 64, '#FFFFFF', { font: NUMFONT, stroke: '#0A2A66' }).setDepth(100);
    this.physics.add.overlap(pan, items, (_p, o) => {
      const it = o as Phaser.Physics.Arcade.Image;
      if (this.over || !it.active) return;
      const bad = it.getData('bad') as boolean, gold = it.getData('gold') as boolean;
      it.disableBody(true, true);
      if (bad) { combo = 0; this.hurt(it.x, it.y); return; }
      combo++;
      const pts = gold ? 50 : 10 + Math.min(combo, 10) * 2; // streaks pay more
      audio.play(gold ? 'chest' : 'collect');
      this.addScore(pts, it.x, it.y - 60);
      this.tweens.add({ targets: pan, scaleY: pan.scaleY * 0.85, duration: 70, yoyo: true });
      this.burst(it.x, it.y, gold ? 0xffe680 : 0xffffff, 8, 80);
      if (combo > 0 && combo % 5 === 0) { const c = label(this, W / 2, H * 0.4, t('combo', { n: combo }), 74, '#FFE680', { stroke: '#8A1A0A' }).setDepth(90); this.tweens.add({ targets: c, scale: { from: 0.4, to: 1 }, alpha: { from: 1, to: 0 }, duration: 900, onComplete: () => c.destroy() }); }
    });
    const drop = () => {
      if (this.over) return;
      const r = Math.random();
      const bad = r < 0.22 + (45 - time) * 0.004, gold = !bad && r > 0.96;
      const key = gold ? 'coin' : bad ? ['arc_bone', 'arc_rotten', 'arc_chili_bomb'][Phaser.Math.Between(0, 2)] : INGREDIENT_TEX[pool[Phaser.Math.Between(0, pool.length - 1)]];
      const x = Phaser.Math.Between(90, W - 90);
      const it = items.get(x, -80, tex(this, key, 'obs_burnt')) as Phaser.Physics.Arcade.Image | null;
      if (it) {
        it.setTexture(tex(this, key, 'obs_burnt')).enableBody(true, x, -80, true, true).setDepth(40).setData('bad', bad).setData('gold', gold).setAngle(0);
        it.setScale((W * 0.13) / Math.max(it.width, it.height));
        (it.body as Body).setVelocity(Phaser.Math.Between(-60, 60), fall + Math.random() * 200).setAngularVelocity(Phaser.Math.Between(-120, 120));
      }
      this.time.delayedCall(Math.max(260, 700 - (45 - time) * 10), drop);
    };
    this.time.delayedCall(600, drop);
    this.time.addEvent({ delay: 1000, repeat: 44, callback: () => {
      if (this.over) return;
      time--; fall += 12; timer.setText(String(time));
      if (time <= 10) timer.setColor('#FF6A5A');
      if (time <= 0) this.end();
    } });
    // drag anywhere: the board glides toward the finger (velocity, not teleport)
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => { if (p.isDown) pan.setData('tx', p.x); });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => pan.setData('tx', p.x));
    this.tick = () => {
      const tx = pan.getData('tx') as number | undefined;
      (pan.body as Body).setVelocityX(tx === undefined ? 0 : Phaser.Math.Clamp((tx - pan.x) * 20, -4000, 4000));
      for (const it of items.getChildren() as Phaser.Physics.Arcade.Image[]) {
        if (!it.active || it.y < H + 100) continue;
        if (!it.getData('bad') && !it.getData('gold')) combo = 0; // a dropped ingredient breaks the streak
        it.disableBody(true, true);
      }
    };
  }
}

/** Pizza Kulesi: a dough swings over the tower; tap to drop it. The overhang is sliced off, a perfect drop keeps the width. */
export class StackScene extends ArcadeScene {
  protected kind: MiniKind = 'stack'; protected titleKey = 'ev_stack'; protected helpKey = 'stack_help';
  constructor() { super('Stack'); }
  preload() { this.loadLazy(['bg_mini', 'arc_tray', 'arc_dough', 'pizza_base']); }
  create() { this.bg(this.textures.exists('bg_mini') ? 'bg_mini' : 'bg_home'); this.add.rectangle(this.W / 2, this.H / 2, this.W, this.H, 0x06204b, 0.35); this.startCard(); }
  protected run() {
    const W = this.W, H = this.H, LH = 70; // layer height
    this.bg(this.textures.exists('bg_mini') ? 'bg_mini' : 'bg_home');
    this.runHud();
    for (const h of this.hearts) h.setVisible(false); // one miss ends the tower
    const tower = this.add.container(0, 0);
    const baseY = H * 0.82;
    const tray = this.add.image(W / 2, baseY + LH / 2, tex(this, 'arc_tray', 'tile')).setOrigin(0.5, 0);
    tray.setDisplaySize(W * 0.7, LH * 1.4);
    tower.add(tray);
    const layerTex = tex(this, 'arc_dough', 'pizza_base');
    const layer = (x: number, w: number, y: number) => { const im = this.add.image(x, y, layerTex); im.setDisplaySize(w, LH * 1.25); tower.add(im); return im; };
    let prev = { x: W / 2, w: W * 0.6 }, level = 0, combo = 0;
    layer(prev.x, prev.w, baseY);
    let cur: Phaser.GameObjects.Image, dir = 1, speed = 520;
    const next = () => {
      level++;
      const y = baseY - level * LH;
      cur = layer(dir > 0 ? 80 : W - 80, prev.w, y);
      speed = Math.min(1400, 520 + level * 35);
      // keep the top of the tower in view
      const targetY = Math.max(0, (level - 5) * LH);
      this.tweens.add({ targets: tower, y: targetY, duration: 300, ease: 'Sine.out' });
    };
    next();
    this.tick = (dt) => {
      cur.x += dir * speed * dt / 1000;
      if (cur.x > W - cur.displayWidth / 2 - 10) dir = -1;
      if (cur.x < cur.displayWidth / 2 + 10) dir = 1;
    };
    this.input.on('pointerdown', () => {
      if (this.over || !cur) return;
      const r = stackDrop(prev.x, prev.w, cur.x, prev.w);
      if (r.miss) { // the dough falls off the tower
        audio.play('invalid');
        this.tweens.add({ targets: cur, y: cur.y + 900, angle: dir * 90, alpha: 0, duration: 700, ease: 'Quad.in' });
        this.end();
        return;
      }
      if (r.cut > 0) { // the overhang slides off and tumbles
        const side = cur.x > prev.x ? 1 : -1;
        const piece = this.add.image(r.x + side * (r.w / 2 + r.cut / 2), cur.y + tower.y, layerTex).setDisplaySize(r.cut, LH * 1.25).setDepth(30);
        this.tweens.add({ targets: piece, y: piece.y + 700, angle: side * 60, alpha: 0, duration: 800, ease: 'Quad.in', onComplete: () => piece.destroy() });
      }
      cur.setX(r.x).setDisplaySize(r.w, LH * 1.25);
      // a little squash as it lands
      this.tweens.add({ targets: cur, scaleY: cur.scaleY * 0.8, duration: 70, yoyo: true });
      combo = r.perfect ? combo + 1 : 0;
      audio.play(r.perfect ? 'star' : 'land', Math.min(combo, 6));
      if (r.perfect) this.burst(r.x, cur.y + tower.y, 0xfff1a8, 14, 150);
      this.addScore(10 + (r.perfect ? 10 + combo * 5 : 0), r.x, cur.y + tower.y - 60);
      prev = { x: r.x, w: r.w };
      dir = -dir;
      next();
    });
  }
}

/** Şef Bıçağı: ingredients are tossed up; swipe through them to slice. Slicing a hot chili costs a heart. */
export class SliceScene extends ArcadeScene {
  protected kind: MiniKind = 'slice'; protected titleKey = 'ev_slice'; protected helpKey = 'slice_help';
  constructor() { super('Slice'); }
  preload() {
    const c = countryOf(save().data.currentLevel).id;
    this.loadLazy(['bg_mini', 'arc_chili_bomb', 'arc_knife', ...(COUNTRY_INGREDIENTS[c] ?? []).map((i) => INGREDIENT_TEX[i])]);
  }
  create() { this.bg(this.textures.exists('bg_mini') ? 'bg_mini' : 'bg_home'); this.add.rectangle(this.W / 2, this.H / 2, this.W, this.H, 0x06204b, 0.35); this.startCard(); }
  protected run() {
    const W = this.W, H = this.H;
    this.bg(this.textures.exists('bg_mini') ? 'bg_mini' : 'bg_home');
    this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.25);
    this.runHud();
    const pool = COUNTRY_INGREDIENTS[countryOf(save().data.currentLevel).id] ?? COUNTRY_INGREDIENTS.italy;
    const items = this.physics.add.group({ maxSize: 20 });
    let time = 50, combo = 0, lastSlice = 0;
    const timer = label(this, W - 110, this.safeTop + 120, '50', 64, '#FFFFFF', { font: NUMFONT, stroke: '#0A2A66' }).setDepth(100);
    const toss = () => {
      if (this.over) return;
      const n = Phaser.Math.Between(1, time < 30 ? 3 : 2);
      for (let i = 0; i < n; i++) {
        const bomb = Math.random() < 0.18 + (50 - time) * 0.003;
        const key = bomb ? tex(this, 'arc_chili_bomb', 'obs_burnt') : INGREDIENT_TEX[pool[Phaser.Math.Between(0, pool.length - 1)]];
        const x = Phaser.Math.Between(160, W - 160);
        const it = items.get(x, H + 80, key) as Phaser.Physics.Arcade.Image | null;
        if (!it) continue;
        it.setTexture(key).enableBody(true, x, H + 80, true, true).setDepth(40).setData('bomb', bomb).setAlpha(1);
        it.setScale((W * 0.15) / Math.max(it.width, it.height));
        const b = it.body as Body;
        b.setAllowGravity(true).setGravityY(1500);
        b.setVelocity((W / 2 - x) * 0.6 + Phaser.Math.Between(-120, 120), -Phaser.Math.Between(1700, 2150)).setAngularVelocity(Phaser.Math.Between(-240, 240));
      }
      this.time.delayedCall(Math.max(500, 1100 - (50 - time) * 12), toss);
    };
    this.time.delayedCall(500, toss);
    // knife trail
    const trail = this.add.graphics().setDepth(80);
    let pts: { x: number; y: number; t: number }[] = [];
    const slice = (it: Phaser.Physics.Arcade.Image) => {
      it.disableBody(true, true);
      if (it.getData('bomb')) { combo = 0; this.hurt(it.x, it.y); return; }
      combo = this.time.now - lastSlice < 400 ? combo + 1 : 1;
      lastSlice = this.time.now;
      audio.play('cut');
      this.addScore(10 + (combo - 1) * 5, it.x, it.y - 40);
      this.burst(it.x, it.y, 0xffffff, 8, 110);
      // the two halves fly apart (left/right crops of the same picture)
      for (const side of [-1, 1]) {
        const h = this.add.image(it.x, it.y, it.texture.key).setScale(it.scaleX).setAngle(it.angle).setDepth(41);
        h.setCrop(side < 0 ? 0 : h.width / 2, 0, h.width / 2, h.height);
        this.tweens.add({ targets: h, x: h.x + side * 160, y: h.y + 420, angle: h.angle + side * 120, alpha: 0, duration: 750, ease: 'Quad.in', onComplete: () => h.destroy() });
      }
    };
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.over || !p.isDown) return;
      const prev = pts[pts.length - 1];
      pts.push({ x: p.x, y: p.y, t: this.time.now });
      if (!prev) return;
      for (const it of items.getChildren() as Phaser.Physics.Arcade.Image[]) {
        if (it.active && segmentHitsCircle(prev.x, prev.y, p.x, p.y, it.x, it.y, it.displayWidth * 0.45)) slice(it);
      }
    });
    this.input.on('pointerup', () => { pts = []; });
    this.tick = () => {
      // fading blade trail and recycling items that fell back down
      const now = this.time.now;
      pts = pts.filter((q) => now - q.t < 140);
      trail.clear();
      for (let i = 1; i < pts.length; i++) { trail.lineStyle(4 + i * 3, 0xffffff, i / pts.length); trail.lineBetween(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y); }
      for (const it of items.getChildren() as Phaser.Physics.Arcade.Image[]) if (it.active && (it.body as Body).velocity.y > 0 && it.y > H + 120) { it.disableBody(true, true); if (!it.getData('bomb')) combo = 0; }
    };
    this.time.addEvent({ delay: 1000, repeat: 49, callback: () => {
      if (this.over) return;
      time--; timer.setText(String(time));
      if (time <= 10) timer.setColor('#FF6A5A');
      if (time <= 0) this.end();
    } });
  }
}

/** Şefin Tarifi: the chef lights up a sequence of ingredients; repeat it. Each round adds one more step. */
export class SimonScene extends ArcadeScene {
  protected kind: MiniKind = 'simon'; protected titleKey = 'ev_simon'; protected helpKey = 'simon_help';
  constructor() { super('Simon'); }
  preload() {
    const c = countryOf(save().data.currentLevel).id;
    this.loadLazy(['bg_mini', ...(COUNTRY_INGREDIENTS[c] ?? []).map((i) => INGREDIENT_TEX[i])]);
  }
  create() { this.bg(this.textures.exists('bg_mini') ? 'bg_mini' : 'bg_home'); this.add.rectangle(this.W / 2, this.H / 2, this.W, this.H, 0x06204b, 0.35); this.startCard(); }
  protected run() {
    const W = this.W, H = this.H;
    this.bg(this.textures.exists('bg_mini') ? 'bg_mini' : 'bg_home');
    this.add.rectangle(W / 2, H / 2, W, H, 0x06204b, 0.3);
    this.runHud();
    for (const h of this.hearts) h.setVisible(false); // one wrong tap ends it
    const pool = (COUNTRY_INGREDIENTS[countryOf(save().data.currentLevel).id] ?? COUNTRY_INGREDIENTS.italy).slice(0, 4);
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const info = label(this, W / 2, H * 0.24, '', 46, '#FFFFFF', { stroke: '#0A2A66' });
    const size = Math.min(W * 0.4, H * 0.2);
    const pads = pool.map((ing, i) => {
      const c = this.add.container(W / 2 + (i % 2 ? 1 : -1) * (size * 0.56), H * 0.5 + (i < 2 ? -1 : 1) * (size * 0.56));
      const glow = this.add.circle(0, 0, size * 0.5, [0xff5a4a, 0xffd34d, 0x5ad46a, 0x4aa8ff][i], 1).setStrokeStyle(10, 0xffffff).setAlpha(0.55);
      c.add([glow, fit(this.add.image(0, 0, INGREDIENT_TEX[ing]), size * 0.62)]);
      c.setSize(size, size).setInteractive({ useHandCursor: true });
      return { c, glow };
    });
    const flash = (i: number) => {
      const p = pads[i];
      p.glow.setAlpha(1);
      this.tweens.add({ targets: p.c, scale: 1.12, duration: 140, yoyo: true });
      audio.playTone(notes[i]);
      this.time.delayedCall(320, () => p.glow.setAlpha(0.55));
    };
    const seq: number[] = [];
    let idx = 0, listening = false;
    const playSeq = () => {
      listening = false;
      seq.push(Phaser.Math.Between(0, 3));
      info.setText(t('simon_watch', { n: seq.length }));
      const gap = Math.max(320, 620 - seq.length * 25);
      seq.forEach((v, k) => this.time.delayedCall(600 + k * gap, () => flash(v)));
      this.time.delayedCall(600 + seq.length * gap, () => { idx = 0; listening = true; info.setText(t('simon_go')); });
    };
    pads.forEach((p, i) => p.c.on('pointerdown', () => {
      if (!listening || this.over) return;
      flash(i);
      const r = simonStep(seq, idx, i);
      if (r === 'wrong') { listening = false; this.cameras.main.shake(200, 0.01); audio.play('invalid'); this.end(); return; }
      if (r === 'next') { idx++; return; }
      listening = false;
      this.addScore(15 * seq.length, W / 2, H * 0.3);
      audio.play('coin');
      this.time.delayedCall(700, playSeq);
    }));
    this.time.delayedCall(500, playSeq);
  }
}
