import { CAST } from '../sim/sky/cast.js';

/** Where Sky Isles' interface pictures are. (Plain URLs, so the page also runs as it is, without a bundler.) */
const softUrl = (id) => new URL(`../assets/ui/soft/${id}.webp`, import.meta.url).href;
/** The clay icons, sculpted in scripts/sky-art/traced/ui.js. */
export const icon = (id) => softUrl(`so-${id}`);
export const spell = (id) => new URL(`../assets/ui/spells/${id}.webp`, import.meta.url).href;
const portraitUrl = (id) => new URL(`../assets/ui/portraits/${id}.webp`, import.meta.url).href;

/** Faces drawn from the model, for whoever has no painted portrait (set once the pictures are in). */
const faces = {};
/** A hero's painted face. */
export const portrait = (id) => (CAST[id].face ? portraitUrl(`hp-${CAST[id].face}`) : (faces[id] ?? icon('ui-btn-heroes')));

/** What the home isle wears, by the real calendar. */
export const season = (d = new Date()) => ['-winter', '-winter', '', '', '', '', '', '', '-autumn', '-autumn', '-autumn', '-winter'][d.getMonth()];

/**
 * The baked pictures (public/sky/, from `npm run sky-art`). Sheets in the 'core' group are loaded before the game starts; the rest the first
 * time something on them is asked for. `loads` goes up with every sheet that comes in, so the interface knows to draw again.
 */
class Atlas {
  constructor(base, atlas) {
    this.base = base;
    Object.assign(this, { pages: atlas.pages, groups: atlas.groups, dayOnly: atlas.dayOnly, sprites: atlas.sprites });
    this.day = atlas.pages.map(() => null);
    this.night = atlas.pages.map(() => null);
    this.asked = new Set();
    this.pictures = {};
    this.loads = 0;
  }

  /** Load a sheet by day and, if it has one, by night. */
  load(page) {
    if (this.asked.has(page)) return this.waiting?.[page] ?? Promise.resolve();
    this.asked.add(page);
    const name = this.pages[page];
    const one = (t) => new Promise((ok, no) => {
      const img = new Image();
      img.onload = () => ok(img);
      img.onerror = () => no(new Error(`Could not load ${name}`));
      img.src = `${this.base}${name}-${t}.webp`;
    });
    const all = Promise.all([one('day'), this.dayOnly.includes(name) ? null : one('night')]).then(([d, n]) => {
      this.day[page] = d;
      this.night[page] = n;
      this.loads++;
    });
    return ((this.waiting ??= {})[page] = all);
  }

  /** Load every sheet of a group ('town', 'land-frost'…). */
  want(group) {
    return Promise.all(this.groups.map((g, i) => (g === group ? this.load(i) : null)));
  }

  /** Is this picture in? If not, it's on its way. */
  has(id) {
    const s = this.sprites[id];
    if (!s) return false;
    if (this.day[s[0]]) return true;
    this.load(s[0]).catch(() => 0);
    return false;
  }

  /** A sprite as a picture for a card, `w` by `h` pixels with the sprite fitted inside; nothing to see till its sheet is in. */
  picture(id, w = 150, h = 120, fit = 1) {
    const key = `${id}/${w}/${h}/${fit}`;
    if (this.pictures[key]) return this.pictures[key];
    if (!this.has(id)) return 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
    const [page, x, y, sw, sh] = this.sprites[id];
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const k = Math.min(w / sw, h / sh) * fit, g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(this.day[page], x, y, sw, sh, (w - sw * k) / 2, fit > 1 ? 0 : h - sh * k, sw * k, sh * k);
    return (this.pictures[key] = c.toDataURL());
  }
}

export async function loadSprites(base = './sky/', onProgress = () => {}) {
  const art = new Atlas(base, await (await fetch(`${base}sky.json`)).json());
  const first = art.pages.map((name, i) => i).filter((i) => art.groups[i] === 'core' || art.pages[i] === `isle-home${season()}`);
  let done = 0;
  await Promise.all(first.map((i) => art.load(i).then(() => onProgress(++done / first.length))));
  for (const id in CAST) if (!CAST[id].face) {
    faces[id] = art.picture(`${id}-front-idle`, 120, 120, 1.7);
    art.want('book').then(() => (faces[id] = art.picture(`big-${id}`, 200, 200, 1.9)), () => 0);
  }
  return art;
}
