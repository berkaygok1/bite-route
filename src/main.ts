import Phaser from 'phaser';
import { Capacitor } from '@capacitor/core';
import { audio } from './systems/AudioManager';
import { loadFonts } from './systems/fonts';
import { computeLayout, DESIGN_W } from './utils/responsiveLayout';
import { SCENES } from './scenes';
import { crashGuard } from './systems/crashGuard';

async function boot() {
  if (Capacitor.isNativePlatform()) void import('./systems/liveUpdate').then((m) => m.liveUpdate()).catch(() => { /* offline: keep the current build */ });
  // make sure the display fonts (incl. Turkish glyphs) are ready before any text is rasterized
  try { await loadFonts(); } catch { /* fall back to system fonts */ }
  const { height } = computeLayout();
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#062B75',
    width: DESIGN_W,
    height,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    // phones: no MSAA at full 1080p (textures stay smoothly filtered), and ask for the fast GPU path (mid-range Android stuttered)
    render: { antialias: false, antialiasGL: false, mipmapFilter: 'LINEAR_MIPMAP_LINEAR', roundPixels: false, powerPreference: 'high-performance' },
    input: { activePointers: 1 },
    physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 0 }, debug: false } }, // arcade side games (top-down: no gravity)
    disableContextMenu: true,
    fps: { limit: 60 }, // stepLimitFPS mode: scenes lower it to save battery (see setFrameRate)
    scene: SCENES,
  });
  const unlock = () => audio.unlock();
  window.addEventListener('pointerdown', unlock, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { game.loop.sleep(); audio.suspend(); } else { game.loop.wake(); audio.resume(); }
  });
  crashGuard(game);
  (window as any).__game = game;
  if (import.meta.env.DEV) void import('./qa'); // automated navigation/overlap checks, dev builds only
}
boot();
