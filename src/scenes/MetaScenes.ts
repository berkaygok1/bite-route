import Phaser from 'phaser';
import { DAILY_REWARDS, ECONOMY, IAP_ENABLED, PACKS } from '../config/economyConfig';
import { BoosterId } from '../core/types';
import { ACH_TRACKS, achDone, achGoal, achReward, COUNTRIES, COUNTRY_INGREDIENTS, COUNTRY_PROPS, countryOf, COURIERS, INGREDIENT_TEX, INTERIOR, RENOVATION, VEHICLES } from '../data/gameData';
import REST from '../data/restLayers.json';
import { courierArt, CUSTOMER_IDS, IMAGES, PROP_TASKS, REST_LAYERS } from '../systems/assets';
import { customerLevel, eventLevel, LAST_PLAYABLE } from '../data/levels';
import { audio } from '../systems/AudioManager';
import { t } from '../systems/Localization';
import { MINI_FREE, MINI_KINDS, MiniKind, save } from '../systems/SaveManager';
import { banner, Button, fit, IconButton, ink, label, nine, NUMFONT, pressFx, progressBar, valuePill } from '../ui/components';
import { BaseScene } from './BaseScene';
import { dot } from './MenuScenes';

const starPill = (s: BaseScene, x: number, y: number) => valuePill(s, x, y, 230, 84, 'star', String(save().data.stars), { size: 44 });

// ===================================================================== 29-32 Restaurant renovation
type Spot = { x: number; y: number; h?: number; w?: number; origin?: number };
/** repairs of the building itself, in drawing order: each one is a cut-out of the renovated storefront over the old one */
const REPAIRS = ['clean', 'walls', 'door', 'windows', 'awning'] as const;

export class RestaurantScene extends BaseScene {
  constructor() { super('Restaurant'); }
  /** the restaurant shown: the player's current country by default (each country has its own) */
  private country = 'italy';
  private pickCountry(data: { country?: string; celebrate?: string }) {
    const d = save().data;
    const task = data.celebrate ? RENOVATION.find((x) => x.id === data.celebrate) : undefined;
    const want = data.country ?? task?.country ?? (task ? 'italy' : countryOf(d.currentLevel).id);
    return want === 'italy' || (d.countries.includes(want) && IMAGES[`rest_${want}`]) ? want : 'italy';
  }
  preload() {
    const c = this.pickCountry((this.sys.settings.data ?? {}) as { country?: string; celebrate?: string });
    // pieces already built in their chosen look, plus every look of the two tasks on offer
    const { done, choices } = save().data.renovation, todo = RENOVATION.filter((x) => !x.country && !x.room && !done.includes(x.id)).slice(0, 2).map((x) => x.id);
    const looks = (k: string, by = k) => [0, 1, 2].filter((i) => todo.includes(by) || (done.includes(by) && (choices[by] ?? 0) === i)).map((i) => (REST_LAYERS as readonly string[]).includes(k) ? `rl_${k}_${i}` : `prop_${k}_${i}`);
    const own = c === 'italy' ? ['rest_stage0', ...[...PROP_TASKS, ...REPAIRS].flatMap((k) => looks(k)), ...looks('cleanwall', 'walls'), ...looks('awningwall', 'walls'), 'rest_interior', ...INTERIOR.map((k) => `int_${k}`)] : [`rest_${c}`, ...(COUNTRY_PROPS as Record<string, string[]>)[c].map((k) => `cprop_${c}_${k}`)];
    this.loadLazy([...own, ...CUSTOMER_IDS.map((k) => `cust_${k}`), ...(COUNTRY_INGREDIENTS[c] ?? []).map((i) => INGREDIENT_TEX[i])]);
  }
  private room: 'outside' | 'inside' = 'outside';
  private props: Record<string, Phaser.GameObjects.Image> = {};
  create(data: { celebrate?: string; room?: 'outside' | 'inside'; country?: string } = {}) {
    const d = save().data;
    this.country = this.pickCountry(data);
    if (this.country !== 'italy' && !this.textures.exists(`rest_${this.country}`)) this.country = 'italy'; // art failed to load: never show an empty screen
    const italy = this.country === 'italy';
    this.room = italy ? data.room ?? (data.celebrate?.startsWith('in_') ? 'inside' : 'outside') : 'outside';
    const inside = italy && this.room === 'inside' && this.textures.exists('rest_interior');
    const art = this.bg(inside ? 'rest_interior' : italy ? 'rest_stage0' : `rest_${this.country}`);
    this.props = {};
    if (inside) this.drawInterior(art); else if (italy) this.drawLayers(art); else this.drawCountry(art);
    const host = italy ? this.actor(this.ck(REPAIRS.every((x) => d.renovation.done.includes(x)) ? 'happy' : 'stand'), 60, 612, 150) : null;
    if (host && inside) host.setPosition(this.W / 2, art.y - 0.32 * art.displayHeight); // in the free aisle, not in front of the furniture
    this.addHud('menu');
    const rowY = this.safeTop + 220;
    this.backButton().setY(rowY);
    starPill(this, 290, rowY).setDepth(20);
    // outside (storefront) / inside (dining room): two stages to decorate (Italy's flagship restaurant)
    if (italy && this.textures.exists('rest_interior')) new Button(this, this.W - 170, rowY + 116, 300, 84, t(inside ? 'room_outside' : 'room_inside'), 'gold', () => this.scene.restart({ room: inside ? 'outside' : 'inside', country: 'italy' }), { size: 38 }).setDepth(50);
    new Button(this, this.W - 170, rowY, 260, 100, t('play'), 'green', () => this.go('LevelIntro', { levelId: Math.min(d.currentLevel, LAST_PLAYABLE) }), { size: 44 }).setDepth(50);
    this.namePlate(rowY + 120);
    // one restaurant per unlocked country: arrows switch between them
    const open = COUNTRIES.filter((c) => c.id === 'italy' || (d.countries.includes(c.id) && IMAGES[`rest_${c.id}`]));
    if (open.length > 1) {
      const i = open.findIndex((c) => c.id === this.country);
      const go = (k: number) => this.scene.restart({ country: open[(i + k + open.length) % open.length].id });
      const y = this.H * 0.47;
      const l = new IconButton(this, 70, y, 110, 'arrow', () => go(-1), { color: 'blue', iconScale: 0.36 }).setDepth(45);
      (l.list[1] as Phaser.GameObjects.Image).setFlipX(true);
      new IconButton(this, this.W - 70, y, 110, 'arrow', () => go(1), { color: 'blue', iconScale: 0.36 }).setDepth(45);
    }
    // compact task panel at the bottom: the next two open tasks (keeps the storefront and its props visible)
    const pw = this.W - 80, ph = 330;
    const panel = this.add.container(this.W / 2, this.H - this.safeBottom - ph / 2 - 16).setDepth(40);
    panel.add(nine(this, 0, 0, 'panel_ivory', pw, ph, 60));
    panel.add(ink(this, -pw / 2 + 60, -ph / 2 + 40, t('tasks'), 40).setOrigin(0, 0.5));
    const roomTasks = RENOVATION.filter((x) => (x.country ?? 'italy') === this.country && (x.room === 'inside') === inside);
    panel.add(ink(this, pw / 2 - 60, -ph / 2 + 40, `${roomTasks.filter((x) => d.renovation.done.includes(x.id)).length}/${roomTasks.length}`, 40, '#B75C05').setOrigin(1, 0.5));
    const todo = roomTasks.filter((x) => !d.renovation.done.includes(x.id)).slice(0, 2);
    if (!todo.length) panel.add(ink(this, 0, 30, t('restaurant_done'), 46));
    todo.forEach((task, i) => {
      const row = this.add.container(0, -ph / 2 + 140 + i * 116);
      row.add(nine(this, 0, 0, 'btn_sq_ivory', pw - 50, 104, 40));
      const icon = RestaurantScene.taskIcon(task.id);
      if (this.textures.exists(icon)) row.add(fit(this.add.image(-pw / 2 + 90, -4, icon), 84));
      row.add(ink(this, -pw / 2 + 160, -4, t(`task_${task.id}`), 40).setOrigin(0, 0.5));
      const can = d.stars >= task.cost;
      row.add(new Button(this, pw / 2 - 130, -4, 190, 84, String(task.cost), can ? 'green' : 'gray', () => {
        if (!can) { this.toast(t('not_enough_stars'), '#FF8A7C'); return; }
        this.chooseDecoration(task.id);
      }, { size: 38, icon: 'star' }));
      panel.add(row);
    });
    if (!inside) this.customers(art);
    if (data.celebrate) this.time.delayedCall(250, () => this.celebrate(data.celebrate!));
  }

