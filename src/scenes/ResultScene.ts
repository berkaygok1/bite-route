import { ECONOMY } from '../config/economyConfig';
import { COURIERS } from '../data/gameData';
import { LAST_PLAYABLE } from '../data/levels';
import { audio } from '../systems/AudioManager';
import { t } from '../systems/Localization';
import { showRewardedAd } from '../systems/Ads';
import { save } from '../systems/SaveManager';
import { banner, Button, fit, ink, label, nine, NUMFONT, pressFx, valuePill } from '../ui/components';
import { BaseScene } from './BaseScene';
import type { GameplayScene } from './GameplayScene';

interface ResultData {
  win: boolean; levelId: number; rating?: number; coins?: number; stars?: number; first?: boolean; unlocked?: string[]; gems?: number; booster?: string; streak?: number; infLives?: number; league?: { points: number; before: number; after: number };
  progress: number; total: number; rush?: boolean; mode?: string; event?: string; reason?: 'moves' | 'time' | 'vip';
}

/** 17 Victory, 18 Failure, 19 Extra moves offer (launched over the paused gameplay scene) */
export class ResultScene extends BaseScene {
  constructor() { super('Result'); }

  create(d: ResultData) {
    if (d.win) this.victory(d); else this.failure(d);
    this.addHud('menu');
  }

  private exiting = false;
  private leave(key: string, data?: object) {
    if (this.exiting) return; // one transition at a time (fast taps on "next")
    this.exiting = true;
    this.events.once('shutdown', () => { this.exiting = false; });
    this.cameras.main.fadeEffect.start(true, 200, 6, 32, 75, true); // force: a fade-in still running must not swallow the transition
    this.cameras.main.once('camerafadeoutcomplete', () => { this.scene.stop('Gameplay'); this.scene.start(key, data ?? {}); }); // see BaseScene.go
  }

  private victory(d: ResultData) {
    this.bg('bg_level_win');
    this.actor(this.ck('happy'), 278, 500, 250);
    let p = this.P(278, 135);
    banner(this, p.x, p.y, this.S(470), d.rush ? t('rush_hour') : d.event === 'customer' ? t('customer_served') : t('level_done'), this.S(38));
    const rating = d.rush ? 3 : d.rating ?? 3;
    [[195, 222, 0.85], [278, 205, 1.05], [362, 222, 0.85]].forEach(([x, y, s], i) => {
      const q = this.P(x, y);
      fit(this.add.image(q.x, q.y, 'star_empty'), this.S(s) * 80);
      if (i < rating) {
        const st = this.add.image(q.x, q.y, 'star');
        const full = fit(st, this.S(s) * 80).scale;
        st.setScale(0).setAngle(-30);
        this.tweens.add({ targets: st, scale: full, angle: 0, delay: 350 + i * 280, duration: 380, ease: 'Back.out', onStart: () => { audio.play('star', i); this.burst(q.x, q.y, 0xffe680, 12, 120); } });
      }
    });
    p = this.P(280, 555);
    valuePill(this, p.x, p.y, this.S(395), this.S(100), 'obs_box', d.rush ? t('orders_done', { n: d.progress }) : `${d.progress}/${d.total}`, { size: this.S(46) });
    p = this.P(280, 693);
    const coinPill = valuePill(this, p.x, p.y, this.S(395), this.S(100), 'coin', '+0', { size: this.S(50) });
    const txt = coinPill.getData('text') as Phaser.GameObjects.Text;
    const target = d.coins ?? 0;
    const o = { v: 0 };
    this.tweens.add({ targets: o, v: target, delay: 1200, duration: 800, onUpdate: () => txt.setText(`+${Math.round(o.v)}`), onComplete: () => this.flyCoins(p.x, p.y, 8) });
    if (d.stars) {
      const q = this.P(455, 600);
      const s = this.add.container(q.x, q.y).setScale(0);
      s.add([fit(this.add.image(0, 0, 'star'), 90), label(this, 0, 6, `+${d.stars}`, 40, '#FFFFFF', { font: NUMFONT })]);
      this.tweens.add({ targets: s, scale: 1, delay: 1600, duration: 300, ease: 'Back.out' });
    }
    // extra rewards strip: gems and the streak booster
    const extras: [string, string][] = [];
    if (d.gems) extras.push(['gem', `+${d.gems}`]);
    if (d.booster) extras.push([`booster_${d.booster}`, '+1']);
    if (extras.length) {
      p = this.P(280, 776);
      const strip = this.add.container(p.x, p.y).setAlpha(0);
      const step = this.S(170);
      extras.forEach(([icon, txt], i) => {
        const x = (i - (extras.length - 1) / 2) * step;
        strip.add([fit(this.add.image(x - this.S(30), 0, icon), this.S(48)), label(this, x + this.S(28), 0, txt, this.S(34), '#FFFFFF', { font: NUMFONT })]);
      });
      this.tweens.add({ targets: strip, alpha: 1, delay: 1900, duration: 300 });
    }
    if (d.booster) this.time.delayedCall(2100, () => { audio.play('chest'); this.toast(t('streak_bonus', { n: d.streak ?? 3, b: t(`booster_${d.booster}`) }), '#FFE680'); });
    if (d.league) this.time.delayedCall(1200, () => { // league climb: points fly up, the new rank pops
      const lg = d.league!, up = lg.after < lg.before;
      const tx = label(this, this.W / 2, this.H * 0.62, t(up ? 'league_up' : 'league_points', { n: lg.points, a: lg.before, b: lg.after }), 46, up ? '#7CFF8A' : '#FFE680', { stroke: '#0A2A66' }).setDepth(700).setScale(0);
      this.tweens.add({ targets: tx, scale: 1, duration: 320, ease: 'Back.out' });
      this.tweens.add({ targets: tx, y: tx.y - 60, alpha: 0, delay: 1800, duration: 400, onComplete: () => tx.destroy() });
      if (up) audio.play('star', 4);
    });
    if (d.infLives) this.time.delayedCall(d.booster ? 3600 : 2100, () => { audio.play('chest'); this.toast(t('inf_gift', { n: d.infLives ?? 0 }), '#FF9AC8'); });
    this.time.delayedCall(500, () => this.confetti());
    p = this.P(278, 857);
    const isEvent = !!d.event;
    const nextLevel = d.levelId + 1;
    new Button(this, p.x, p.y, this.S(480), this.S(102), isEvent ? t('continue') : t('next'), 'green', () => {
      if (isEvent) this.leave(d.event === 'customer' ? 'Restaurant' : 'Events');
      else if (nextLevel > LAST_PLAYABLE) this.leave('Restaurant');
      else this.leave('LevelIntro', { levelId: nextLevel });
    }, { primary: true, size: this.S(52) });
    const home = new Button(this, 130, this.safeTop + 250, 200, 96, t('home'), 'blue', () => this.leave('Home'), { size: 30 });
    home.setDepth(10);
    // 26 courier unlock
    for (const id of d.unlocked ?? []) this.time.delayedCall(2300, () => this.courierUnlocked(id));
  }

