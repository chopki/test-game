import { SKY } from '../config.js';
import { FRIENDS } from './tales.js';
import { pairOf } from './friends.js';

/**
 * Mini games: an evening's fun, each with a host, none longer than a minute. The games themselves are in src/sky/games/; here is who's up
 * for what tonight, and what a score (0 to 1) is worth. Sitting one out still pays a little.
 */
export const GAMES = {
  fishing: { name: 'Cloud fishing', hosts: ['osric', 'nib', 'amity'], how: 'Hold to reel in. Let go when the line goes red.', gives: 'Gold, and sometimes something for the pot' },
  cups: { name: 'Three cups', hosts: ['pip', 'vexa'], how: 'Watch the coin. Double it, or stop while you’re ahead.', gives: 'Gold, or a lesson' },
  targets: { name: 'Target practice', hosts: ['gwen'], how: 'Tap as the ring crosses the bull. Eight arrows.', gives: 'Everyone learns something' },
  pot: { name: 'The big pot', hosts: ['osric', 'amity'], how: 'Slide the pot to catch what goes in a stew. Dodge the boots.', gives: 'A better meal' },
  bubbles: { name: 'Something bubbling', hosts: ['merrick'], how: 'Watch the colours, then tap them in the same order.', gives: 'Potions, or gold if there’s no Apothecary' },
  wrestle: { name: 'Arm wrestling', hosts: ['bjorn'], how: 'Tap when the marker’s in the gold. Don’t mash.', gives: 'He gets on better with everyone' },
  rhyme: { name: 'Verse forty-one', hosts: ['caspian'], how: 'Finish his rhyme. There are three bad choices.', gives: 'Renown, and a longer ballad' },
  storm: { name: 'Through the storm', hosts: [], how: 'Slide the ship between the clouds.', gives: 'A better landing' },
};

/** Two games a night, going round everyone who's home. */
export function gamesTonight(w) {
  if (!w.open('games')) return [];
  const list = [], hosts = new Set();
  const all = Object.entries(GAMES).filter(([, g]) => g.hosts.length);
  for (let i = 0; i < all.length && list.length < SKY.games.each; i++) {
    const [id, g] = all[(i + w.stats.evenings * 2) % all.length];
    const host = g.hosts.find((h) => w.hero(h)?.at === 'home' && !hosts.has(h));
    if (host) list.push({ id, host }), hosts.add(host);
  }
  return list;
}

/** Tonight's game `id` is over (or was sat out: no score): hand over what it was worth. */
export function played(w, id, score = null, { stake = 0 } = {}) {
  const E = w.evening, g = E?.games.find((q) => q.id === id);
  if (!g || E.played.includes(id)) return null;
  E.played.push(id);
  const s = SKY.games.least + (1 - SKY.games.least) * Math.min(1, Math.max(0, score ?? 0)), up = 1 + 0.25 * (w.hall.level - 1) + 0.04 * w.day, host = w.hero(g.host);
  const got = { id, score };
  if (score !== null) {
    w.stats.games++;
    if (score > (w.best[id] ?? 0)) w.best[id] = score;
  }
  if (id === 'fishing') {
    got.gold = Math.round(34 * s * up);
    if ((score ?? 0) > 0.5 && !w.recipes.includes('pie')) (got.recipe = 'pie'), w.recipes.push('pie');
  } else if (id === 'cups') got.gold = score === null ? 8 : Math.round(stake * up);
  else if (id === 'targets') {
    got.xp = Math.round(16 * s * up * 1.6);
    for (const h of w.heroes) if (h.at === 'home') w.learn(h, got.xp);
  } else if (id === 'pot') (w.stock = s), (got.stock = s);
  else if (id === 'bubbles') {
    if (!w.level('apothecary')) got.gold = Math.round(30 * s * up);
    else {
      got.potions = Math.max(1, Math.round(3 * s));
      for (let i = 0; i < got.potions; i++) { const k = w.rng.pick(['mend', 'sneeze', 'bang'].slice(0, 1 + w.level('apothecary'))); w.potions[k] = Math.min(w.potionsMost + 2, (w.potions[k] ?? 0) + 1); }
    }
  } else if (id === 'wrestle') {
    got.bond = true;
    for (const f of FRIENDS) if (f.pair.includes(g.host)) { const o = f.pair.find((q) => q !== g.host); if (w.hero(o) && pairOf(g.host, o)) w.closer(g.host, o, 1.6 * s); }
  } else if (id === 'rhyme') {
    got.renown = Math.max(1, Math.round(3 * s));
    w.fame += got.renown;
    w.verses += score === null ? 1 : Math.round(1 + 3 * score);
  }
  if (got.gold) w.earn(got.gold, host ?? w.hall);
  w.events.emit('played', got);
  return got;
}
