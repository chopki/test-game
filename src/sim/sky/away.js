import { SKY } from '../config.js';
import { CAST } from './cast.js';
import { noteAll, perk } from './goals.js';
import { huntAway } from './hunt.js';
import { STEPS, open } from './story.js';
import { LETTERS } from './tales.js';
import { SHOPS, stockMost, tillMost } from './town.js';

/**
 * What goes on while nobody's looking, on the real clock (`w.clock()`, in milliseconds): errands, the shops' tills, and training. Nothing bad
 * ever happens while you're gone: no raids, no losses.
 */
export const errandsOut = (w) => w.heroes.filter((h) => h.errand);
export const errandRoom = (w) => SKY.errandsAtOnce + w.hall.level - 1 + w.gain('inn', 'errands') + (w.level('shipyard') >= 2 ? 1 : 0) + perk(w, 'errands');
/** How long an errand takes, in minutes: less with a Clocktower to be back by. */
export const errandTime = (w, kind) => Math.round(SKY.errands[kind].minutes * (1 - w.gain('clock', 'early')));
export const minutesLeft = (w, h) => Math.max(0, (h.errand.ends - w.clock()) / 60000);

export function sendOnErrand(w, id, kind) {
  const h = w.hero(id), def = SKY.errands[kind];
  if (!h || !def || !open(w, 'errands') || h.at !== 'home' || !h.alive || h.errand || w.phase !== 'day' || w.ship.state !== 'berth' || errandsOut(w).length >= errandRoom(w)) return false;
  h.errand = { kind, ends: w.clock() + errandTime(w, kind) * 60000, takes: errandTime(w, kind), letter: Math.floor(w.rng.next() * LETTERS[id].length) };
  h.at = 'errand';
  h.target = null;
  w.ship.crew = w.ship.crew.filter((q) => q !== id);
  for (const b of w.buildings) if (b.shop?.keeper === id) b.shop.keeper = null;
  w.stats.errands++;
  w.events.emit('errand', { hero: h, kind });
  return true;
}

/** What an errand would bring this hero home. */
export function errandGives(w, h, kind) {
  const def = SKY.errands[kind], loved = CAST[h.id].loves === kind;
  const k = (loved ? SKY.errandFavourite : 1) * (1 + w.markGain('errands')), up = 1 + 0.1 * (h.level - 1);
  return { gold: Math.round(def.gold * k * up), xp: Math.round(def.xp * k * up), timber: Math.round((def.timber ?? 0) * k), crystal: Math.round((def.crystal ?? 0) * k), keepsake: Math.min(1, def.keepsake * (loved ? 1.5 : 1)), loved };
}

/** Bring home whoever's errand is done; returns their tales. */
export function errandsHome(w) {
  const tales = [];
  for (const h of errandsOut(w)) {
    if (h.errand.ends > w.clock()) continue;
    const { kind } = h.errand;
    const g = errandGives(w, h, kind);
    h.errand = null;
    Object.assign(h, { at: 'home', x: SKY.home.pier[0], z: SKY.home.pier[1] - 0.4, hp: h.maxHp, goal: 'idle', wait: 0, tx: h.haunt[0], tz: h.haunt[1] });
    w.gold += g.gold * (1 - SKY.gear.wages);
    h.purse += g.gold * SKY.gear.wages;
    w.haul(g, null, null);
    w.learn(h, g.xp);
    const keepsake = w.rng.next() < g.keepsake ? w.findKeepsake() : null;
    tales.push({ hero: h, kind, gold: Math.round(g.gold * (1 - SKY.gear.wages)), xp: g.xp, timber: g.timber, crystal: g.crystal, keepsake, text: `${h.name} ${CAST[h.id].tales[kind]}` });
  }
  return tales;
}

/** Letters from whoever's a good way through a long errand: something new to read. */
export function letters(w) {
  return errandsOut(w).filter((h) => {
    const all = h.errand.takes ?? SKY.errands[h.errand.kind].minutes, gone = all - minutesLeft(w, h);
    return SKY.errands[h.errand.kind].minutes >= 60 && gone > Math.min(30, all * 0.3) && !h.errand.read;
  }).map((h) => ((h.errand.read = true), { hero: h, text: LETTERS[h.id][h.errand.letter ?? 0] }));
}

