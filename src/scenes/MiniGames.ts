import Phaser from 'phaser';
import { BoosterId } from '../core/types';
import { COUNTRY_INGREDIENTS, countryOf, INGREDIENT_TEX } from '../data/gameData';
import { showRewardedAd } from '../systems/Ads';
import { audio } from '../systems/AudioManager';
import { t } from '../systems/Localization';
import { save } from '../systems/SaveManager';
import { banner, Button, fit, ink, label, NUMFONT } from '../ui/components';
import { BaseScene } from './BaseScene';

/** side games for coins: a daily prize wheel and a timed memory-card game. Plays per day are limited (an ad gives one more). */
type Prize = { coins?: number; gems?: number; booster?: BoosterId; w: number };
const PRIZES: Prize[] = [ // clockwise from the top; w = weight
  { coins: 50, w: 22 }, { gems: 3, w: 10 }, { coins: 100, w: 18 }, { booster: 'cutter', w: 10 },
  { coins: 150, w: 14 }, { booster: 'magnet', w: 10 }, { coins: 250, w: 12 }, { coins: 500, w: 4 },
];
export const WHEEL_FREE = 1, MEMORY_FREE = 3;

export class WheelScene extends BaseScene {
  constructor() { super('Wheel'); }
  preload() { this.loadLazy(['bg_mini', 'mini_wheel', 'mini_wheel_stand', 'mini_wheel_pointer']); }
  private spinning = false;
  create() {
    this.spinning = false; // the scene object is reused: leaving mid-spin (or a second spin from an ad) must not stay locked
    this.bg(this.textures.exists('bg_mini') ? 'bg_mini' : 'bg_home');
    this.addHud('menu');
    this.backButton();
    banner(this, this.W / 2, this.safeTop + 370, this.titleW, t('wheel'), 64);
    const cx = this.W / 2, cy = this.H * 0.46, R = Math.min(this.W * 0.42, this.H * 0.22);
    if (this.textures.exists('mini_wheel_stand')) { const st = this.add.image(cx, cy + R * 1.55, 'mini_wheel_stand').setOrigin(0.5, 1); st.setScale((R * 1.3) / st.height); }
    const wheel = this.add.container(cx, cy);
    const face = this.add.image(0, 0, this.textures.exists('mini_wheel') ? 'mini_wheel' : 'glow');
    face.setScale((R * 2) / face.width);
    wheel.add(face);
    PRIZES.forEach((p, i) => {
      const a = Phaser.Math.DegToRad(i * 45 - 90), rr = R * 0.62;
      const slot = this.add.container(Math.cos(a) * rr, Math.sin(a) * rr).setAngle(i * 45);
      const icon = p.booster ? `booster_${p.booster}` : p.gems ? 'gem' : 'coin';
      slot.add(fit(this.add.image(0, -R * 0.05, icon), R * 0.24));
      slot.add(label(this, 0, R * 0.16, p.booster ? '+1' : String(p.coins ?? p.gems), R * 0.12, '#FFFFFF', { font: NUMFONT, stroke: '#0A2A66' }));
      wheel.add(slot);
    });
    if (this.textures.exists('mini_wheel_pointer')) { const pt = this.add.image(cx, cy - R * 1.02, 'mini_wheel_pointer'); pt.setScale((R * 0.3) / pt.height); }
    const m = save().miniToday();
    const left = WHEEL_FREE + m.wheelBonus - m.wheel;
    const info = label(this, cx, this.H * 0.73, left > 0 ? t('spins_left', { n: left }) : t('come_back_tomorrow'), 38, '#FFFFFF', { stroke: '#0A2A66' });
    const spin = () => {
      if (this.spinning) return;
      if (!save().useMini('wheel')) {
        if (m.wheelBonus) { this.toast(t('come_back_tomorrow'), '#FF8A7C'); return; }
        void showRewardedAd(this).then((ok) => { if (ok) { save().addMiniBonus('wheel'); this.scene.restart(); } });
        return;
      }
      this.spinning = true;
      const total = PRIZES.reduce((a, p) => a + p.w, 0);
      let roll = Math.random() * total, idx = 0;
      while (roll >= PRIZES[idx].w) { roll -= PRIZES[idx].w; idx++; }
      // the pointer is at the top: turn so segment idx ends under it, after 5 full turns, easing out like a real wheel
      const target = 360 * 5 + (360 - idx * 45) + (Math.random() - 0.5) * 30;
      let lastTick = 0;
      this.tweens.add({ targets: wheel, angle: target, duration: 4200, ease: 'Cubic.out', onUpdate: () => {
        const seg = Math.floor((wheel.angle + 360 * 10 + 22.5) / 45);
        if (seg !== lastTick) { lastTick = seg; audio.play('land'); }
      }, onComplete: () => {
        const p = PRIZES[idx];
        save().grant(p.booster ? { booster: p.booster, boosterCount: 1 } : { coins: p.coins, gems: p.gems });
        save().data.stats.minigames++; save().save();
        audio.play('chest'); this.confetti(50);
        this.burst(cx, cy - R, 0xffe680, 30, 260);
        this.toast(p.booster ? t('won_booster', { b: t(`booster_${p.booster}`) }) : t(p.gems ? 'won_gems' : 'won_coins', { n: p.coins ?? p.gems ?? 0 }), '#FFE680');
        this.time.delayedCall(1600, () => this.scene.restart());
      } });
    };
    new Button(this, cx, this.H * 0.82, this.W * 0.62, 150, left > 0 ? t('spin') : m.wheelBonus ? t('come_back_tomorrow') : t('watch_ad_spin'), left > 0 ? 'green' : m.wheelBonus ? 'gray' : 'blue', spin, { primary: left > 0, size: 46 });
    void info;
  }
}

