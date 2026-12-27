import { SKY } from '../sim/config.js';
import { tillReady, upgradable } from '../sim/sky/town.js';
import { canChoose } from '../sim/sky/stats.js';

/**
 * The arrow that shows the way. For each goal there's a list of places it could point, the furthest along first; it points at the first that's on
 * the screen, so it leads from a plate at the bottom, through a sheet, to the very button. A place is a CSS selector or a function giving a spot on
 * the screen ([x, y]), with a few words.
 */
const at = (hud, x, z, y = 0) => hud.game.view.toScreen(x, z, y);
const shows = ([x, y]) => x > 10 && y > 60 && x < innerWidth - 10 && y < innerHeight - 90;
/** (`on`: a place in town, which can be gone to if it isn't on the screen.) */
const onBuilding = (want, up = 1.6) => (hud, w) => { const b = hud.page || hud.sheet ? null : w.buildings.find((q) => want(w, q)); return b ? { on: [b.x, b.z, up] } : null; };
const is = (type) => (w, b) => b.type === type;
const day = (w) => w.phase === 'day' && w.scene === 'home';

const SAIL = [['#sk-body [data-act=sail]:not([disabled])', 'Off we go'], ['#dock-sail', 'Tap Sail']];
/** Whatever has to happen before anything can be done in town. */
const HOME = [
  ['#sk-body [data-act=morning]', 'Say good night'],
  [(hud, w) => (w.phase === 'evening' ? '#dock-sail' : null), 'Tap here to end the evening'],
];
const dayFirst = (list) => [...HOME, ...list];
const chart = (id) => dayFirst([
  [(hud, w) => (hud.sheet === 'sail' && w.ship.dest === id ? '#sk-body [data-act=sail]:not([disabled])' : null), 'Off we go'],
  [(hud, w) => (hud.page?.kind === 'chart' && hud.page.id === id ? '#sk-page [data-act=course]' : null), 'Set course'],
  [(hud, w) => (w.ship.dest === id && !hud.page ? '#dock-sail' : null), 'She’s ready. Tap Sail'],
  [(hud) => (hud.page?.kind === 'chart' ? null : '#dock-chart'), 'Look at the chart'],
]);
const build = (type) => dayFirst([
  [(hud, w) => { const v = hud.game.view; if (v.placing !== type) return null; const free = w.plots().filter((q) => w.plotOpen(q.i)), p = free.find((q) => shows(at(hud, q.x, q.z, 0.4))) ?? free[0]; return p ? { on: [p.x, p.z, 0.4] } : null; }, 'Tap any green spot'],
  [`#sk-body [data-act=place][data-id=${type}]:not([disabled])`, 'Tap to build it'],
  [(hud, w) => (w.plots().some((q) => w.plotOpen(q.i)) ? null : onBuilding(is('hall'), 2.6)(hud, w)), 'Every spot’s taken. A bigger Hall, or another isle, makes room'],
  [(hud, w) => (w.gold < SKY.buildings[type].cost ? '#dock-sail' : null), `It costs ${SKY.buildings[type].cost} gold. A trip will bring some in`],
  [(hud) => (hud.sheet === 'build' ? null : '#dock-build'), 'Tap Build'],
]);
const shop = (type, tab, act, words) => dayFirst([
  [`#sk-page [data-act=${act}]:not([disabled])`, words],
  [(hud) => (hud.page?.kind === 'shop' && (!type || hud.page.id === type) && (hud.page.tab ?? 'part') !== tab ? `#sk-page [data-act=tab][data-id=${tab}]` : null), 'Look in here'],
  [`#sk-body [data-act=shop]${type ? `[data-id=${type}]` : ''}`, 'Look inside'],
  [(hud) => (hud.page?.kind === 'shop' ? null : '#dock-shops'), 'Tap Shops'],
]);
const hero = (tab, last) => dayFirst([
  ...last,
  [(hud) => (hud.page?.kind === 'book' && (hud.page.tab ?? 'story') !== tab ? `#sk-page [data-act=tab][data-id=${tab}]` : null), 'Look in here'],
  [(hud, w) => { const h = w.heroes.find(canChoose); return h && tab === 'skills' ? `#sk-body [data-act=hero][data-id=${h.id}]` : '#sk-body [data-act=hero]'; }, 'Tap a hero'],
  [(hud) => (hud.page?.kind === 'book' ? null : '#dock-heroes'), 'Tap Heroes'],
]);
/** These, but only when `f` says so. */
const when = (f, list) => list.map(([where, say]) => [(hud, w) => (f(w, hud) ? (typeof where === 'function' ? where(hud, w) : where) : null), say]);
/** The way to have a building in the first place. */
const first = (type) => when((w) => w.scene === 'home' && !w.level(type), build(type));
const place = (type, last) => [...first(type), ...dayFirst([...last, [onBuilding(is(type)), 'Tap it']])];
const hall = dayFirst([['#sk-body [data-act=hall]:not([disabled])', 'Raise it'], [onBuilding(is('hall'), 2.6), 'Tap your Hall']]);
const magic = (act, words, ready) => [
  [(hud, w) => (hud.game.view.aim ? foe(hud, w) : null), 'Tap where it should land'],
  [`#sk-body [data-act=${act}]:not([disabled])`, words],
  [(hud, w) => (w.fighting ? '#sk-dock [data-id=magic]' : null), 'Tap Magic'],
  ...ready,
  ...SAIL.map(([where]) => only([where, 'It’s for a fight. Set sail'])),
];
const foe = (hud, w) => { const f = w.foes.find((q) => q.alive && q.awake); return f ? at(hud, f.x, f.z, 1.2 * (f.def.size ?? 1)) : null; };
/** (Above the sign, not on it.) */
const sign = (hud, w) => { const s = hud.game.view.signs?.find(([i]) => i !== w.exp.goal); return s ? [s[1], s[2] - s[3] - 6] : null; };
const LEAD = [[(hud, w) => (w.scene === 'isle' && !w.exp.won && !w.fighting ? sign(hud, w) : null), 'Tap a sign to lead the way']];

