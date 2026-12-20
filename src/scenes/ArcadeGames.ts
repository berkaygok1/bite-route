import Phaser from 'phaser';
import { COUNTRY_ART, COUNTRY_INGREDIENTS, countryOf, INGREDIENT_TEX } from '../data/gameData';
import { showRewardedAd } from '../systems/Ads';
import { audio, haptic } from '../systems/AudioManager';
import { t } from '../systems/Localization';
import { MINI_FREE, MiniKind, save } from '../systems/SaveManager';
import { banner, Button, fit, ink, label, NUMFONT } from '../ui/components';
import { BaseScene } from './BaseScene';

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

  /** start card: today's plays, the rules, PLAY (or an ad for one more play) */
  protected startCard() {
    this.addHud('menu');
    this.backButton(() => this.go('Events'));
    banner(this, this.W / 2, this.safeTop + 370, this.titleW, t(this.titleKey), 64);
    const m = save().miniToday();
    const left = MINI_FREE[this.kind] + m[`${this.kind}Bonus`] - m[this.kind];
    label(this, this.W / 2, this.safeTop + 500, left > 0 ? t('plays_left', { n: left }) : t('come_back_tomorrow'), 36, '#FFFFFF', { stroke: '#0A2A66' });
    ink(this, this.W / 2, this.H * 0.5, t(this.helpKey), 40, '#FFFFFF').setWordWrapWidth(this.W - 160).setStroke('#0A2A66', 8);
    new Button(this, this.W / 2, this.H * 0.78, this.W * 0.62, 150, left > 0 ? t('play') : m[`${this.kind}Bonus`] ? t('come_back_tomorrow') : t('watch_ad_play'), left > 0 ? 'green' : m[`${this.kind}Bonus`] ? 'gray' : 'blue', () => {
      if (save().useMini(this.kind)) { this.children.removeAll(true); this.tweens.killAll(); this.time.removeAllEvents(); this.run(); return; }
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
  protected addScore(n: number, x: number, y: number) {
    this.score += n;
    this.scoreText.setText(String(this.score));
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
    const coins = Math.min(250, Math.floor(this.score / 10));
    save().grant({ coins });
    save().data.stats.minigames++; save().save();
    audio.play(coins >= 100 ? 'chest' : 'coin');
    if (coins >= 100) this.confetti(50);
    this.time.delayedCall(500, () => this.popup(760, 600, t('game_over'), (box) => {
      box.add(ink(this, 0, -90, t('score_n', { n: this.score }), 48));
      box.add(ink(this, 0, -10, t('won_n', { n: coins }), 56, '#B75C05'));
      box.add(new Button(this, 0, 160, 460, 120, t('continue'), 'green', () => this.scene.restart(), { size: 44 }));
    }));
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
      this.burst(pk.x, pk.y, 0xffe680, 10, 90);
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
    this.time.addEvent({ delay: 500, loop: true, callback: () => { if (this.over) return; this.speed = Math.min(2000, this.speed + 22); this.addScore(1, W - 120, this.safeTop + 200); } });
    // swipe or tap a side to change lane
    let downX = 0;
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { downX = p.x; });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (this.over) return;
      const dx = p.x - downX;
      const dir = Math.abs(dx) > 40 ? Math.sign(dx) : p.x < W / 2 ? -1 : 1;
      const nl = Phaser.Math.Clamp(this.lane + dir, 0, 2);
      if (nl === this.lane) return;
      this.lane = nl;
      audio.play('select', 2);
      (this.player.body as Body).setVelocityX(Math.sign(this.lanes[nl] - this.player.x) * 2600);
      this.tweens.add({ targets: this.player, angle: dir * 10, duration: 90, yoyo: true });
    });
  }

  private spawnItem(group: Phaser.Physics.Arcade.Group, lane: number, key: string, box: boolean) {
    const it = group.get(this.lanes[lane], -120, tex(this, key, 'obs_box')) as Phaser.Physics.Arcade.Image | null;
    if (!it) return;
    it.setTexture(tex(this, key, 'obs_box')).enableBody(true, this.lanes[lane], -120, true, true).setDepth(40).setData('box', box);
    it.setScale((this.W * (key === 'coin' ? 0.1 : 0.16)) / it.width);
    (it.body as Body).setVelocityY(this.speed);
  }

  update(_t: number, dtMs: number) {
    if (!this.player || this.over) return;
    if (this.road) this.road.tilePositionY -= (this.speed * dtMs) / 1000 / this.road.tileScaleY;
    // stop exactly on the target lane (the body moves by velocity, not by teleporting)
    const body = this.player.body as Body, tx = this.lanes[this.lane];
    if (body.velocity.x !== 0 && Math.sign(tx - this.player.x) !== Math.sign(body.velocity.x)) body.reset(tx, this.player.y); // snap through the body (a plain x= is overwritten by the physics step)
    // recycle what left the screen
    for (const g of this.physics.world.bodies.getArray()) {
      const go = g.gameObject as Phaser.Physics.Arcade.Image;
      if (go !== this.player && go.active && go.y > this.H + 150) go.disableBody(true, true);
      else if (go !== this.player && go.active) (go.body as Body).setVelocityY(this.speed);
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
    this.events.on('update', () => {
      if (this.over) return;
      const tx = pan.getData('tx') as number | undefined;
      (pan.body as Body).setVelocityX(tx === undefined ? 0 : Phaser.Math.Clamp((tx - pan.x) * 14, -2600, 2600));
      for (const it of items.getChildren() as Phaser.Physics.Arcade.Image[]) {
        if (!it.active || it.y < H + 100) continue;
        if (!it.getData('bad') && !it.getData('gold')) combo = 0; // a dropped ingredient breaks the streak
        it.disableBody(true, true);
      }
    });
  }
}