export class MemoryScene extends BaseScene {
  constructor() { super('Memory'); }
  preload() {
    const c = countryOf(save().data.currentLevel).id;
    this.loadLazy(['bg_mini', 'mini_card_back', 'mini_card_front', ...(COUNTRY_INGREDIENTS[c] ?? []).map((i) => INGREDIENT_TEX[i])]);
  }
  create() {
    this.bg(this.textures.exists('bg_mini') ? 'bg_mini' : 'bg_home');
    this.addHud('menu');
    this.backButton();
    banner(this, this.W / 2, this.safeTop + 370, this.titleW, t('memory'), 64);
    const m = save().miniToday();
    const left = MEMORY_FREE + m.memoryBonus - m.memory;
    const startY = this.H * 0.78;
    label(this, this.W / 2, this.safeTop + 500, left > 0 ? t('plays_left', { n: left }) : t('come_back_tomorrow'), 36, '#FFFFFF', { stroke: '#0A2A66' });
    new Button(this, this.W / 2, startY, this.W * 0.62, 150, left > 0 ? t('play') : m.memoryBonus ? t('come_back_tomorrow') : t('watch_ad_play'), left > 0 ? 'green' : m.memoryBonus ? 'gray' : 'blue', () => {
      if (save().useMini('memory')) { this.children.removeAll(true); this.playRound(); return; }
      if (m.memoryBonus) { this.toast(t('come_back_tomorrow'), '#FF8A7C'); return; }
      void showRewardedAd(this).then((ok) => { if (ok) { save().addMiniBonus('memory'); this.scene.restart(); } });
    }, { primary: left > 0, size: 46 });
  }

