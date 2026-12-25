/**
 * The painted 2D art in src/assets/ui/, looked up by entry ID (`hp-ranger-2`, `in-fight`). The icons, spells and
 * interface pieces are drawn in code, in the models' own style and colours (scripts/ui-art/, `npm run ui-art`); the
 * hero portraits, crest and landscapes came from the prompt pack in art/gemini/ (scripts/import-gemini-art.py).
 * Vite bundles only the files something here (or the CSS) actually uses.
 */
const byId = (files) => Object.fromEntries(Object.entries(files).map(([path, url]) => [path.split('/').pop().replace(/\.\w+$/, ''), url]));

/** Hero portraits by ID (hp-<class>-<n>). */
export const PORTRAITS = byId(import.meta.glob('../assets/ui/portraits/*.webp', { eager: true, query: '?url', import: 'default' }));
/** Interface icons by ID (in-*, bk-*, seal-*, res-*, ui-btn-*). */
export const ICONS = byId(import.meta.glob('../assets/ui/icons/*.webp', { eager: true, query: '?url', import: 'default' }));

/** The Realm phone HUD's pieces by ID (ui-top-*, ui-dock-*, ui-btn-confirm-check, ui-filter-*…; see RealmHud.js). */
export const HUD_ART = byId(import.meta.glob('../assets/ui/hud/*.webp', { eager: true, query: '?url', import: 'default' }));
/** Spell icons by ID (sp-*). */
export const SPELL_ART = byId(import.meta.glob('../assets/ui/spells/*.webp', { eager: true, query: '?url', import: 'default' }));
/** Each Realm class's portraits (REALM.classes key → the ID's class part). */
const CLASS_ART = { manAtArms: 'man-at-arms', ranger: 'ranger', rogue: 'rogue' };
/** The portraits of women, and the names in REALM.names that are women's, so a hero's face fits their name. */
const WOMEN_ART = new Set(['hp-man-at-arms-2', 'hp-man-at-arms-4', 'hp-ranger-2', 'hp-rogue-2']);
const WOMEN_NAMES = new Set(['Brenna', 'Edith', 'Gwen', 'Isolde', 'Linnet', 'Nell', 'Sabine', 'Tamsin', 'Yvaine', 'Maud']);

/**
 * A Realm hero's painted portrait: one of its class's, a woman's for a woman's name, the same one every time for the
 * same hero. Null for a class with none yet (the caller falls back to the hero's sprite).
 */
export function heroPortrait(hero) {
  const prefix = `hp-${CLASS_ART[hero.cls] ?? hero.cls}-`;
  const all = Object.keys(PORTRAITS).filter((id) => id.startsWith(prefix)).sort();
  if (!all.length) return null;
  const woman = WOMEN_NAMES.has(hero.name);
  const fitting = all.filter((id) => WOMEN_ART.has(id) === woman);
  const pool = fitting.length ? fitting : all;
  return PORTRAITS[pool[hero.id % pool.length]];
}

/** The painted sign over a hero's head for each goal (see RealmPanel's GLYPHS); goals without one keep their emoji. */
export const GOAL_ICONS = {
  fight: ICONS['in-fight'],
  flee: ICONS['in-flee'],
  bounty: ICONS['in-bounty'],
  explore: ICONS['in-explore'],
  roam: ICONS['in-explore'],
  home: ICONS['in-home'],
  rest: ICONS['in-home'],
  shop: ICONS['in-shop'],
  defend: ICONS['bk-defend'],
};
