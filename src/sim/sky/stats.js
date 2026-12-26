import { SKY } from '../config.js';
import { apart } from './move.js';

/** Everything a hero's talent and keepsake give them, by name. */
export function gives(h) {
  const out = {};
  const talent = h.talent === null ? null : SKY.talents[h.id][h.talent];
  for (const set of [talent, SKY.keepsakes[h.keepsake]?.gives]) for (const k in set ?? {}) out[k] = (out[k] ?? 0) + set[k];
  return out;
}
const growth = (h) => 1 + (h.level - 1) * SKY.growth.each;

export const maxHp = (h) => Math.round(h.def.hp * growth(h) * (1 + (gives(h).hp ?? 0)));
export const might = (w, h) => h.def.might * growth(h) * (1 + (gives(h).might ?? 0) + w.forge('damage'));
export const speed = (h) => h.def.speed * (1 + (gives(h).speed ?? 0));
export const every = (h) => h.def.every * (1 + (gives(h).every ?? 0));
export const trickWait = (h) => h.def.ability.cooldown * (h.level >= SKY.growth.master ? SKY.growth.mastery : 1) * (1 - (gives(h).ability ?? 0));
export const knowsTrick = (h) => h.level >= SKY.growth.ability;
export const canChoose = (h) => h.level >= SKY.growth.talent && h.talent === null;

/** Share of a blow that never lands. */
export function armour(w, h) {
  let a = h.def.armour + (gives(h).armour ?? 0) + w.forge('armour') + (h.guard > 0 ? h.def.ability.guard : 0);
  const light = w.heroes.find((q) => q.id === 'amity' && q.alive && q.at === h.at && gives(q).guardAll);
  if (light) a += gives(light).guardAll;
  return Math.min(0.75, a);
}

/** Is `h`'s friend close by? They fight better together. */
export const besideFriend = (w, h) => w.heroes.some((q) => q.id === h.friend && q.alive && q.at === h.at && apart(q, h) < SKY.mind.bondRange);

/** What a hero's blow does to `foe`. */
export function blow(w, h, foe) {
  const g = gives(h);
  let d = might(w, h) * (h.def.vs?.[foe.def.kind] ?? 1);
  if (besideFriend(w, h)) d *= 1 + SKY.mind.bond;
  if (h.def.rage) d *= 1 + (h.def.rage + (g.rage ?? 0)) * (1 - h.hp / h.maxHp);
  if (h.def.streak) d *= 1 + h.def.streak.per * Math.min(h.def.streak.max, h.streak);
  if (foe.def.lord && g.glory) d *= 1 + g.glory;
  return d;
}
