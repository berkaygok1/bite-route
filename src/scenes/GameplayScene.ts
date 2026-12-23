import Phaser from 'phaser';
import { ECONOMY } from '../config/economyConfig';
import { Board } from '../core/Board';
import { ConnectionManager } from '../core/ConnectionManager';
import { LevelRunner, MoveResult } from '../core/LevelRunner';
import { SeededRandom } from '../core/seededRandom';
import { BoosterId, IngredientId, LevelData, Piece, Pos, Recipe } from '../core/types';
import { COUNTRY_ART, INGREDIENT_TEX } from '../data/gameData';
import { freshBoard, getLevel } from '../data/levels';
import { audio, haptic } from '../systems/AudioManager';
import { t } from '../systems/Localization';
import { levelPoints } from '../systems/League';
import { save } from '../systems/SaveManager';
import { banner, Button, fit, ink, label, nine, NUMFONT, pressFx } from '../ui/components';
import { ridingCourier } from '../ui/ride';
import { touchBoost } from '../utils/responsiveLayout';
import { BaseScene } from './BaseScene';

const HDR_W = 557, HDR_Y0 = 58;
const PIZZA_W = 470; // dish art is laid out at this width, then scaled by DISH_S on the counter
const GHOST_AFTER = 7000; // ms without a touch before a possible link is shown
const DISH_S = 0.53; // three dishes side by side

interface Dish { c: Phaser.GameObjects.Container; tk: Phaser.GameObjects.Container; order: Recipe; got: Recipe; count: number; total: number; layers: { kind: string; img: Phaser.GameObjects.Image }[]; bunTop?: Phaser.GameObjects.Image }
type Snapshot = { index: number; needs: (Recipe | null)[]; frozen: number };
/** burger layer heights (px at full size) */
const STACK_THICKNESS: Record<string, number> = { patty: 62, bun: 30, lettuce: 30, cheddar: 22, onion: 30, pickle: 28 };
/** a burger is always built bottom bun -> patty -> cheese -> pickle -> onion -> lettuce -> top bun, whatever order they were matched in */
const STACK_ORDER = ['patty', 'cheddar', 'pickle', 'onion', 'lettuce'];
const STACK_W: Record<string, number> = { patty: 0.76, cheddar: 0.74, lettuce: 0.82, onion: 0.7, pickle: 0.68, bun: 0.84 };
const MAX_PER_LAYER = 2; // more of the same only adds to the order slip, not to the burger height
/** flat dishes: bases go under everything, garnish on top (rank 0 / 1 / 2) */
const RANK: Record<string, number> = { cheese: 0, rice: 0, tortilla: 0, crepe: 0, lavash: 0, noodles: 0, naan: 0, basil: 2, parsley: 2, cream: 2, springonion: 2, curry_leaf: 2, chili: 2 }; // pizza on the counter, sized to stay clear of the order ticket // header art = reference panel s01_p1 rows 58..344

export interface GameplayData { levelId?: number; level?: LevelData; preBoosters?: BoosterId[]; event?: string }

/** Screens 08-16: tutorial / 4x4 / 5x5 / combo / obstacle gameplay, order completion and courier handoff. */
export class GameplayScene extends BaseScene {
  run!: LevelRunner;
  level!: LevelData;
  data0!: GameplayData;
  conn!: ConnectionManager;
  // layout
  k = 1; hy = 0; pitch = 200; bx = 0; by = 0; size = 4;
  // view state
  sprites = new Map<number, Phaser.GameObjects.Container>();
  obsLayer!: Phaser.GameObjects.Container;
  pieceLayer!: Phaser.GameObjects.Container;
  fxLayer!: Phaser.GameObjects.Container;
  line!: Phaser.GameObjects.Graphics;
  glows: Phaser.GameObjects.Image[] = [];
  dishes: (Dish | null)[] = []; // one per counter slot (OrderManager.slots)
  frozenBadge?: Phaser.GameObjects.Container;
  ticketY = 0;
  movesText!: Phaser.GameObjects.Text;
  movesCaption!: Phaser.GameObjects.Text;
  ordersText!: Phaser.GameObjects.Text;
  pikoHappy!: Phaser.GameObjects.Image;
  pikoIdle!: Phaser.GameObjects.Image;
  pz = { x: 0, y: 0 }; badge = { x: 0, y: 0 }; ordersPos = { x: 0, y: 0 };
  art = COUNTRY_ART('italy');
  ovenGlow!: Phaser.GameObjects.Image;
  boosterBtns: Partial<Record<BoosterId, { c: Phaser.GameObjects.Container; badge: Phaser.GameObjects.Text }>> = {};
  targeting: BoosterId | null = null;
  hint?: Phaser.GameObjects.Container;
  busy = false;
  paused = false;
  pointerPos?: { x: number; y: number };
  tutorialHand?: Phaser.GameObjects.Image;
  completedShown = 0;
  moveSeq = 0; // latest move id (an older move's timer must not unlock a newer one)
  animating = 0; // moves whose animations are still running
  extraBought = 0; // extra-move packs bought in this attempt (each costs double)
  adUsed = false; // the rewarded-ad continue is offered once per attempt

  constructor() { super('Gameplay'); }

  /** this level's country art (ingredients, dish, package, counter) is fetched only when it is played */
  preload() {
    const d = this.sys.settings.data as GameplayData;
    const lv = d?.level ?? getLevel(d?.levelId ?? save().data.currentLevel);
    const art = COUNTRY_ART(lv.country);
    this.loadLazy([...lv.ingredients.flatMap((i) => [INGREDIENT_TEX[i], `top_${i}`, `lay_${lv.country}_${i}`]), `lay_${lv.country}_bun_top`, `veh_${save().data.vehicles.selected}`, 'veh_classic', art.dish, `${art.dish}_base`, art.pack, art.header]);
  }

  /** cross-fade between Piko poses: the idle pose hides while the happy pose shows */
  update(_t: number, dt: number) {
    if (this.pikoIdle) this.pikoIdle.setAlpha(1 - this.pikoHappy.alpha);
    // stuck for a while: a ghost shows one possible link, again every few seconds until the player touches the board
    const free = this.run?.state === 'playing' && !this.busy && !this.animating && !this.paused && !this.targeting && !this.conn.path.length && !this.tutorialHand;
    this.idle = free ? this.idle + dt : 0;
    if (this.idle < GHOST_AFTER) return;
    this.idle = GHOST_AFTER - 5000;
    this.ghostHint();
  }
  private idle = 0;
  private ghost: Phaser.GameObjects.GameObject[] = [];
  private clearGhost() { this.tweens.killTweensOf(this.ghost); this.ghost.forEach((o) => o.destroy()); this.ghost = []; }
  /** see-through copies of the pieces glide along one possible chain (of an ingredient the orders need, when there is one) */
  private ghostHint() {
    const need = new Set<string>(this.run.orders.neededTypes());
    const path = this.run.board.findMove(3, (k) => (need.has(k) ? 10 : 0))?.slice(0, 4);
    if (!path) return;
    this.clearGhost();
    const pts = path.map((p) => this.cellXY(p));
    const line = this.add.graphics().setDepth(5).setAlpha(0);
    line.lineStyle(26, 0xffffff, 0.75).beginPath().moveTo(pts[0].x, pts[0].y);
    for (const q of pts.slice(1)) line.lineTo(q.x, q.y);
    line.strokePath();
    this.ghost.push(line, ...pts.map((q) => this.add.image(q.x, q.y, 'tile_glow').setDisplaySize(this.pitch * 1.05, this.pitch * 1.05).setDepth(5).setAlpha(0)));
    this.tweens.add({ targets: line, alpha: 0.8, duration: 350, delay: 200, hold: 1700, yoyo: true });
    this.ghost.slice(1).forEach((o, i) => this.tweens.add({ targets: o, alpha: 1, duration: 260, delay: i * 180, hold: 2100 - i * 180, yoyo: true }));
    const img = this.sprites.get(this.run.board.at(path[0]).piece!.id)!.getData('img') as Phaser.GameObjects.Image;
    const g = this.add.image(pts[0].x, pts[0].y, img.texture.key).setScale(img.scaleX * 1.1).setDepth(6).setAlpha(0);
    this.ghost.push(g);
    this.tweens.chain({ targets: g, tweens: [{ alpha: 0.75, duration: 250 }, ...pts.slice(1).map((q) => ({ x: q.x, y: q.y, duration: 420, ease: 'Sine.inOut' })), { alpha: 0, duration: 300, delay: 250 }], onComplete: () => this.clearGhost() });
  }

