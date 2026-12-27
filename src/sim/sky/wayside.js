import { stow } from './hold.js';
import { SKY } from '../config.js';
import { VISITORS } from './tales.js';
import { walk } from './move.js';
import { WAYS } from './ways.js';

/**
 * Quiet isles: a trip with nobody to fight. One is within reach each day till it's been called at. The party goes round the three things there
 * are to gather, by itself or in the order it's told, and then whoever lives there comes over.
 */
const Q = SKY.wayside;
export const WAY_IDS = Object.keys(Q.list);

/** The quiet isle within reach today, or null: ones you've not been to come first. */
export function waysideToday(w) {
  if (!w.open('wayside') || w.wayDay === w.day) return null;
  const fresh = WAY_IDS.filter((id) => !w.ways[id]), id = fresh[0] ?? WAY_IDS[(w.day * 7) % WAY_IDS.length];
  return layWayside(id);
}

const laid = {};
export const layWayside = (id) => (laid[id] ??= { id: 'way', way: id, state: 'wild', def: { ...Q.list[id], id: 'way', quiet: true, skulls: 0, haul: {}, path: [], sides: [], lord: [], loot: 0, tough: 1 } });

/** What it'd be good for, as [kind, how many places]. */
export const finds = (id) => [...new Set(Q.list[id].has)].map((k) => [k, Q.list[id].has.filter((q) => q === k).length]);

/** Is whoever lives there still to be met? */
export const stranger = (w, id) => { const d = Q.list[id]; return d.pet ? !w.pets.includes(d.pet) : !w.regulars.includes(d.who); };

export function landOnWayside(w, isle) {
  const { way, def } = isle, place = WAYS[way];
  const nodes = [{ i: 0, x: 0, z: 0, r: Q.room, kind: 'landing', art: 0, seen: true, reached: true, done: true }];
  const spots = def.has.map((kind, i) => ({ i, kind, x: place.spots[i][0], z: place.spots[i][1], done: false, t: 0 }));
  const here = def.who || stranger(w, way) ? { id: 'host', pet: def.pet ?? null, looks: def.who ? VISITORS[def.who].looks : null, x: place.host[0], z: place.host[1], face: 1, alive: true, at: 'isle', node: 0, speech: null, def: {} } : null;
  // She lies to whichever side of the landing there's less going on.
  const berth = place.spots.reduce((t, [x]) => t + x, 0) / place.spots.length < -1.2 ? 3.4 : -5.2;
  return { isle, way, quiet: true, berth, land: null, weather: 'clear', landing: w.ship.landing, whose: null, nodes, edges: [], spots, spot: null, host: here, wait: 1.2, goal: 0, back: 0, pace: 1.8, won: false, lost: false, auto: false, t: 0, tally: { gold: 0, slain: 0, found: [], by: {}, xp: 0, timber: 0, crystal: 0, chests: 0, fallen: 0 } };
}

/** Send the party to something there. */
export function gatherAt(w, i) {
  const e = w.exp, s = e?.spots?.[i];
  if (!s || s.done || w.ship.state !== 'landed') return false;
  e.spot = i;
  return true;
}

const near = (h, s) => Math.hypot(h.x - s.x, h.z - s.z) < 1.5;

export function updateWayside(w, dt) {
  const e = w.exp, party = w.party();
  if (e.host?.speech && (e.host.speech.t -= dt) <= 0) e.host.speech = null;
  if (w.ship.state !== 'landed' || e.won || !party.length || w.heroes.some((h) => h.at === 'ship')) return;
  e.pace = Math.min(...party.map((h) => h.def.speed)) * 1.3;
  if (e.spot === null) {
    if ((e.wait -= dt) > 0) return;
    const left = e.spots.filter((s) => !s.done), lead = party[0];
    if (!left.length) return void meet(w, party);
    e.spot = left.sort((a, b) => Math.hypot(a.x - lead.x, a.z - lead.z) - Math.hypot(b.x - lead.x, b.z - lead.z))[0].i;
    return;
  }
  const s = e.spots[e.spot];
  if (party.filter((h) => near(h, s)).length * 2 < party.length) return;
  if (!s.t) w.say(party[Math.floor(w.rng.next() * party.length)], 'idle');
  s.t += dt;
  if (s.t < Q.gather) return;
  s.done = true;
  e.spot = null;
  e.wait = Q.pause;
  for (const h of party) h.cheer = 0.9;
  w.events.emit('gathered', { spot: s, ...take(w, s) });
}

/** What comes of one of them. */
function take(w, s) {
  const f = Q.finds[s.kind], got = {};
  if (f.gold) got.gold = Math.round(f.gold * (1 + 0.03 * Math.min(40, w.drifts)));
  if (f.timber) got.timber = f.timber;
  if (f.crystal) got.crystal = f.crystal;
  if (f.tonic) (w.potions.mend ?? 0) < w.potionsMost ? ((w.potions.mend = (w.potions.mend ?? 0) + 1), (got.tonic = 1)) : (got.gold = Q.instead);
  if (f.stock) w.level('kitchen') && w.stock < 1 ? ((w.stock = Math.min(1, w.stock + f.stock)), (got.stock = 1)) : (got.gold = Q.instead);
  if (got.gold) w.earn(got.gold, s);
  if (got.timber || got.crystal) w.haul(got, s);
  return got;
}

/** All done: whoever lives there has something to say. */
function meet(w, party) {
  const e = w.exp, d = Q.list[e.way], first = Boolean(e.host) && stranger(w, e.way);
  e.won = true;
  w.ways[e.way] = (w.ways[e.way] ?? 0) + 1;
  w.wayDay = w.day;
  for (const h of party) (h.cheer = 2), w.learn(h, Q.xp[0] + Q.xp[1] * h.level);
  if (first && d.pet) {
    w.pets.push(d.pet);
    const alone = party.find((h) => !h.pet) ?? w.heroes.find((h) => !h.pet);
    if (alone) (alone.pet = d.pet), w.refit(alone);
    e.tally.found.push(SKY.pets[d.pet].name);
    stow(w, 'pet', d.pet);
    if (alone) e.host = null;
  } else if (first) {
    w.regulars.push(d.who);
    e.host.speech = { text: VISITORS[d.who].meet, t: 6 };
  } else {
    w.earn(Q.gift, party[0]);
    if (e.host) e.host.speech = { text: w.rng.pick(VISITORS[d.who].hello), t: 4 };
  }
  w.events.emit('befriended', { way: e.way, first, pet: first ? d.pet ?? null : null, who: d.who ?? null, gold: first ? 0 : Q.gift });
}

/** Where a hero should be, out on one: true while it holds them. */
export function roam(w, h, dt) {
  const e = w.exp, party = w.party(), i = party.indexOf(h), a = (i / Math.max(1, party.length)) * Math.PI * 2 + 0.7;
  const s = e.spots[e.spot] ?? (e.won && e.host) ?? null;
  if (!s) return void ((h.moving = false), (h.goal = 'idle'));
  h.goal = 'march';
  if (!walk(h, s.x + Math.cos(a) * 1.05, s.z + 0.55 + Math.sin(a) * 0.6, e.pace, dt, 0.15)) return;
  h.moving = false;
  h.goal = 'idle';
  h.face = Math.cos(a) > 0 ? -1 : 1;
  h.away = Math.sin(a) > 0.5;
  // Everybody lends a hand.
  if (!e.won && h.swing > 0.75) (h.swing = 0), w.events.emit('chip', { spot: s });
}
