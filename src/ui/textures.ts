import Phaser from 'phaser';

/**
 * Procedurally rendered UI materials matching the reference look (gold rims, glossy enamel, bottom extrusion).
 * Generated once at load into canvas textures; used through NineSlice so they scale without distortion.
 */
type Ctx = CanvasRenderingContext2D;

export const PALETTE = {
  green: ['#9CFF7A', '#3FE04A', '#13C832', '#007B24'],
  blue: ['#5FB8FF', '#1689F8', '#0755C8', '#062B75'],
  gold: ['#FFF6B8', '#FFD84A', '#FFC52B', '#C9730A'],
  red: ['#FF8A7C', '#F52B21', '#D11F18', '#A21512'],
  gray: ['#E6EAF0', '#AEB7C2', '#8792A0', '#56606D'],
  pink: ['#FF8BE8', '#F31FC9', '#C90FA0', '#7E0866'],
};

function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function vgrad(ctx: Ctx, y0: number, y1: number, stops: [number, string][]) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [o, c] of stops) g.addColorStop(o, c);
  return g;
}

function make(scene: Phaser.Scene, key: string, w: number, h: number, draw: (ctx: Ctx) => void) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w, h)!;
  draw(tex.getContext());
  tex.refresh();
}

const goldRim: [number, string][] = [[0, '#FFF6B8'], [0.35, '#FFD84A'], [0.7, '#F0A81C'], [1, '#B75C05']];

function pill(ctx: Ctx, w: number, h: number, colors: string[], r: number) {
  // drop shadow
  ctx.fillStyle = 'rgba(3,18,60,0.45)';
  rr(ctx, 4, 12, w - 8, h - 14, r); ctx.fill();
  // gold rim
  ctx.fillStyle = vgrad(ctx, 0, h - 10, goldRim);
  rr(ctx, 2, 2, w - 4, h - 12, r); ctx.fill();
  // dark inner edge
  ctx.fillStyle = colors[3];
  rr(ctx, 9, 9, w - 18, h - 26, r - 7); ctx.fill();
  // body with bottom extrusion
  ctx.fillStyle = vgrad(ctx, 11, h - 22, [[0, colors[0]], [0.35, colors[1]], [0.72, colors[2]], [1, colors[2]]]);
  rr(ctx, 11, 11, w - 22, h - 36, r - 9); ctx.fill();
  // gloss
  ctx.fillStyle = vgrad(ctx, 14, h * 0.5, [[0, 'rgba(255,255,255,0.65)'], [1, 'rgba(255,255,255,0.02)']]);
  rr(ctx, 22, 15, w - 44, (h - 36) * 0.42, (r - 14) * 0.8); ctx.fill();
}

function panelTex(ctx: Ctx, w: number, h: number, r: number, inner: [number, string][], recess = false) {
  ctx.fillStyle = 'rgba(3,18,60,0.5)';
  rr(ctx, 4, 10, w - 8, h - 12, r); ctx.fill();
  ctx.fillStyle = vgrad(ctx, 0, h - 8, goldRim);
  rr(ctx, 2, 2, w - 4, h - 10, r); ctx.fill();
  ctx.fillStyle = '#8A4A06';
  rr(ctx, 10, 10, w - 20, h - 26, r - 8); ctx.fill();
  ctx.fillStyle = vgrad(ctx, 12, h - 18, inner);
  rr(ctx, 12, 12, w - 24, h - 30, r - 10); ctx.fill();
  if (recess) {
    ctx.fillStyle = vgrad(ctx, 12, 60, [[0, 'rgba(0,10,40,0.55)'], [1, 'rgba(0,10,40,0)']]);
    rr(ctx, 12, 12, w - 24, 50, r - 10); ctx.fill();
  } else {
    ctx.fillStyle = vgrad(ctx, 12, 50, [[0, 'rgba(255,255,255,0.7)'], [1, 'rgba(255,255,255,0)']]);
    rr(ctx, 18, 14, w - 36, 34, r - 14); ctx.fill();
  }
}

function star(ctx: Ctx, cx: number, cy: number, R: number, r: number, points = 5) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    const rad = i % 2 ? r : R;
    ctx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
  }
  ctx.closePath();
}

