import { SKY } from '../config.js';
import { CAST } from './cast.js';
import { open } from './story.js';

/**
 * What goes on while nobody's looking, on the real clock (`w.clock()`, in milliseconds): errands, the coffer that fills while you're away, and
 * training. Nothing bad ever happens while you're gone: no raids, no losses.
 */
export const errandsOut = (w) => w.heroes.filter((h) => h.errand);
export const errandRoom = (w) => SKY.errandsAtOnce + w.hall.level - 1;
export const minutesLeft = (w, h) => Math.max(0, (h.errand.ends - w.clock()) / 60000);

export function sendOnErrand(w, id, kind) {
  const h = w.hero(id), def = SKY.errands[kind];
  if (!h || !def || !open(w, 'errands') || h.at !== 'home' || !h.alive || h.errand || w.phase !== 'day' || w.ship.state !== 'berth' || errandsOut(w).length >= errandRoom(w)) return false;
  h.errand = { kind, ends: w.clock() + def.minutes * 60000 };
  h.at = 'errand';
  h.target = null;
  w.ship.crew = w.ship.crew.filter((q) => q !== id);
  w.stats.errands++;
  w.events.emit('errand', { hero: h, kind });
  return true;
}

/** What an errand would bring this hero home. */
export function errandGives(w, h, kind) {
  const def = SKY.errands[kind], loved = CAST[h.id].loves === kind;
  const k = (loved ? SKY.errandFavourite : 1) * (1 + w.gifts.reduce((n, g) => n + (g.errands ?? 0), 0));
  return { gold: Math.round(def.gold * k * (1 + 0.1 * (h.level - 1))), xp: Math.round(def.xp * k), keepsake: Math.min(1, def.keepsake * (loved ? 1.5 : 1)), loved };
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
    w.gold += g.gold;
    w.learn(h, g.xp);
    const keepsake = w.rng.next() < g.keepsake ? w.findKeepsake() : null;
    tales.push({ hero: h, kind, gold: g.gold, xp: g.xp, keepsake, text: `${h.name} ${CAST[h.id].tales[kind]}` });
  }
  return tales;
}

/** Everything that built up since `since`; null if it's hardly worth saying. */
export function comeBack(w, since) {
  const minutes = (w.clock() - since) / 60000;
  const tales = errandsHome(w);
  const A = SKY.away;
  if (minutes < A.least) return tales.length ? { minutes, gold: 0, xp: 0, tales } : null;
  const part = Math.min(1, minutes / (A.hours * 60));
  const gold = Math.round((w.income * (A.income + A.market * w.building('market').length) * part) / 1);
  const xp = w.building('warriors').length ? Math.round(SKY.buildings.warriors.train * Math.min(A.hours, minutes / 60)) : 0;
  w.gold += gold;
  for (const h of w.heroes) {
    if (h.at !== 'home') continue;
    h.hp = h.maxHp;
    if (xp) w.learn(h, xp);
  }
  return { minutes, gold, xp, tales, full: part >= 1 };
}

// ---- saving: the state of home, by day. (Close it mid-expedition or mid-raid, and you're back at home before it began.)
export const canSave = (w) => w.phase === 'day' && w.scene === 'home' && ['berth', 'unloading'].includes(w.ship.state);

export function toSave(w) {
  return {
    v: 1, saved: w.clock(), step: w.step, day: w.day, phaseTimer: w.phaseTimer, gold: w.gold, won: w.won, stats: w.stats, order: w.order, drifts: w.drifts, keepsakes: w.keepsakes, dest: w.ship.dest, crew: w.ship.crew, met: w.met,
    hall: [w.hall.level, w.hall.hp],
    buildings: w.buildings.filter((b) => b.type !== 'hall').map((b) => [b.type, b.plot, b.hp]),
    heroes: w.heroes.map((h) => ({ id: h.id, level: h.level, xp: h.xp, hp: h.alive ? h.hp : h.maxHp * 0.3, talent: h.talent, keepsake: h.keepsake, errand: h.errand })),
    isles: w.isles.filter((i) => i.state === 'home').map((i) => i.id),
  };
}

export function fromSave(w, s) {
  if (s?.v !== 1) return false;
  for (const k of ['step', 'day', 'phaseTimer', 'gold', 'won', 'drifts', 'met']) w[k] = s[k] ?? w[k];
  Object.assign(w.stats, s.stats);
  w.order = SKY.kinds.every((k) => s.order.includes(k)) ? s.order : w.order;
  w.keepsakes = s.keepsakes.filter((k) => SKY.keepsakes[k]);
  w.hall.level = s.hall[0];
  w.hall.maxHp = SKY.hall[s.hall[0] - 1].hp;
  w.hall.hp = s.hall[1];
  for (const [type, plot, hp] of s.buildings) if (SKY.buildings[type]) w.raise(type, ...SKY.home.plots[plot], plot).hp = hp;
  w.heroes = [];
  for (const q of s.heroes) {
    if (!CAST[q.id]) continue;
    const h = w.join(q.id, { quiet: true });
    Object.assign(h, { level: q.level, xp: q.xp, talent: q.talent, keepsake: q.keepsake, errand: q.errand });
    w.refit(h);
    h.hp = Math.min(h.maxHp, q.hp);
    if (h.errand) h.at = 'errand';
  }
  s.isles.forEach((id) => {
    const i = w.isle(id);
    if (i) Object.assign(i, { state: 'home', slot: SKY.home.towSlots[w.isles.filter((q) => q.slot).length] }), ([i.x, i.z] = i.slot);
  });
  w.ship.dest = s.dest;
  w.ship.crew = s.crew.filter((id) => w.hero(id)?.at === 'home');
  return true;
}
