import Phaser from 'phaser';
import { courierArt, CX_REPLACE, IMAGES, isLazy } from '../systems/assets';
import { countryOf } from '../data/gameData';
import { save } from '../systems/SaveManager';
import { generateUiTextures } from '../ui/textures';
import { label } from '../ui/components';
import { t } from '../systems/Localization';
import { BaseScene } from './BaseScene';

/** 01 Splash: brand logo reveal (logo art comes from the main menu reference) */
export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }
  // the loading screen (next scene) draws with these, so fetch them before it starts
  preload() { for (const k of ['logo', 'bg_main_menu', 'hud_pill', 'btn_green']) this.load.image(k, 'assets/' + IMAGES[k]); }
  create() { this.scene.start('Preload'); } // it shows the same centred logo, so no waiting here
}

/** 02 Loading */
export class PreloadScene extends BaseScene {
  constructor() { super('Preload'); }
  preload() {
    const W = this.scale.width, H = this.scale.height;
    generateUiTextures(this);
    this.W = W; this.H = H;
    this.bg('bg_main_menu').setTint(0x7788aa);
    const logo = this.add.image(W / 2, H / 2, 'logo'); // centred on the screen, where the splash left it
    logo.setScale((W * 0.78) / logo.width);
    // just a calm "Yükleniyor…" caption (dots advance with real progress; tweens don't run while loading)
    const txt = label(this, W / 2, H * 0.8, t('loading'), 72);
    this.load.on('progress', (p: number) => txt.setText(t('loading').replace(/[.…]+$/, '') + '.'.repeat(1 + (Math.floor(p * 12) % 3))));
    const now = [countryOf(save().data.currentLevel).bg, ...courierArt(save().data.couriers.selected)]; // what the home screen and the first level need
    for (const [k, p] of Object.entries(IMAGES)) if ((!isLazy(k) || now.includes(k)) && !this.textures.exists(k)) this.load.image(k, 'assets/' + p);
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
