import Phaser from 'phaser';
import { CX_REPLACE, IMAGES, isLazy } from '../systems/assets';
import { generateUiTextures } from '../ui/textures';
import { label } from '../ui/components';
import { t } from '../systems/Localization';
import { BaseScene } from './BaseScene';

/** 01 Splash: brand logo reveal (logo art comes from the main menu reference) */
export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }
  // the loading screen (next scene) draws with these, so fetch them before it starts
  preload() { for (const k of ['logo', 'bg_main_menu', 'hud_pill', 'btn_green']) this.load.image(k, 'assets/' + IMAGES[k]); }
  create() {
    const W = this.scale.width, H = this.scale.height;
    this.add.rectangle(W / 2, H / 2, W, H, 0x062b75);
    const bg = this.add.image(W / 2, H * 0.45, 'logo').setAlpha(0);
    bg.setScale((W * 0.82) / bg.width);
    this.tweens.add({ targets: bg, alpha: 1, duration: 450, ease: 'Quad.out' });
    this.tweens.add({ targets: bg, scale: bg.scale * 1.05, duration: 1200, ease: 'Sine.out' });
    this.time.delayedCall(1100, () => {
      this.cameras.main.fadeEffect.start(true, 250, 6, 32, 75, true); // force: a fade-in still running must not swallow the transition
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Preload'));
    });
  }
}

/** 02 Loading */
export class PreloadScene extends BaseScene {
  constructor() { super('Preload'); }
  preload() {
    const W = this.scale.width, H = this.scale.height;
    generateUiTextures(this);
    this.W = W; this.H = H;
    this.bg('bg_main_menu').setTint(0x7788aa);
    const logo = this.add.image(W / 2, H * 0.3, 'logo');
    logo.setScale((W * 0.78) / logo.width);
    // just a calm "Yükleniyor…" caption (dots advance with real progress; tweens don't run while loading)
    const txt = label(this, W / 2, H * 0.8, t('loading'), 72);
    this.load.on('progress', (p: number) => txt.setText(t('loading').replace(/[.…]+$/, '') + '.'.repeat(1 + (Math.floor(p * 12) % 3))));
    for (const [k, p] of Object.entries(IMAGES)) if (!isLazy(k) && !this.textures.exists(k)) this.load.image(k, 'assets/' + p);
  }
  create() {
    // swap the Codex art in for the code-drawn placeholders (same keys, so every screen picks it up)
    for (const [src, dst] of Object.entries(CX_REPLACE)) {
      if (!this.textures.exists(`cx_${src}`)) continue;
      if (this.textures.exists(dst)) this.textures.remove(dst);
      this.textures.renameTexture(`cx_${src}`, dst);
    }
    this.go('Home');
  }
}
