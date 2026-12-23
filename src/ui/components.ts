import Phaser from 'phaser';
import { audio, haptic } from '../systems/AudioManager';
import { upper } from '../systems/Localization';
import { save } from '../systems/SaveManager';

export const FONT = '"Baloo 2", "Fredoka", Arial Black, sans-serif';
export const NUMFONT = '"Baloo 2", "Fredoka", sans-serif';
export const NAVY = '#06204B';

export function label(scene: Phaser.Scene, x: number, y: number, text: string, size = 64, color = '#FFF8E6', opts: { stroke?: string; font?: string; shadow?: boolean; wrap?: number; align?: string } = {}) {
  const t = scene.add.text(x, y, text, {
    fontFamily: opts.font ?? FONT, fontSize: `${size}px`, fontStyle: '800', color, align: (opts.align as any) ?? 'center',
    stroke: opts.stroke ?? NAVY, strokeThickness: opts.stroke === 'none' ? 0 : Math.max(4, size * 0.14),
    wordWrap: opts.wrap ? { width: opts.wrap, useAdvancedWrap: true } : undefined,
  }).setOrigin(0.5);
  if (opts.shadow !== false && opts.stroke !== 'none') t.setShadow(0, size * 0.07, opts.stroke ?? NAVY, 0, true, true);
  t.setPadding(4, 8, 4, 8);
  return t;
}

/** dark text for ivory panels */
export const ink = (scene: Phaser.Scene, x: number, y: number, text: string, size = 48, color = '#0A2A66') =>
  label(scene, x, y, text, size, color, { stroke: 'none' });

/** scale an image so its longest side is px pixels */
export const fit = <T extends Phaser.GameObjects.Image>(img: T, px: number): T => img.setScale(px / Math.max(img.width, img.height));

/** corner size of each nine-slice texture as a fraction of its shorter side (pills: half the height) */
const SLICE: Record<string, number> = { panel_ivory: 0.26, banner: 0.49, btn_green: 0.49, btn_blue: 0.49, btn_gold: 0.49, btn_red: 0.49, btn_pink: 0.49, btn_gray: 0.49,
  panel_blue: 0.26, panel_board: 0.18, hud_pill: 0.49, hud_pill_ivory: 0.49, btn_sq_green: 0.3, btn_sq_blue: 0.3, btn_sq_ivory: 0.3 };

/** nine-slice that keeps corner proportions: built at texture resolution, then scaled to the requested size */
export function nine(scene: Phaser.Scene, x: number, y: number, key: string, w: number, h: number, slice = 70) {
  const tex = scene.textures.get(key).getSourceImage() as HTMLCanvasElement;
  const frac = SLICE[key];
  const s = frac ? Math.floor(Math.min(tex.width, tex.height) * frac) : slice;
  const sx = Math.min(s, Math.floor(tex.width / 2) - 1), sy = Math.min(s, Math.floor(tex.height / 2) - 1);
  const k = Math.min(1, w / (sx * 2 + 2), h / (sy * 2 + 2));
  return scene.add.nineslice(x, y, key, undefined, w / k, h / k, sx, sx, sy, sy).setScale(k);
}

export function pressFx(scene: Phaser.Scene, target: Phaser.GameObjects.Container | Phaser.GameObjects.Image, onClick: () => void, opts: { silent?: boolean } = {}) {
  target.setInteractive({ useHandCursor: true });
  let down = false;
  const base = { x: target.scaleX, y: target.scaleY };
  target.on('pointerdown', () => {
    down = true;
    scene.tweens.killTweensOf(target);
    target.setScale(base.x * 0.94, base.y * 0.94); // pressed on the very next frame
  });
  const release = (fire: boolean) => {
    if (!down) return;
    down = false;
    scene.tweens.add({ targets: target, scaleX: base.x, scaleY: base.y, duration: 90, ease: 'Back.out' });
    if (fire) {
      if (!opts.silent) audio.play('button');
      haptic(8);
      onClick(); // at once: the old 60 ms wait also let a double tap through twice
    }
  };
  target.on('pointerup', () => release(true));
  target.on('pointerout', () => release(false));
}