  create(data: GameplayData) {
    this.data0 = data;
    this.level = freshBoard(data.level ?? getLevel(data.levelId ?? save().data.currentLevel), save().data.tutorials);
    this.art = COUNTRY_ART(this.level.country); // header, dish and package of this country's food
    this.run = new LevelRunner(this.level);
    this.conn = new ConnectionManager(this.run.board);
    this.size = this.level.size;
    this.sprites.clear(); this.glows = []; this.busy = false; this.moveSeq = 0; this.animating = 0; this.paused = false; this.targeting = null;
    // the scene object is reused: a leftover button of the last level (mixer, when this level has an oven) crashed the start and left an empty board
    this.boosterBtns = {}; this.ghost = []; this.idle = 0; this.selKey = ''; this.hint = undefined; this.tutorialHand = undefined; this.pointerPos = undefined;
    this.dishes = []; this.frozenBadge = undefined; this.completedShown = 0; this.extraBought = 0; this.adUsed = false;
    this.applyPreBoosters(data.preBoosters ?? []);

    const back = this.add.graphics(); // plain deep navy (the checkered art looked busy behind the board)
    back.fillGradientStyle(0x0b3a8f, 0x0b3a8f, 0x041c52, 0x041c52, 1);
    back.fillRect(0, 0, this.W, this.H);
    this.drawHeader();
    this.drawBoard();
    this.drawBoosters();
    this.addHud('game', () => this.pauseMenu());
    this.updateHudLeft();
    this.syncBoard(false);
    this.introDrop();
    this.run.orders.slots.forEach((_, s) => this.makeDish(s, false));
    this.renderFrozen();
    this.input.on('pointerdown', this.onDown, this);
    this.input.on('pointermove', this.onMove, this);
    this.input.on('pointerup', this.onUp, this);
    this.input.on('pointerupoutside', this.onUp, this);
    this.events.once('shutdown', () => { this.input.off('pointerdown', this.onDown, this); this.input.off('pointermove', this.onMove, this); this.input.off('pointerup', this.onUp, this); this.input.off('pointerupoutside', this.onUp, this); });
    if (this.level.timer) this.time.addEvent({ delay: 250, loop: true, callback: this.tickTimer, callbackScope: this });
    this.time.delayedCall(350, () => this.startTutorial());
  }

  // ---------------------------------------------------------------- layout
  private hx(px: number) { return px * this.k; }
  private hyp(py: number) { return this.hy + (py - HDR_Y0) * this.k; }

