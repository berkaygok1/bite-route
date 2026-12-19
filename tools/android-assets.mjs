// Regenerates Android launcher icons + splash images from public/assets/ui/logo.png,
// keeping each existing file's size (as created by `npx cap add android`).
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const RES = path.join(ROOT, 'android/app/src/main/res');
const LOGO = path.join(ROOT, 'public/assets/ui/logo.png');

const bg = (w, h, round = false, radius = 0) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
  <defs><radialGradient id="g" cx="50%" cy="38%" r="75%"><stop offset="0" stop-color="#1F7BEA"/><stop offset="0.6" stop-color="#0755C8"/><stop offset="1" stop-color="#062B75"/></radialGradient></defs>
  ${round ? `<circle cx="${w / 2}" cy="${h / 2}" r="${w / 2}" fill="url(#g)"/>` : `<rect width="${w}" height="${h}" rx="${radius}" fill="url(#g)"/>`}
</svg>`);

// The reference crops the right laurel; mirror the complete left laurel onto the right edge (logo-pixel coordinates).
const { width: LW, height: LH } = await sharp(LOGO).metadata();
const laurel = await sharp(LOGO).extract({ left: 0, top: 270, width: 160, height: 300 }).flop().toBuffer();
const LOGO_FIXED = await sharp({ create: { width: LW + 95, height: LH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite([
    { input: await sharp(LOGO).extract({ left: 0, top: 0, width: LW - 20, height: LH }).toBuffer(), left: 0, top: 0 }, // drop the hard cut edge
    { input: laurel, left: LW + 95 - 160, top: 270 },
  ]).png().toBuffer();
const logoAt = (maxW, maxH) => sharp(LOGO_FIXED).resize(Math.round(maxW), Math.round(maxH), { fit: 'inside' }).toBuffer();

async function render(file) {
  const { width: w, height: h } = await sharp(file).metadata();
  const name = path.basename(file);
  let base, logo;
  if (name === 'ic_launcher_foreground.png') {
    base = sharp({ create: { width: w, height: h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } });
    logo = await logoAt(w * 0.62, h * 0.62); // adaptive icon safe zone is the central 66dp of 108dp
  } else if (name.startsWith('ic_launcher')) {
    base = sharp(bg(w, h, name === 'ic_launcher_round.png', w * 0.18));
    logo = await logoAt(w * 0.86, h * 0.86);
  } else {
    base = sharp(bg(w, h));
    logo = await logoAt(Math.min(w * 0.78, h * 0.9 * 1.45), h * 0.5);
  }
  const out = await base.composite([{ input: logo, gravity: 'center' }]).png().toBuffer();
  fs.writeFileSync(file, out);
  return `${path.relative(RES, file)} ${w}x${h}`;
}

const files = [];
for (const dir of fs.readdirSync(RES)) {
  for (const f of fs.readdirSync(path.join(RES, dir))) if (/^(ic_launcher(_round|_foreground)?|splash)\.png$/.test(f)) files.push(path.join(RES, dir, f));
}
for (const f of files) console.log(await render(f));

// adaptive icon background + Android 12+ system splash colour
const bgXml = path.join(RES, 'values/ic_launcher_background.xml');
fs.writeFileSync(bgXml, fs.readFileSync(bgXml, 'utf8').replace(/#[0-9A-Fa-f]{6}/, '#0755C8'));
const styles = path.join(RES, 'values/styles.xml');
let st = fs.readFileSync(styles, 'utf8');
if (!st.includes('windowSplashScreenBackground')) {
  st = st.replace('<item name="android:background">@drawable/splash</item>', '<item name="android:background">@drawable/splash</item>\n        <item name="windowSplashScreenBackground">#062B75</item>');
  fs.writeFileSync(styles, st);
}
