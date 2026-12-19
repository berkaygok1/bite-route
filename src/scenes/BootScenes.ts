import Phaser from 'phaser';
import { IMAGES } from '../systems/assets';
import { generateUiTextures } from '../ui/textures';
import { label, nine } from '../ui/components';
import { BaseScene } from './BaseScene';

/** 01 Splash: brand logo reveal (logo art comes from the main menu reference) */
export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }
  // the loading screen (next scene) draws with these, so fetch them before it starts
  preload() { for (const k of ['bg_main_menu', 'hud_pill', 'btn_green']) this.load.image(k, 'assets/' + IMAGES[k]); }
  create() {
    const W = this.scale.width, H = this.scale.height;
    this.add.rectangle(W / 2, H / 2, W, H, 0x062b75);
    // show only the BITE ROUTE logo region of the menu art (ref x 60..500, y 80..370), centered
    const bg = this.add.image(W / 2, H * 0.45, 'bg_main_menu');
    const k = bg.width / 557;
    bg.setCrop(60 * k, 80 * k, 440 * k, 290 * k);
    bg.setOrigin(280 / 557, 225 / 941).setScale((W * 0.85) / (440 * k)).setAlpha(0);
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
    const barW = W * 0.7;
    nine(this, W / 2, H * 0.82, 'hud_pill', barW + 30, 90, 44);
    const fill = this.add.nineslice(W / 2 - barW / 2, H * 0.82 - 4, 'btn_green', undefined, 80, 64, 30, 30, 30, 30).setOrigin(0, 0.5);
    const txt = label(this, W / 2, H * 0.76, '0%', 60);
    this.load.on('progress', (p: number) => { fill.width = Math.max(80, barW * p); txt.setText(`${Math.round(p * 100)}%`); });
    for (const [k, p] of Object.entries(IMAGES)) if (!this.textures.exists(k)) this.load.image(k, 'assets/' + p);
  }
  create() {
    for (const k of Object.keys(IMAGES)) this.textures.get(k).setFilter(Phaser.Textures.FilterMode.LINEAR);
    this.go('MainMenu');
  }
}