/** Where to point for each step of the story, and each task. */
export const WAYS = {
  sail: SAIL, goblin: SAIL,
  evening: [['#sk-body [data-act=day]', 'Call it a day'], ['#dock-sail', 'Tap Sail']],
  smithy: build('forge'), kitchen: build('kitchen'), market: build('market'), yard: build('warriors'), grove: build('rangers'), apothecary: build('apothecary'),
  part: [[(hud, w) => (w.stats.parts ? '#sk-page [data-act=closepage]' : null), 'That’s it. Back to town'], ['#sk-page [data-act=improve]:not([disabled])', 'Improve it'], ['#sk-page .pg-pieces button:has(.sk-mark)', 'This could be better'], ...shop(null, 'part', 'improve', 'Improve it')],
  errand: dayFirst([['#sk-page [data-act=errand]:not([disabled])', 'Choose one'], ['#sk-page [data-act=errands]', 'Send them off'], ...hero('story', []).slice(HOME.length)]),
  raid: dayFirst([['#sk-dock [data-act=begin]', 'When you’re ready'], ['#sk-page [data-act=prepare]', 'Face them'], [(hud, w) => (w.raid && hud.page?.kind !== 'chart' ? '#dock-chart' : null), 'He’s on the chart']]),
  order: dayFirst([['#sk-body [data-act=fill]', 'Fill it'], [(hud) => (hud.sheet === 'orders' ? null : '#dock-orders'), 'See what people want'], ['#dock-sail', 'Shops make more with every trip']]),
  keep: hall, citadel: hall,
  ...Object.fromEntries(['crystal', 'frost', 'dragon', 'library', 'wreck', 'crown'].map((id) => [id, chart(id)])),
  lead: [...LEAD, ...SAIL.map(only)],
  mark: [[(hud, w) => (w.fighting ? foe(hud, w) : null), 'Tap a foe to mark it'], ...LEAD, ...SAIL.map(only)],
  trick: [['#sk-dock .pf.ready', 'Tap to use their trick'], ...LEAD, ...SAIL.map(only)],
  hold: [['#sk-hold', 'Look in the hold'], ...SAIL.map(only)],
  game: [['#sk-body [data-act=game]', 'Choose a game'], [(hud, w) => (w.phase === 'evening' ? '#dock-sail' : null), 'See what’s on'], ['#sk-body [data-act=day]', 'Call it a day'], ['#dock-sail', 'Wait for the evening']],
  skill: hero('skills', [['#sk-page [data-act=learn]:not([disabled])', 'Learn it'], ['#sk-page .pg-node.next', 'Choose one']]),
  till: [[onBuilding((w, b) => tillReady(w, b), 2), 'Tap the coin'], ['#sk-body [data-act=collect]', 'Collect it all'], ['#sk-page [data-act=till]:not([disabled])', 'Empty it'], [(hud) => (hud.sheet === 'shops' ? null : '#dock-shops'), 'Tap Shops'], ['#dock-sail', 'Nothing in it yet. People buy while you sail']],
  gear: shop('forge', 'goods', 'chip', 'Lend a hand'), meal: shop('kitchen', 'goods', 'cook', 'Cook something'),
  mind: shop(null, 'counter', 'keeper', 'Tap whoever should mind it'),
  post: [[(hud, w) => (w.phase === 'prep' ? at(hud, 1.3, 5.2) : null), 'Tap where they should stand'], ['#sk-page [data-act=prepare]', 'Face them'], [(hud, w) => (w.raid && day(w) && hud.page?.kind !== 'chart' ? '#dock-chart' : null), 'Raiders show on the chart']],
  drift: chart('drift'), quiet: chart('way'),
  grow: dayFirst([['#sk-body [data-act=grow]:not([disabled])', 'Upgrade it'], [onBuilding((w, b) => !b.shop && b.type !== 'hall' && upgradable(w, b)), 'This one could be better']]),
  keepsake: hero('gear', [['#sk-page [data-act=carry]:not([disabled]):not([data-id$="/"])', 'Give them this']]),
  spell: magic('spell', 'Choose a spell', first('wizards')), potion: magic('drink', 'Use it', [...first('apothecary'), ...when((w) => w.scene === 'home' && !Object.values(w.potions).some(Boolean), shop('apothecary', 'goods', 'brew', 'Buy one'))]),
  scene: hero('friends', []),
  book: place('library', [['#sk-body [data-act=read]', 'Choose who reads it']]),
  polish: [...first('curio'), ...shop('curio', 'goods', 'polish', 'Polish it')],
  best: shop(null, 'counter', 'spec', 'Choose one'),
  pet: [...when((w) => w.pets.length, hero('gear', [['#sk-page [data-act=pet]:not([disabled])', 'This one']])), ...chart('way')],
  figure: place('shipyard', [['#sk-body [data-act=figure]', 'Choose one']]),
  bench: dayFirst([['#sk-body [data-act=bench]:not([disabled])', 'Budge up'], [onBuilding(is('hall'), 2.6), 'Tap your Citadel']]),
};
/** (The way to the ship is only worth showing by day, at home.) */
function only([where, say]) {
  return [(hud, w) => (day(w) && w.ship.state === 'berth' ? where : null), say];
}

