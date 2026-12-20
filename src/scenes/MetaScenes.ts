import Phaser from 'phaser';
import { DAILY_REWARDS, ECONOMY, IAP_ENABLED, PACKS } from '../config/economyConfig';
import { BoosterId } from '../core/types';
import { ACHIEVEMENTS, COUNTRIES, COURIERS, INTERIOR, RENOVATION, VEHICLES } from '../data/gameData';
import { PROP_TASKS } from '../systems/assets';
import { eventLevel, LAST_PLAYABLE } from '../data/levels';
import { audio } from '../systems/AudioManager';
import { t } from '../systems/Localization';
import { save } from '../systems/SaveManager';
import { banner, Button, fit, ink, label, nine, NUMFONT, pressFx, progressBar, valuePill } from '../ui/components';
import { BaseScene } from './BaseScene';
import { dot } from './MenuScenes';

const starPill = (s: BaseScene, x: number, y: number) => valuePill(s, x, y, 230, 84, 'star', String(save().data.stars), { size: 44 });

// ===================================================================== 29-32 Restaurant renovation
type Spot = { x: number; y: number; h?: number; w?: number; origin?: number };

export class RestaurantScene extends BaseScene {
  constructor() { super('Restaurant'); }
  preload() { this.loadLazy([...PROP_TASKS.flatMap((k) => [0, 1, 2].map((i) => `prop_${k}_${i}`)), 'rest_interior', ...INTERIOR.map((k) => `int_${k}`)]); }
  private room: 'outside' | 'inside' = 'outside';
  private stage() {
    const done = save().data.renovation.done;
    if (['clean', 'walls', 'door', 'windows', 'awning'].every((x) => done.includes(x))) return 2;
    return 0;
  }
  private props: Record<string, Phaser.GameObjects.Image> = {};
  create(data: { celebrate?: string; room?: 'outside' | 'inside' } = {}) {
    this.room = data.room ?? (data.celebrate?.startsWith('in_') ? 'inside' : 'outside');
    const inside = this.room === 'inside' && this.textures.exists('rest_interior');
    const st = this.stage();
    const art = this.bg(inside ? 'rest_interior' : `rest_stage${st}`);
    this.props = {};
    if (inside) this.drawInterior(art); else this.drawLayers(art);
    this.actor(this.ck(st === 2 ? 'happy' : 'idle'), 60, 612, 150);
    this.addHud('menu');
    const d = save().data;
    const rowY = this.safeTop + 220;
    this.backButton().setY(rowY);
    starPill(this, 290, rowY).setDepth(20);
    // outside (storefront) / inside (dining room): two stages to decorate
    if (this.textures.exists('rest_interior')) new Button(this, this.W - 170, rowY + 116, 300, 84, t(inside ? 'room_outside' : 'room_inside'), 'gold', () => this.scene.restart({ room: inside ? 'outside' : 'inside' }), { size: 38 }).setDepth(50);
    new Button(this, this.W - 170, rowY, 260, 100, t('play'), 'green', () => this.go('LevelIntro', { levelId: Math.min(d.currentLevel, LAST_PLAYABLE) }), { size: 44 }).setDepth(50);
    // compact task panel at the bottom: the next two open tasks (keeps the storefront and its props visible)
    const pw = this.W - 80, ph = 330;
    const panel = this.add.container(this.W / 2, this.H - this.safeBottom - ph / 2 - 16).setDepth(40);
    panel.add(nine(this, 0, 0, 'panel_ivory', pw, ph, 60));
    panel.add(ink(this, -pw / 2 + 60, -ph / 2 + 40, t('tasks'), 40).setOrigin(0, 0.5));
    const roomTasks = RENOVATION.filter((x) => (x.room === 'inside') === inside);
    panel.add(ink(this, pw / 2 - 60, -ph / 2 + 40, `${roomTasks.filter((x) => d.renovation.done.includes(x.id)).length}/${roomTasks.length}`, 40, '#B75C05').setOrigin(1, 0.5));
    const open = roomTasks.filter((x) => !d.renovation.done.includes(x.id)).slice(0, 2);
    if (!open.length) panel.add(ink(this, 0, 30, t('restaurant_done'), 46));
    open.forEach((task, i) => {
      const row = this.add.container(0, -ph / 2 + 140 + i * 116);
      row.add(nine(this, 0, 0, 'btn_sq_ivory', pw - 50, 104, 40));
      row.add(fit(this.add.image(-pw / 2 + 90, -4, RestaurantScene.taskIcon(task.id)), 84));
      row.add(ink(this, -pw / 2 + 160, -4, t(`task_${task.id}`), 40).setOrigin(0, 0.5));
      const can = d.stars >= task.cost;
      row.add(new Button(this, pw / 2 - 130, -4, 190, 84, String(task.cost), can ? 'green' : 'gray', () => {
        if (!can) { this.toast(t('not_enough_stars'), '#FF8A7C'); return; }
        this.chooseDecoration(task.id);
      }, { size: 38, icon: 'star' }));
      panel.add(row);
    });
    if (data.celebrate) this.time.delayedCall(250, () => this.celebrate(data.celebrate!));
  }

  static taskIcon(id: string) {
    if (id === 'sign') return 'sign_red';
    if (id.startsWith('in_')) return `int_${id.slice(3)}`;
    if ((PROP_TASKS as readonly string[]).includes(id)) return `prop_${id}_0`;
    return 'nav_restaurant';
  }

