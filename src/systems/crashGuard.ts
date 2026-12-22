import Phaser from 'phaser';

/**
 * Phaser asks for the next frame only after the current one succeeds, so a single uncaught error used to stop the game for good
 * (a frozen popup, or a plain navy screen when it happened while a screen was opening). This keeps the loop alive and goes
 * back to the main menu when no screen survived, or when the same screen keeps failing.
 */
export function crashGuard(game: Phaser.Game) {
  let burst = 0, last = 0;
  window.addEventListener('error', (e) => {
    if (!e.error) return; // a failed image or script download, not a crash
    const now = performance.now();
    burst = now - last < 1000 ? burst + 1 : 1;
    last = now;
    setTimeout(() => {
      if (document.hidden) return; // the loop is asleep on purpose; it wakes with the app
      game.loop.sleep(); game.loop.wake();
      const S = Phaser.Scenes;
      const list = game.scene.scenes.filter((s) => s.sys.settings.status > S.INIT && s.sys.settings.status < S.SHUTDOWN);
      const alive = list.some((s) => s.sys.settings.status === S.RUNNING || s.sys.settings.status === S.LOADING);
      if ((alive && burst < 5) || !game.textures.exists('btn_green')) return; // still playable, or the menu's art is not loaded yet
      burst = 0;
      for (const s of list) game.scene.stop(s);
      game.scene.start('Home');
    });
  });
}
