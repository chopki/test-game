import { SKY } from '../config.js';
import { bondBeside } from './friends.js';
import { apart } from './move.js';
import { canChoose, skillGives } from './skills.js';

export { canChoose };

/** What a keepsake gives, polished or not. */
export function keepsakeGives(w, id) {
  const k = SKY.keepsakes[id];
  if (!k) return null;
  const times = SKY.polish.times[w.polished?.[id] ?? 0];
  return Object.fromEntries(Object.entries(k.gives).map(([q, v]) => [q, v * times]));
}

/** How much better a hero's gear is for the Smithy's bench and what it's best at. */
export function gearTimes(w, h) {
  const b = w.building('forge')[0]?.shop;
  if (!b) return 1;
  const spec = SKY.shops.specs.forge.find((s) => s.id === b.spec);
  return 1 + b.parts.bench * SKY.shops.bench + (spec?.to.includes(h.id) ? SKY.gear.spec : 0);
}

function gearGives(w, h) {
  const t = gearTimes(w, h), G = SKY.gear, { weapon, armour } = h.gear;
  const out = { might: G.weapon[weapon] * t, armour: G.armour[armour] * t, hp: G.health[armour] * t };
  return h.treasure === 2 ? [out, SKY_TREASURE] : [out];
}
/** Each hero's one treasure, once it's been found: a good deal of everything. */
const SKY_TREASURE = { might: 0.12, hp: 0.1, ability: 0.1 };

/** Everything the whole party shares: a meal, trophies, the figurehead, the Grove's herbs, the Library, the weather, a good landing. */
export function shared(w) {
  const key = w.time;
  if (w._shared?.key === key) return w._shared.list;
  const list = [];
  const hall = w.level('trophies');
  if (hall) for (const t of w.trophies) list.push(times(SKY.trophies[t].gives, SKY.buildings.trophies.grow.shine[hall - 1]));
  if (w.meal) list.push(times(SKY.meals.list[w.meal.id].gives, w.meal.times));
  if (w.benches) list.push(times(SKY.table.gives, w.benches));
  if (w.stats.royal) list.push(SKY.royal.gives);
  if (w.ship.figurehead) list.push(SKY.figureheads[w.ship.figurehead].gives);
  if (w.level('rangers')) list.push({ hp: w.gain('rangers', 'herbs') });
  const study = w.gain('library', 'study') + w.markGain('study');
  if (study) list.push({ xp: study });
  if (w.exp?.weather === 'sun') list.push({ might: 0.1, hp: 0.1 });
  if (w.exp?.landing) list.push({ might: 0.1 * w.exp.landing, armour: 0.06 * w.exp.landing });
  w._shared = { key, list };
  return list;
}
const times = (set, k) => Object.fromEntries(Object.entries(set).map(([q, v]) => [q, v * k]));

/** Everything a hero's skills, gear, keepsake, creature and company give them, added up by name. */
export function gives(w, h) {
  if (h._gives && h._givesAt === w.time) return h._gives;
  const out = {};
  for (const set of [...skillGives(h), ...gearGives(w, h), keepsakeGives(w, h.keepsake), SKY.pets[h.pet]?.gives, ...shared(w)]) for (const k in set ?? {}) out[k] = (out[k] ?? 0) + set[k];
  h._gives = out;
  h._givesAt = w.time;
  return out;
}
/** Work it out afresh: something about them, or the party, has changed. */
export const forget = (w) => { w._shared = null; for (const h of w.heroes) h._gives = null; };

/** How far a hero can go for now: every lord whose isle's been won raises it (SKY.growth.cap). */
export const levelCap = (w) => Math.min(SKY.growth.xp.length + 1, SKY.growth.cap.base + SKY.growth.cap.seal * w.isles.filter((i) => i.state === 'home').length);

const growth = (h) => 1 + (h.level - 1) * SKY.growth.each;

export const maxHp = (w, h) => Math.round(h.def.hp * growth(h) * (1 + (gives(w, h).hp ?? 0)));
export const might = (w, h) => h.def.might * growth(h) * (1 + (gives(w, h).might ?? 0));
export const speed = (w, h) => h.def.speed * (1 + (gives(w, h).speed ?? 0)) * (w.exp?.weather === 'snow' && h.id !== 'bjorn' ? 0.78 : 1);
export const every = (w, h) => h.def.every * Math.max(0.45, 1 + (gives(w, h).every ?? 0)) * (h.haste > 0 ? 1 - h.hasteBy : 1);
export const range = (w, h) => h.def.range + (gives(w, h).reach ?? 0);
export const trickWait = (w, h) => h.def.ability.cooldown * (h.level >= SKY.growth.master ? SKY.growth.mastery : 1) * Math.max(0.4, 1 - (gives(w, h).ability ?? 0));
export const knowsTrick = (h) => h.level >= SKY.growth.ability;

/** Share of a blow that never lands. */
export function armour(w, h) {
  let a = h.def.armour + (gives(w, h).armour ?? 0) + (h.guard > 0 ? h.guardBy : 0);
  let cover = 0;
  for (const q of w.heroes) {
    if (!q.alive || q.at !== h.at) continue;
    const g = gives(w, q);
    if (g.guardAll) a += g.guardAll;
    if (g.cover && q !== h && apart(q, h) < 2.4) cover = Math.max(cover, g.cover);
  }
  return Math.min(0.78, a + cover);
}

/** What a hero's blow does to `foe`. */
export function blow(w, h, foe) {
  const g = gives(w, h);
  let d = might(w, h) * (h.def.vs?.[foe.def.kind] ?? 1);
  d *= 1 + bondBeside(w, h);
  if (h.def.rage) d *= 1 + (h.def.rage + (g.rage ?? 0)) * (1 - h.hp / h.maxHp);
  if (h.def.streak) d *= 1 + h.def.streak.per * Math.min(h.def.streak.max, h.streak);
  if ((foe.def.lord || foe.def.captain) && g.glory) d *= 1 + g.glory;
  if (g.behind && foe.target !== h) d *= 1 + g.behind;
  const rally = Math.max(0, ...w.heroes.filter((q) => q !== h && q.alive && q.at === h.at && apart(q, h) < 5).map((q) => gives(w, q).rally ?? 0));
  d *= 1 + rally;
  if (w.exp?.weather === 'wind' && h.def.range > 2) d *= 0.8;
  return d;
}