  /** 12 cards (6 pairs of this country's ingredients), 45 seconds; coins per pair plus a time bonus for clearing the table */
  private playRound() {
    this.bg(this.textures.exists('bg_mini') ? 'bg_mini' : 'bg_home');
    this.addHud('menu');
    this.backButton(() => this.scene.restart()); // leaving forfeits this round
    const pool = COUNTRY_INGREDIENTS[countryOf(save().data.currentLevel).id] ?? COUNTRY_INGREDIENTS.italy;
    const kinds = Phaser.Utils.Array.Shuffle([...pool]).slice(0, 6);
    const deck = Phaser.Utils.Array.Shuffle([...kinds, ...kinds]);
    const cols = 4, rows = 3, gap = 24;
    const cw = Math.min((this.W - 80 - gap * (cols - 1)) / cols, ((this.H * 0.55) - gap * (rows - 1)) / rows / 1.33), ch = cw * 1.33;
    const x0 = this.W / 2 - ((cols - 1) * (cw + gap)) / 2, y0 = this.H * 0.3;
    let open: { c: Phaser.GameObjects.Container; k: string }[] = [], pairs = 0, busy = false, time = 45, over = false;
    const timer = label(this, this.W / 2, this.safeTop + 330, '45', 80, '#FFE680', { font: NUMFONT, stroke: '#0A2A66' });
    const flip = (c: Phaser.GameObjects.Container, faceUp: boolean, done?: () => void) => {
      // 3D card turn: squeeze to edge-on, swap the face, open back up
      this.tweens.add({ targets: c, scaleX: 0, duration: 120, ease: 'Quad.in', onComplete: () => {
        (c.getData('back') as Phaser.GameObjects.Image).setVisible(!faceUp);
        (c.getData('front') as Phaser.GameObjects.Container).setVisible(faceUp);
        this.tweens.add({ targets: c, scaleX: 1, duration: 120, ease: 'Quad.out', onComplete: done });
      } });
    };
    const finish = (cleared: boolean) => {
      if (over) return;
      over = true;
      const coins = pairs * 15 + (cleared ? time * 3 : 0);
      save().grant({ coins });
      save().data.stats.minigames++; save().save();
      audio.play(cleared ? 'chest' : 'coin');
      if (cleared) this.confetti(60);
      this.popup(760, 640, cleared ? t('memory_clear') : t('time_up'), (box) => {
        box.add(ink(this, 0, -110, t('won_coins', { n: coins }), 56, '#B75C05'));
        box.add(new Button(this, 0, 40, 460, 120, t('play_again'), 'green', () => this.scene.restart(), { size: 44 }));
        box.add(new Button(this, 0, 190, 460, 110, t('quit'), 'blue', () => this.go('Events'), { size: 40 }));
      }, { closable: false });
    };
    deck.forEach((k, i) => {
      const c = this.add.container(x0 + (i % cols) * (cw + gap), y0 + Math.floor(i / cols) * (ch + gap));
      const back = this.add.image(0, 0, this.textures.exists('mini_card_back') ? 'mini_card_back' : 'tile').setDisplaySize(cw, ch);
      const front = this.add.container(0, 0).setVisible(false);
      front.add(this.add.image(0, 0, this.textures.exists('mini_card_front') ? 'mini_card_front' : 'tile').setDisplaySize(cw, ch));
      front.add(fit(this.add.image(0, 0, INGREDIENT_TEX[k]), cw * 0.72));
      c.add([back, front]).setData('back', back).setData('front', front).setSize(cw, ch);
      // deal in
      c.setScale(0); this.tweens.add({ targets: c, scale: 1, duration: 260, delay: i * 45, ease: 'Back.out' });
      c.setInteractive({ useHandCursor: true }).on('pointerup', () => {
        if (busy || over || c.getData('done') || open.some((o) => o.c === c)) return;
        audio.play('select', open.length);
        open.push({ c, k });
        flip(c, true, () => {
          if (open.length < 2) return;
          const [a, b] = open;
          busy = true;
          if (a.k === b.k) {
            pairs++;
            for (const o of [a, b]) { o.c.setData('done', true); this.tweens.add({ targets: o.c, scale: 1.12, duration: 140, yoyo: true }); this.burst(o.c.x, o.c.y, 0xffe680, 12, 120); }
            audio.play('coin');
            open = []; busy = false;
            if (pairs === kinds.length) finish(true);
          } else {
            audio.play('invalid');
            this.time.delayedCall(550, () => { flip(a.c, false); flip(b.c, false, () => { open = []; busy = false; }); });
          }
        });
      });
    });
    this.time.addEvent({ delay: 1000, repeat: 44, callback: () => {
      if (over) return;
      time--; timer.setText(String(time));
      if (time <= 10) { timer.setColor('#FF6A5A'); this.tweens.add({ targets: timer, scale: 1.15, duration: 120, yoyo: true }); }
      if (time <= 0) finish(false);
    } });
  }
}
