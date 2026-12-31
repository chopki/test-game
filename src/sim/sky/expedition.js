import { SKY } from '../config.js';
import { createRng } from '../rng.js';
import { pickChoice } from './events.js';
import { walk } from './move.js';
import { gives } from './stats.js';
import { landOnWayside, updateWayside } from './wayside.js';
import { updateHunt } from './hunt.js';

/**
 * An expedition: an isle as a place of its own. Islets joined by bridges: the landing, camps along the way, finds off to the sides, and the
 * isle's lord on the last. The party goes where the player points (a tap on an islet it can see), and sees to whatever is there by itself.
 */
export function layOut(w, isle) {
  if (isle.way) return landOnWayside(w, isle);
  const rng = isle.seed ? createRng(isle.seed) : w.rng;
  const def = isle.def, lost = w.lostOn(isle);
  const nodes = [], edges = [];
  const put = (x, z, r, kind, more = {}) => nodes.push({ i: nodes.length, x, z, r, kind, art: Math.floor(rng.next() * 2), seen: false, reached: false, done: false, ...more }) - 1;
  const clear = (x, z, r) => nodes.every((n) => Math.hypot(n.x - x, n.z - z) > n.r + r + 1.1);
  const S = SKY.spotRadius, R = SKY.raidRadius;
  put(0, 0, S, 'landing', { seen: true, reached: true, done: true });
  let side = rng.next() < 0.5 ? -1 : 1, z = 0, last = 0; // (at a fair there are no camps, only stalls with something on them)
  const main = [];
  for (const camp of def.path) {
    z -= rng.range(9.6, 10.4);
    const n = put(side * rng.range(1.8, 4.2), z, S, def.fair ? 'chest' : 'camp', { camp });
    edges.push([last, n]);
    main.push(n);
    last = n;
    side = -side;
  }
  const end = put(0, z - 12.6, R, 'lord', { camp: def.lord });
  edges.push([last, end]);
  // Finds hang off the islets on the way, wherever there's room.
  for (const side of def.sides) {
    const kind = side === 'hero' && !lost ? 'chest' : side;
    const spots = [];
    for (const m of [0, ...main]) for (const s of [-1, 1]) for (const dz of [-3.2, 0, 2.6]) {
      const x = nodes[m].x + s * 9.2, zz = nodes[m].z + dz;
      if (clear(x, zz, S) && edges.filter((e) => e.includes(m)).length < 4) spots.push([m, x, zz]);
    }
    if (!spots.length) continue;
    // (A lost hero is never right by the landing.)
    const [m, x, zz] = rng.pick(kind === 'hero' && spots.some((q) => q[0]) ? spots.filter((q) => q[0]) : spots);
    const guarded = kind === 'hero' || (kind === 'chest' && rng.next() < 0.45);
    edges.push([m, put(x, zz, S, kind, { camp: guarded ? def.path[0].slice(0, 2) : [] })]);
  }
  const e = { isle, land: def.land, weather: forecast(w, isle), landing: w.ship.landing, whose: lost, nodes, edges, goal: 0, back: 0, pace: 1.8, won: false, lost: false, auto: false, t: 0, tally: { gold: 0, slain: 0, found: [], by: {}, xp: 0, timber: 0, crystal: 0, chests: 0, fallen: 0 } };
  for (const n of nodes) if (n.kind === 'choice') n.choice = pickChoice(w);
  for (const n of nodes) {
    const list = n.camp ?? [];
    list.forEach((type, i) => {
      const a = -Math.PI / 2 + (i - (list.length - 1) / 2) * 0.75, r = n.r * (n.kind === 'lord' ? (i ? 0.5 : 0.3) : 0.42);
      const f = w.spawn(type, 'isle', n.x + Math.cos(a) * r, n.z + Math.sin(a) * r * 0.9 - 0.3, def.tough);
      f.node = n.i;
      f.awake = false;
    });
  }
  reveal(e, 0);
  // Biscuit has already been round.
  if (w.heroes.some((h) => h.at === 'ship' && gives(w, h).hawk)) for (const n of nodes) n.seen = true;
  return e;
}

