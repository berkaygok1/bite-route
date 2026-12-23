import Phaser from 'phaser';
import { COURIERS } from '../data/gameData';
import { audio } from '../systems/AudioManager';
import { WEEK, rankOf, weekStart } from '../systems/League';
import { t } from '../systems/Localization';
import { save } from '../systems/SaveManager';
import { banner, Button, ink, label, nine, NUMFONT } from '../ui/components';
import { BaseScene } from './BaseScene';

/** weekly league table: top 3 always shown, then the rows around the player; the top 10 earn gems at week's end */
export class LeagueScene extends BaseScene {
  constructor() { super('League'); }
  preload() { this.loadLazy(['bg_league', 'cup_gold', 'cup_silver', 'cup_bronze', ...COURIERS.map((c) => `${c.id}_stand`)]); }
  create() {
    const d = save().data;
    if (this.textures.exists('bg_league')) this.bg('bg_league'); else this.bg('bg_home');
    this.add.rectangle(this.W / 2, this.H / 2, this.W, this.H, 0x06204b, 0.45);
    this.addHud('menu');
    this.backButton();
    const rows = save().leagueRows();
    const me = rankOf(rows);
    banner(this, this.W / 2, this.safeTop + 370, this.titleW, t('league'), 64);
    const left = weekStart(d.league.week) + WEEK - Date.now();
    const days = Math.floor(left / 86400000), hours = Math.floor((left % 86400000) / 3600000);
    label(this, this.W / 2, this.safeTop + 490, t('league_ends', { d: days, h: hours }), 34, '#FFFFFF', { stroke: '#0A2A66' });
    // rows to show: podium + a window around the player
    const show = new Set<number>([0, 1, 2]);
    for (let i = Math.max(0, me - 4); i < Math.min(rows.length, me + 3); i++) show.add(i);
    const list = [...show].sort((a, b) => a - b);
    const top = this.safeTop + 560, rh = Math.min(120, (this.H - this.safeBottom - 260 - top) / (list.length + 1));
    let y = top + rh / 2, prev = -1;
    for (const i of list) {
      if (prev >= 0 && i > prev + 1) { label(this, this.W / 2, y - rh * 0.25, '• • •', 34, '#FFFFFF'); y += rh * 0.5; }
      prev = i;
      const r = rows[i];
      const row = this.add.container(this.W / 2, y);
      row.add(nine(this, 0, 0, r.me ? 'btn_sq_ivory' : 'panel_ivory', this.W - 100, rh - 12, 40));
      if (r.me) row.add(this.add.image(0, 0, 'tile_glow').setDisplaySize(this.W - 70, rh + 8).setTint(0xffd84a).setAlpha(0.6));
      const cup = ['cup_gold', 'cup_silver', 'cup_bronze'][i];
      if (cup && this.textures.exists(cup)) { const c = this.add.image(-this.W / 2 + 110, 0, cup); c.setScale((rh * 0.8) / c.height); row.add(c); }
      else row.add(ink(this, -this.W / 2 + 110, 0, String(i + 1), Math.round(rh * 0.42)).setFontFamily(NUMFONT));
      const av = this.add.image(-this.W / 2 + 210, 2, `${r.avatar}_stand`); av.setScale((rh * 0.78) / av.height);
      row.add([av, ink(this, -this.W / 2 + 270, 0, r.me ? d.restaurantName || t('you') : r.name, Math.round(rh * 0.32), r.me ? '#B75C05' : '#0A2A66').setOrigin(0, 0.5)]);
      row.add(ink(this, this.W / 2 - 90, 0, String(r.points), Math.round(rh * 0.36), '#0A2A66').setOrigin(1, 0.5).setFontFamily(NUMFONT));
      row.setAlpha(0).setX(this.W / 2 + 80);
      this.tweens.add({ targets: row, alpha: 1, x: this.W / 2, duration: 300, delay: list.indexOf(i) * 60, ease: 'Back.out' });
      y += rh;
    }
    new Button(this, this.W / 2, this.H - this.safeBottom - 120, this.W * 0.7, 140, t('play'), 'green', () => this.go('LevelIntro', { levelId: d.currentLevel }), { primary: true, size: 56 });
    label(this, this.W / 2, this.H - this.safeBottom - 220, t('league_rewards'), 30, '#FFE680', { stroke: '#0A2A66' });
    // last week's payout, shown once
    if (d.league.lastGems) {
      const g = d.league.lastGems, rk = d.league.lastRank;
      d.league.lastGems = 0; save().save();
      this.time.delayedCall(500, () => { audio.play('chest'); this.toast(t('league_paid', { r: rk, n: g }), '#FFE680'); this.confetti(40); });
    }
    void Phaser;
  }
}
