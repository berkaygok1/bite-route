// Baloo 2 ExtraBold: chunky rounded display face WITH Turkish capitals (Lilita One has no Ğ/İ/Ş glyphs)
import balooLatin from '@fontsource/baloo-2/files/baloo-2-latin-800-normal.woff2?url';
import balooExt from '@fontsource/baloo-2/files/baloo-2-latin-ext-800-normal.woff2?url';
import fredoka600 from '@fontsource/fredoka/files/fredoka-latin-600-normal.woff2?url';
import fredoka600Ext from '@fontsource/fredoka/files/fredoka-latin-ext-600-normal.woff2?url';
import fredoka700 from '@fontsource/fredoka/files/fredoka-latin-700-normal.woff2?url';
import fredoka700Ext from '@fontsource/fredoka/files/fredoka-latin-ext-700-normal.woff2?url';

const LATIN = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
const EXT = 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1E00-1E9F,U+20A0-20C0,U+2C60-2C7F,U+A720-A7FF';

/**
 * Canvas text is rasterized once, so every glyph file must be downloaded BEFORE any text is drawn.
 * CSS @font-face with unicode-range only fetches the latin-ext file (İ Ş Ğ) lazily, which on phones left
 * Turkish capitals in a fallback font. Loading each FontFace explicitly forces both subsets in.
 */
export async function loadFonts() {
  const faces = [
    new FontFace('Baloo 2', `url(${balooLatin}) format('woff2')`, { weight: '800', unicodeRange: LATIN }),
    new FontFace('Baloo 2', `url(${balooExt}) format('woff2')`, { weight: '800', unicodeRange: EXT }),
    new FontFace('Fredoka', `url(${fredoka600}) format('woff2')`, { weight: '600', unicodeRange: LATIN }),
    new FontFace('Fredoka', `url(${fredoka600Ext}) format('woff2')`, { weight: '600', unicodeRange: EXT }),
    new FontFace('Fredoka', `url(${fredoka700}) format('woff2')`, { weight: '700', unicodeRange: LATIN }),
    new FontFace('Fredoka', `url(${fredoka700Ext}) format('woff2')`, { weight: '700', unicodeRange: EXT }),
  ];
  await Promise.all(faces.map(async (f) => { document.fonts.add(await f.load()); }));
}
