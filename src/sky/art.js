import { CAST } from '../sim/sky/cast.js';

/** Where Sky Isles' interface pictures are. (Plain URLs, so the page also runs as it is, without a bundler.) */
export const icon = (id) => new URL(`../assets/ui/icons/${id}.webp`, import.meta.url).href;
export const hud = (id) => new URL(`../assets/ui/hud/${id}.webp`, import.meta.url).href;
export const spell = (id) => new URL(`../assets/ui/spells/${id}.webp`, import.meta.url).href;
const portraitUrl = (id) => new URL(`../assets/ui/portraits/${id}.webp`, import.meta.url).href;

/** A hero's painted face. */
export const portrait = (id) => portraitUrl(`hp-${CAST[id].face}`);

/** Load the baked pictures (public/sky/, from `npm run sky-art`). */
export async function loadSprites(base = './sky/', onProgress = () => {}) {
  const atlas = await (await fetch(`${base}sky.json`)).json();
  let done = 0;
  const load = (name) =>
    new Promise((ok, no) => {
      const img = new Image();
      img.onload = () => (onProgress(++done / (atlas.pages.length * 2 - atlas.dayOnly.length)), ok(img));
      img.onerror = () => no(new Error(`Could not load ${name}`));
      img.src = `${base}${name}.webp`;
    });
  const [day, night] = await Promise.all(['day', 'night'].map((t) => Promise.all(atlas.pages.map((p) => (t === 'night' && atlas.dayOnly.includes(p) ? null : load(`${p}-${t}`))))));
  return { day, night, sprites: atlas.sprites };
}

/** A sprite as a picture for a card: `w` by `h` pixels, the sprite fitted inside. */
export function cardPicture(art, id, w = 150, h = 120) {
  const [page, x, y, sw, sh] = art.sprites[id];
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const k = Math.min(w / sw, h / sh);
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(art.day[page], x, y, sw, sh, (w - sw * k) / 2, h - sh * k, sw * k, sh * k);
  return c.toDataURL();
}