/** Everything that built up since `since`; null if it's hardly worth saying. */
export function comeBack(w, since) {
  const minutes = (w.clock() - since) / 60000;
  const tales = errandsHome(w), post = letters(w), hunt = minutes < SKY.away.least ? null : huntAway(w, minutes);
  const A = SKY.away;
  if (minutes < A.least) return tales.length || post.length ? { minutes, gold: 0, xp: 0, tales, post } : null;
  const part = Math.min(1, minutes / (A.hours * 60));
  // The shops sold all night. The tills hold what they can, and wait for you.
  let gold = 0, full = false;
  for (const type of SHOPS) for (const b of w.building(type)) {
    const most = tillMost(w, b), was = b.shop.till;
    b.shop.till = Math.min(most, was + most * part * (1 + SKY.shops.better * b.shop.parts.window));
    b.shop.stock = Math.max(b.shop.stock, Math.round(stockMost(b) * Math.min(1, part * 2)));
    gold += b.shop.till - was;
    full ||= b.shop.till >= most;
  }
  const xp = w.level('warriors') && w.heroes.some((h) => h.at === 'home') ? Math.round(w.gain('warriors', 'train') * Math.min(A.hours, minutes / 60)) : 0;
  for (const h of w.heroes) {
    if (h.at !== 'home') continue;
    h.hp = h.maxHp;
    if (xp) w.learn(h, xp);
  }
  return { minutes, gold: Math.round(gold), xp, tales, post, full, hunt };
}

// ---- saving: the state of home. (Close it mid-expedition or mid-raid, and you're back at home before it began.)
export const canSave = (w) => Boolean(w.exp?.hunt) || ['day', 'evening'].includes(w.phase) && w.scene === 'home' && ['berth', 'unloading'].includes(w.ship.state) && w.heroes.length > 0;

/** What's kept as it stands. */
const PLAIN = ['first', 'step', 'day', 'tripsLeft', 'tripsToday', 'won', 'gold', 'mats', 'order', 'drifts', 'called', 'ways', 'wayDay', 'regulars', 'books', 'booksFound', 'eggs', 'egg', 'pets', 'recipes', 'meal', 'stock', 'potions', 'trophies', 'deeds', 'fame', 'verses', 'best', 'bonds', 'scenes', 'lately', 'orders', 'merchant', 'merchantDay', 'boxDay', 'curio', 'raid', 'nextRaid', 'captains', 'today', 'stats', 'keepsakes', 'polished', 'met', 'nextId', 'calledDay', 'benches', 'rival', 'rivalDay', 'rivalWins', 'tasks', 'noted', 'chests', 'lastHaul', 'fitted', 'heard'];

export function toSave(w) {
  const out = { v: 2, saved: w.clock(), evening: w.phase === 'evening' };
  for (const k of PLAIN) if (w[k] !== undefined) out[k] = w[k];
  return Object.assign(out, {
    ship: { dest: w.ship.dest, crew: w.ship.crew, figurehead: w.ship.figurehead },
    hall: w.hall.level,
    hunt: { ...w.hunt, since: w.exp?.hunt ? w.clock() : w.hunt.since },
    buildings: w.buildings.filter((b) => b.type !== 'hall').map((b) => ({ type: b.type, plot: b.plot, level: b.level, shop: b.shop })),
    heroes: w.heroes.map((h) => ({ id: h.id, level: h.level, xp: h.xp, hp: h.alive ? h.hp : h.maxHp * 0.3, skills: h.skills, books: h.books, gear: h.gear, purse: h.purse, keepsake: h.keepsake, pet: h.pet, treasure: h.treasure, done: h.done, errand: h.errand, drilled: h.drilled })),
    isles: w.isles.filter((i) => i.state === 'home' && i.slot).map((i) => [i.id, SKY.home.towSlots.indexOf(i.slot), i.level]),
  });
}