/** What the weather's doing on an isle: always the same till you've been. (The first one's always fine.) */
export function forecast(w, isle) {
  if (isle.def.fair) return 'sun';
  if (isle.today || isle.way) return 'clear';
  if (isle.id === 'goblin' || w.stats.trips < 3) return 'clear';
  const rng = createRng(isle.id.length * 977 + isle.id.charCodeAt(0) * 31 + w.stats.trips * 613), list = Object.entries(SKY.weather);
  let roll = rng.next() * list.reduce((n, [, q]) => n + q.odds, 0);
  return list.find(([, q]) => (roll -= q.odds) <= 0)?.[0] ?? 'clear';
}

/** The `n`th drifting isle, or another in its place (`called`: how many have been passed over). */
export function layDrift(n, called = 0) {
  const D = SKY.drift, rng = createRng(n * 7919 + called * 104729 + 17), far = n >= D.farFrom;
  const camps = far ? [...D.camps, ...D.far] : D.camps, lords = n >= 12 ? [...D.lords, ...D.farLords] : D.lords;
  const path = rng.shuffle(camps).slice(0, Math.min(4, 2 + Math.floor(n / 3))), land = rng.pick(far ? [...D.lands, ...D.farLands] : D.lands);
  const sides = [...rng.shuffle(['chest', 'chest', 'shrine', 'choice', n % 4 === 3 ? 'book' : 'chest']).slice(0, 2), 'choice'].filter((s, i, a) => s !== 'choice' || a.indexOf(s) === i);
  const F = SKY.fair;
  if (n % F.every === F.first && !called) return { id: 'drift', n, drift: true, state: 'wild', def: { ...D, name: 'The Drifting Fair', fair: true, land: rng.pick(D.lands.slice(0, 2)), path: [[], []], sides: ['choice', 'shrine', 'choice'], haul: { timber: 5, crystal: 4 }, lord: [], tough: 1, loot: F.gold + F.more * n, skulls: 0 } };
  return { id: 'drift', n, drift: true, state: 'wild', def: { ...D, land, path, sides, haul: D.haul[land], lord: [lords[(n + called) % lords.length], rng.pick(['goblin', 'imp', 'slinger'])], tough: D.tough[0] + D.tough[1] * n, loot: D.loot + D.lootPer * n, skulls: Math.min(9, 1 + Math.floor(n / 3)) } };
}

/** Today's isle, laid out from the date, so that it's the same for everybody. */
export function layToday(date) {
  const T = SKY.today, D = SKY.drift, seed = [...date].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7), rng = createRng(seed);
  return { id: 'today', today: true, date, seed, state: 'wild', def: { ...D, id: 'today', name: 'Today’s Isle', land: rng.pick(D.lands), path: rng.shuffle(D.camps).slice(0, T.camps), sides: ['chest', 'chest', 'shrine'], haul: {}, lord: [rng.pick(D.lords), 'shaman'], tough: T.tough, loot: 60, skulls: 3 } };
}

export const joined = (e, i) => e.edges.filter((q) => q.includes(i)).map((q) => (q[0] === i ? q[1] : q[0]));

function reveal(e, i) {
  for (const n of joined(e, i)) e.nodes[n].seen = true;
}

/** Where a bridge meets islet `a` on its way to `b`. */
export function bridgeEnd(e, a, b, k = 0.88) {
  const p = e.nodes[a], q = e.nodes[b], d = Math.hypot(q.x - p.x, q.z - p.z);
  return [p.x + ((q.x - p.x) / d) * p.r * k, p.z + ((q.z - p.z) / d) * p.r * k];
}

/** The next islet on the way from `a` to `b`, over islets that can be seen. */
export function next(e, a, b) {
  const from = { [b]: b }, queue = [b];
  while (queue.length) {
    const n = queue.shift();
    if (n === a) return from[a];
    for (const m of joined(e, n)) if (!(m in from) && (e.nodes[m].seen || m === a)) (from[m] = n), queue.push(m);
  }
  return null;
}

