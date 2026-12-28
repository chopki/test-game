import { answered } from './expedition.js';
import { CHOICES } from './tales.js';

/** Things on the way that aren't fights: what's asked is in tales.js; here is who can answer what, and what comes of it. */

/** Which it is: one not met lately. */
export function pickChoice(w) {
  const fresh = CHOICES.filter((c) => !w.lately.includes(c.id));
  const c = w.rng.pick(fresh.length ? fresh : CHOICES);
  w.lately = [...w.lately, c.id].slice(-6);
  return c.id;
}

export const choiceOf = (id) => CHOICES.find((c) => c.id === id);

/** The options as they stand: those that need a hero only show when they're along. */
export const optionsFor = (w, id) => choiceOf(id).options.map((o, i) => ({ ...o, i, can: (!o.cost || w.gold >= o.cost) && (!o.cost2 || Object.entries(o.cost2).every(([k, n]) => w.mats[k] >= n)) })).filter((o) => !o.hero || w.party().some((h) => h.id === o.hero));

/** Try option `i` of what's on islet `n`; returns what came of it. */
export function choose(w, n, i) {
  const e = w.exp, o = choiceOf(n.choice).options[i];
  if (!e || n.chosen || !o) return null;
  if (o.cost && w.gold < o.cost) return null;
  n.chosen = true;
  if (o.cost) w.gold -= o.cost;
  for (const k in o.cost2 ?? {}) w.mats[k] -= o.cost2[k];
  let roll = w.rng.next();
  const r = o.then.find((q) => (roll -= q.odds) <= 0) ?? o.then.at(-1);
  const grow = Math.sqrt(e.isle.def.tough ?? 1);
  const got = { say: r.say, gold: r.gold ? Math.round(r.gold * grow) : 0, timber: r.timber ?? 0, crystal: r.crystal ?? 0, xp: Math.round((r.xp ?? 0) * grow), renown: r.renown ?? 0, fight: Boolean(r.fight), heal: r.heal ?? 0, hurt: r.hurt ?? 0 };
  if (got.gold) w.earn(got.gold, n);
  w.haul({ timber: got.timber, crystal: got.crystal }, n);
  for (const h of w.party()) {
    if (got.xp) w.learn(h, got.xp / 2);
    if (r.heal) w.mend(h, h.maxHp * r.heal);
    if (r.hurt) h.hp = Math.max(1, h.hp - h.maxHp * r.hurt);
  }
  w.fame += got.renown;
  if (r.finds) got.keepsake = w.findKeepsake();
  if (r.book) got.book = w.findBook();
  if (r.egg) got.egg = w.findEgg();
  if (r.recipe) got.recipe = w.findRecipe();
  if ((r.finds && !got.keepsake) || (r.recipe && !got.recipe)) (got.gold += 40), w.earn(40, n);
  if (r.fight) {
    n.done = false;
    n.quiet = 0;
    r.fight.forEach((type, k) => Object.assign(w.spawn(type, 'isle', n.x + (k - (r.fight.length - 1) / 2) * 1.2, n.z - n.r * 0.5, e.isle.def.tough), { node: n.i, awake: true }));
  }
  w.stats.choices++;
  answered(w);
  w.events.emit('chosen', { node: n, got });
  return got;
}