export function generateUiTextures(scene: Phaser.Scene) {
  for (const [name, colors] of Object.entries(PALETTE)) make(scene, `btn_${name}`, 300, 160, (c) => pill(c, 300, 160, colors, 70));
  make(scene, 'btn_sq_green', 200, 200, (c) => pill(c, 200, 200, PALETTE.green, 46));
  make(scene, 'btn_sq_blue', 200, 200, (c) => pill(c, 200, 200, PALETTE.blue, 46));
  make(scene, 'btn_sq_ivory', 200, 200, (c) => pill(c, 200, 200, ['#FFFFFF', '#FFF7E4', '#FFEDC4', '#D9B676'], 46));

  make(scene, 'panel_ivory', 240, 240, (c) => panelTex(c, 240, 240, 52, [[0, '#FFFDF4'], [0.5, '#FFF3D5'], [1, '#F6DFAE']]));
  make(scene, 'panel_blue', 240, 240, (c) => panelTex(c, 240, 240, 52, [[0, '#1F6FDE'], [0.5, '#0B47B0'], [1, '#062B75']], true));
  make(scene, 'panel_board', 240, 240, (c) => panelTex(c, 240, 240, 52, [[0, '#0E3A92'], [0.5, '#0A2E7A'], [1, '#07235F']], true));
  make(scene, 'hud_pill', 240, 100, (c) => {
    c.fillStyle = vgrad(c, 0, 100, goldRim); rr(c, 2, 4, 236, 92, 46); c.fill();
    c.fillStyle = vgrad(c, 10, 90, [[0, '#0B3A8F'], [1, '#05205A']]); rr(c, 8, 10, 224, 80, 40); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.12)'; rr(c, 16, 14, 208, 28, 14); c.fill();
  });
  make(scene, 'hud_pill_ivory', 240, 100, (c) => {
    c.fillStyle = vgrad(c, 0, 100, goldRim); rr(c, 2, 4, 236, 92, 46); c.fill();
    c.fillStyle = vgrad(c, 10, 90, [[0, '#FFFDF2'], [1, '#F3DCA8']]); rr(c, 8, 10, 224, 80, 40); c.fill();
  });
  make(scene, 'hud_bar', 64, 200, (c) => {
    c.fillStyle = vgrad(c, 0, 200, [[0, '#0A3C9E'], [0.8, '#062B75'], [1, '#041C52']]); c.fillRect(0, 0, 64, 200);
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, 194, 64, 6);
  });
  make(scene, 'banner', 640, 180, (c) => {
    c.fillStyle = 'rgba(3,18,60,0.5)'; rr(c, 6, 16, 628, 160, 80); c.fill();
    c.fillStyle = vgrad(c, 0, 168, goldRim); rr(c, 2, 2, 636, 168, 82); c.fill();
    c.fillStyle = '#7A3E05'; rr(c, 12, 12, 616, 146, 72); c.fill();
    c.fillStyle = vgrad(c, 14, 156, [[0, '#3C8BF2'], [0.45, '#0B57CC'], [1, '#05256A']]); rr(c, 15, 15, 610, 140, 70); c.fill();
    c.fillStyle = vgrad(c, 16, 80, [[0, 'rgba(255,255,255,0.45)'], [1, 'rgba(255,255,255,0)']]); rr(c, 40, 18, 560, 56, 28); c.fill();
  });
  make(scene, 'laurel', 120, 150, (c) => {
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * 0.62 + i * 0.32, cx = 95 + Math.cos(a) * 70, cy = 128 + Math.sin(a) * -100 * 0.95;
      c.save(); c.translate(cx, cy); c.rotate(a + Math.PI * 0.75);
      c.fillStyle = vgrad(c, -18, 18, [[0, '#FFF2A4'], [0.5, '#FFC52B'], [1, '#B75C05']]);
      c.beginPath(); c.ellipse(0, 0, 26, 12, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#8A4A06'; c.lineWidth = 2.5; c.stroke(); c.restore();
    }
    c.strokeStyle = '#B75C05'; c.lineWidth = 6; c.beginPath(); c.arc(95, 128, 90, Math.PI * 1.05, Math.PI * 1.6); c.stroke();
  });
  make(scene, 'tile', 200, 200, (c) => {
    c.fillStyle = '#041640'; rr(c, 4, 6, 192, 192, 38); c.fill();
    c.fillStyle = vgrad(c, 6, 190, [[0, '#3A73DA'], [0.12, '#245CC4'], [0.6, '#16449E'], [1, '#0D3080']]); rr(c, 6, 6, 188, 184, 36); c.fill();
    c.fillStyle = vgrad(c, 14, 185, [[0, '#1E55B8'], [1, '#0E347F']]); rr(c, 14, 16, 172, 166, 30); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.10)'; rr(c, 22, 20, 156, 40, 20); c.fill();
  });
  make(scene, 'tile_glow', 220, 220, (c) => {
    c.shadowColor = '#FFD84A'; c.shadowBlur = 22; c.lineWidth = 10; c.strokeStyle = '#FFE680';
    rr(c, 14, 14, 192, 192, 40); c.stroke();
  });
  make(scene, 'star', 128, 128, (c) => {
    c.fillStyle = '#9A4A00'; star(c, 64, 68, 62, 28); c.fill();
    c.fillStyle = vgrad(c, 6, 120, [[0, '#FFF6B0'], [0.45, '#FFD23A'], [1, '#F29A0E']]); star(c, 64, 64, 56, 25); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.55)'; star(c, 56, 52, 22, 9); c.fill();
  });
  make(scene, 'star_empty', 128, 128, (c) => {
    c.fillStyle = '#4B5563'; star(c, 64, 68, 62, 28); c.fill();
    c.fillStyle = vgrad(c, 6, 120, [[0, '#D9DEE6'], [1, '#8C96A4']]); star(c, 64, 64, 56, 25); c.fill();
  });
  make(scene, 'gem', 112, 100, (c) => {
    const pts = [[56, 96], [4, 36], [24, 8], [88, 8], [108, 36]];
    c.fillStyle = '#7E0866'; c.beginPath(); pts.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); c.fill();
    const facets: [number[][], string][] = [
      [[[24, 12], [88, 12], [76, 34], [36, 34]], '#FFB8F2'], [[[8, 36], [36, 34], [56, 88]], '#E01CB8'], [[[36, 34], [76, 34], [56, 88]], '#F757D8'],
      [[[76, 34], [104, 36], [56, 88]], '#B10B8E'], [[[8, 36], [24, 12], [36, 34]], '#FF7FE3'], [[[88, 12], [104, 36], [76, 34]], '#D514AF'],
    ];
    for (const [poly, col] of facets) { c.fillStyle = col; c.beginPath(); poly.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,0.8)'; c.beginPath(); c.ellipse(40, 20, 10, 4, -0.3, 0, Math.PI * 2); c.fill();
  });
  make(scene, 'check', 100, 100, (c) => {
    c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(50, 52, 46, 0, Math.PI * 2); c.fill();
    c.fillStyle = vgrad(c, 8, 92, [[0, '#7CFF62'], [0.5, '#13C832'], [1, '#007B24']]); c.beginPath(); c.arc(50, 50, 40, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#FFFFFF'; c.lineWidth = 12; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(30, 52); c.lineTo(45, 66); c.lineTo(72, 36); c.stroke();
  });
  make(scene, 'glow', 256, 256, (c) => {
    const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 256, 256);
  });
  make(scene, 'spark', 64, 64, (c) => {
    c.fillStyle = '#FFFFFF'; star(c, 32, 32, 30, 6, 4); c.fill();
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 14); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  });
  make(scene, 'dot', 32, 32, (c) => { c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(16, 16, 15, 0, Math.PI * 2); c.fill(); });
  make(scene, 'confetti', 24, 14, (c) => { c.fillStyle = '#FFFFFF'; rr(c, 0, 0, 24, 14, 4); c.fill(); });
  make(scene, 'shine', 80, 220, (c) => {
    const g = c.createLinearGradient(0, 0, 80, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 80, 220);
  });
  for (const [k, colors] of [['node_green', PALETTE.green], ['node_gray', PALETTE.gray], ['node_gold', PALETTE.gold]] as const) {
    make(scene, k, 180, 170, (c) => {
      c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(90, 132, 84, 34, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = k === 'node_gray' ? '#5C6470' : '#8A5A1A'; c.beginPath(); c.ellipse(90, 112, 84, 46, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = vgrad(c, 40, 150, goldRim); c.beginPath(); c.ellipse(90, 96, 84, 50, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = vgrad(c, 50, 140, [[0, colors[0]], [0.5, colors[1]], [1, colors[3]]]); c.beginPath(); c.ellipse(90, 92, 72, 42, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.4)'; c.beginPath(); c.ellipse(80, 72, 46, 14, 0, 0, Math.PI * 2); c.fill();
    });
  }
  make(scene, 'clip', 110, 70, (c) => {
    c.fillStyle = vgrad(c, 0, 70, goldRim); rr(c, 5, 22, 100, 40, 12); c.fill();
    c.strokeStyle = '#B75C05'; c.lineWidth = 9; c.beginPath(); c.arc(55, 22, 16, Math.PI, 0); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.5)'; rr(c, 14, 26, 82, 10, 5); c.fill();
  });
  make(scene, 'ice', 200, 200, (c) => {
    c.fillStyle = 'rgba(170,225,255,0.42)'; rr(c, 10, 10, 180, 180, 30); c.fill();
    c.strokeStyle = 'rgba(235,250,255,0.95)'; c.lineWidth = 8; rr(c, 12, 12, 176, 176, 28); c.stroke();
    c.fillStyle = vgrad(c, 14, 80, [[0, 'rgba(255,255,255,0.75)'], [1, 'rgba(255,255,255,0)']]); rr(c, 22, 18, 156, 60, 22); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); c.moveTo(150, 150); c.lineTo(176, 120); c.lineTo(176, 166); c.closePath(); c.fill();
  });
  make(scene, 'ice_crack', 200, 200, (c) => {
    c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = 5; c.lineCap = 'round';
    for (const seg of [[[100, 100], [60, 40], [40, 30]], [[100, 100], [150, 60]], [[100, 100], [130, 160], [120, 185]], [[100, 100], [40, 130]]]) {
      c.beginPath(); seg.forEach(([x, y]) => c.lineTo(x, y)); c.stroke();
    }
  });
  make(scene, 'obs_burnt', 200, 200, (c) => {
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(100, 150, 70, 22, 0, 0, Math.PI * 2); c.fill();
    const g = c.createRadialGradient(80, 80, 10, 100, 110, 80); g.addColorStop(0, '#5A3A2A'); g.addColorStop(0.6, '#2A1A14'); g.addColorStop(1, '#100807');
    c.fillStyle = g; c.beginPath();
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2, r = 62 + (i % 2 ? 10 : -4); c.lineTo(100 + Math.cos(a) * r, 108 + Math.sin(a) * r * 0.85); }
    c.closePath(); c.fill();
    for (const [x, y] of [[80, 90], [120, 120], [105, 80], [70, 125]]) { c.fillStyle = '#FF7A1A'; c.beginPath(); c.arc(x, y, 5, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,0.18)'; c.beginPath(); c.ellipse(80, 70, 26, 10, -0.4, 0, Math.PI * 2); c.fill();
  });
  make(scene, 'arrow', 60, 60, (c) => {
    c.strokeStyle = '#FFE680'; c.lineWidth = 10; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(18, 10); c.lineTo(42, 30); c.lineTo(18, 50); c.stroke();
  });
  make(scene, 'hand', 140, 170, (c) => {
    c.save(); c.translate(70, 85); c.rotate(-0.35); c.translate(-70, -85);
    c.fillStyle = '#FFFFFF'; c.strokeStyle = '#3A4A6A'; c.lineWidth = 5;
    c.beginPath();
    c.moveTo(56, 10); c.arcTo(76, 10, 76, 30, 14); c.lineTo(76, 72);
    c.arcTo(96, 64, 104, 84, 12); c.arcTo(122, 82, 124, 104, 12); c.lineTo(124, 130);
    c.quadraticCurveTo(122, 160, 88, 164); c.lineTo(62, 164); c.quadraticCurveTo(30, 160, 24, 128);
    c.lineTo(16, 104); c.quadraticCurveTo(14, 88, 30, 90); c.lineTo(42, 104); c.lineTo(42, 30); c.arcTo(42, 10, 56, 10, 14);
    c.closePath(); c.fill(); c.stroke();
    c.fillStyle = 'rgba(160,180,210,0.35)'; rr(c, 48, 120, 60, 26, 10); c.fill();
    c.restore();
  });
  make(scene, 'lock_small', 80, 96, (c) => {
    c.strokeStyle = '#9A6A10'; c.lineWidth = 12; c.beginPath(); c.arc(40, 40, 22, Math.PI, 0); c.stroke();
    c.fillStyle = vgrad(c, 38, 92, goldRim); rr(c, 6, 38, 68, 54, 14); c.fill();
    c.fillStyle = '#5A3A08'; c.beginPath(); c.arc(40, 58, 8, 0, Math.PI * 2); c.fill(); c.fillRect(36, 60, 8, 18);
  });
}