/** Take `u` a step towards `to` ({ x, z, node }), over bridges where need be; true once it's there. */
export function step(w, u, to, pace, dt, alone = false) {
  const e = w.exp;
  if (u.crossing !== null) {
    if (walk(u, ...bridgeEnd(e, u.crossing, u.node, 0.8), pace, dt, 0.15)) (u.node = u.crossing), (u.crossing = null), arrive(w, u);
    return false;
  }
  if (u.node === to.node) return walk(u, to.x, to.z, pace, dt, 0.18);
  const n = next(e, u.node, to.node);
  if (n === null) return true;
  const [bx, bz] = bridgeEnd(e, u.node, n, 0.8);
  if (!walk(u, bx, bz, pace, dt, 0.5)) return false;
  // At a bridge, wait for the rest: nobody walks into a camp alone.
  const behind = w.party().some((q) => q !== u && q.node === u.node && q.crossing === null && q.goal !== 'flee' && Math.hypot(q.x - bx, q.z - bz) > 2.1);
  u.patience = (u.patience ?? 0) + dt;
  if (!alone && behind && u.patience < 5) return (u.moving = false), false;
  u.patience = 0;
  u.crossing = n;
  u.bound = to;
  return false;
}

/** The first foot on an islet: what's next to it comes into view. */
function arrive(w, u) {
  const e = w.exp, n = e.nodes[u.node];
  if (n.reached) return;
  n.reached = true;
  reveal(e, n.i);
  w.events.emit('reached', { node: n });
}

/** Send the party to islet `i`. */
export function pointTo(w, i) {
  const e = w.exp, n = e?.nodes[i];
  if (!n?.seen || w.ship.state !== 'landed' || next(e, e.goal, i) === null) return false;
  if (e.nodes[e.goal].done) e.back = e.goal;
  e.goal = i;
  w.events.emit('pointed', { node: n });
  return true;
}

/** Where the party could usefully go next: islets in sight not yet seen to, the nearest first, the lord's last. */
export const choices = (e) => e.nodes.filter((n) => n.seen && !n.done && joined(e, n.i).some((q) => e.nodes[q].done)).sort((a, b) => (a.kind === 'lord') - (b.kind === 'lord') || Math.hypot(a.x - e.nodes[e.goal].x, a.z - e.nodes[e.goal].z) - Math.hypot(b.x - e.nodes[e.goal].x, b.z - e.nodes[e.goal].z));

export function updateExpedition(w, dt) {
  const e = w.exp;
  e.t += dt;
  if (e.quiet) return updateWayside(w, dt);
  if (e.hunt) return updateHunt(w, dt);
  const party = w.party();
  if (e.asking !== undefined) return; // (they've stopped to think)
  if (party.length) e.pace = Math.min(...party.map((h) => h.def.speed)) * 1.3 * (e.weather === 'snow' ? 0.82 : 1);
  for (const n of e.nodes) {
    if (n.done || !n.reached) continue;
    if (w.foes.some((f) => f.alive && f.node === n.i)) continue;
    const here = party.filter((h) => h.node === n.i && h.crossing === null);
    if (!here.length) continue;
    n.quiet = (n.quiet ?? 0) + dt;
    if (n.quiet < 0.9) continue;
    n.done = true;
    // Something that wants an answer: they wait for yours.
    if (n.kind === 'choice' && !n.chosen) {
      e.asking = n.i;
      w.events.emit('choice', { node: n });
      return;
    }
    find(w, n, here);
  }
  const all = w.heroes.filter((h) => h.at === 'isle' || h.at === 'ship');
  if (!e.won && !e.lost && w.ship.state === 'landed' && all.filter((h) => h.alive).length <= Math.floor(all.length * SKY.giveUp)) {
    e.lost = true;
    w.events.emit('beaten', { isle: e.isle });
    w.recall();
  }
  if (e.auto && !e.won && e.nodes[e.goal].done && party.every((h) => h.hp > h.maxHp * 0.7)) {
    const [n] = choices(e);
    if (n) pointTo(w, n.i);
  }
}