  private courierUnlocked(id: string) {
    const c = COURIERS.find((x) => x.id === id);
    if (!c) return;
    audio.play('chest');
    this.popup(820, 900, t('new_courier'), (box) => {
      const glow = this.add.image(0, -80, 'glow').setScale(2.4).setTint(0xffd84a).setAlpha(0.6);
      box.add(glow);
      this.tweens.add({ targets: glow, angle: 360, duration: 5000, repeat: -1 });
      if (c.portrait) { const im = this.add.image(0, -80, c.portrait); im.setScale(380 / im.height); box.add(im); }
      box.add(ink(this, 0, 180, c.name, 64));
      box.add(ink(this, 0, 250, t(c.ability), 36, '#B75C05'));
    });
  }

  private failure(d: ResultData) {
    this.bg('bg_level_fail');
    this.actor(this.ck('sad'), 278, 490, 250);
    const timed = d.mode === 'rush';
    let p = this.P(278, 135);
    banner(this, p.x, p.y, this.S(470), timed || d.reason === 'time' ? t('time_up') : d.reason === 'vip' ? t('vip_left') : t('out_of_moves'), this.S(38));
    p = this.P(280, 548);
    valuePill(this, p.x, p.y, this.S(395), this.S(112), 'obs_box', `${d.progress}/${d.total}`, { size: this.S(58) });
    if (d.mode !== 'vip') {
      // two ways to keep going: coins (each further pack in this attempt costs double) or a rewarded ad (once per attempt)
      const gp = this.scene.get('Gameplay') as GameplayScene;
      const cost = ECONOMY.extraMoves.coins * 2 ** (gp?.extraBought ?? 0);
      const resume = (n: number) => { this.scene.stop(); this.scene.resume('Gameplay'); gp.continueWithMoves(n); };
      p = this.P(278, 715);
      const card = (x: number, title: string, icon: string, priceTxt: string, color: string, onTap: () => void, enabled = true) => {
        const c = this.add.container(x, p.y);
        c.add(nine(this, 0, 0, 'panel_ivory', this.S(232), this.S(150), 50));
        c.add(ink(this, 0, -this.S(34), title, this.S(30)));
        const pr = this.add.container(0, this.S(32));
        pr.add([nine(this, 0, 0, color, this.S(190), this.S(58), 28), fit(this.add.image(-this.S(58), -4, icon), this.S(42)), label(this, this.S(18), -4, priceTxt, this.S(28), '#FFFFFF', { font: NUMFONT, stroke: '#0A2A66' })]);
        c.add(pr);
        c.setSize(this.S(232), this.S(150));
        if (!enabled) c.setAlpha(0.45);
        pressFx(this, c, onTap);
      };
      card(p.x - this.S(122), t('plus_moves', { n: ECONOMY.extraMoves.count }), 'coin', String(cost), 'btn_gold', () => {
        if (!save().spendCoins(cost)) { this.toast(t('not_enough_coins'), '#FF8A7C'); return; }
        gp.extraBought++;
        audio.play('coin');
        resume(ECONOMY.extraMoves.count);
      });
      const adUsed = gp?.adUsed ?? false;
      card(p.x + this.S(122), t('plus_moves', { n: ECONOMY.adMoves }), this.textures.exists('ui_ad') ? 'ui_ad' : 'stopwatch', t('watch_ad'), 'btn_blue', () => {
        if (gp.adUsed) { this.toast(t('ad_used'), '#FF8A7C'); return; }
        void showRewardedAd(this).then((ok) => { if (!ok) return; gp.adUsed = true; resume(ECONOMY.adMoves); });
      }, !adUsed);
    }
    p = this.P(278, 857);
    new Button(this, p.x, p.y, this.S(480), this.S(102), t('retry'), 'green', () => {
      save().failLevel(!d.event);
      const gp = this.scene.get('Gameplay') as GameplayScene;
      this.playLevel(gp.data0, (data) => this.leave('Gameplay', data));
    }, { primary: true, size: this.S(48) });
    new Button(this, 130, this.safeTop + 250, 200, 96, t('map'), 'blue', () => { save().failLevel(!d.event); this.leave(d.event === 'customer' ? 'Restaurant' : d.event ? 'Events' : 'LevelMap'); }, { size: 34 }).setDepth(10);
  }
}
