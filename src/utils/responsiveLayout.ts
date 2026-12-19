/** Logical resolution: width fixed at 1080, height follows the device aspect (9:16 .. 9:20.5). */
export const DESIGN_W = 1080;

export const layout = { width: DESIGN_W, height: 1920, safeTop: 0, safeBottom: 0 };

export function computeLayout() {
  const vw = window.innerWidth || DESIGN_W, vh = window.innerHeight || 1920;
  const aspect = vh / vw;
  // portrait phones fill the screen; desktop/landscape gets a centered 9:16 viewport
  const h = Math.round(DESIGN_W * Math.min(Math.max(aspect, 16 / 9), 20.5 / 9));
  layout.height = h;
  const probe = document.getElementById('safe-probe');
  const scale = h / vh;
  if (probe && aspect >= 16 / 9) {
    const r = probe.getBoundingClientRect();
    layout.safeTop = Math.round(r.top * scale);
    layout.safeBottom = Math.round((vh - r.bottom) * scale);
  }
  layout.safeBottom = Math.max(layout.safeBottom, 16);
  return layout;
}

/** battery: menus redraw at 30 fps, gameplay at 60 (game must be created with fps.limit so the limited stepper runs) */
export function setFrameRate(game: { loop: { fpsLimit: number; _limitRate?: number } }, fps: number) {
  game.loop.fpsLimit = fps;
  (game.loop as { _limitRate: number })._limitRate = 1000 / fps;
}