export function fromSave(w, s) {
  if (s?.v === 1) s = fromFirst(s);
  if (s?.v !== 2 || !s.heroes?.length) return false;
  for (const k of PLAIN) if (s[k] !== undefined) w[k] = ['stats', 'captains', 'mats'].includes(k) ? { ...w[k], ...s[k] } : s[k];
  if (!SKY.kinds.every((k) => w.order.includes(k))) w.order = [...SKY.kinds];
  w.keepsakes = w.keepsakes.filter((k) => SKY.keepsakes[k]);
  w.hall.level = s.hall;
  w.hall.hp = w.hall.maxHp = SKY.hall[s.hall - 1].hp;
  for (const [id, slot, level] of s.isles) {
    const i = w.isle(id);
    if (i) Object.assign(i, { state: 'home', slot: SKY.home.towSlots[slot], level }), ([i.x, i.z] = i.slot);
  }
  w.buildings = [w.hall];
  const plots = w.plots();
  for (const q of s.buildings) {
    const p = plots.find((r) => r.i === q.plot);
    if (!SKY.buildings[q.type] || !p) continue;
    const b = w.raise(q.type, p.x, p.z, p.i, p.isle);
    b.level = q.level;
    b.age = 9;
    if (b.shop && q.shop) Object.assign(b.shop, q.shop, { parts: { ...b.shop.parts, ...q.shop.parts } });
  }
  w.heroes = [];
  for (const q of s.heroes) {
    if (!CAST[q.id]) continue;
    const h = w.join(q.id, { quiet: true }), { hp, ...rest } = q;
    Object.assign(h, rest);
    w.refit(h);
    h.hp = Math.min(h.maxHp, hp);
    if (h.errand) h.at = 'errand';
  }
  if (s.hunt) Object.assign(w.hunt, s.hunt, { party: s.hunt.party.filter((id) => w.hero(id)?.at === 'home') });
  for (const id of w.hunt.party) w.hero(id).at = 'hunt';
  w.changed();
  Object.assign(w.ship, { dest: s.ship.dest, figurehead: s.ship.figurehead ?? null, crew: s.ship.crew.filter((id) => w.hero(id)?.at === 'home') });
  if (!s.noted) noteAll(w);
  if (s.evening) w.resumeEvening();
  return true;
}

/** A game from the first version: what can be carried over is. */
function fromFirst(s) {
  const has = (id) => s.isles.includes(id), days = Math.max(1, s.day);
  const home = SKY.home.plots.length, kept = s.buildings.filter(([type]) => SKY.buildings[type]).slice(0, home - 1).filter(([type], i, a) => a.findIndex((q) => q[0] === type) === i);
  const buildings = [];
  const add = (type, plot) => buildings.push({ type, plot, level: 1, shop: null });
  for (const [type, plot] of kept) add(type, plot);
  if (!buildings.some((b) => b.type === 'inn')) add('inn', [0, 1, 2, 3, 4, 5, 6, 7].find((p) => !buildings.some((b) => b.plot === p)) ?? 0);
  const step = STEPS.findIndex((q) => !(({ sail: true, goblin: has('goblin'), evening: has('goblin'), smithy: buildings.some((b) => b.type === 'forge') })[q.id]));
  return {
    v: 2, saved: s.saved, first: 'osric', step, day: days, tripsLeft: 3, tripsToday: 0, won: false, gold: Math.round(s.gold), order: s.order, drifts: s.drifts, keepsakes: s.keepsakes, met: s.met,
    stats: { slain: s.stats.slain, errands: s.stats.errands, trips: Math.max(1, s.stats.trips), evenings: has('goblin') ? 1 : 0 }, nextRaid: days + 2,
    ship: { dest: null, crew: s.crew }, hall: s.hall[0], buildings, isles: s.isles.map((id, i) => [id, i, 1]),
    heroes: s.heroes.map((h) => ({ id: h.id, level: h.level, xp: h.xp, hp: h.hp, keepsake: h.keepsake, errand: h.errand })),
  };
}