  private drawHeader() {
    this.k = this.W / HDR_W;
    this.hy = this.safeTop + 110;
    const head = this.add.image(0, this.hy, this.art.header).setOrigin(0, 0);
    head.setScale(this.W / head.width);
    // counter front edge (continues the wooden counter below the art)
    const counterBottom = this.hy + head.displayHeight;
    const g = this.add.graphics();
    g.fillGradientStyle(0xa0652e, 0xa0652e, 0x6b3d17, 0x6b3d17, 1); g.fillRect(0, counterBottom - 4, this.W, 34);
    g.fillStyle(0x3a1f0a, 0.6); g.fillRect(0, counterBottom + 30, this.W, 8);

    // the courier stands on the floor IN FRONT of the counter, full body, like a waiter waiting for the order
    const feet = counterBottom + 30;
    this.add.ellipse(this.hx(70), feet - 4, 170, 30, 0x000000, 0.3);
    const pose = (key: string) => {
      const img = this.add.image(this.hx(70), feet, key).setOrigin(0.5, 1);
      img.setScale((head.displayHeight * 0.6) / img.height);
      return img;
    };
    this.pikoIdle = pose(this.ck('stand'));
    this.pikoHappy = pose(this.ck('happy')).setAlpha(0);
    this.tweens.add({ targets: this.pikoIdle, scaleY: this.pikoIdle.scaleY * 1.025, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    const hh = head.displayHeight;
    this.pz = { x: this.W * 0.52, y: this.hy + hh * 0.8 };
    this.ticketY = this.hy + hh + 28; // order slips hang on the counter front, under their dish
    this.badge = { x: this.W * 0.885, y: this.hy + hh * 0.27 };
    this.ordersPos = { x: this.W * 0.885, y: this.hy + hh * 0.27 + 128 };
    this.ovenGlow = this.add.image(this.pz.x, this.pz.y, 'glow').setTint(0xff9a2a).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setScale(3, 1.4);
    // moves badge
    const mb = this.add.container(this.badge.x, this.badge.y);
    mb.add(nine(this, 0, 0, 'panel_ivory', 196, 164, 56));
    this.movesText = ink(this, 0, -22, '', 78, '#0A2A66').setFontFamily(NUMFONT);
    this.movesCaption = ink(this, 0, 46, t('moves'), 34, '#0A2A66');
    mb.add([this.movesText, this.movesCaption]);
    const op = this.add.container(this.ordersPos.x, this.ordersPos.y);
    op.add(nine(this, 0, 0, 'hud_pill', 186, 70, 38));
    const box = fit(this.add.image(-60, -2, this.art.pack), 64);
    this.ordersText = label(this, 22, 0, '', 40, '#FFFFFF', { font: NUMFONT });
    op.add([box, this.ordersText]);
    this.updateMoves();
  }

  private drawBoard() {
    const top = this.hyp(344) + 50;
    const boosterTop = this.H - this.safeBottom - 220;
    const avail = Math.min(boosterTop - top - 20, this.W - 70);
    this.pitch = Math.floor(Math.min(this.size === 4 ? 236 : this.size === 5 ? 190 : 160, (avail - 70) / this.size));
    const bw = this.pitch * this.size;
    this.bx = this.W / 2 - bw / 2;
    this.by = top + (boosterTop - top - bw) / 2;
    const shaped = !!this.level.shape;
    if (!shaped) nine(this, this.W / 2, this.by + bw / 2, 'panel_board', bw + 64, bw + 64, 70);
    else {
      // shaped board: a golden frame that follows the outline (each cell's backing overlaps its neighbours)
      const fr = this.add.graphics(), P = this.pitch;
      for (const [pad, col] of [[26, 0xb97a12], [18, 0xffd34d], [8, 0x0b2f7a]] as const) {
        fr.fillStyle(col, 1);
        for (let r = 0; r < this.size; r++) for (let c = 0; c < this.size; c++) {
          if (this.run.board.isVoid({ r, c })) continue;
          const { x, y } = this.cellXY({ r, c });
          fr.fillRoundedRect(x - P / 2 - pad, y - P / 2 - pad, P + pad * 2, P + pad * 2, 22);
        }
      }
    }
    for (let r = 0; r < this.size; r++) for (let c = 0; c < this.size; c++) {
      if (this.run.board.isVoid({ r, c })) continue;
      const { x, y } = this.cellXY({ r, c });
      this.add.image(x, y, 'tile').setDisplaySize(this.pitch - 8, this.pitch - 8);
    }
    for (const r of this.level.conveyorRows ?? []) {
      const { y } = this.cellXY({ r, c: 0 });
      const a = this.add.image(this.bx - 22, y, 'arrow').setScale(0.6);
      this.tweens.add({ targets: a, x: a.x + 10, duration: 500, yoyo: true, repeat: -1 });
    }
    this.obsLayer = this.add.container(0, 0);
    this.pieceLayer = this.add.container(0, 0);
    this.line = this.add.graphics();
    this.fxLayer = this.add.container(0, 0);
    // obstacles that sit above pieces live in a second layer
    this.obsTop = this.add.container(0, 0);
    this.pieceLayer.setDepth(2); this.obsLayer.setDepth(1); this.line.setDepth(3); this.obsTop.setDepth(4); this.fxLayer.setDepth(5);
  }
  obsTop!: Phaser.GameObjects.Container;

  private drawBoosters() {
    const ids = this.level.boosters.length ? this.level.boosters : (['cutter', 'oven', 'magnet'] as BoosterId[]);
    const y = this.H - this.safeBottom - 110, w = (this.W - 120) / 3;
    ids.slice(0, 3).forEach((id, i) => {
      const x = 60 + w / 2 + i * (w + 0) ;
      const c = this.add.container(x, y).setDepth(10);
      const bg = nine(this, 0, 0, 'btn_sq_green', w - 24, 172, 50);
      const icon = this.add.image(0, -8, `booster_${id}`);
      icon.setScale(130 / Math.max(icon.width, icon.height));
      const badgeBg = this.add.circle(w / 2 - 44, 52, 34, 0x13c832).setStrokeStyle(6, 0xffffff);
      const badge = label(this, w / 2 - 44, 50, '', 40, '#FFFFFF', { stroke: '#0C3A12', font: NUMFONT });
      c.add([bg, icon, badgeBg, badge]);
      c.setSize(w - 24, 172);
      if (!this.level.boosters.length) c.setAlpha(0.5);
      pressFx(this, c, () => this.onBooster(id));
      this.boosterBtns[id] = { c, badge };
    });
    this.refreshBoosters();
  }

  private refreshBoosters() {
    for (const [id, b] of Object.entries(this.boosterBtns) as [BoosterId, { c: Phaser.GameObjects.Container; badge: Phaser.GameObjects.Text }][]) {
      const n = save().data.boosters[id];
      b.badge.setText(n > 0 ? String(n) : '+');
    }
  }

  cellXY(p: Pos) { return { x: this.bx + (p.c + 0.5) * this.pitch, y: this.by + (p.r + 0.5) * this.pitch }; }
  cellAt(x: number, y: number, strict: boolean): Pos | null {
    const c = Math.floor((x - this.bx) / this.pitch), r = Math.floor((y - this.by) / this.pitch);
    if (r < 0 || c < 0 || r >= this.size || c >= this.size) return null;
    if (strict) {
      const ctr = this.cellXY({ r, c });
      if (Math.hypot(x - ctr.x, y - ctr.y) > this.pitch * 0.44) return null; // forgiving diagonal crossing
    }
    return { r, c };
  }

  // ---------------------------------------------------------------- pieces
  /** scale so a texture's longest side fills 80% of a tile (sources are 256-512px) */
  private pieceScale(key: string) { const src = this.textures.get(key).getSourceImage(); return (this.pitch * 0.8) / Math.max(src.width, src.height); }

  private makePiece(p: Piece): Phaser.GameObjects.Container {
    const c = this.add.container(0, 0);
    if (p.special || p.kind === 'gold') {
      const g = this.add.image(0, 0, 'glow').setTint(p.kind === 'gold' ? 0xffd84a : p.special === 'cheese' ? 0xffe14d : 0xffffff).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.8).setScale(this.pitch / 210);
      c.add(g);
      this.tweens.add({ targets: g, alpha: 0.35, duration: 600, yoyo: true, repeat: -1 });
    }
    const img = this.add.image(0, 0, INGREDIENT_TEX[p.kind]);
    img.setScale(this.pieceScale(img.texture.key) * (p.kind === 'key' ? 0.95 : 1));
    c.add(img);
    if (p.special?.startsWith('cutter')) {
      const b = fit(this.add.image(this.pitch * 0.26, this.pitch * 0.24, 'booster_cutter'), this.pitch * 0.42);
      if (p.special === 'cutter_v') b.setAngle(90);
      c.add(b);
      const arrow = this.add.image(0, 0, 'shine').setAlpha(0.35).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(this.pitch * 0.9, 24).setAngle(p.special === 'cutter_v' ? 90 : 0);
      c.addAt(arrow, 0);
    }
    if (p.special === 'cheese') c.add(this.add.image(this.pitch * 0.26, this.pitch * 0.24, 'ing_salt').setScale(this.pieceScale('ing_salt') * 0.5));
    if (p.kind === 'gold') {
      const s = this.add.image(this.pitch * 0.25, -this.pitch * 0.25, 'star');
      fit(s, this.pitch * 0.3);
      c.add(s);
      this.tweens.add({ targets: s, angle: 360, duration: 3000, repeat: -1 });
    }
    c.setData('img', img);
    this.pieceLayer.add(c);
    return c;
  }

  /** Bring sprites in line with the model; new pieces drop in, specials pop in. */
  syncBoard(animate: boolean, spawned: MoveResult['spawned'] = [], longer = false): number {
    const b = this.run.board;
    const present = new Set<number>();
    const spawnOff = new Map(spawned.map((s) => [s.piece.id, s.spawnOffset]));
    let maxT = 0;
    for (let r = 0; r < this.size; r++) for (let c = 0; c < this.size; c++) {
      const cell = b.cells[r][c];
      const p = cell.piece;
      if (!p) continue;
      present.add(p.id);
      const { x, y } = this.cellXY({ r, c });
      let s = this.sprites.get(p.id);
      const hidden = cell.obstacle?.type === 'box';
      if (!s) {
        s = this.makePiece(p);
        this.sprites.set(p.id, s);
        const off = spawnOff.get(p.id);
        if (animate && off !== undefined) {
          s.setPosition(x, this.by - off * this.pitch + this.pitch * 0.5 - 40).setAlpha(0);
          const d = 220 + (r + off) * 55, delay = c * 25;
          this.tweens.add({ targets: s, alpha: 1, duration: 120, delay });
          const im = s.getData('img') as Phaser.GameObjects.Image, sx = im.scaleX, sy = im.scaleY;
          // falls, lands with a squash and springs back (weight, like a real 3D piece)
          this.tweens.add({ targets: s, y, duration: d * 0.8, delay, ease: 'Quad.in', onComplete: () => {
            audio.play('land');
            this.tweens.add({ targets: im, scaleX: sx * 1.18, scaleY: sy * 0.78, duration: 70, ease: 'Quad.out', onComplete: () =>
              this.tweens.add({ targets: im, scaleX: sx, scaleY: sy, duration: 320, ease: 'Elastic.out', easeParams: [1.2, 0.45] }) });
          } });
          maxT = Math.max(maxT, d + delay);
        } else if (animate) {
          s.setPosition(x, y).setScale(0);
          this.tweens.add({ targets: s, scale: 1, duration: 320, ease: 'Back.out' });
        } else s.setPosition(x, y);
      } else if (s.x !== x || s.y !== y) {
        if (animate) {
          this.tweens.killTweensOf(s); // a fast next move: drop from where the piece is now, no fighting tweens
          s.setAlpha(1);
          const dist = Math.hypot(s.x - x, s.y - y) / this.pitch;
          const d = (longer ? 420 : 160) + dist * 70, delay = c * 20;
          this.tweens.add({ targets: s, x, y, duration: d, delay, ease: longer ? 'Cubic.inOut' : 'Bounce.out' });
          maxT = Math.max(maxT, d + delay);
        } else s.setPosition(x, y);
      }
      s.setVisible(!hidden);
      (s.getData('img') as Phaser.GameObjects.Image).setAlpha(cell.obstacle?.type === 'lock' ? 0.55 : 1);
    }
    for (const [id, s] of this.sprites) if (!present.has(id)) { s.destroy(); this.sprites.delete(id); }
    this.drawObstacles();
    return maxT;
  }

  private drawObstacles() {
    this.obsLayer.removeAll(true); this.obsTop.removeAll(true);
    const b = this.run.board;
    for (let r = 0; r < this.size; r++) for (let c = 0; c < this.size; c++) {
      const o = b.cells[r][c].obstacle;
      if (!o || o.type === 'void') continue;
      const { x, y } = this.cellXY({ r, c });
      const P = this.pitch;
      if (o.type === 'ice') {
        this.obsTop.add(this.add.image(x, y, 'ice').setDisplaySize(P * 0.94, P * 0.94));
        if (o.hp <= 1) this.obsTop.add(this.add.image(x, y, 'ice_crack').setDisplaySize(P * 0.8, P * 0.8));
      } else if (o.type === 'lock') {
        this.obsTop.add(this.add.image(x, y, 'tile_glow').setDisplaySize(P, P).setTint(0xffb020).setAlpha(0.8));
        const l = this.add.image(x, y + 4, 'obs_lock'); l.setScale((P * 0.72) / l.height);
        this.obsTop.add(l);
      } else if (o.type === 'popcorn') {
        // kettle with its fuse: shakes harder and glows red as it gets close to bursting
        const hot = (o.fuse ?? 9) <= 2;
        const cell = this.add.container(x, y); // kettle + its countdown badge, one widget per cell
        const k = this.add.image(0, 0, this.textures.exists('special_popcorn') ? 'special_popcorn' : 'obs_box');
        k.setScale((P * 0.86) / Math.max(k.width, k.height));
        if (hot) { k.setTint(0xffb0a0); this.tweens.add({ targets: k, angle: { from: -7, to: 7 }, duration: 90, yoyo: true, repeat: -1 }); }
        else this.tweens.add({ targets: k, scaleY: k.scaleY * 1.06, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
        const badge = this.add.circle(P * 0.27, -P * 0.27, P * 0.17, hot ? 0xe0241a : 0xff8a00).setStrokeStyle(5, 0xffffff);
        cell.add([k, badge, label(this, P * 0.27, -P * 0.28, String(o.fuse ?? ''), P * 0.16, '#FFFFFF', { font: NUMFONT })]);
        this.obsTop.add(cell);
      } else {
        const tex = o.type === 'box' ? 'obs_box' : o.type === 'sauce' ? 'obs_sauce' : 'obs_burnt';
        const img = this.add.image(x, y, tex);
        img.setScale((P * 0.84) / Math.max(img.width, img.height));
        if (o.type === 'box' && o.hp <= 1) img.setTint(0xd9c3a0);
        this.obsTop.add(img);
      }
    }
  }

  // ---------------------------------------------------------------- input
  private onDown(p: Phaser.Input.Pointer) {
    if (this.busy || this.paused || this.run.state !== 'playing') return;
    this.idle = 0; this.clearGhost();
    const cell = this.cellAt(p.x, p.y, false);
    if (!cell) return;
    if (this.targeting) { this.applyTargetBooster(cell); return; }
    if (this.conn.start(cell)) {
      audio.play('select', 0); haptic(6);
      this.pointerPos = { x: p.x, y: p.y };
      this.renderSelection();
    }
  }

  private onMove(p: Phaser.Input.Pointer) {
    if (!this.conn.path.length || !p.isDown) return;
    this.pointerPos = { x: p.x, y: p.y };
    const cell = this.cellAt(p.x, p.y, true);
    if (cell) {
      const r = this.conn.extend(cell);
      if (r === 'added') { audio.play('select', this.conn.path.length - 1); haptic(6); this.hideTutorialHand(); }
      if (r === 'removed') audio.play('land');
    }
    this.renderSelection();
  }

  private onUp() {
    if (!this.conn.path.length) return;
    const path = [...this.conn.path];
    this.conn.clear();
    this.pointerPos = undefined;
    this.renderSelection();
    if (path.length < 2) return;
    const before = this.snapshotOrder();
    const mistakes0 = this.run.mistakes;
    const res = this.run.release(path);
    if (!res.valid) {
      audio.play('invalid');
      for (const p of path) { const s = this.sprites.get(this.run.board.at(p).piece?.id ?? -1); if (s) this.tweens.add({ targets: s, x: s.x + 8, duration: 50, yoyo: true, repeat: 2 }); }
      // a wrong link costs a move: floating "-1" over the moves card
      this.updateMoves();
      if (this.run.mistakes === mistakes0) { if (this.run.state === 'lost') this.time.delayedCall(400, () => this.onLost()); return; }
      const m = label(this, this.badge.x, this.badge.y + 40, '-1', 64, '#FF4A3A', { stroke: '#FFFFFF' }).setDepth(70);
      this.tweens.add({ targets: m, y: m.y - 90, alpha: 0, duration: 800, ease: 'Quad.out', onComplete: () => m.destroy() });
      this.cameras.main.shake(save().data.settings.reducedFx ? 0 : 90, 0.003);
      if (this.run.state === 'lost') this.time.delayedCall(400, () => this.onLost());
      return;
    }
    if (this.level.tutorial && !save().data.tutorials.includes(this.level.tutorial)) {
      save().data.tutorials.push(this.level.tutorial); save().save();
    }
    void this.playResult(res, before);
  }

  private selKey = '';
  /** the drag line follows the finger every move; glows, piece lifts and sparkles change only when the chain itself changes
   *  (rebuilding them on every pointermove was the main cost while dragging on phones) */
  private renderSelection() {
    const g = this.line;
    g.clear();
    const path = this.conn.path;
    const key = path.map((p) => p.r * 100 + p.c).join(',');
    const changed = key !== this.selKey, grew = path.length > (this.selKey ? this.selKey.split(',').length : 0);
    this.selKey = key;
    if (changed) {
      this.glows.forEach((x) => x.destroy());
      this.glows = [];
    }
    if (!path.length) {
      if (changed) for (const s of this.sprites.values()) if (s.scale > 1.05) this.tweens.add({ targets: s, scale: 1, duration: 100 });
      return;
    }
    const pts = path.map((p) => this.cellXY(p));
    const draw = (w: number, color: number, a: number) => {
      g.lineStyle(w, color, a);
      g.beginPath(); g.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
      if (this.pointerPos) g.lineTo(this.pointerPos.x, this.pointerPos.y);
      g.strokePath();
    };
    draw(44, 0xfff2a4, 0.35);
    draw(24, 0xffc52b, 1);
    draw(8, 0xfffbe0, 1);
    for (const q of pts) g.fillStyle(0xfff2a4, 1).fillCircle(q.x, q.y, 18);
    if (!changed) return;
    const inPath = new Set(path.map((p) => this.run.board.at(p).piece!.id));
    for (const [id, s] of this.sprites) {
      const sel = inPath.has(id);
      if (sel && s.scale < 1.1) this.tweens.add({ targets: s, scale: 1.12, duration: 90, ease: 'Back.out' });
      if (!sel && s.scale > 1.01) this.tweens.add({ targets: s, scale: 1, duration: 90 });
    }
    for (const q of pts) this.glows.push(this.add.image(q.x, q.y, 'tile_glow').setDisplaySize(this.pitch * 1.02, this.pitch * 1.02).setDepth(1.5));
    if (grew) { const last = pts[pts.length - 1]; this.burst(last.x, last.y, 0xffe680, 3, 50); }
  }

  // ---------------------------------------------------------------- move playback
  private snapshotOrder(): Snapshot {
    const om = this.run.orders;
    const needs = om.slots.map((sl, s) => sl && (Object.fromEntries(Object.keys(om.orders[sl.order]).map((k) => [k, om.need(s, k as IngredientId)])) as Recipe));
    return { index: om.index, needs, frozen: om.frozenNeed };
  }

  private async playResult(res: MoveResult, before: Snapshot) {
    this.busy = true;
    const seq = ++this.moveSeq;
    this.animating++;
    this.updateMoves();
    if (res.chain.length >= 4) this.showCombo(res.chain.length);
    // effect visuals
    for (const e of res.effects) this.effectFx(e.kind, e.origin, e.cells);
    for (const h of res.hits) {
      const { x, y } = this.cellXY(h.at);
      audio.play(h.type === 'ice' ? 'ice' : h.type === 'lock' ? 'lock' : h.type === 'box' ? 'box' : 'collect');
      this.burst(x, y, h.type === 'ice' ? 0xbfefff : h.type === 'sauce' ? 0xff4a3a : h.type === 'lock' ? 0xffd84a : 0xd9b07a, 12, 110);
    }
    // collected pieces fly to the leftmost dish that still needs them (same rule as OrderManager.add)
    const needs = before.needs.map((n) => n && { ...n });
    const firstNeed = needs.flatMap((n) => (n ? Object.keys(n).filter((k) => n[k as IngredientId]! > 0) : []))[0] ?? 'cheese';
    let frozen = before.frozen;
    const flights = res.collected.map((cl, i) => {
      const kind = (cl.piece.kind === 'gold' ? (res.chainType && res.chainType !== 'gold' ? res.chainType : firstNeed) : cl.piece.kind) as IngredientId;
      let s = -1;
      if (cl.piece.kind === 'key') s = -1;
      else if (frozen > 0 && kind === this.level.frozenOven?.ingredient) frozen--;
      else { s = needs.findIndex((n) => !!n && (n[kind] ?? 0) > 0); if (s >= 0) needs[s]![kind]!--; }
      return this.flyToPizza(cl.piece, cl.from, i * 35, s, kind);
    });
    if (res.sauceSpread) { const { x, y } = this.cellXY(res.sauceSpread); this.burst(x, y, 0xff3a2a, 16, 90); }
    for (const h of res.hits) if (h.type === 'popcorn' && !res.effects.some((e) => e.kind === 'popcorn' && e.origin.r === h.at.r && e.origin.c === h.at.c)) { const { x, y } = this.cellXY(h.at); this.popcornFx(x, y, 8); } // fuse ran out
    if (res.burned.length) {
      this.toast(t('popcorn_burned'), '#FF8A7C');
      for (const q of res.burned) { const { x, y } = this.cellXY(q); this.burst(x, y, 0x3a2a20, 18, 120); this.burst(x, y, 0xff7a1a, 10, 80); }
    }
    // created special: remove from sprite map so it is (re)created with its look
    if (res.created) this.sprites.get(res.created.piece.id)?.destroy(), this.sprites.delete(res.created.piece.id);
    await this.wait(120);
    const dropT = this.syncBoard(true, res.spawned, res.shuffled || res.conveyor);
    // the board is settling: the player may link again now; flights and plate animations finish on their own
    this.time.delayedCall(Math.max(150, dropT * 0.5), () => { if (this.moveSeq === seq) this.busy = false; });
    if (res.created) {
      const { x, y } = this.cellXY(res.created.at);
      this.burst(x, y, 0xffd84a, 20, 160);
      this.toast(t(res.created.piece.kind === 'gold' ? 'power_gold' : res.created.piece.special === 'cheese' ? 'power_cheese' : 'booster_cutter'), '#FFE680');
    }
    await Promise.all(flights);
    if (res.coins) this.flyCoins(this.W / 2, this.by, Math.min(6, Math.ceil(res.coins / 5)));
    if (res.thawed) this.toast(t('great'), '#FFB04A');
    // finished dishes leave one at a time; the next order takes the empty spot
    this.dishes.forEach((_, s) => { if (!res.finished.includes(s)) this.renderTicket(s); });
    this.renderFrozen();
    for (const s of res.finished) await this.completePizza(s);
    if (res.shuffled) this.toast(t('shuffle'));
    // the level ends (win / lose / rush over) only once every move's animations are done
    if (--this.animating === 0) { if (this.moveSeq === seq) this.busy = false; this.afterMove(); }
  }

  private afterMove() {
    // order finished: hand the boxes to the courier automatically (no extra tap)
    if (this.run.state === 'deliver') this.time.delayedCall(450, () => void this.deliver());
    else if (this.run.state === 'lost') this.onLost();
    else if (this.level.mode === 'rush' && this.run.orders.done) this.endRush();
  }

  /**
   * Ingredients the current pizza asks for fly to the pizza, get sliced mid-air and the slices drop onto it.
   * Everything else is surplus: it flies to the ticket as coins and is not drawn on the pizza.
   */
  private flyToPizza(piece: Piece, from: Pos, delay: number, slotIdx: number, kind: IngredientId): Promise<void> {
    return new Promise((resolve) => {
      const s = this.sprites.get(piece.id);
      this.sprites.delete(piece.id);
      if (!s) return resolve();
      this.pieceLayer.remove(s);
      this.add.existing(s);
      s.setDepth(30);
      const dish = this.dishes[slotIdx] ?? null;
      if (dish) dish.got[kind] = (dish.got[kind] ?? 0) + 1;
      const onPizza = !!dish;
      const slot = dish ? this.dishSlot(dish, dish.count++, kind) : null; // null: the dish is visually full
      const start = this.cellXY(from);
      const end = dish
        ? { x: dish.c.x + (slot?.x ?? 0) * DISH_S, y: dish.c.y + ((slot?.y ?? 0) - 90) * DISH_S }
        : { x: this.W / 2, y: this.ticketY };
      const ctrl = { x: (start.x + end.x) / 2 + (start.x < this.W / 2 ? -160 : 160), y: Math.min(start.y, end.y) - 160 };
      const curve = new Phaser.Curves.QuadraticBezier(new Phaser.Math.Vector2(start.x, start.y), new Phaser.Math.Vector2(ctrl.x, ctrl.y), new Phaser.Math.Vector2(end.x, end.y));
      const o = { t: 0 };
      this.tweens.add({
        targets: o, t: 1, delay, duration: 480, ease: 'Sine.inOut',
        onStart: () => audio.play('collect'),
        onUpdate: () => { // flies on an arc, flipping over like a coin (3D turn) and shrinking into the distance
          const v = curve.getPoint(o.t), k = 1.05 - o.t * (onPizza ? 0.35 : 0.6);
          s.setPosition(v.x, v.y).setScale(k * Math.cos(o.t * Math.PI * 2), k).setAngle(o.t * (onPizza ? 40 : 120));
        },
        onComplete: () => {
          if (!onPizza) {
            this.tweens.add({ targets: s, scale: 0, alpha: 0, duration: 160, onComplete: () => s.destroy() });
            return resolve();
          }
          s.destroy();
          if (slot) this.addTopping(dish!, kind, s.x, s.y, slot);
          resolve();
        },
      });
    });
  }

  /** quick knife slash where an ingredient gets cut */
  private sliceFx(x: number, y: number) {
    audio.play('cut');
    const slash = this.add.image(x, y, 'shine').setBlendMode(Phaser.BlendModes.ADD).setAngle(-35).setDepth(31);
    slash.setDisplaySize(26, 150).setAlpha(0.95);
    this.tweens.add({ targets: slash, displayWidth: 4, alpha: 0, duration: 200, onComplete: () => slash.destroy() });
    this.burst(x, y, 0xffffff, 4, 40);
  }

  /** where the i-th ordered ingredient sits on the dish (relative to its centre); null once the dish is full */
  private dishSlot(d: Dish, i: number, kind: string): { x: number; y: number; w: number; flat: number } | null {
    const L = this.art.layout, W = PIZZA_W, N = Math.max(1, d.total);
    if (L.kind === 'stack') return { x: 0, y: L.baseY - this.stackHeight(d) - 20, w: W * (STACK_W[kind] ?? 0.6), flat: 0.3 }; // lands on top, then the stack sorts itself
    if (L.kind === 'rows') {
      if (i >= 10) return null;
      const perRow = Math.min(5, Math.ceil(N / 2)), row = Math.floor(i / perRow), col = i % perRow;
      const w = perRow <= 3 ? 0.25 : 0.19; // small orders: bigger pieces, so the dish never looks empty
      return { x: (col - (perRow - 1) / 2) * W * (w - 0.02), y: L.rowY[Math.min(row, 1)], w: W * w, flat: 0.9 };
    }
    // ring (pizza, bowls, crepe): spread the order evenly, same way up: one ring for small orders, two for big ones
    const n = Math.min(N, 19);
    if (i >= n) return null;
    const inner = n <= 5 ? 0 : Math.round(n * (n <= 8 ? 0.2 : 0.35));
    let step = Math.max(1, Math.round(n * 0.38)); // skip around the dish so one match does not fill a single corner
    while (step > 1 && (n % step === 0 || (n % 2 === 0 && step % 2 === 0) || (n % 3 === 0 && step % 3 === 0))) step--;
    i = (i * step) % n;
    const [cnt, k, rad, off] = i < inner ? [inner, i, inner === 1 ? 0 : 0.4, 0] : [n - inner, i - inner, inner ? 1 : 0.68, inner ? 0.5 : 0];
    const a = ((k + off) / cnt) * Math.PI * 2 - Math.PI / 2;
    return { x: Math.cos(a) * rad * L.rx, y: L.cy + Math.sin(a) * rad * L.ry, w: L.rx * (n <= 5 ? 0.8 : n <= 8 ? 0.7 : 0.56), flat: 0.66 };
  }

  /** the ingredient lands in its slot: pizza-style dishes slice it first, burgers stack whole layers, rows pop in */
  private addTopping(d: Dish, kind: IngredientId, fromX: number, fromY: number, slot: { x: number; y: number; w: number; flat: number }) {
    const L = this.art.layout.kind, c = d.c;
    if (L === 'stack') { this.addLayer(d, kind, fromX, fromY, slot); return; }
    const key = this.textures.exists(`top_${kind}`) ? `top_${kind}` : INGREDIENT_TEX[kind];
    const img = this.add.image((fromX - c.x) / DISH_S, (fromY - c.y) / DISH_S, key); // dish-local coordinates
    const sc = slot.w / Math.max(img.width, img.height);
    const rank = RANK[kind] ?? 1;
    const z = rank * 1000 + slot.y;
    img.setData('z', z);
    const at = c.list.findIndex((o) => ((o as Phaser.GameObjects.Image).getData('z') ?? -1e9) > z);
    if (at < 0) c.add(img); else c.addAt(img, at); // bases under, garnish over, nearer pieces in front, whatever the match order
    if (L === 'ring') {
      this.sliceFx(fromX, fromY);
      img.setScale(sc * 1.2);
      this.tweens.add({ targets: img, x: slot.x, y: slot.y, scaleX: sc, scaleY: sc * slot.flat, duration: 300, ease: 'Bounce.out' });
      this.tweens.add({ targets: c, scaleY: DISH_S * 0.97, duration: 70, delay: 260, yoyo: true });
      return;
    }
    audio.play('land');
    img.setScale(sc, sc * slot.flat).setX(slot.x);
    this.tweens.add({ targets: img, y: slot.y, duration: 280, ease: 'Back.out' });
  }

  /** height of the burger above the bottom bun (dish-local px) */
  private stackHeight(d: Dish) {
    const raw = d.layers.reduce((a, l) => a + (STACK_THICKNESS[l.kind] ?? 18), 0);
    return Math.min(raw, 280);
  }

  /** burger: a new layer drops in, then every layer slides to its proper place; the top bun always crowns it */
  private addLayer(d: Dish, kind: IngredientId, fromX: number, fromY: number, slot: { x: number; y: number; w: number }) {
    const c = d.c, country = this.level.country;
    const lx = (fromX - c.x) / DISH_S, ly = (fromY - c.y) / DISH_S;
    const make = (key: string, fb: string, w: number) => {
      const tex = this.textures.exists(key) ? key : fb;
      const img = this.add.image(lx, ly, tex);
      const sc = w / img.width;
      img.setScale(sc, tex === key ? sc : sc * 0.32); // fallback board icons are squashed into a layer
      c.add(img);
      return img;
    };
    audio.play('land');
    if (kind === 'bun') {
      if (d.bunTop) { // already crowned: a little hop back onto its resting spot
        const rest = d.bunTop.getData('restY') as number;
        this.tweens.killTweensOf(d.bunTop);
        this.tweens.add({ targets: d.bunTop, y: { from: rest - 18, to: rest }, duration: 220, ease: 'Bounce.out' });
        return;
      }
      d.bunTop = make(`lay_${country}_bun_top`, INGREDIENT_TEX.bun, PIZZA_W * STACK_W.bun);
    } else if (d.layers.filter((l) => l.kind === kind).length < MAX_PER_LAYER) {
      d.layers.push({ kind, img: make(`lay_${country}_${kind}`, INGREDIENT_TEX[kind], slot.w) });
      d.layers.sort((a, b) => STACK_ORDER.indexOf(a.kind) - STACK_ORDER.indexOf(b.kind));
    } else {
      this.tweens.add({ targets: c, scaleY: DISH_S * 0.95, duration: 80, yoyo: true });
      return;
    }
    // restack: bottom to top, compressed when tall; draw order follows the stack
    const L = this.art.layout as { baseY: number };
    const raw = d.layers.reduce((a, l) => a + (STACK_THICKNESS[l.kind] ?? 18), 0);
    const k = raw > 280 ? 280 / raw : 1;
    let y = L.baseY;
    for (const l of d.layers) {
      const th = (STACK_THICKNESS[l.kind] ?? 18) * k;
      c.bringToTop(l.img);
      this.tweens.killTweensOf(l.img);
      this.tweens.add({ targets: l.img, x: 0, y: y - th / 2, duration: 260, ease: 'Quad.in' });
      y -= th;
    }
    if (d.bunTop) {
      c.bringToTop(d.bunTop);
      const rest = y - d.bunTop.displayHeight * 0.3;
      d.bunTop.setData('restY', rest);
      this.tweens.killTweensOf(d.bunTop);
      this.tweens.add({ targets: d.bunTop, x: 0, y: rest, duration: 260, ease: 'Quad.in' });
    }
    this.time.delayedCall(260, () => this.tweens.add({ targets: c, scaleY: DISH_S * 0.95, duration: 80, yoyo: true }));
  }

  /** nothing leaves half made: what the super oven skipped drops in, and a burger always gets its top bun. Returns how long that takes (ms) */
  private fillDish(d: Dish): number {
    const todo = Object.entries(d.order).flatMap(([k, n]) => Array<string>(Math.max(0, n! - (d.got[k] ?? 0))).fill(k)).slice(0, Math.max(0, d.total - d.count));
    if (this.art.layout.kind === 'stack' && !d.bunTop && !todo.includes('bun')) todo.push('bun');
    todo.forEach((k, i) => this.time.delayedCall(i * 40, () => {
      const slot = this.dishSlot(d, d.count++, k);
      if (slot) this.addTopping(d, k, d.c.x, d.c.y - 170, slot);
    }));
    return todo.length ? todo.length * 40 + 380 : 0;
  }

  /** order completion: sparkle, oven glow, dish into box, box flies to the counter pill, next order's dish pops in */
  private async completePizza(slotIdx: number) {
    const fast = this.level.mode === 'rush';
    const d = this.dishes[slotIdx];
    if (!d) return;
    const { c, tk } = d;
    const fill = this.fillDish(d);
    this.makeDish(slotIdx, true, fill + (fast ? 600 : 1100)); // the next order's plate takes the slot now, pops in once this one has left
    if (fill) await this.wait(fill);
    audio.play('oven');
    this.burst(c.x, c.y, 0xffe680, 20, 180);
    this.ovenGlow.setPosition(c.x, c.y).setScale(1.6, 1);
    this.tweens.add({ targets: this.ovenGlow, alpha: 0.9, duration: 180, yoyo: true, hold: fast ? 100 : 300 });
    this.tweens.add({ targets: this.pikoHappy, alpha: 1, duration: 160, yoyo: true, hold: fast ? 500 : 1100 });
    this.tweens.add({ targets: tk, scale: 0, alpha: 0, duration: 200, ease: 'Back.in', onComplete: () => tk.destroy() });
    for (let i = 0; i < 4; i++) {
      const st = this.add.image(c.x + (Math.random() - 0.5) * 160, c.y - 20, 'glow').setScale(0.2).setAlpha(0.5).setDepth(40);
      this.tweens.add({ targets: st, y: st.y - 140, alpha: 0, scale: 0.5, duration: 800, delay: i * 80, onComplete: () => st.destroy() });
    }
    // the finished dish lifts and turns once like a plate spun on a counter (3D)
    const spin = { a: 0 }, y0 = c.y;
    this.tweens.add({ targets: c, y: y0 - 40, duration: fast ? 120 : 220, yoyo: true, ease: 'Quad.out' });
    this.tweens.add({ targets: spin, a: Math.PI * 2, duration: fast ? 260 : 440, ease: 'Sine.inOut', onUpdate: () => c.setScale(DISH_S * Math.cos(spin.a), DISH_S) });
    await this.wait(fast ? 280 : 470);
    c.setScale(DISH_S);
    const bx = this.ordersPos.x, byy = this.ordersPos.y;
    const box = this.add.image(c.x, c.y - 10, this.art.pack).setDepth(45);
    const boxS = fit(box, 150).scale;
    box.setScale(0);
    this.tweens.add({ targets: c, scale: DISH_S * 0.35, alpha: 0.9, duration: fast ? 160 : 240, ease: 'Quad.in' });
    this.tweens.add({ targets: box, scale: boxS, duration: fast ? 160 : 240, delay: fast ? 80 : 140, ease: 'Back.out', onComplete: () => audio.play('box') });
    await this.wait(fast ? 260 : 420);
    c.destroy();
    this.tweens.add({ targets: box, x: bx, y: byy, scale: boxS * 0.4, duration: fast ? 220 : 360, ease: 'Cubic.in', onComplete: () => { box.destroy(); this.completedShown++; this.updateMoves(); this.burst(bx, byy, 0xffe680, 10, 80); } });
    await this.wait(fast ? 160 : 300);
  }

  /** the dish (and its order slip) for whatever order now sits in counter slot s; nothing once the queue is empty */
  private makeDish(s: number, animate: boolean, delay = 0) {
    const om = this.run.orders, sl = om.slots[s];
    if (!sl) { this.dishes[s] = null; return; }
    const x = this.W * (0.405 + 0.232 * s); // clear of the chef on the left
    const c = this.add.container(x, this.pz.y).setScale(DISH_S);
    const baseKey = this.textures.exists(`${this.art.dish}_base`) ? `${this.art.dish}_base` : this.art.dish; // burger: bottom bun, cut side up
    const base = this.add.image(0, 0, baseKey);
    c.add(base.setScale(PIZZA_W / base.width));
    const tk = this.add.container(x, this.ticketY);
    const order = om.orders[sl.order], total = Object.values(order).reduce((a: number, b) => a + (b ?? 0), 0);
    this.dishes[s] = { c, tk, order, got: {}, count: 0, total, layers: [] };
    this.renderTicket(s);
    if (animate) {
      c.setScale(0); tk.setScale(0);
      this.tweens.add({ targets: c, scale: DISH_S, duration: 320, delay, ease: 'Back.out' });
      this.tweens.add({ targets: tk, scale: 1, duration: 320, delay: delay + 80, ease: 'Back.out' });
    }
  }

  /** popcorn bursting: kernels fly out in an arc and bounce, a warm flash */
  private popcornFx(x: number, y: number, n = 14) {
    audio.play('pop');
    const flash = this.add.image(x, y, 'glow').setTint(0xfff1a8).setBlendMode(Phaser.BlendModes.ADD).setDepth(52).setScale(0.4);
    this.tweens.add({ targets: flash, scale: 3, alpha: 0, duration: 380, onComplete: () => flash.destroy() });
    const tex = this.textures.exists('fx_kernel') ? 'fx_kernel' : 'glow';
    for (let i = 0; i < n; i++) {
      const k = this.add.image(x, y, tex).setDepth(53).setScale(0.1).setAngle(Math.random() * 360);
      const tx = x + (Math.random() - 0.5) * this.pitch * 3.2, peak = y - this.pitch * (0.8 + Math.random());
      const sc = (this.pitch * (0.22 + Math.random() * 0.12)) / k.width;
      this.tweens.add({ targets: k, x: tx, duration: 620, ease: 'Linear' });
      this.tweens.add({ targets: k, y: peak, scale: sc, duration: 260, ease: 'Quad.out', onComplete: () =>
        this.tweens.add({ targets: k, y: y + this.pitch * (0.3 + Math.random() * 0.6), angle: k.angle + 260, duration: 360, ease: 'Quad.in', onComplete: () =>
          this.tweens.add({ targets: k, alpha: 0, scale: sc * 0.5, duration: 200, onComplete: () => k.destroy() }) }) });
    }
  }

  private effectFx(kind: string, origin: Pos, cells: Pos[]) {
    const o = this.cellXY(origin);
    if (kind === 'popcorn') { this.popcornFx(o.x, o.y); this.cameras.main.shake(save().data.settings.reducedFx ? 0 : 140, 0.006); for (const c of cells) { const p = this.cellXY(c); this.burst(p.x, p.y, 0xfff1a8, 3, 60); } return; }
    if (kind.startsWith('cutter') || kind === 'cross' || kind === 'bigcross') {
      audio.play('cut');
      const horiz = kind === 'cutter_h' || kind === 'cutter' || kind !== 'cutter_v';
      const vert = kind === 'cutter_v' || kind === 'cross' || kind === 'bigcross';
      const bw = this.pitch * this.size;
      const mk = (angle: number) => {
        const s = this.add.image(o.x, o.y, 'shine').setBlendMode(Phaser.BlendModes.ADD).setTint(0xffe680).setDepth(50).setAngle(angle);
        s.setDisplaySize(40, bw + 40);
        this.tweens.add({ targets: s, displayWidth: 140, alpha: 0, duration: 450, onComplete: () => s.destroy() });
        const cutter = this.add.image(angle === 90 ? this.bx : o.x, angle === 90 ? o.y : this.by, 'booster_cutter').setDepth(51);
        fit(cutter, 130);
        this.tweens.add({ targets: cutter, x: angle === 90 ? this.bx + bw : o.x, y: angle === 90 ? o.y : this.by + bw, angle: 720, duration: 380, onComplete: () => cutter.destroy() });
      };
      if (horiz) mk(90);
      if (vert) mk(0);
    } else {
      audio.play(kind === 'magnet' ? 'lock' : 'box');
      this.cameras.main.shake(save().data.settings.reducedFx ? 0 : 120, 0.004);
      if (kind.startsWith('cheese')) { // the shaker turns over and shakes salt around
        const salt = this.add.image(o.x, o.y, 'ing_salt').setDepth(51).setScale(this.pieceScale('ing_salt') * 1.5).setAngle(150);
        this.tweens.add({ targets: salt, angle: 200, y: o.y - 24, duration: 80, yoyo: true, repeat: 2, onComplete: () => salt.destroy() });
        this.burst(o.x, o.y, 0xffffff, 40, this.pitch * 1.6);
      }
      const ring = this.add.image(o.x, o.y, 'glow').setTint(kind === 'magnet' ? 0xff4a4a : 0xffe14d).setBlendMode(Phaser.BlendModes.ADD).setDepth(50).setScale(0.3);
      this.tweens.add({ targets: ring, scale: kind === 'cheese' ? 2.4 : 4, alpha: 0, duration: 450, onComplete: () => ring.destroy() });
    }
    for (const c of cells) { const p = this.cellXY(c); this.burst(p.x, p.y, 0xffffff, 3, 50); }
  }

  /** level start: the pieces pour onto the board row by row and settle with a bounce */
  private introDrop() {
    if (save().data.settings.reducedFx) return;
    this.busy = true;
    // falling pieces are clipped to the board, so they never pass over the order slips
    const mask = this.make.graphics({}).fillRect(this.bx - 30, this.by - 30, this.pitch * this.size + 60, this.pitch * this.size + 60).createGeometryMask();
    this.pieceLayer.setMask(mask);
    let last = 0;
    for (let r = 0; r < this.size; r++) for (let c = 0; c < this.size; c++) {
      const s = this.sprites.get(this.run.board.cells[r][c].piece?.id ?? -1);
      if (!s) continue;
      const y = s.y, delay = (this.size - 1 - r) * 70 + c * 35;
      s.setY(y - this.pitch * (this.size + 1)).setAlpha(0);
      this.tweens.add({ targets: s, alpha: 1, duration: 120, delay });
      this.tweens.add({ targets: s, y, duration: 420, delay, ease: 'Bounce.out' });
      last = Math.max(last, delay + 420);
    }
    this.time.delayedCall(last, () => { this.busy = false; this.pieceLayer.clearMask(true); });
  }

  private showCombo(len: number) {
    // a 3D pop: the word flips in edge-on (scaleX 0 -> 1) while it grows, with a drop shadow behind
    const sh = label(this, this.W / 2 + 188, this.by - 2, t('combo', { n: len - 2 }), 74, '#3A1200', { stroke: '#3A1200' }).setDepth(59).setAngle(-6).setAlpha(0.35).setScale(0.3);
    const tx = label(this, this.W / 2 + 180, this.by - 10, t('combo', { n: len - 2 }), 74, '#FFE680', { stroke: '#8A1A0A' }).setDepth(60).setAngle(-6).setScale(0, 0.3);
    this.tweens.add({ targets: sh, scale: 1, duration: 260, ease: 'Back.out' });
    this.tweens.add({ targets: sh, alpha: 0, y: sh.y - 60, delay: 800, duration: 300, onComplete: () => sh.destroy() });
    this.tweens.add({ targets: tx, scaleX: 1, scaleY: 1, duration: 300, ease: 'Back.out' });
    this.tweens.add({ targets: tx, alpha: 0, y: tx.y - 60, delay: 800, duration: 300, onComplete: () => tx.destroy() });
    this.burst(tx.x, tx.y, 0xffc52b, 16, 160);
  }

  // ---------------------------------------------------------------- ticket / hud
  /** order slip under dish s: each ingredient with how many are still missing (a tick once done) */
  private renderTicket(s: number) {
    const d = this.dishes[s], om = this.run.orders, sl = om.slots[s];
    if (!d || !sl) return;
    d.tk.removeAll(true);
    const keys = Object.keys(om.orders[sl.order]) as IngredientId[];
    const n = keys.length, step = 72, w = n * step + 20, h = 84;
    d.tk.add(nine(this, 0, 0, 'panel_ivory', w, h, 30));
    keys.forEach((ing, i) => {
      const x = (i - (n - 1) / 2) * step;
      const icon = this.add.image(x - 13, 0, INGREDIENT_TEX[ing]);
      icon.setScale(46 / Math.max(icon.width, icon.height));
      const left = om.need(s, ing);
      d.tk.add(icon);
      d.tk.add(left === 0 ? this.add.image(x + 20, 4, 'check').setScale(0.3) : ink(this, x + 20, 2, String(left), 34));
    });
  }

  /** frozen oven: how many of its ingredient still have to be matched before any dish can leave */
  private renderFrozen() {
    const fo = this.level.frozenOven;
    this.frozenBadge?.destroy(); this.frozenBadge = undefined;
    if (!fo || !this.run.orders.ovenFrozen) return;
    const f = this.add.container(this.W * 0.18, this.ticketY).setDepth(20);
    f.add(this.add.circle(0, 0, 50, 0x9ad8ff).setStrokeStyle(6, 0xffffff));
    const ov = this.add.image(0, -4, 'booster_oven'); ov.setScale(70 / ov.width).setTint(0x9adfff);
    f.add([ov, label(this, 26, 30, String(this.run.orders.frozenNeed), 34, '#FFFFFF', { font: NUMFONT })]);
    const ic = this.add.image(-30, 30, INGREDIENT_TEX[fo.ingredient]); ic.setScale(40 / ic.width);
    f.add(ic);
    this.frozenBadge = f;
  }

  private updateMoves() {
    const timed = this.level.timer !== undefined;
    this.movesText.setText(timed ? String(Math.ceil(this.run.timeLeft ?? 0)) : String(this.run.movesLeft));
    this.movesCaption.setText(timed ? 'SN' : t('moves'));
    this.movesText.setColor(!timed && this.run.movesLeft <= 3 ? '#D11F18' : '#0A2A66');
    const total = this.level.mode === 'rush' ? '∞' : String(this.run.orders.orders.length);
    this.ordersText.setText(`${this.completedShown}/${total}`);
  }

  /** top-left badge: the level number (a stopwatch only in timed modes, so it no longer reads like a timer) */
  private updateHudLeft() {
    if (this.level.timer) this.hud?.setLeft(String(this.level.timer));
    else this.hud?.setBadge(t('level_n', { n: this.level.id }));
  }

  private tickTimer() {
    if (this.paused) return;
    if (this.run.state === 'playing') {
      this.run.tick(0.25);
      this.updateMoves();
      this.hud?.setLeft(String(Math.ceil(this.run.timeLeft ?? 0)));
    }
    // time is up: end as soon as the current animation finishes (used to wait forever if it ran out mid-animation)
    if ((this.run.timeLeft ?? 1) <= 0 && this.run.state !== 'playing' && this.run.state !== 'deliver' && !this.busy && this.animating === 0) {
      this.conn.clear(); this.renderSelection();
      if (this.level.mode === 'rush') this.endRush(); else this.onLost();
    }
  }

  // ---------------------------------------------------------------- boosters
  private applyPreBoosters(list: BoosterId[]) {
    const rng = new SeededRandom(this.level.seed + 99);
    const b = this.run.board;
    for (const id of list) {
      if (!save().useBooster(id)) continue;
      const free: Pos[] = [];
      b.cells.forEach((row, r) => row.forEach((cell, c) => { if (!cell.obstacle && cell.piece && !cell.piece.special && cell.piece.kind !== 'key' && cell.piece.kind !== 'gold') free.push({ r, c }); }));
      if (!free.length) continue;
      const p = rng.pick(free);
      const old = b.at(p).piece!;
      b.at(p).piece = id === 'mixer' ? b.make('gold') : b.make(old.kind, id === 'cutter' ? 'cutter_h' : 'cheese');
    }
  }

  private onBooster(id: BoosterId) {
    if (this.busy || this.run.state !== 'playing' || !this.level.boosters.length) return;
    if (save().data.boosters[id] <= 0) { this.quickBuy(id); return; }
    if (id === 'cutter' || id === 'magnet') {
      this.targeting = this.targeting === id ? null : id;
      this.showHint(this.targeting ? t(`booster_hint_${id}`) : '');
      for (const [bid, b] of Object.entries(this.boosterBtns)) b!.c.setAlpha(this.targeting && bid !== this.targeting ? 0.5 : 1);
      return;
    }
    if (!save().useBooster(id)) return;
    this.refreshBoosters();
    const before = this.snapshotOrder();
    const res = this.run.useBooster(id);
    if (!res) return;
    if (id === 'mixer') {
      audio.play('cut');
      this.busy = true;
      const t2 = this.syncBoard(true, [], true);
      this.time.delayedCall(t2 + 50, () => { this.busy = false; });
    } else void this.playResult(res, before);
  }

  private applyTargetBooster(cell: Pos) {
    const id = this.targeting!;
    this.targeting = null;
    this.showHint('');
    for (const b of Object.values(this.boosterBtns)) b!.c.setAlpha(1);
    const before = this.snapshotOrder();
    const res = this.run.useBooster(id, cell);
    if (!res) return;
    save().useBooster(id);
    this.refreshBoosters();
    void this.playResult(res, before);
  }

  private quickBuy(id: BoosterId) {
    const price = ECONOMY.boosterPrices[id];
    this.paused = true;
    this.popup(820, 640, t(`booster_${id}`), (c, close) => {
      const icon = this.add.image(0, -60, `booster_${id}`); icon.setScale(220 / Math.max(icon.width, icon.height));
      c.add(icon);
      c.add(new Button(this, 0, 180, 480, 150, String(price), 'green', () => {
        if (save().buyBooster(id)) { this.refreshBoosters(); close(); }
        else this.toast(t('not_enough_coins'), '#FF8A7C');
      }, { icon: 'coin' }));
    }, { onClose: () => (this.paused = false) });
  }

  private showHint(text: string) {
    this.hint?.destroy();
    this.hint = undefined;
    if (!text) return;
    const c = this.add.container(this.W / 2, this.by - 46).setDepth(70);
    c.add(nine(this, 0, 0, 'hud_pill_ivory', Math.max(420, text.length * 26), 84, 40));
    c.add(ink(this, 0, 0, text, 40));
    this.hint = c;
    this.tweens.add({ targets: c, scale: { from: 0.8, to: 1 }, duration: 200, ease: 'Back.out' });
  }

  // ---------------------------------------------------------------- tutorial
  private startTutorial() {
    const tut = this.level.tutorial ?? (this.level.obstacles?.some((o) => o.type === 'popcorn') ? 'popcorn' : undefined);
    if (!tut || save().data.tutorials.includes(tut)) return;
    if (!this.level.tutorial) { save().data.tutorials.push(tut); save().save(); } // a new element is explained once, the first time it appears
    const txt = ink(this, 0, 0, t(`tut_${tut}`), 40, '#0A2A66').setWordWrapWidth(this.W - 220);
    // over the lower part of the board, clear of the order slips (the hand tutorials demo on the top rows)
    const bubble = this.add.container(this.W / 2, this.by + this.pitch * this.size - txt.height / 2 - 30).setDepth(80);
    bubble.add([nine(this, 0, 0, 'panel_ivory', this.W - 140, txt.height + 70, 50), txt]);
    bubble.setScale(0);
    this.tweens.add({ targets: bubble, scale: 1, duration: 300, ease: 'Back.out' });
    this.time.delayedCall(tut === 'connect' || tut === 'diagonal' ? 9000 : 4500, () => this.tweens.add({ targets: bubble, alpha: 0, duration: 300, onComplete: () => bubble.destroy() }));
    if (tut === 'connect' || tut === 'diagonal') {
      const path = tut === 'connect' ? [{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 0, c: 2 }] : this.run.board.findMove(3) ?? [];
      if (!path.length) return;
      const hand = this.add.image(0, 0, 'hand').setOrigin(0.3, 0.05).setDepth(90).setScale(0.9);
      this.tutorialHand = hand;
      const pts = path.map((p) => this.cellXY(p));
      const loop = () => {
        if (!this.tutorialHand) return;
        hand.setPosition(pts[0].x, pts[0].y).setAlpha(0);
        this.tweens.chain({
          targets: hand,
          tweens: [{ alpha: 1, duration: 200 }, ...pts.slice(1).map((q) => ({ x: q.x, y: q.y, duration: 420, ease: 'Sine.inOut' })), { alpha: 0, duration: 250, delay: 200 }],
          onComplete: () => this.time.delayedCall(300, loop),
        });
      };
      loop();
    }
  }
  private hideTutorialHand() { if (this.tutorialHand) { this.tweens.killTweensOf(this.tutorialHand); this.tutorialHand.destroy(); this.tutorialHand = undefined; } }

  // ---------------------------------------------------------------- end states


  /** 16 Courier handoff: boxes go to the courier, celebration, scooter drives away */
  private async deliver() {
    if (this.run.state !== 'deliver') return;
    this.run.deliver();
    const n = Math.min(this.run.orders.orders.length, 6);
    this.clearGhost();
    const pk = { x: this.pikoIdle.x, y: this.pikoIdle.y - this.pikoIdle.displayHeight * 0.5 };
    for (let i = 0; i < n; i++) {
      const b = fit(this.add.image(this.ordersPos.x, this.ordersPos.y, this.art.pack), 80).setDepth(60);
      this.tweens.add({ targets: b, x: pk.x, y: pk.y - i * 18, scale: b.scale * 1.4, delay: i * 60, duration: 320, ease: 'Cubic.out', onComplete: () => { audio.play('box'); this.time.delayedCall(250, () => b.destroy()); } });
    }
    this.tweens.add({ targets: this.pikoHappy, alpha: 1, duration: 200 });
    await this.wait(n * 60 + 300);
    // the courier rides across the screen towing the "KAZANDINIZ" banner on a rope; the scooter leaves, the banner stays in the middle
    const W = this.W, y = this.H * 0.45, w = 560, bw = Math.min(900, W - 80), gap = 110;
    this.add.rectangle(W / 2, this.H / 2, W, this.H, 0x041c52, 0.55).setDepth(199);
    this.tweens.add({ targets: this.pikoHappy, alpha: 0, duration: 150 });
    this.pikoIdle.setVisible(false); // he is on the scooter now
    const cid = save().data.couriers.selected, vk = `veh_${save().data.vehicles.selected}`;
    const ride = ridingCourier(this, cid, this.textures.exists(vk) ? vk : 'veh_classic', w).setY(150);
    const sign = banner(this, -w / 2 - gap - bw / 2, 0, bw, t('winner'), 110);
    const rope = this.add.graphics();
    rope.lineStyle(9, 0x8a5a2b).beginPath().moveTo(-w / 2 + 30, 10);
    for (let i = 1; i <= 8; i++) { const q = i / 8; rope.lineTo(-w / 2 + 30 - (gap + 60) * q, 10 - 10 * q + Math.sin(q * Math.PI) * 26); } // sags a little
    rope.strokePath();
    const train = this.add.container(-w / 2, y, [rope, sign, ride]).setDepth(200);
    audio.play('scooter');
    this.tweens.add({ targets: ride, y: 146, duration: 60, yoyo: true, repeat: 9 }); // engine shake
    const dust = this.time.addEvent({ delay: 60, repeat: 11, callback: () => {
      const d = this.add.image(train.x - w * 0.35, y + 140, 'glow').setTint(0xd9c3a0).setScale(0.25).setAlpha(0.8).setDepth(199);
      this.tweens.add({ targets: d, x: d.x - 120, y: d.y - 50, scale: 0.9, alpha: 0, duration: 450, onComplete: () => d.destroy() });
    } });
    this.tweens.add({ targets: train, x: W / 2 - sign.x, duration: 1100, ease: 'Sine.out', onComplete: () => {
      dust.remove(); rope.destroy();
      audio.play('star', 3);
      this.burst(W / 2, y, 0xffe680, 30, 320); this.confetti(40);
      this.tweens.add({ targets: sign, scale: 1.08, duration: 110, yoyo: true });
    } });
    await this.wait(1800);
    this.finishLevel(true);
  }

  private onLost() {
    if (this.paused) return;
    this.paused = true;
    this.scene.launch('Result', { win: false, levelId: this.level.id, progress: this.run.orders.index, total: this.run.orders.orders.length, mode: this.level.mode, event: this.data0.event, reason: this.level.timer ? 'time' : 'moves' });
    this.scene.pause();
  }

  private endRush() {
    if (this.paused) return;
    this.paused = true;
    const done = this.run.orders.index;
    const d = save().data;
    const coins = done * ECONOMY.rushCoinsPerOrder;
    d.events.rushBest = Math.max(d.events.rushBest, done);
    save().grant({ coins });
    this.scene.launch('Result', { win: true, rush: true, levelId: 0, progress: done, total: done, coins, mode: 'rush', event: 'rush' });
    this.scene.pause();
  }

  private finishLevel(win: boolean) {
    const r = this.run;
    const ev = this.data0.event;
    let coins = this.level.coins + r.coinsEarned;
    let reward: { coinReward: number; stars: number; first: boolean; gems?: number; booster?: string; streak?: number; infLives?: number } = { coinReward: coins, stars: 0, first: false };
    if (ev === 'vip') { save().data.events.vipDone = true; save().grant({ coins: ECONOMY.vipChestCoins }); reward.coinReward = ECONOMY.vipChestCoins; }
    else if (ev === 'customer') { const c = 60 + r.orders.orders.length * 20 + r.coinsEarned; save().data.stats.customers++; save().grant({ coins: c }); reward.coinReward = c; } // served a restaurant customer
    else if (ev === 'giant') { save().data.events.giantDone = true; save().grant({ coins: ECONOMY.giantCoins }); reward.coinReward = ECONOMY.giantCoins; }
    else reward = save().completeLevel(this.level.id, r.rating(), coins, r.orders.orders.length, r.longestChain);
    // weekly league: story wins score by speed and stars, other wins a little
    const league = win ? save().addLeaguePoints(ev ? 30 : levelPoints(r.rating(), r.movesLeft, reward.first)) : undefined;
    this.paused = true;
    this.scene.launch('Result', { win, levelId: this.level.id, rating: r.rating(), coins: reward.coinReward, stars: reward.stars, first: reward.first, gems: reward.gems, booster: reward.booster, streak: reward.streak, infLives: reward.infLives, league, progress: r.orders.orders.length, total: r.orders.orders.length, event: ev });
    this.scene.pause();
  }

  /** called by Result scene after buying extra moves */
  continueWithMoves(n: number) {
    touchBoost(this.game, true);
    this.run.addMoves(n);
    this.paused = false;
    this.updateMoves();
    this.burst(this.badge.x, this.badge.y, 0x13c832, 20, 140);
  }

  private pauseMenu() {
    if (this.paused) return;
    this.paused = true;
    this.popup(820, 900, t('pause'), (c, closeFn) => {
      const d = save().data;
      const toggles: [string, 'sound' | 'vibration' | 'reducedFx'][] = [['sound', 'sound'], ['vibration', 'vibration'], ['reduced_fx', 'reducedFx']];
      toggles.forEach(([k, f], i) => {
        const y = -200 + i * 120;
        c.add(ink(this, -150, y, t(k), 48));
        const b = new Button(this, 210, y, 200, 100, d.settings[f] ? 'ON' : 'OFF', d.settings[f] ? 'green' : 'gray', () => {
          d.settings[f] = !d.settings[f]; save().save();
          b.setLabel(d.settings[f] ? 'ON' : 'OFF');
          b.bg.setTexture(`btn_${d.settings[f] ? 'green' : 'gray'}`);
        }, { size: 40 });
        c.add(b);
      });
      c.add(new Button(this, 0, 190, 560, 150, t('resume'), 'green', () => closeFn()));
      // leaving a story level after playing costs a life, like losing it (no free escape from a bad board)
      const costs = !this.data0.event && this.run.movesLeft < this.level.moves && save().infiniteLivesLeft() === 0;
      if (costs) c.add(ink(this, 0, 425, t('quit_costs_life'), 30, '#D11F18'));
      c.add(new Button(this, 0, 340, 560, 130, t('quit'), 'red', () => { closeFn(); if (costs) save().failLevel(); this.go('LevelMap'); }));
    }, { onClose: () => (this.paused = false) });
  }

  private wait(ms: number) { return new Promise<void>((r) => this.time.delayedCall(ms, r)); }
}

export { Board };