const seen = (sel) => {
  for (const el of document.querySelectorAll(sel)) {
    const r = el.getBoundingClientRect();
    if (!r.width || el.closest('[hidden]')) continue;
    return { el, r };
  }
  return null;
};

/** Where to point now for a goal: { x, y, below, say }, { going } while the view's on its way there, or null if there's nothing to point at. */
export function whereTo(hud, w, id) {
  for (const [where, say] of WAYS[id] ?? []) {
    const p = typeof where === 'function' ? where(hud, w) : where;
    if (!p) continue;
    if (Array.isArray(p) || p.on) {
      const [x, y] = p.on ? at(hud, ...p.on) : p;
      if (shows([x, y])) return { x, y, below: y < 190, say };
      // (Somewhere in town that's off the screen: go and look at it, if it was asked about.)
      if (p.on && hud.leading === id && !hud.sheet && !hud.page) return hud.game.view.look(p.on.slice(0, 2)), { going: true };
      continue;
    }
    const hit = seen(p);
    if (!hit) continue;
    const { el, r } = hit, box = el.closest('.sk-body, .pg-scroll')?.getBoundingClientRect();
    // (Further down a sheet than can be seen: bring it into view.)
    if (box && (r.bottom > box.bottom + 4 || r.top < box.top - 4)) el.scrollIntoView({ block: 'center' });
    return { x: r.left + r.width / 2, y: r.top < 150 ? r.bottom : r.top, below: r.top < 150, say };
  }
  return null;
}

/** Which place on the chart a goal's about. */
export const placeOf = (id) => ({ drift: 'drift', quiet: 'way', pet: 'way', post: 'raid', raid: 'raid' })[id] ?? (SKY.isles.some((i) => i.id === id) ? id : undefined);

/** What a beginner might not know to do just now: a goal to point at, or null. */
export function hint(w) {
  if (w.scene === 'isle') {
    if (w.exp.quiet || w.ship.state !== 'landed') return null;
    if (w.fighting) return !w.stats.tricks && w.heroes.some((h) => h.at === 'isle' && w.trickReady(h)) ? 'trick' : !w.stats.marks && w.stats.led ? 'mark' : null;
    return w.stats.led ? null : 'lead';
  }
  if (w.phase === 'raid' || w.phase === 'prep' || w.ship.state !== 'berth' || w.raid?.here) return null;
  return w.step < 7 ? w.goal?.id ?? null : null;
}
