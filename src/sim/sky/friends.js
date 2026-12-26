import { SKY } from '../config.js';
import { CAST } from './cast.js';
import { apart } from './move.js';
import { FRIENDS } from './tales.js';

/** Friendships: pairs who travel or sit up together grow closer, step by step, with a scene at each and a trick for two at the last. */
const key = (a, b) => [a, b].sort().join('+');
const PAIRS = Object.fromEntries(FRIENDS.map((f) => [key(...f.pair), f]));

export const pairOf = (a, b) => PAIRS[key(a, b)] ?? null;
export const closeness = (w, a, b) => w.bonds[key(a, b)] ?? 0;
/** 0 to 3: how many steps they've taken together. (A step waits for its scene to be seen.) */
export const bondLevel = (w, a, b) => w.scenes[key(a, b)] ?? 0;
export const natural = (a, b) => CAST[a].friend === b;

/** Everyone `id` could grow close to, for their page in the book. */
export const friendsOf = (w, id) => FRIENDS.filter((f) => f.pair.includes(id)).map((f) => {
  const other = f.pair.find((q) => q !== id);
  return { id: other, pair: f, level: bondLevel(w, id, other), points: closeness(w, id, other), known: Boolean(w.hero(other)) };
});

function grow(w, a, b, by) {
  if (!pairOf(a, b)) return;
  const k = key(a, b);
  w.bonds[k] = (w.bonds[k] ?? 0) + by * (natural(a, b) ? SKY.bonds.natural : 1) * (1 + w.gain('bandstand', 'bond'));
}

/** Everyone in `list` has just spent a trip, or an evening, together. */
export function together(w, list, by) {
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) grow(w, list[i].id, list[j].id, by);
}
export const closer = (w, a, b, by) => grow(w, a, b, by);

/** The next scene that two people at home are ready for, if any: { pair, step }. */
export function sceneReady(w) {
  for (const f of FRIENDS) {
    const [a, b] = f.pair, k = key(a, b), step = w.scenes[k] ?? 0;
    if (step < 3 && (w.bonds[k] ?? 0) >= SKY.bonds.steps[step] && [a, b].every((id) => w.hero(id)?.at === 'home')) return { friends: f, step, key: k };
  }
  return null;
}

/** They've had their moment. */
export function seeScene(w, s) {
  w.scenes[s.key] = s.step + 1;
  w.stats.scenes++;
}

/** How much harder `h` hits for having a friend at their side. */
export function bondBeside(w, h) {
  let best = 0;
  for (const q of w.heroes) {
    if (q === h || !q.alive || q.at !== h.at || apart(q, h) > SKY.mind.bondRange) continue;
    best = Math.max(best, SKY.bonds.might[bondLevel(w, h.id, q.id)] + (h.friend === q.id ? SKY.mind.bond * 0.5 : 0));
  }
  return best;
}

/** After `h`'s trick: a close friend nearby who'll join in, if they're ready to. */
export function duetFor(w, h) {
  for (const q of w.heroes) {
    if (q === h || !q.alive || q.at !== h.at || apart(q, h) > SKY.bonds.near) continue;
    if (bondLevel(w, h.id, q.id) < 3 || (w.duets[key(h.id, q.id)] ?? 0) > w.time) continue;
    return { friend: q, pair: pairOf(h.id, q.id), key: key(h.id, q.id) };
  }
  return null;
}