  /** the restaurant's name on a plate; tap to rename it */
  private namePlate(y: number) {
    const d = save().data;
    const name = d.restaurantName || t('default_rest_name');
    const plate = this.add.container(this.W / 2 - 70, y).setDepth(45);
    const txt = label(this, 0, -2, name, 40, '#FFFFFF', { stroke: '#7A3A0A' });
    const w = Math.max(320, Math.min(560, txt.width + 90));
    plate.add([nine(this, 0, 0, 'btn_gold', w, 86, 40), txt]);
    const cname = t(COUNTRIES.find((c) => c.id === this.country)!.name);
    label(this, plate.x, y + 68, d.restaurantName ? cname : `${cname} · ${t('tap_to_name')}`, 26, '#FFFFFF', { stroke: '#0A2A66' }).setDepth(45);
    plate.setSize(w, 86);
    pressFx(this, plate, () => {
      const v = window.prompt(t('name_restaurant'), d.restaurantName || '');
      if (v === null) return;
      d.restaurantName = v.replace(/[<>]/g, '').trim().slice(0, 18);
      save().save();
      this.scene.restart({ country: this.country, room: this.room });
    });
  }

  /** sidewalk spots for a country restaurant's six decorations: back row smaller, front row larger (perspective) */
  private static CSPOT: Spot[] = [ // inside the part of the art every phone shows (x 0.22-0.78)
    { x: 0.27, y: 0.665, h: 0.16 }, { x: 0.73, y: 0.665, h: 0.16 }, // back row, against the facade
    { x: 0.4, y: 0.72, h: 0.15 }, { x: 0.6, y: 0.72, h: 0.15 },
    { x: 0.29, y: 0.82, h: 0.2 }, { x: 0.71, y: 0.82, h: 0.2 }, // front row: closest to the camera, biggest
  ];
  private drawCountry(art: Phaser.GameObjects.Image) {
    const at = (fx: number, fy: number) => ({ x: art.x + (fx - 0.5) * art.displayWidth, y: art.y - (1 - fy) * art.displayHeight });
    const d = save().data, list = (COUNTRY_PROPS as Record<string, string[]>)[this.country] ?? [];
    list.forEach((k, i) => {
      const id = `${this.country}_${k}`, tex = `cprop_${this.country}_${k}`;
      if (!d.renovation.done.includes(id) || !this.textures.exists(tex)) return;
      const spot = RestaurantScene.CSPOT[i], q = at(spot.x, spot.y);
      const shadow = this.add.ellipse(q.x, q.y - 4, 10, 10, 0x000000, 0.25);
      const img = this.add.image(q.x, q.y, tex).setOrigin(0.5, 1);
      img.setScale((art.displayHeight * spot.h!) / img.height);
      shadow.setSize(img.displayWidth * 0.8, img.displayWidth * 0.14).setDisplaySize(img.displayWidth * 0.8, img.displayWidth * 0.14);
      const tint = RENOVATION.find((x) => x.id === id)!.options[d.renovation.choices[id] ?? 0].tint;
      if (tint !== 0xffffff) img.setTint(tint);
      img.setDepth(10 + spot.y * 10); // front row draws over the back row
      this.props[id] = img;
    });
  }