  /** where each prop stands in front of the storefront: (x, feet y) as fractions of the art, size by height or width */
  private static PROP_SPOT: Record<string, Spot | Spot[]> = {
    oven: { x: 0.07, y: 0.665, h: 0.15 },
    fountain: { x: 0.24, y: 0.715, h: 0.12 },
    tables: { x: 0.42, y: 0.695, h: 0.11 },
    counter: { x: 0.6, y: 0.665, h: 0.095 },
    garden: { x: 0.735, y: 0.64, h: 0.31 },
    plants: { x: 0.95, y: 0.67, h: 0.13 },
    kitchen: { x: 0.86, y: 0.715, h: 0.075 },
    // options differ in shape, so each has its own spot
    lights: [{ x: 0.62, y: 0.36, w: 0.62, origin: 0.5 }, { x: 0.47, y: 0.46, h: 0.1 }, { x: 0.53, y: 0.66, h: 0.3 }],
    grand: [{ x: 0.5, y: 0.1, w: 0.95, origin: 0.5 }, { x: 0.12, y: 0.5, h: 0.2 }, { x: 0.6, y: 0.14, w: 0.6, origin: 0.5 }],
  };

  /** dining room props: (x, feet y) as fractions of the interior art; options recolour the prop */
  private static INT_SPOT: Record<string, Spot> = {
    chandelier: { x: 0.5, y: 0.17, w: 0.2, origin: 0 },
    painting: { x: 0.27, y: 0.42, h: 0.1 },
    piano: { x: 0.3, y: 0.6, h: 0.13 },
    jukebox: { x: 0.69, y: 0.6, h: 0.14 },
    aquarium: { x: 0.85, y: 0.7, h: 0.18 },
    cakes: { x: 0.6, y: 0.71, h: 0.1 },
    dining: { x: 0.4, y: 0.8, h: 0.13 },
    bar: { x: 0.76, y: 0.81, h: 0.12 },
  };
  private drawInterior(art: Phaser.GameObjects.Image) {
    const at = (fx: number, fy: number) => ({ x: art.x + (fx - 0.5) * art.displayWidth, y: art.y - (1 - fy) * art.displayHeight });
    const d = save().data;
    for (const k of INTERIOR) {
      const id = `in_${k}`;
      if (!d.renovation.done.includes(id) || !this.textures.exists(`int_${k}`)) continue;
      const spot = RestaurantScene.INT_SPOT[k], q = at(spot.x, spot.y);
      const img = this.add.image(q.x, q.y, `int_${k}`).setOrigin(0.5, spot.origin ?? 1);
      img.setScale(spot.w ? (art.displayWidth * spot.w) / img.width : (art.displayHeight * spot.h!) / img.height);
      const tint = RENOVATION.find((x) => x.id === id)!.options[d.renovation.choices[id] ?? 0].tint;
      if (tint !== 0xffffff) img.setTint(tint);
      this.props[id] = img;
      if (k === 'chandelier') this.tweens.add({ targets: img, angle: { from: -1.2, to: 1.2 }, duration: 2200, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      if (k === 'aquarium' || k === 'jukebox') this.tweens.add({ targets: img, alpha: 0.88, duration: 1100, yoyo: true, repeat: -1 });
    }
  }

  /** renovation layers placed relative to the restaurant art (fractions of the image) */
  private drawLayers(art: Phaser.GameObjects.Image) {
    const at = (fx: number, fy: number) => ({ x: art.x + (fx - 0.5) * art.displayWidth, y: art.y - (1 - fy) * art.displayHeight });
    const d = save().data;
    const has = (id: string) => d.renovation.done.includes(id);
    const choice = (id: string) => d.renovation.choices[id] ?? 0;
    if (has('sign')) {
      const q = at(0.19, 0.235); // hangs from the iron bracket on the left wall
      const tex = RENOVATION.find((x) => x.id === 'sign')!.options[choice('sign')].texture!;
      const sg = this.add.image(q.x, q.y, tex).setOrigin(0.5, 0);
      sg.setScale((art.displayWidth * 0.27) / sg.width);
      this.tweens.add({ targets: sg, angle: { from: -1.5, to: 1.5 }, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      this.props.sign = sg;
    }
    for (const id of PROP_TASKS) {
      if (!has(id)) continue;
      const def = RestaurantScene.PROP_SPOT[id];
      const spot = Array.isArray(def) ? def[choice(id)] : def;
      const q = at(spot.x, spot.y);
      const img = this.add.image(q.x, q.y, `prop_${id}_${choice(id)}`).setOrigin(0.5, spot.origin ?? 1);
      img.setScale(spot.w ? (art.displayWidth * spot.w) / img.width : (art.displayHeight * spot.h!) / img.height);
      this.props[id] = img;
      if (id === 'lights') this.tweens.add({ targets: img, alpha: 0.8, duration: 900, yoyo: true, repeat: -1 });
      if (id === 'grand') this.tweens.add({ targets: img, y: img.y + 6, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
  }

  /** 31 decoration selection: three visual choices */
  private chooseDecoration(taskId: string) {
    const task = RENOVATION.find((x) => x.id === taskId)!;
    let sel = 0;
    this.popup(980, 1000, task.id === 'sign' ? t('choose_sign') : t(`task_${task.id}`), (c, close) => {
      const cards: Phaser.GameObjects.Container[] = [];
      task.options.forEach((o, i) => {
        const card = this.add.container((i - 1) * 300, -60);
        const bgc = nine(this, 0, 0, 'btn_sq_ivory', 280, 380, 50);
        card.add(bgc);
        const tex = o.texture ?? ((PROP_TASKS as readonly string[]).includes(task.id) ? `prop_${task.id}_${i}` : task.room ? `int_${task.layer}` : null);
        if (tex && this.textures.exists(tex)) { const im = this.add.image(0, -30, tex); im.setScale(220 / Math.max(im.width, im.height)); if (task.room && o.tint !== 0xffffff) im.setTint(o.tint); card.add(im); }
        else {
          const sw = this.add.container(0, -30);
          sw.add([this.add.circle(0, 0, 90, o.tint).setStrokeStyle(10, 0xffc52b), this.add.image(0, 0, 'glow').setScale(0.6).setAlpha(0.5)]);
          card.add(sw);
        }
        card.add(ink(this, 0, 140, t(o.label), 36));
        const check = this.add.image(110, -165, 'check').setScale(0.7).setVisible(i === 0);
        card.add(check);
        card.setSize(280, 380);
        pressFx(this, card, () => {
          sel = i;
          cards.forEach((cc, j) => { (cc.list[cc.list.length - 1] as Phaser.GameObjects.Image).setVisible(j === i); (cc.list[0] as Phaser.GameObjects.NineSlice).setTint(j === i ? 0xfff2a4 : 0xffffff); });
        });
        cards.push(card);
        c.add(card);
      });
      (cards[0].list[0] as Phaser.GameObjects.NineSlice).setTint(0xfff2a4);
      c.add(new Button(this, 0, 330, 560, 150, t('confirm'), 'green', () => {
        if (!save().renovate(taskId, sel)) { this.toast(t('not_enough_stars'), '#FF8A7C'); return; }
        close();
        audio.play('box');
        this.burst(this.W / 2, this.H * 0.3, 0xd9b07a, 40, 400);
        this.time.delayedCall(350, () => this.scene.restart({ celebrate: taskId }));
      }, { primary: true }));
    });
  }

  /** 32 renovation complete: the new object drops into place with dust and sparkles */
  private celebrate(taskId: string) {
    const prop = this.props[taskId];
    if (prop) {
      const y = prop.y, sc = prop.scale;
      prop.setY(y - 500).setScale(sc * 0.6).setAlpha(0);
      this.tweens.add({ targets: prop, y, alpha: 1, scale: sc, duration: 650, ease: 'Bounce.out', onComplete: () => { audio.play('box'); this.burst(prop.x, y, 0xd9b07a, 26, 220); this.burst(prop.x, y - prop.displayHeight / 2, 0xfff2a4, 16, 180); } });
    }
    audio.play('chest');
    this.confetti(60);
    for (let i = 0; i < 4; i++) this.time.delayedCall(i * 150, () => this.burst(this.W * (0.2 + Math.random() * 0.6), this.H * (0.15 + Math.random() * 0.2), 0xfff2a4, 18, 220));
    const all = save().data.renovation.done.length === RENOVATION.length;
    const b = banner(this, this.W / 2, this.H * 0.47, 760, all ? t('restaurant_done') : t('great'), 84).setDepth(600).setScale(0);
    this.tweens.add({ targets: b, scale: 1, duration: 350, ease: 'Back.out' });
    this.tweens.add({ targets: b, alpha: 0, delay: 1800, duration: 300, onComplete: () => b.destroy() });
    void taskId;
  }
}

// ===================================================================== 24-26 Couriers
export class CouriersScene extends BaseScene {
  constructor() { super('Couriers'); }
  preload() { this.loadLazy(VEHICLES.map((v) => `veh_${v.id}`)); }
  create() {
    this.bg('bg_collection');
    // the courier stands next to its parked scooter, both on the same street line
    const id = save().data.couriers.selected;
    this.actor(this.textures.exists(`${id}_stand`) ? `${id}_stand` : this.ck('idle'), 190, 470, 250);
    const veh = `veh_${save().data.vehicles.selected}`;
    if (this.textures.exists(veh)) this.actor(veh, 375, 470, 150, false);
    this.addHud('menu');
    let p = this.P(278, 545);
    banner(this, p.x, p.y, this.S(480), t('couriers'), this.S(40));
    const d = save().data;
    // one row of cards sized to the screen width (6 couriers; VIP is an event courier)
    const list = COURIERS.filter((c) => c.id !== 'vip');
    const slot = (this.W - 40) / list.length, cw = slot - 10, ch = cw * 1.45, cy = this.P(0, 701).y;
    list.forEach((c, i) => {
      const card = this.add.container(20 + slot * (i + 0.5), cy);
      const unlocked = d.couriers.unlocked.includes(c.id);
      if (d.couriers.selected === c.id) card.add(this.add.image(0, 0, 'tile_glow').setDisplaySize(cw * 1.14, ch * 1.1));
      card.add(nine(this, 0, 0, 'btn_sq_ivory', cw, ch, 40));
      const im = this.add.image(0, 2, c.portrait);
      im.setScale(Math.min((cw * 0.86) / im.width, (ch * 0.84) / im.height));
      card.add(im);
      if (!unlocked) {
        im.setTint(0x555a66);
        card.add(fit(this.add.image(0, -ch * 0.08, 'lock_small'), cw * 0.4));
        card.add(label(this, 0, ch * 0.34, `${t('level')} ${c.unlock}`, cw * 0.15, '#FFFFFF'));
      }
      if (d.couriers.selected === c.id) card.add(fit(this.add.image(cw * 0.36, -ch * 0.4, 'check'), cw * 0.32));
      card.setSize(cw, ch);
      pressFx(this, card, () => this.details(c.id));
    });
    p = this.P(278, 857);
    const sel = COURIERS.find((c) => c.id === d.couriers.selected)!;
    new Button(this, p.x - this.S(122), p.y, this.S(236), this.S(102), sel.name, 'green', () => this.details(sel.id), { size: this.S(40) });
    new Button(this, p.x + this.S(122), p.y, this.S(236), this.S(102), t('garage'), 'blue', () => this.garage(), { size: this.S(34) });
    this.backButton().setPosition(80, this.safeTop + 250);
  }
  /** garage: scooters bought with coins; the selected one is parked here and rides every delivery */
  private garage() {
    const d = save().data;
    this.popup(940, 1320, t('garage'), (box) => {
      VEHICLES.forEach((v, i) => {
        const x = (i % 2 ? 1 : -1) * 215, y = -390 + Math.floor(i / 2) * 370;
        const owned = d.vehicles.owned.includes(v.id), sel = d.vehicles.selected === v.id;
        const c = this.add.container(x, y);
        if (sel) c.add(this.add.image(0, 0, 'tile_glow').setDisplaySize(440, 380));
        c.add(nine(this, 0, 0, 'btn_sq_ivory', 400, 340, 40));
        if (this.textures.exists(`veh_${v.id}`)) c.add(fit(this.add.image(0, -40, `veh_${v.id}`), 330));
        c.add(ink(this, 0, 70, t(`veh_${v.id}`), 34));
        c.add(new Button(this, 0, 130, 300, 76, sel ? t('selected') : owned ? t('select') : String(v.price), sel ? 'gold' : owned ? 'green' : 'blue', () => {
          if (sel) return;
          if (!save().buyVehicle(v.id)) { this.toast(t('not_enough_coins'), '#FF8A7C'); return; }
          audio.play(owned ? 'select' : 'coin');
          this.scene.restart();
        }, { size: 32, icon: owned ? undefined : 'coin' }));
        box.add(c);
      });
    });
  }
  /** 25 courier details */
  private details(id: string) {
    const c = COURIERS.find((x) => x.id === id)!;
    const d = save().data;
    const unlocked = d.couriers.unlocked.includes(id);
    this.popup(900, 1150, c.name, (box, close) => {
      const art = this.add.image(0, -170, c.scene);
      art.setScale(Math.min(760 / art.width, 520 / art.height));
      box.add(art);
      if (!unlocked) art.setTint(0x666b77);
      box.add(ink(this, 0, 220, t(c.ability), 44, '#0A2A66'));
      box.add(ink(this, 0, 290, unlocked ? '' : t('requires_level', { n: c.unlock }), 38, '#B75C05'));
      if (unlocked) box.add(new Button(this, 0, 420, 500, 150, d.couriers.selected === id ? t('selected') : t('select'), d.couriers.selected === id ? 'gold' : 'green', () => {
        d.couriers.selected = id; save().save(); close(); this.scene.restart();
      }));
    });
  }
}

// ===================================================================== 23 Booster shop
export class ShopScene extends BaseScene {
  constructor() { super('Shop'); }
  preload() { this.loadLazy(PACKS.map((p) => p.icon)); }
  create(data: { back?: string; levelId?: number; tab?: 'boosters' | 'packs' } = {}) {
    const tab = data.tab ?? 'boosters';
    this.bg('bg_shop');
    this.actor(this.ck('idle'), 278, 300, 220);
    this.addHud('menu');
    let p = this.P(278, 330);
    banner(this, p.x, p.y, this.S(470), t('shop'), this.S(42));
    // tabs
    const tabY = this.P(0, 402).y;
    ([['boosters', t('boosters')], ['packs', t('packs')]] as const).forEach(([id, txt], i) => {
      new Button(this, this.W / 2 + (i ? 1 : -1) * this.S(124), tabY, this.S(236), this.S(62), txt, tab === id ? 'gold' : 'blue', () => this.scene.restart({ ...data, tab: id }), { size: this.S(24) });
    });
    p = this.P(278, 672);
    const pw = this.S(500), ph = this.S(470);
    const panel = this.add.container(p.x, p.y);
    panel.add(nine(this, 0, 0, 'panel_ivory', pw, ph, 60));
    // one card style for everything sold here: icon, name, amount, price button
    const card = (x: number, y: number, w: number, h: number, icon: string, title: string, amount: string, price: string, color: string, priceIcon: string | undefined, onBuy: () => void) => {
      const c = this.add.container(x, y);
      c.add(nine(this, 0, 0, 'btn_sq_ivory', w, h, 40));
      c.add(fit(this.add.image(0, -h * 0.2, icon), Math.min(w, h) * 0.46));
      c.add(ink(this, 0, h * 0.07, title, Math.round(h * 0.085)));
      const amt = ink(this, 0, h * 0.18, amount, Math.round(h * 0.075), '#B75C05');
      c.add(amt);
      c.add(new Button(this, 0, h * 0.34, w * 0.82, h * 0.2, price, color, onBuy, { size: Math.round(h * 0.075), icon: priceIcon }));
      panel.add(c);
      return amt;
    };
    if (tab === 'boosters') {
      const ids: BoosterId[] = ['cutter', 'magnet', 'mixer', 'oven'];
      const cw = (pw - this.S(48)) / 2, chh = (ph - this.S(48)) / 2;
      ids.forEach((id, i) => {
        const x = (i % 2 - 0.5) * (cw + this.S(12)), y = (Math.floor(i / 2) - 0.5) * (chh + this.S(12));
        const amt = card(x, y, cw, chh, `booster_${id}`, t(`booster_${id}`), `x${save().data.boosters[id]}`, String(ECONOMY.boosterPrices[id]), 'green', 'coin', () => {
          if (save().buyBooster(id)) { amt.setText(`x${save().data.boosters[id]}`); this.burst(p.x + x, p.y + y, 0xffe680, 10, 90); audio.play('coin'); }
          else this.toast(t('not_enough_coins'), '#FF8A7C');
        });
      });
    } else {
      // coin & gem packs (3 x 2); real-money purchase stays disabled until store billing exists (IAP_ENABLED)
      const cw = (pw - this.S(56)) / 3, chh = (ph - this.S(80)) / 2;
      PACKS.forEach((pk, i) => {
        const x = (i % 3 - 1) * (cw + this.S(10)), y = (Math.floor(i / 3) - 0.5) * (chh + this.S(10)) - this.S(12);
        card(x, y, cw, chh, pk.icon, pk.coins ? t('coins') : t('gems'), String(pk.coins ?? pk.gems), pk.price, IAP_ENABLED ? 'green' : 'gray', undefined, () => this.toast(t('coming_soon')));
      });
      panel.add(ink(this, 0, ph / 2 - this.S(24), t('iap_soon'), this.S(18), '#B75C05'));
    }
    this.backButton(() => this.go(data.back ?? 'Home', data.levelId ? { levelId: data.levelId } : undefined));
  }
}

// ===================================================================== 22 Daily rewards
export class DailyScene extends BaseScene {
  constructor() { super('Daily'); }
  create() {
    this.bg('bg_daily');
    this.actor(this.ck('happy'), 278, 330, 250);
    this.addHud('menu');
    let p = this.P(278, 345);
    banner(this, p.x, p.y, this.S(480), t('daily'), this.S(40));
    const d = save().data;
    const can = save().canClaimDaily();
    const cur = d.daily.next;
    const chests = ['chest_gold', 'chest_red', 'chest_gold', 'chest_blue', 'chest_gold', 'chest_purple', 'chest_gold'];
    const cell = (i: number, x: number, y: number, w: number, h: number) => {
      const q = this.P(x, y);
      const c = this.add.container(q.x, q.y);
      const claimed = i < cur || (i === cur && !can && false);
      const isCur = i === cur && can;
      c.add(nine(this, 0, 0, isCur ? 'btn_sq_ivory' : 'panel_ivory', this.S(w), this.S(h), 40));
      const head = this.add.container(0, -this.S(h) / 2 + this.S(16));
      head.add([nine(this, 0, 0, 'hud_pill', this.S(w - 14), this.S(34), 30), label(this, 0, 0, t('day_n', { n: i + 1 }), this.S(17), '#FFFFFF')]);
      const im = this.add.image(0, this.S(10), chests[i]); im.setScale(this.S(i === 6 ? 120 : 82) / im.width);
      const r = DAILY_REWARDS[i];
      const val = r.coins ? `+${r.coins}` : r.gems ? `+${r.gems}` : r.booster ? t(`booster_${r.booster}`) : '★';
      c.add([head, im, ink(this, 0, this.S(h / 2 - 20), val, this.S(r.booster ? 13 : 19), '#B75C05')]);
      if (claimed) c.add(this.add.image(0, this.S(18), 'check').setScale(this.S(0.42)));
      if (isCur) { const g = this.add.image(0, 0, 'glow').setTint(0xffd84a).setScale(this.S(0.75)).setAlpha(0.5).setBlendMode(Phaser.BlendModes.ADD); c.addAt(g, 0); this.tweens.add({ targets: g, alpha: 0.2, duration: 700, yoyo: true, repeat: -1 }); }
      if (i > cur) c.setAlpha(0.72);
    };
    [0, 1, 2, 3].forEach((i) => cell(i, 98 + i * 120, 513, 112, 165));
    [4, 5].forEach((i) => cell(i, 98 + (i - 4) * 120, 700, 112, 165));
    cell(6, 400, 700, 225, 165);
    p = this.P(278, 862);
    const btn = new Button(this, p.x, p.y, this.S(480), this.S(102), can ? t('claim') : t('done'), can ? 'green' : 'gray', () => {
      if (!save().canClaimDaily()) { this.go('Home'); return; }
      const r = DAILY_REWARDS[cur];
      if (r.chest) {
        save().claimDaily({});
        this.openChest('chest_gold', [{ coins: 300 }, { gems: 10 }, { booster: 'oven', boosterCount: 1 }, { booster: 'magnet', boosterCount: 1 }], () => { save().grant({ chest: 'premium' }); this.scene.restart(); });
        return;
      }
      save().claimDaily(r);
      audio.play('coin');
      this.flyCoins(p.x, p.y - 300, r.coins ? 8 : 0);
      this.burst(p.x, p.y - 300, 0xffe680, 20, 200);
      this.time.delayedCall(900, () => this.scene.restart());
    }, { primary: can, size: this.S(50) });
    void btn;
    this.backButton();
  }
}

// ===================================================================== 21 Settings
export class SettingsScene extends BaseScene {
  constructor() { super('Settings'); }
  create(data: { from?: string } = {}) {
    this.bg('bg_settings');
    this.actor(this.ck('happy'), 278, 260, 200);
    this.addHud('menu');
    const d = save().data;
    let p = this.P(278, 290);
    banner(this, p.x, p.y, this.S(470), t('settings'), this.S(44));
    p = this.P(278, 556);
    const panel = this.add.container(p.x, p.y);
    const pw = this.S(500), ph = this.S(392);
    panel.add(nine(this, 0, 0, 'panel_ivory', pw, ph, 60));
    const prof = this.add.container(0, -ph / 2 + this.S(58));
    const pic = this.add.image(-pw / 2 + this.S(85), 0, this.ck('idle')); pic.setScale(this.S(84) / pic.height);
    prof.add([nine(this, this.S(40), 0, 'btn_sq_ivory', pw - this.S(150), this.S(80), 40), pic, ink(this, this.S(40), 0, d.settings.name, this.S(32))]);
    prof.setSize(pw, this.S(90));
    pressFx(this, prof, () => this.go('Profile'));
    panel.add(prof);
    const rows: [string, () => string, () => void][] = [
      ['sound', () => (d.settings.sound ? 'ON' : 'OFF'), () => (d.settings.sound = !d.settings.sound)],
      ['vibration', () => (d.settings.vibration ? 'ON' : 'OFF'), () => (d.settings.vibration = !d.settings.vibration)],
      ['language', () => (d.settings.lang === 'tr' ? t('turkish') : t('english')), () => (d.settings.lang = d.settings.lang === 'tr' ? 'en' : 'tr')],
      ['reduced_fx', () => (d.settings.reducedFx ? 'ON' : 'OFF'), () => (d.settings.reducedFx = !d.settings.reducedFx)],
    ];
    rows.forEach(([k, val, toggle], i) => {
      const y = -ph / 2 + this.S(136) + i * this.S(66);
      panel.add(nine(this, 0, y, 'btn_sq_ivory', pw - this.S(30), this.S(68), 36));
      panel.add(ink(this, -pw / 2 + this.S(40), y - 3, t(k), this.S(26)).setOrigin(0, 0.5));
      const on = val() !== 'OFF';
      const b = new Button(this, pw / 2 - this.S(90), y - 3, this.S(150), this.S(58), val(), on ? 'green' : 'gray', () => {
        toggle(); save().save(); this.scene.restart(data);
      }, { size: this.S(22) });
      panel.add(b);
    });
    p = this.P(278, 820);
    new Button(this, p.x, p.y, this.S(480), this.S(102), t('continue'), 'green', () => this.go(data.from && data.from !== 'Settings' ? data.from : 'Home'), { size: this.S(50) });
  }
}

// ===================================================================== 33-34 World tour + country unlock
export class WorldTourScene extends BaseScene {
  constructor() { super('WorldTour'); }
  create(data: { country?: string } = {}) {
    const d = save().data;
    const c = COUNTRIES.find((x) => x.id === data.country);
    if (c && c.id !== 'italy') return this.preview(c.id);
    this.bg('bg_world_tour');
    this.addHud('menu');
    let p = this.P(278, 270);
    banner(this, p.x, p.y, this.S(500), t('world_tour'), this.S(42));
    p = this.P(278, 855);
    new Button(this, p.x, p.y, this.S(460), this.S(112), t('country_italy'), 'green', () => this.go('LevelMap', { country: 'italy' }), { primary: true, size: this.S(50) });
    this.backButton(); // top-left like every other screen
    const others = COUNTRIES.filter((x) => x.id !== 'italy');
    const perRow = Math.ceil(others.length / 2), bw = (this.W - 60) / perRow - 14;
    others.forEach((x, i) => { // two rows of country buttons above the Italy button
      const row = Math.floor(i / perRow), inRow = row ? others.length - perRow : perRow, col = i % perRow;
      const bx = this.W / 2 + (col - (inRow - 1) / 2) * (bw + 14);
      const by = p.y - this.S(105) - (1 - row) * 106;
      const b = new Button(this, bx, by, bw, 90, t(x.name), d.countries.includes(x.id) ? 'blue' : 'gray', () => this.go('WorldTour', { country: x.id }), { size: 24 });
      if (!d.countries.includes(x.id)) b.add(this.add.image(bw / 2 - 20, -30, 'lock_small').setScale(0.45));
    });
  }
  private preview(id: string) {
    const c = COUNTRIES.find((x) => x.id === id)!;
    this.bg(c.bg);
    this.addHud('menu');
    let p = this.P(278, 262);
    banner(this, p.x, p.y, this.S(480), t(c.name), this.S(44));
    p = this.P(278, 852);
    const open = save().data.countries.includes(id);
    if (open) new Button(this, p.x, p.y, this.S(470), this.S(112), t('play'), 'green', () => this.go('LevelMap', { country: id }), { primary: true, size: this.S(50) });
    else {
      new Button(this, p.x, p.y, this.S(470), this.S(112), t('level_n', { n: c.levels[0] }), 'gray', () => this.toast(t('locked')), { size: this.S(42), icon: 'lock_small' });
      const info = this.add.container(this.W / 2, p.y - this.S(100));
      info.add([nine(this, 0, 0, 'hud_pill_ivory', 620, 90, 44), ink(this, 0, 0, t('requires_level', { n: c.levels[0] }), 34)]);
    }
    this.backButton(() => this.go('WorldTour'));
  }
}

// ===================================================================== 35-37, 27, 28 Events
type EventKind = 'rush' | 'race' | 'chef' | 'vip' | 'giant';
const EVENTS: { id: EventKind; title: string; bg: string; info: string; icon: string; unlock: number }[] = [
  { id: 'rush', title: 'rush_hour', bg: 'bg_rush_hour', info: 'rush_info', icon: 'stopwatch', unlock: 1 },
  { id: 'race', title: 'courier_race', bg: 'bg_courier_race', info: 'race_info', icon: 'turbo_idle', unlock: 1 },
  { id: 'chef', title: 'chef_challenge', bg: 'bg_chef_challenge', info: 'chef_info', icon: 'chest_gold', unlock: 1 },
  { id: 'vip', title: 'vip_order', bg: 'bg_vip_order', info: 'vip_info', icon: 'chest_purple', unlock: 41 },
  { id: 'giant', title: 'giant_order', bg: 'bg_giant_order', info: 'giant_info', icon: 'bruno_idle', unlock: 30 },
];

export class EventsScene extends BaseScene {
  constructor() { super('Events'); }
  create(data: { kind?: EventKind } = {}) {
    if (data.kind) return this.detail(data.kind);
    this.bg('bg_home');
    this.add.rectangle(this.W / 2, this.H / 2, this.W, this.H, 0x06204b, 0.78);
    this.addHud('menu');
    banner(this, this.W / 2, this.safeTop + 290, this.titleW, t('events'), 80);
    const d = save().data;
    EVENTS.forEach((e, i) => {
      const y = this.safeTop + 500 + i * 230;
      const row = this.add.container(this.W / 2, y);
      row.add(nine(this, 0, 0, 'panel_ivory', this.W - 120, 210, 56));
      const ic = this.add.image(-this.W / 2 + 170, 0, e.icon); ic.setScale(150 / Math.max(ic.width, ic.height));
      const locked = d.currentLevel < e.unlock;
      row.add([ic, ink(this, -this.W / 2 + 270, -34, t(e.title), 48).setOrigin(0, 0.5), ink(this, -this.W / 2 + 270, 34, locked ? t('requires_level', { n: e.unlock }) : this.status(e.id), 30, '#B75C05').setOrigin(0, 0.5)]);
      if (locked) { ic.setTint(0x777777); row.add(this.add.image(this.W / 2 - 130, 0, 'lock_small').setScale(0.9)); }
      else if (this.ready(e.id)) row.add(dot(this, this.W / 2 - 110, -60));
      row.setSize(this.W - 120, 210);
      pressFx(this, row, () => (locked ? this.toast(t('locked')) : this.go('Events', { kind: e.id })));
    });
    this.backButton();
  }
  private status(id: EventKind) {
    const e = save().data.events;
    if (id === 'rush') return t('best', { n: e.rushBest });
    if (id === 'race') return `${Math.min(e.race, ECONOMY.raceFinish)}/${ECONOMY.raceFinish}`;
    if (id === 'chef') return `${e.chef}/${ECONOMY.chefSteps}`;
    if (id === 'vip') return e.vipDone ? t('done') : t('vip_info');
    return e.giantDone ? t('done') : t('pizza_n', { n: 10 });
  }
  private ready(id: EventKind) {
    const e = save().data.events;
    return (id === 'chef' && e.chef >= ECONOMY.chefSteps) || (id === 'race' && e.race >= ECONOMY.raceFinish && !e.raceClaimed);
  }

  private detail(kind: EventKind) {
    const ev = EVENTS.find((x) => x.id === kind)!;
    const e = save().data.events;
    this.bg(ev.bg);
    this.addHud('menu');
    const bannerY = kind === 'vip' || kind === 'giant' ? 545 : 130;
    let p = this.P(278, bannerY);
    banner(this, p.x, p.y, bannerY < 300 ? Math.min(this.S(480), this.titleW) : this.S(480), t(ev.title), this.S(38));
    const info = this.add.container(this.W / 2, kind === 'vip' || kind === 'giant' ? this.P(0, 470).y : this.P(0, 205).y);
    info.add([nine(this, 0, 0, 'hud_pill_ivory', 760, 84, 40), ink(this, 0, 0, t(ev.info), 32)]);
    p = this.P(278, 857);
    const btn = (text: string, fn: () => void) => new Button(this, p.x, p.y, this.S(480), this.S(102), text, 'green', fn, { primary: true, size: this.S(50) });
    if (kind === 'rush') {
      btn(t('start'), () => this.go('Gameplay', { level: eventLevel('rush'), event: 'rush' }));
      const q = this.P(278, 740);
      valuePill(this, q.x, q.y, 420, 90, 'obs_box', t('best', { n: e.rushBest }), { size: 40 });
    }
    if (kind === 'race') {
      // track progress overlay: you vs three computer couriers (clearly labeled)
      const q = this.P(278, 690);
      const panel = this.add.container(q.x, q.y);
      panel.add(nine(this, 0, 0, 'panel_ivory', this.W - 100, 470, 56));
      const racers = [{ n: t('you'), v: e.race, pic: this.ck('idle') }, ...e.raceAi.map((v, i) => ({ n: `${t('cpu')} ${i + 1}`, v, pic: ['miso_idle', 'turbo_idle', 'bruno_idle'][i] }))];
      racers.forEach((r, i) => {
        const y = -170 + i * 112;
        const im = this.add.image(-this.W / 2 + 130, y, r.pic); im.setScale(90 / im.height);
        const trackW = this.W - 470;
        panel.add([im, ink(this, -this.W / 2 + 200, y, r.n, 28).setOrigin(0, 0.5)]);
        panel.add(progressBar(this, 120, y, trackW, 52, Math.min(1, r.v / ECONOMY.raceFinish)).container);
        panel.add(label(this, 120 + trackW / 2 + 40, y, `${Math.min(r.v, ECONOMY.raceFinish)}`, 32, '#FFFFFF', { font: NUMFONT }));
      });
      const playerWon = e.race >= ECONOMY.raceFinish && e.raceAi.every((v) => v < e.race || v < ECONOMY.raceFinish);
      const someoneDone = e.race >= ECONOMY.raceFinish || e.raceAi.some((v) => v >= ECONOMY.raceFinish);
      if (someoneDone && !e.raceClaimed) btn(playerWon ? t('winner') : t('retry'), () => {
        e.raceClaimed = true;
        const reset = () => { e.race = 0; e.raceAi = [0, 0, 0]; e.raceClaimed = false; save().save(); this.scene.restart({ kind }); };
        if (playerWon) this.openChest('chest_gold', [{ coins: 200 }, { gems: 5 }], () => { save().grant({ coins: 200, gems: 5 }); reset(); });
        else reset();
      });
      else btn(t('race'), () => this.go('LevelIntro', { levelId: Math.min(save().data.currentLevel, LAST_PLAYABLE) }));
    }
    if (kind === 'chef') {
      for (let i = 0; i < ECONOMY.chefSteps; i++) {
        const q = this.P(91 + i * 94, 577);
        this.add.circle(q.x, q.y, this.S(33), i < e.chef ? 0x13c832 : 0xd9dee6).setStrokeStyle(this.S(6), 0xffc52b);
        if (i < e.chef) this.add.image(q.x, q.y, 'check').setScale(this.S(0.5));
      }
      const q = this.P(278, 692); // centred under the steps: the ref frame is wider than tall phones, right-side x overflowed
      valuePill(this, q.x, q.y, this.S(330), this.S(92), 'chest_gold', `${e.chef}/${ECONOMY.chefSteps}`, { size: this.S(48) });
      if (e.chef >= ECONOMY.chefSteps) btn(t('chest_open'), () => this.openChest('chest_gold', [{ coins: 250 }, { booster: 'magnet', boosterCount: 1 }], () => {
        save().grant({ coins: 250, booster: 'magnet', boosterCount: 1 }); e.chef = 0; e.chefClaimed++; save().save(); this.scene.restart({ kind });
      }));
      else btn(t('continue'), () => this.go('LevelIntro', { levelId: Math.min(save().data.currentLevel, LAST_PLAYABLE) }));
    }
    if (kind === 'vip' || kind === 'giant') {
      const q = this.P(kind === 'vip' ? 395 : 410, 690); // keep the panel inside tall (narrow) screens
      const pill = this.add.container(q.x, q.y);
      pill.add([nine(this, 0, 0, 'panel_ivory', this.S(kind === 'vip' ? 240 : 200), this.S(150), 50), ink(this, 0, 0, t('pizza_n', { n: kind === 'vip' ? 5 : 10 }), this.S(30))]);
      btn(kind === 'vip' ? t('start') : t('prepare'), () => this.go('Gameplay', { level: eventLevel(kind), event: kind }));
    }
    this.backButton(() => this.go('Events')).setPosition(80, this.safeTop + 250);
  }
}

// ===================================================================== 39-40 Profile + achievements
export class ProfileScene extends BaseScene {
  constructor() { super('Profile'); }
  create() {
    this.bg('bg_settings');
    this.add.rectangle(this.W / 2, this.H / 2, this.W, this.H, 0x06204b, 0.35);
    this.addHud('menu');
    const d = save().data;
    banner(this, this.W / 2, this.safeTop + 280, this.titleW, t('profile'), 76);
    const top = this.safeTop + 400;
    const stats = this.add.container(this.W / 2, top + 170);
    stats.add(nine(this, 0, 0, 'panel_ivory', this.W - 100, 340, 56));
    const sel = COURIERS.find((c) => c.id === d.couriers.selected)!;
    const pic = this.add.image(-this.W / 2 + 190, 0, sel.portrait); pic.setScale(250 / pic.height);
    stats.add(pic);
    const rows: [string, number][] = [['stat_levels', d.stats.levelsWon], ['stat_pizzas', d.stats.pizzas], ['stat_chain', d.stats.longestChain], ['stat_stars', save().totalRatingStars()]];
    rows.forEach(([k, v], i) => {
      stats.add(ink(this, -60, -110 + i * 72, t(k), 34).setOrigin(0, 0.5));
      stats.add(ink(this, this.W / 2 - 110, -110 + i * 72, String(v), 40, '#B75C05'));
    });
    banner(this, this.W / 2, top + 430, this.W - 260, t('achievements'), 60).setScale(0.85);
    ACHIEVEMENTS.forEach((a, i) => {
      const y = top + 575 + i * 150; // clears the achievements banner above
      const row = this.add.container(this.W / 2, y);
      row.add(nine(this, 0, 0, 'btn_sq_ivory', this.W - 110, 138, 46));
      const v = Math.min(save().statValue(a.stat), a.goal);
      const claimed = d.achievements.includes(a.id);
      row.add(ink(this, -this.W / 2 + 90, -30, t(a.id), 44).setOrigin(0, 0.5));
      const bw = 460;
      row.add(progressBar(this, -this.W / 2 + 90 + bw / 2, 32, bw, 58, v / a.goal, `${v}/${a.goal}`).container);
      if (claimed) row.add(this.add.image(this.W / 2 - 150, 0, 'check').setScale(0.8));
      else row.add(new Button(this, this.W / 2 - 170, 0, 240, 100, `+${a.coins}`, v >= a.goal ? 'green' : 'gray', () => {
        if (save().claimAchievement(a.id)) { this.flyCoins(this.W - 170, y, 6); this.time.delayedCall(700, () => this.scene.restart()); }
      }, { size: 34, icon: 'coin' }));
    });
    this.backButton();
  }
}