/** What's on islet `n`, now that it's quiet, for whoever's `here`. */
export function find(w, n, here) {
  const e = w.exp;
  // The big tent at the end of a fair: a prize, and that's that.
  if (n.kind === 'lord' && e.isle.def.fair) {
    win(w);
    const got = w.keepsakesLeft().length ? { keepsake: w.findKeepsake() } : { gold: 80 };
    if (got.gold) w.earn(got.gold, n);
    w.events.emit('isleWon', { isle: e.isle, lord: null });
    return void w.events.emit('chest', { node: n, ...got });
  }
  const h = here[Math.floor(w.rng.next() * here.length)];
  if (n.kind === 'camp' || n.kind === 'choice') {
    w.say(h, 'win');
    for (const q of here) q.cheer = 1.1;
  } else if (n.kind === 'shrine') {
    for (const q of w.heroes) if (q.at === 'isle') Object.assign(q, { hp: q.maxHp, alive: true, node: q.alive ? q.node : n.i, crossing: q.alive ? q.crossing : null, x: q.alive ? q.x : n.x, z: q.alive ? q.z : n.z + 0.8 });
    w.events.emit('shrine', { node: n });
  } else if (n.kind === 'chest') {
    const [a, b] = SKY.chest.gold;
    const party = w.party(), C = SKY.chest, better = party.some((q) => gives(w, q).hawk) ? 1.4 : 1;
    const gold = Math.round(w.rng.range(a, b) * Math.sqrt(e.isle.def.tough ?? 1) * 1.2 * better), up = Math.max(0, ...party.map((q) => gives(w, q).finds ?? 0)) + (w.building('curio')[0]?.shop.spec === 'lucky' ? C.keepsake : 0);
    w.earn(gold, n);
    e.tally.chests++;
    const got = { gold };
    if (w.rng.next() < C.keepsake + up) got.keepsake = w.findKeepsake();
    else if (w.open('library') && w.rng.next() < C.book * 2) got.book = w.findBook();
    else if (w.open('nursery') && w.rng.next() < C.egg * 2) got.egg = w.findEgg();
    else {
      const kind = w.rng.pick(['timber', 'crystal']);
      w.haul({ [kind]: (got[kind] = w.rng.int(1, 3)) }, n);
    }
    for (const q of party) w.did(q, 'chests', 1);
    w.events.emit('chest', { node: n, ...got });
  } else if (n.kind === 'book') {
    w.findBook();
    w.events.emit('chest', { node: n, gold: 0, book: true });
  } else if (n.kind === 'hero' && !w.hero(e.whose)) w.join(e.whose, { at: 'isle', node: n.i, x: n.x, z: n.z + 0.5 });
}

/** The lord has fallen: the rest scatter, and the isle is won. */
export function win(w) {
  const e = w.exp;
  e.won = true;
  for (const f of w.foes) if (f.alive && f.node === e.nodes.find((n) => n.kind === 'lord').i) Object.assign(f, { alive: false, gone: 0 });
  const lord = e.nodes.find((n) => n.kind === 'lord');
  lord.done = lord.reached = true;
  e.goal = lord.i;
  const { def } = e.isle;
  w.earn(def.loot, lord);
  const recipe = Object.entries(SKY.meals.list).find(([, m]) => m.where === def.id)?.[0];
  if (recipe) w.findRecipe(recipe);
  for (const h of w.party()) h.cheer = 3;
  if (e.whose && !w.hero(e.whose)) w.join(e.whose, { at: 'isle', node: lord.i, x: lord.x + 1, z: lord.z + 1.5 }); // (walked past the cage? they've let themselves out)
}

/** The party's had its answer (see events.js): on they go. */
export function answered(w) {
  const e = w.exp;
  if (!e) return;
  const n = e.nodes[e.asking];
  e.asking = undefined;
  if (n && n.done && w.party().length) find(w, n, w.party());
}