  /** customers stroll in and wait with an order bubble; tapping one starts a quick timed order for them */
  private customers(art: Phaser.GameObjects.Image) {
    const ids = CUSTOMER_IDS.filter((k) => this.textures.exists(`cust_${k}`));
    if (!ids.length) return;
    const pool = COUNTRY_INGREDIENTS[this.country] ?? COUNTRY_INGREDIENTS.italy;
    const at = (fx: number, fy: number) => ({ x: art.x + (fx - 0.5) * art.displayWidth, y: art.y - (1 - fy) * art.displayHeight });
    const spots = [at(0.45, 0.8), at(0.56, 0.81)]; // front centre, between the decorations
    const taken: boolean[] = [false, false];
    let n = 0;
    const spawn = () => {
      const si = taken.findIndex((x) => !x);
      if (si < 0) return;
      taken[si] = true;
      const k = ids[(n++ + Math.floor(Date.now() / 60000)) % ids.length], q = spots[si];
      const fromLeft = si === 0;
      const sh = this.add.ellipse(fromLeft ? -120 : this.W + 120, q.y - 4, 120, 22, 0x000000, 0.28).setDepth(17);
      const c = this.add.image(sh.x, q.y, `cust_${k}`).setOrigin(0.5, 1).setDepth(18);
      c.setScale((art.displayHeight * 0.17) / c.height).setFlipX(!fromLeft);
      // walk in with a bobbing step
      const bob = this.tweens.add({ targets: c, y: q.y - 14, duration: 160, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      this.tweens.add({ targets: [c, sh], x: q.x, duration: 1500, ease: 'Sine.out', onComplete: () => {
        bob.stop(); c.setY(q.y);
        this.tweens.add({ targets: c, scaleY: c.scaleY * 1.03, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
        // order bubble with one of this country's dishes' ingredients
        const ing = pool[(n * 7) % pool.length];
        const b = this.add.container(q.x + 60, q.y - c.displayHeight - 30).setDepth(19).setScale(0);
        b.add([nine(this, 0, 0, 'panel_ivory', 120, 110, 40), fit(this.add.image(0, -4, INGREDIENT_TEX[ing]), 70)]);
        this.tweens.add({ targets: b, scale: 1, duration: 300, ease: 'Back.out' });
        this.tweens.add({ targets: b, y: b.y - 10, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
        const serve = () => {
          audio.play('select', 3);
          this.go('Gameplay', { level: customerLevel(this.country, pool, (Date.now() % 90000) + si * 13), event: 'customer' });
        };
        c.setInteractive({ useHandCursor: true }).on('pointerup', serve);
        b.setSize(120, 110).setInteractive({ useHandCursor: true }).on('pointerup', serve);
        if (si === 0 && !this.registry.get('custHint')) { this.registry.set('custHint', true); this.toast(t('customer_hint'), '#FFE680'); }
      } });
    };
    this.time.delayedCall(900, spawn);
    this.time.delayedCall(5200, spawn);
  }

  static taskIcon(id: string) {
    if (id === 'sign') return 'sign_red';
    if (id.startsWith('in_')) return `int_${id.slice(3)}`;
    const task = RENOVATION.find((x) => x.id === id);
    if (task?.country) return `cprop_${task.country}_${task.layer}`;
    if ((PROP_TASKS as readonly string[]).includes(id)) return `prop_${id}_0`;
    return 'nav_restaurant';
  }

  /** where each prop stands in front of the storefront: (x, feet y) as fractions of the art, size by height or width */
  private static PROP_SPOT: Record<string, Spot | Spot[]> = {
    oven: { x: 0.2, y: 0.67, h: 0.19 },
    fountain: { x: 0.3, y: 0.79, h: 0.17 },
    tables: { x: 0.45, y: 0.74, h: 0.16 },
    counter: { x: 0.62, y: 0.68, h: 0.13 },
    garden: { x: 0.77, y: 0.66, h: 0.33 },
    plants: { x: 0.8, y: 0.79, h: 0.17 },
    kitchen: { x: 0.66, y: 0.8, h: 0.11 },
    // options differ in shape, so each has its own spot
    lights: [{ x: 0.62, y: 0.36, w: 0.62, origin: 0.5 }, { x: 0.47, y: 0.46, h: 0.1 }, { x: 0.53, y: 0.66, h: 0.3 }],
    grand: [{ x: 0.5, y: 0.1, w: 0.95, origin: 0.5 }, { x: 0.12, y: 0.5, h: 0.2 }, { x: 0.6, y: 0.14, w: 0.6, origin: 0.5 }],
  };

  /** dining room props: (x, feet y) as fractions of the interior art; options recolour the prop */
  private static INT_SPOT: Record<string, Spot> = {
    // the closer to the camera (larger y), the bigger; the doorway in the middle stays free
    painting: { x: 0.5, y: 0.275, h: 0.095 }, // over the kitchen door
    chandelier: { x: 0.33, y: 0.1, w: 0.2, origin: 0 }, // a pair, left and right of the painting
    piano: { x: 0.275, y: 0.575, h: 0.15 },
    jukebox: { x: 0.735, y: 0.575, h: 0.165 },
    aquarium: { x: 0.24, y: 0.7, h: 0.165 },
    cakes: { x: 0.735, y: 0.705, h: 0.165 },
    dining: { x: 0.33, y: 0.845, h: 0.185 },
    bar: { x: 0.68, y: 0.85, h: 0.2 },
  };
  private drawInterior(art: Phaser.GameObjects.Image) {
    const at = (fx: number, fy: number) => ({ x: art.x + (fx - 0.5) * art.displayWidth, y: art.y - (1 - fy) * art.displayHeight });
    const d = save().data;
    for (const k of Object.keys(RestaurantScene.INT_SPOT)) { // back to front
      const id = `in_${k}`;
      if (!d.renovation.done.includes(id) || !this.textures.exists(`int_${k}`)) continue;
      const spot = RestaurantScene.INT_SPOT[k], q = at(spot.x, spot.y);
      const img = this.add.image(q.x, q.y, `int_${k}`).setOrigin(0.5, spot.origin ?? 1);
      img.setScale(spot.w ? (art.displayWidth * spot.w) / img.width : (art.displayHeight * spot.h!) / img.height);
      const tint = RENOVATION.find((x) => x.id === id)!.options[d.renovation.choices[id] ?? 0].tint;
      if (tint !== 0xffffff) img.setTint(tint);
      this.props[id] = img;
      if (spot.y > 0.5) this.children.moveBelow(this.add.ellipse(q.x, q.y - 6, img.displayWidth * 0.92, img.displayHeight * 0.13, 0x3a1600, 0.35) as never, img as never);
      const pair = k === 'chandelier' ? [img, this.add.image(at(1 - spot.x, 0).x, q.y, `int_${k}`).setOrigin(0.5, 0).setScale(img.scaleX).setTint(tint)] : [];
      if (k === 'chandelier') this.tweens.add({ targets: pair, angle: { from: -1.2, to: 1.2 }, duration: 2200, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      if (k === 'aquarium' || k === 'jukebox') this.tweens.add({ targets: img, alpha: 0.88, duration: 1100, yoyo: true, repeat: -1 });
    }
  }

  /** renovation layers placed relative to the restaurant art (fractions of the image) */
  private drawLayers(art: Phaser.GameObjects.Image) {
    const at = (fx: number, fy: number) => ({ x: art.x + (fx - 0.5) * art.displayWidth, y: art.y - (1 - fy) * art.displayHeight });
    const d = save().data;
    const has = (id: string) => d.renovation.done.includes(id);
    const choice = (id: string) => d.renovation.choices[id] ?? 0;
    for (const id of REPAIRS) {
      if (!has(id)) continue;
      const r = REST[id], q = at(r.x, r.y);
      const lay = (key: string) => this.add.image(q.x, q.y, key).setOrigin(0).setDisplaySize(r.w * art.displayWidth, r.h * art.displayHeight);
      this.props[id] = lay(`rl_${id}_${choice(id)}`);
      if ((id === 'clean' || id === 'awning') && has('walls')) lay(`rl_${id}wall_${choice('walls')}`); // the wall behind it, in the chosen colour
    }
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
        const tex = o.texture ?? ((PROP_TASKS as readonly string[]).includes(task.id) ? `prop_${task.id}_${i}` : REPAIRS.includes(task.id as typeof REPAIRS[number]) ? `rl_${task.id}_${i}` : task.room ? `int_${task.layer}` : task.country ? `cprop_${task.country}_${task.layer}` : null);
        if (tex && this.textures.exists(tex)) { const im = this.add.image(0, -30, tex); im.setScale(220 / Math.max(im.width, im.height)); if ((task.room || task.country) && o.tint !== 0xffffff) im.setTint(o.tint); card.add(im); }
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
        this.time.delayedCall(350, () => this.scene.restart({ celebrate: taskId, country: this.country }));
      }, { primary: true }));
    });
  }

  /** a delivery crate drops onto the spot, rattles while it is being unpacked, bursts open and the new piece springs up */
  private buildFx(prop: Phaser.GameObjects.Image) {
    const y = prop.y, sx = prop.scaleX, sy = prop.scaleY, ox = prop.originY;
    const cy = ox === 1 ? y : y + prop.displayHeight * (1 - ox); // feet line
    prop.setVisible(false);
    const crate = this.add.image(prop.x, cy - 900, 'obs_box').setOrigin(0.5, 1).setDepth(prop.depth + 1);
    crate.setScale(Math.min(prop.displayWidth, prop.displayHeight, 260) / crate.width);
    const cs = crate.scaleX;
    const sh = this.add.ellipse(prop.x, cy, crate.displayWidth, 26, 0x000000, 0).setDepth(prop.depth);
    this.tweens.add({ targets: sh, fillAlpha: 0.3, duration: 500 });
    this.tweens.add({ targets: crate, y: cy, duration: 520, ease: 'Quad.in', onComplete: () => {
      audio.play('box');
      this.cameras.main.shake(save().data.settings.reducedFx ? 0 : 120, 0.005);
      this.burst(prop.x, cy, 0xd9b07a, 22, 200);
      this.tweens.add({ targets: crate, scaleY: cs * 0.75, scaleX: cs * 1.2, duration: 90, yoyo: true, onComplete: () => {
        this.tweens.add({ targets: crate, angle: { from: -6, to: 6 }, duration: 70, yoyo: true, repeat: 5, onRepeat: () => audio.play('land'), onComplete: () => {
          // burst: planks fly, sparkle flash, the piece stretches up out of the dust
          audio.play('pop');
          for (let i = 0; i < 6; i++) {
            const pl = this.add.image(prop.x, cy - crate.displayHeight / 2, 'obs_box').setScale(cs * 0.3).setDepth(prop.depth + 2).setTint(0xd9b07a);
            this.tweens.add({ targets: pl, x: pl.x + (Math.random() - 0.5) * 420, y: pl.y + 120 + Math.random() * 80, angle: Math.random() * 540, alpha: 0, duration: 700, ease: 'Quad.out', onComplete: () => pl.destroy() });
          }
          crate.destroy();
          const flash = this.add.image(prop.x, cy - prop.displayHeight / 2, 'glow').setTint(0xfff2a4).setBlendMode(Phaser.BlendModes.ADD).setDepth(prop.depth + 2).setScale(0.3);
          this.tweens.add({ targets: flash, scale: 3.4, alpha: 0, duration: 520, onComplete: () => flash.destroy() });
          prop.setVisible(true).setScale(sx * 0.6, sy * 0.2);
          this.tweens.add({ targets: prop, scaleX: sx, scaleY: sy, duration: 520, ease: 'Elastic.out', easeParams: [1.1, 0.5] });
          this.burst(prop.x, cy - prop.displayHeight * 0.5, 0xfff2a4, 18, 220);
          this.time.delayedCall(250, () => audio.play('chest'));
          this.tweens.add({ targets: sh, alpha: 0, duration: 400, onComplete: () => sh.destroy() });
        } });
      } });
    } });
  }

  /** 32 renovation complete: the new object is delivered and unpacked in place */
  private celebrate(taskId: string) {
    const prop = this.props[taskId], repair = REPAIRS.includes(taskId as typeof REPAIRS[number]);
    if (repair && prop) { // the old wall/door/window is painted over: the new one fades in under a shower of sparkles
      prop.setAlpha(0);
      this.tweens.add({ targets: prop, alpha: 1, duration: 900, delay: 150 });
      for (let i = 0; i < 6; i++) this.time.delayedCall(i * 140, () => { audio.play('land'); this.burst(prop.x + prop.displayWidth * (0.15 + Math.random() * 0.7), prop.y + prop.displayHeight * (0.2 + Math.random() * 0.6), 0xfff2a4, 16, 200); });
    } else if (prop) this.buildFx(prop); else audio.play('chest');
    this.time.delayedCall(prop ? (repair ? 1000 : 1700) : 0, () => { // the cheer waits until the piece has been unpacked
      this.confetti(60);
      for (let i = 0; i < 4; i++) this.time.delayedCall(i * 150, () => this.burst(this.W * (0.2 + Math.random() * 0.6), this.H * (0.15 + Math.random() * 0.2), 0xfff2a4, 18, 220));
      const all = save().data.renovation.done.length === RENOVATION.length;
      const b = banner(this, this.W / 2, this.H * 0.47, 760, all ? t('restaurant_done') : t('great'), 84).setDepth(600).setScale(0);
      this.tweens.add({ targets: b, scale: 1, duration: 350, ease: 'Back.out' });
      this.tweens.add({ targets: b, alpha: 0, delay: 1800, duration: 300, onComplete: () => b.destroy() });
    });
    void taskId;
  }
}

// ===================================================================== 24-26 Couriers
export class CouriersScene extends BaseScene {
  constructor() { super('Couriers'); }
  preload() { this.loadLazy([...VEHICLES.map((v) => `veh_${v.id}`), ...COURIERS.map((c) => `${c.id}_stand`), ...courierArt(save().data.couriers.selected)]); }
  create() {
    this.bg('bg_collection');
    this.addHud('menu');
    const d = save().data, bot = this.P(278, 857), bh = this.S(102);
    // two rows of five mascots, country order; everything above is stacked from the buttons up so it fits every screen height
    const slot = (this.W - 40) / 5, cw = slot - 12, ch = cw * 1.32, gridTop = bot.y - bh / 2 - 24 - (ch + 14) * 2;
    const titleY = gridTop - 100, feet = titleY - 100;
    const actorH = Math.min(this.S(250), feet - this.safeTop - 190);
    // the courier stands next to its parked scooter, both on the same street line
    const stand = (key: string, x: number, h: number) => { const i = this.add.image(x, feet, key).setOrigin(0.5, 1); return i.setScale(h / i.height); };
    const me = stand(this.ck('stand'), this.W * 0.36, actorH), veh = `veh_${d.vehicles.selected}`;
    this.tweens.add({ targets: me, scaleY: me.scaleY * 1.025, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    if (this.textures.exists(veh)) stand(veh, this.W * 0.67, actorH * 0.62);
    banner(this, this.W / 2, titleY, this.S(480), t('couriers'), this.S(40));
    COURIERS.forEach((c, i) => {
      const card = this.add.container(20 + slot * ((i % 5) + 0.5), gridTop + ch / 2 + Math.floor(i / 5) * (ch + 14));
      const owned = d.couriers.unlocked.includes(c.id), sel = d.couriers.selected === c.id;
      if (sel) card.add(this.add.image(0, 0, 'tile_glow').setDisplaySize(cw * 1.14, ch * 1.1));
      card.add(nine(this, 0, 0, 'btn_sq_ivory', cw, ch, 40));
      const im = this.add.image(0, -ch * 0.1, `${c.id}_stand`);
      card.add(im.setScale(Math.min((cw * 0.84) / im.width, (ch * 0.68) / im.height)));
      card.add(fit(this.add.image(-cw * 0.28, -ch * 0.36, `flag_${c.country}`), cw * 0.28));
      if (owned) card.add(ink(this, 0, ch * 0.36, c.name, cw * 0.17));
      else card.add([fit(this.add.image(-cw * 0.24, ch * 0.36, 'coin'), cw * 0.24), ink(this, cw * 0.1, ch * 0.36, String(c.price), cw * 0.19)]);
      if (sel) card.add(fit(this.add.image(cw * 0.34, -ch * 0.38, 'check'), cw * 0.3));
      card.setSize(cw, ch);
      pressFx(this, card, () => this.details(c.id));
    });
    const sel = COURIERS.find((c) => c.id === d.couriers.selected)!;
    new Button(this, bot.x - this.S(122), bot.y, this.S(236), bh, sel.name, 'green', () => this.details(sel.id), { size: this.S(40) });
    new Button(this, bot.x + this.S(122), bot.y, this.S(236), bh, t('garage'), 'blue', () => this.garage(), { size: this.S(34) });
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
        if (this.textures.exists(`veh_${v.id}`)) c.add(fit(this.add.image(0, -60, `veh_${v.id}`), 220)); // art, name and button each get their own band
        c.add(ink(this, 0, 62, t(`veh_${v.id}`), 38));
        c.add(new Button(this, 0, 122, 300, 72, sel ? t('selected') : owned ? t('select') : String(v.price), sel ? 'gold' : owned ? 'green' : 'blue', () => {
          if (sel) return;
          if (!save().buyVehicle(v.id)) { this.toast(t('not_enough_coins'), '#FF8A7C'); return; }
          audio.play(owned ? 'select' : 'coin');
          this.scene.restart();
        }, { size: 32, icon: owned ? undefined : 'coin' }));
        box.add(c);
      });
    });
  }
  /** 25 courier details: select an owned mascot or buy it with coins */
  private details(id: string) {
    const c = COURIERS.find((x) => x.id === id)!, d = save().data;
    const owned = d.couriers.unlocked.includes(id), sel = d.couriers.selected === id;
    this.popup(900, 1150, c.name, (box, close) => {
      const art = this.add.image(0, -170, `${id}_stand`);
      box.add(art.setScale(Math.min(760 / art.width, 520 / art.height)));
      box.add(fit(this.add.image(-300, -350, `flag_${c.country}`), 150));
      box.add(ink(this, 0, 170, t(`ability_${id}`), 42, '#0A2A66').setWordWrapWidth(760));
      box.add(ink(this, 0, 260, t('courier_equal'), 30, '#3A8A2A'));
      box.add(new Button(this, 0, 400, 500, 150, sel ? t('selected') : owned ? t('select') : String(c.price), sel ? 'gold' : owned ? 'green' : 'blue', () => {
        if (sel) { close(); return; }
        if (!save().buyCourier(id)) { this.toast(t('not_enough_coins'), '#FF8A7C'); return; }
        audio.play(owned ? 'select' : 'chest');
        close(); this.scene.restart();
      }, { icon: owned ? undefined : 'coin' }));
    });
  }
}

// ===================================================================== 23 Booster shop
export class ShopScene extends BaseScene {
  constructor() { super('Shop'); }
  preload() { this.loadLazy(PACKS.map((p) => p.icon)); }
  create(data: { back?: string; backData?: object; tab?: 'boosters' | 'packs' } = {}) {
    const tab = data.tab ?? 'boosters';
    this.bg('bg_shop');
    this.actor(this.ck('stand'), 278, 300, 220);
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
    this.backButton(() => this.go(data.back ?? 'Home', data.backData));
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
      if (r.infLives) { const hi = this.add.image(this.S(w / 2 - 22), -this.S(h / 2 - 50), this.textures.exists('heart_inf') ? 'heart_inf' : 'heart'); hi.setScale(this.S(40) / hi.width); c.add([hi, label(this, this.S(w / 2 - 22), -this.S(h / 2 - 76), `${r.infLives}dk`, this.S(14), '#FFFFFF')]); } // timed unlimited-lives gift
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
        save().claimDaily({ infLives: r.infLives });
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
  create(data: { back?: string; backData?: object } = {}) {
    this.bg('bg_settings');
    this.actor(this.ck('happy'), 278, 260, 200);
    this.addHud('menu', () => undefined); // already here
    const d = save().data;
    let p = this.P(278, 290);
    banner(this, p.x, p.y, this.S(470), t('settings'), this.S(44));
    p = this.P(278, 556);
    const panel = this.add.container(p.x, p.y);
    const pw = this.S(500), ph = this.S(392);
    panel.add(nine(this, 0, 0, 'panel_ivory', pw, ph, 60));
    const prof = this.add.container(0, -ph / 2 + this.S(58));
    const pic = this.add.image(-pw / 2 + this.S(85), 0, this.ck('stand')); pic.setScale(this.S(84) / pic.height);
    prof.add([nine(this, this.S(40), 0, 'btn_sq_ivory', pw - this.S(150), this.S(80), 40), pic, ink(this, this.S(40), 0, COURIERS.find((c) => c.id === d.couriers.selected)!.name, this.S(32))]);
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
    new Button(this, p.x, p.y, this.S(480), this.S(102), t('continue'), 'green', () => this.go(data.back ?? 'Home', data.backData), { size: this.S(50) });
  }
}

// ===================================================================== 33-34 World tour + country unlock
export class WorldTourScene extends BaseScene {
  constructor() { super('WorldTour'); }
  preload() { const id = (this.sys.settings.data as { country?: string }).country; this.loadLazy(['bg_world_tour', ...COUNTRIES.filter((c) => c.id === id).map((c) => c.bg)]); }
  create(data: { country?: string } = {}) {
    const d = save().data;
    if (COUNTRIES.some((x) => x.id === data.country)) return this.preview(data.country!);
    this.bg('bg_world_tour');
    this.addHud('menu');
    banner(this, this.W / 2, this.safeTop + 230, this.titleW, t('world_tour'), this.S(42)); // top row, right of the back button
    this.backButton(); // top-left like every other screen
    // all countries alike, in playing order: Italy first (top left), five to a row
    const slot = (this.W - 40) / 5, bw = slot - 12, bh = 220;
    COUNTRIES.forEach((x, i) => {
      const open = d.countries.includes(x.id);
      const b = new Button(this, 20 + slot * ((i % 5) + 0.5), this.H - this.safeBottom - 50 - bh / 2 - (1 - Math.floor(i / 5)) * (bh + 16), bw, bh, t(x.name), open ? 'green' : 'gray', () => this.go('WorldTour', { country: x.id }), { size: 30 });
      b.text.setY(bh * 0.24);
      const flag = fit(this.add.image(0, -bh * 0.16, `flag_${x.id}`), 120);
      b.add(open ? flag : [flag.setAlpha(0.75), fit(this.add.image(bw / 2 - 34, -bh / 2 + 38, 'lock_small'), 48)]);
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
type EventKind = 'rush' | 'race' | 'chef' | 'vip' | 'giant' | MiniKind;
const EVENTS: { id: EventKind; title: string; bg: string; info: string; icon: string; unlock: number; scene?: string }[] = [
  // arcade side games (their own scenes), then the puzzle events
  { id: 'dash', title: 'ev_dash', bg: 'bg_home', info: 'dash_help', icon: 'arc_icon_dash', unlock: 1, scene: 'Dash' },
  { id: 'catch', title: 'ev_catch', bg: 'bg_home', info: 'catch_help', icon: 'arc_icon_catch', unlock: 1, scene: 'Catch' },
  { id: 'stack', title: 'ev_stack', bg: 'bg_home', info: 'stack_help', icon: 'arc_icon_stack', unlock: 1, scene: 'Stack' },
  { id: 'slice', title: 'ev_slice', bg: 'bg_home', info: 'slice_help', icon: 'arc_icon_slice', unlock: 1, scene: 'Slice' },
  { id: 'simon', title: 'ev_simon', bg: 'bg_home', info: 'simon_help', icon: 'arc_icon_simon', unlock: 1, scene: 'Simon' },
  { id: 'wheel', title: 'wheel', bg: 'bg_home', info: 'wheel', icon: 'mini_icon_wheel', unlock: 1, scene: 'Wheel' },
  { id: 'memory', title: 'memory', bg: 'bg_home', info: 'memory', icon: 'mini_icon_memory', unlock: 1, scene: 'Memory' },
  { id: 'rush', title: 'rush_hour', bg: 'bg_rush_hour', info: 'rush_info', icon: 'stopwatch', unlock: 1 },
  { id: 'race', title: 'courier_race', bg: 'bg_courier_race', info: 'race_info', icon: 'eagle_stand', unlock: 1 },
  { id: 'chef', title: 'chef_challenge', bg: 'bg_chef_challenge', info: 'chef_info', icon: 'chest_gold', unlock: 1 },
  { id: 'vip', title: 'vip_order', bg: 'bg_vip_order', info: 'vip_info', icon: 'chest_purple', unlock: 41 },
  { id: 'giant', title: 'giant_order', bg: 'bg_giant_order', info: 'giant_info', icon: 'bear_stand', unlock: 30 },
];

/** the three computer couriers of the race */
const RACERS = ['eagle_stand', 'wolf_stand', 'panda_stand'];

export class EventsScene extends BaseScene {
  constructor() { super('Events'); }
  preload() { this.loadLazy([...RACERS, 'bear_stand', 'arc_icon_dash', 'arc_icon_catch', 'arc_icon_stack', 'arc_icon_slice', 'arc_icon_simon', 'mini_icon_wheel', 'mini_icon_memory', ...EVENTS.filter((e) => e.id === (this.sys.settings.data as { kind?: EventKind }).kind).map((e) => e.bg)]); }
  create(data: { kind?: EventKind } = {}) {
    if (data.kind) return this.detail(data.kind);
    this.bg('bg_home');
    this.add.rectangle(this.W / 2, this.H / 2, this.W, this.H, 0x06204b, 0.78);
    this.addHud('menu');
    banner(this, this.W / 2, this.safeTop + 290, this.titleW, t('events'), 80);
    const d = save().data;
    // rows shrink to fit every event on the screen
    const top = this.safeTop + 400, rh = Math.min(230, (this.H - this.safeBottom - 30 - top) / EVENTS.length);
    EVENTS.forEach((e, i) => {
      const y = top + rh / 2 + i * rh;
      const row = this.add.container(this.W / 2, y);
      row.add(nine(this, 0, 0, 'panel_ivory', this.W - 120, rh - 16, 46));
      const ic = this.add.image(-this.W / 2 + 160, 0, this.textures.exists(e.icon) ? e.icon : e.id === 'dash' ? 'eagle_stand' : e.id === 'catch' ? 'booster_magnet' : e.id === 'slice' ? 'booster_cutter' : e.id === 'stack' ? 'pizza_base' : 'stopwatch'); ic.setScale((rh * 0.66) / Math.max(ic.width, ic.height));
      const locked = d.currentLevel < e.unlock;
      row.add([ic, ink(this, -this.W / 2 + 250, -rh * 0.15, t(e.title), Math.round(rh * 0.21)).setOrigin(0, 0.5), ink(this, -this.W / 2 + 250, rh * 0.17, locked ? t('requires_level', { n: e.unlock }) : this.status(e.id), Math.round(rh * 0.14), '#B75C05').setOrigin(0, 0.5)]);
      if (locked) { ic.setTint(0x777777); row.add(this.add.image(this.W / 2 - 130, 0, 'lock_small').setScale(0.8)); }
      else if (this.ready(e.id)) row.add(dot(this, this.W / 2 - 110, -rh * 0.25));
      row.setSize(this.W - 120, rh - 16);
      pressFx(this, row, () => (locked ? this.toast(t('locked')) : e.scene ? this.go(e.scene) : this.go('Events', { kind: e.id })));
    });
    this.backButton();
  }
  private status(id: EventKind) {
    const e = save().data.events;
    if ((MINI_KINDS as readonly string[]).includes(id)) { const k = id as MiniKind, m = save().miniToday(); const left = MINI_FREE[k] + m[`${k}Bonus`] - m[k]; return left > 0 ? t('plays_left', { n: left }) : t('come_back_tomorrow'); }
    if (id === 'rush') return t('best', { n: e.rushBest });
    if (id === 'race') return `${Math.min(e.race, ECONOMY.raceFinish)}/${ECONOMY.raceFinish}`;
    if (id === 'chef') return `${e.chef}/${ECONOMY.chefSteps}`;
    if (id === 'vip') return e.vipDone ? t('done') : t('vip_info');
    return e.giantDone ? t('done') : t('pizza_n', { n: 10 });
  }
  private ready(id: EventKind) {
    const e = save().data.events;
    if ((MINI_KINDS as readonly string[]).includes(id)) return save().miniToday()[id as MiniKind] === 0; // a free play is waiting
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
      const racers = [{ n: t('you'), v: e.race, pic: this.ck('stand') }, ...e.raceAi.map((v, i) => ({ n: `${t('cpu')} ${i + 1}`, v, pic: RACERS[i] }))];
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
    const pic = this.add.image(-this.W / 2 + 190, 0, `${sel.id}_stand`); pic.setScale(250 / pic.height);
    stats.add(pic);
    const rows: [string, number][] = [['stat_levels', d.stats.levelsWon], ['stat_pizzas', d.stats.pizzas], ['stat_chain', d.stats.longestChain], ['stat_customers', d.stats.customers]];
    rows.forEach(([k, v], i) => {
      stats.add(ink(this, -60, -110 + i * 72, t(k), 34).setOrigin(0, 0.5));
      stats.add(ink(this, this.W / 2 - 110, -110 + i * 72, String(v), 40, '#B75C05'));
    });
    banner(this, this.W / 2, top + 430, this.W - 260, t('achievements'), 60).setScale(0.85);
    // endless tracks: each row shows the current tier's goal; claiming moves it to the next, higher goal
    const rh = Math.min(140, (this.H - this.safeBottom - 40 - (top + 520)) / ACH_TRACKS.length);
    ACH_TRACKS.forEach((tr, i) => {
      const y = top + 520 + rh / 2 + i * rh;
      const tier = d.achTier[tr.id] ?? 0, done = achDone(tr, tier), goal = achGoal(tr, done ? tier - 1 : tier);
      const v = Math.min(save().statValue(tr.stat), goal);
      const row = this.add.container(this.W / 2, y);
      row.add(nine(this, 0, 0, 'btn_sq_ivory', this.W - 110, rh - 10, 40));
      const medal = ['medal_bronze', 'medal_silver', 'medal_gold'][Math.min(2, Math.floor(tier / 3))];
      if (this.textures.exists(medal)) row.add(fit(this.add.image(-this.W / 2 + 110, 0, medal), rh * 0.78));
      row.add(label(this, -this.W / 2 + 110, rh * 0.28, String(tier + (done ? 0 : 1)), rh * 0.2, '#FFFFFF', { font: NUMFONT, stroke: '#0A2A66' }));
      row.add(ink(this, -this.W / 2 + 185, -rh * 0.2, t(tr.id), Math.round(rh * 0.27)).setOrigin(0, 0.5));
      const bw = 400;
      row.add(progressBar(this, -this.W / 2 + 185 + bw / 2, rh * 0.2, bw, rh * 0.34, v / goal, `${v}/${goal}`).container);
      if (done) row.add(this.add.image(this.W / 2 - 150, 0, 'check').setScale(0.7));
      else {
        const rw = achReward(tier);
        row.add(new Button(this, this.W / 2 - 165, 0, 230, rh * 0.68, `+${rw.coins}`, v >= goal ? 'green' : 'gray', () => {
          const got = save().claimTrack(tr.id);
          if (!got) { this.toast(t('locked'), '#FF8A7C'); return; }
          audio.play('chest'); this.flyCoins(this.W - 170, y, 6);
          if (got.gems) this.toast(`+${got.gems} 💎`, '#9AE7FF');
          this.time.delayedCall(700, () => this.scene.restart());
        }, { size: Math.round(rh * 0.24), icon: 'coin' }));
      }
    });
    this.backButton();
  }
}