export class Button extends Phaser.GameObjects.Container {
  bg: Phaser.GameObjects.NineSlice;
  text: Phaser.GameObjects.Text;
  enabled = true;
  constructor(scene: Phaser.Scene, x: number, y: number, w: number, h: number, text: string, color: string, onClick: () => void,
    opts: { size?: number; icon?: string; primary?: boolean; textColor?: string } = {}) {
    super(scene, x, y);
    this.bg = nine(scene, 0, 0, `btn_${color}`, w, h, 72);
    const size = opts.size ?? Math.round(h * 0.42);
    this.text = label(scene, 0, -h * 0.06, upper(text), size, opts.textColor ?? '#FFFFFF', { stroke: color === 'gold' || color === 'ivory' ? '#7A3E05' : '#0C3A12' });
    if (color === 'blue') this.text.setStroke(NAVY, size * 0.14);
    if (color === 'red') this.text.setStroke('#5A0A08', size * 0.14);
    this.add([this.bg, this.text]);
    if (opts.icon) {
      const icon = fit(scene.add.image(-w / 2 + h * 0.55, -h * 0.06, opts.icon), h * 0.6);
      this.add(icon);
      this.text.x += h * 0.25;
    }
    this.setSize(w, h);
    scene.add.existing(this);
    pressFx(scene, this, () => this.enabled && onClick());
    if (opts.primary && !save().data.settings.reducedFx) {
      // calm emphasis only: a slow, barely visible breath (no sweeping shine)
      scene.tweens.add({ targets: this, scaleX: 1.015, scaleY: 1.015, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
  }
  setLabel(s: string) { this.text.setText(upper(s)); return this; }
  setEnabled(on: boolean) { this.enabled = on; this.setAlpha(on ? 1 : 0.55); return this; }
}

export class IconButton extends Phaser.GameObjects.Container {
  badge?: Phaser.GameObjects.Container;
  badgeText?: Phaser.GameObjects.Text;
  constructor(scene: Phaser.Scene, x: number, y: number, size: number, icon: string, onClick: () => void, opts: { color?: string; iconScale?: number; badge?: number | string; caption?: string; w?: number } = {}) {
    super(scene, x, y);
    const w = opts.w ?? size;
    const bg = nine(scene, 0, 0, `btn_sq_${opts.color ?? 'blue'}`, w, size, 50);
    const img = scene.add.image(0, -size * 0.06 - (opts.caption ? size * 0.1 : 0), icon);
    const fit = (size * (opts.iconScale ?? 0.62)) / Math.max(img.width, img.height);
    img.setScale(fit);
    this.add([bg, img]);
    if (opts.caption) this.add(label(scene, 0, size * 0.27, opts.caption, size * 0.15, '#0A2A66', { stroke: '#FFFFFF' }));
    if (opts.badge !== undefined) this.setBadge(opts.badge, size);
    this.setSize(w, size);
    scene.add.existing(this);
    pressFx(scene, this, onClick);
  }
  setBadge(v: number | string, size = this.height) {
    if (!this.badge) {
      this.badge = this.scene.add.container(this.width / 2 - size * 0.12, size / 2 - size * 0.14);
      const ring = this.scene.add.circle(0, 0, size * 0.18, 0x13c832).setStrokeStyle(size * 0.03, 0xffffff);
      this.badgeText = label(this.scene, 0, 0, String(v), size * 0.2, '#FFFFFF', { stroke: '#0C3A12' });
      this.badge.add([ring, this.badgeText]);
      this.add(this.badge);
    }
    this.badgeText!.setText(String(v));
  }
}

export function banner(scene: Phaser.Scene, x: number, y: number, w: number, text: string, size = 84, flag?: string) {
  const c = scene.add.container(x, y);
  const h = flag ? 250 : 170; // with a flag: the title above, the flag right under it, both inside the plate
  const bg = nine(scene, 0, 0, 'banner', w, h, 84);
  const t = label(scene, 0, flag ? -58 : -10, upper(text), size, '#FFF8E6');
  if (t.width > w - 220) t.setScale((w - 220) / t.width);
  const l = fit(scene.add.image(-w / 2 + 72, -6, 'laurel'), 116);
  const r = fit(scene.add.image(w / 2 - 72, -6, 'laurel'), 116).setFlipX(true);
  c.add([bg, l, r, t]);
  if (flag && scene.textures.exists(flag)) c.add(fit(scene.add.image(0, 40, flag), 150));
  c.setData('text', t);
  return c;
}

/** pill with icon on the left and dynamic value (coins, chest progress, etc.) */
export function valuePill(scene: Phaser.Scene, x: number, y: number, w: number, h: number, icon: string, value: string, opts: { ivory?: boolean; iconSize?: number; size?: number } = {}) {
  const c = scene.add.container(x, y);
  const bg = nine(scene, 0, 0, opts.ivory === false ? 'hud_pill' : 'hud_pill_ivory', w, h, 46);
  const img = scene.add.image(-w / 2 + h * 0.55, 0, icon);
  img.setScale((opts.iconSize ?? h * 0.95) / Math.max(img.width, img.height));
  const t = opts.ivory === false ? label(scene, h * 0.3, -2, value, opts.size ?? h * 0.52, '#FFFFFF', { font: NUMFONT }) : ink(scene, h * 0.3, 0, value, opts.size ?? h * 0.55);
  c.add([bg, img, t]);
  c.setData('text', t);
  return c;
}

/**
 * Progress bar: navy gold-rimmed track with a gold fill that exactly fills the inner channel.
 * Returns a setter so loading screens can animate it.
 */
export function progressBar(scene: Phaser.Scene, x: number, y: number, w: number, h: number, frac: number, label?: string) {
  const c = scene.add.container(x, y);
  c.add(nine(scene, 0, 0, 'hud_pill', w, h, 40));
  const pad = Math.round(h * 0.2);
  const iw = w - pad * 2, ih = h - pad * 2, r = ih / 2;
  const g = scene.add.graphics();
  c.add(g);
  const text = label === undefined ? null : label_(scene, 0, 0, label, Math.round(h * 0.52));
  if (text) c.add(text);
  const set = (f: number, txt?: string) => {
    const fw = Math.max(0, Math.min(1, f)) * iw;
    g.clear();
    if (fw > 0) {
      const ww = Math.max(fw, ih); // keep the rounded ends round even when almost empty
      g.fillGradientStyle(0xfff2a4, 0xfff2a4, 0xf0a81c, 0xf0a81c, 1);
      g.fillRoundedRect(-w / 2 + pad, -ih / 2, ww, ih, r);
      g.fillStyle(0xffffff, 0.35).fillRoundedRect(-w / 2 + pad + r * 0.6, -ih / 2 + ih * 0.14, Math.max(0, ww - r * 1.2), ih * 0.22, ih * 0.11);
    }
    if (text && txt !== undefined) text.setText(txt);
  };
  set(frac);
  return { container: c, set };
}
const label_ = (scene: Phaser.Scene, x: number, y: number, t: string, size: number) => label(scene, x, y, t, size, '#FFFFFF', { font: NUMFONT });
