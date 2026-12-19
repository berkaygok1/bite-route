// Regenerates Android launcher icons + splash images, keeping each existing file's size
// (as created by `npx cap add android`). Icon: art/generated/brand/app_icon_gigi.png, splash: public/assets/ui/logo.webp.
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const RES = path.join(ROOT, 'android/app/src/main/res');
const ICON = path.join(ROOT, 'art/generated/brand/app_icon_gigi.png');
const LOGO = path.join(ROOT, 'public/assets/ui/logo.webp');

const splashBg = (w, h) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
  <defs><radialGradient id="g" cx="50%" cy="40%" r="75%"><stop offset="0" stop-color="#1F7BEA"/><stop offset="0.6" stop-color="#0755C8"/><stop offset="1" stop-color="#062B75"/></radialGradient></defs>
  <rect width="${w}" height="${h}" fill="url(#g)"/></svg>`);
const mask = (w, h, round) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${round
  ? `<circle cx="${w / 2}" cy="${h / 2}" r="${w / 2}"/>` : `<rect width="${w}" height="${h}" rx="${w * 0.18}"/>`}</svg>`);

async function render(file) {
  const { width: w, height: h } = await sharp(file).metadata();
  const name = path.basename(file);
  let out;
  if (name === 'ic_launcher_foreground.png') {
    // adaptive icon: full-bleed art, the launcher applies its own mask
    out = await sharp(ICON).resize(w, h).png().toBuffer();
  } else if (name.startsWith('ic_launcher')) {
    out = await sharp(ICON).resize(w, h).composite([{ input: mask(w, h, name === 'ic_launcher_round.png'), blend: 'dest-in' }]).png().toBuffer();
  } else {
    const logo = await sharp(LOGO).resize(Math.round(Math.min(w * 0.78, h * 1.2)), Math.round(h * 0.5), { fit: 'inside' }).toBuffer();
    out = await sharp(splashBg(w, h)).composite([{ input: logo, gravity: 'center' }]).png().toBuffer();
  }
  fs.writeFileSync(file, out);
  return `${path.relative(RES, file)} ${w}x${h}`;
}

for (const dir of fs.readdirSync(RES)) {
  for (const f of fs.readdirSync(path.join(RES, dir))) {
    if (/^(ic_launcher(_round|_foreground)?|splash)\.png$/.test(f)) console.log(await render(path.join(RES, dir, f)));
  }
}

// adaptive icon background (hidden behind full-bleed foreground) + Android 12+ system splash colour
const bgXml = path.join(RES, 'values/ic_launcher_background.xml');
fs.writeFileSync(bgXml, fs.readFileSync(bgXml, 'utf8').replace(/#[0-9A-Fa-f]{6}/, '#0755C8'));
const styles = path.join(RES, 'values/styles.xml');
let st = fs.readFileSync(styles, 'utf8');
if (!st.includes('windowSplashScreenBackground')) {
  st = st.replace('<item name="android:background">@drawable/splash</item>', '<item name="android:background">@drawable/splash</item>\n        <item name="windowSplashScreenBackground">#062B75</item>');
  fs.writeFileSync(styles, st);
}
