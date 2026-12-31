import { SKY } from '../config.js';
import { createRng } from '../rng.js';
import { walk } from './move.js';

/**
 * The Long Hunt: a party camped on a big wild isle, fighting whatever's nearest by itself. Packs come back after a while; every one seen to fills
 * the Trouble bar, and when that's full something big wakes. It goes on whether it's watched or not:
 *
 * Nobody's told what to do out there: it's for watching. All a player does is tap the little chests that turn up (`w.exp.finds`).
 *
 * - `w.hunt` is what's kept: who's out there, what they've brought in (`got`), how much trouble's been stirred up, what they manage in an hour, and since when they've been left to it.
 * - Watched, it's a place like any expedition (`w.exp`, with `hunt: true` and one islet as big as the lot), and what they win is yours at once.
 * - Left alone, nothing's played out: they're paid by the clock (`waitingFor`), at part of what they'd been managing, for so many hours at most.
 */
const H = SKY.hunt;

/** What this hunt's brought in, since they were sent out: `xp` by hero. */
export const newHaul = () => ({ gold: 0, scrap: 0, timber: 0, crystal: 0, packs: 0, bosses: 0, chests: 0, keepsakes: [], xp: {} });
export const newHunt = () => ({ party: [], trouble: 0, bosses: 0, rate: null, since: 0, got: newHaul() });
export const troubled = (w) => w.hunt.trouble >= H.trouble;
const idle = (w) => w.scene === 'home' && ['day', 'evening'].includes(w.phase) && w.ship.state === 'berth';

// ---------------------------------------------------------------- sending, collecting, coming home

/** Off they go: whoever's named, from home, as many as there's room for. */
export function huntSend(w, ids) {
  if (!w.open('hunt') || !idle(w)) return false;
  const going = ids.map((id) => w.hero(id)).filter((h) => h?.at === 'home').slice(0, H.party - w.hunt.party.length);
  if (!going.length) return false;
  collectHunt(w);
  if (!w.hunt.party.length) w.hunt.got = newHaul();
  for (const h of going) {
    for (const b of w.buildings) if (b.shop?.keeper === h.id) b.shop.keeper = null;
    if (w.evening) w.evening.shopping = w.evening.shopping.filter((q) => q.hero !== h.id);
    w.ship.crew = w.ship.crew.filter((q) => q !== h.id);
    Object.assign(h, { at: 'hunt', target: null, goal: 'idle', speech: null, moving: false });
    w.hunt.party.push(h.id);
  }
  w.hunt.rate = null; // (another party: how they'll do is anybody's guess)
  w.events.emit('hunting', { party: w.hunt.party });
  return true;
}

/** Home again, at once and for nothing: one of them, or all. */
export function huntCall(w, id = null) {
  if (w.scene !== 'home') return false;
  const back = w.hunt.party.filter((q) => !id || q === id);
  if (!back.length) return false;
  collectHunt(w);
  for (const q of back) {
    const h = w.hero(q);
    Object.assign(h, { at: 'home', node: null, crossing: null, alive: true, hp: h.maxHp, x: SKY.home.pier[0] + w.rng.range(-0.3, 0.3), z: SKY.home.pier[1] - 0.4, goal: 'idle', target: null, wait: 0, tx: h.haunt[0], tz: h.haunt[1] });
  }
  w.hunt.party = w.hunt.party.filter((q) => !back.includes(q));
  w.hunt.rate = null;
  return true;
}

/** What they manage in an hour, watched. */
export const huntRate = (w) => w.hunt.rate ?? H.rate;

/** What they'd bring for so many minutes left to themselves. */
export function huntPay(w, minutes) {
  if (!w.hunt.party.length) return null;
  const hours = Math.min(H.hours, Math.max(0, minutes) / 60), r = huntRate(w), k = hours * H.away;
  return { minutes, full: minutes >= H.hours * 60, gold: Math.floor(r.gold * k), xp: Math.floor(r.xp * k), scrap: Math.floor(r.scrap * k), packs: Math.floor(r.packs * k) };
}

/** …and what's waiting at the camp just now. */
export const waitingFor = (w) => (w.exp?.hunt ? null : huntPay(w, (w.clock() - w.hunt.since) / 60000));

function pay(w, got) {
  if (!got) return null;
  w.gold += got.gold;
  w.hunt.got.gold += got.gold;
  w.hunt.got.packs += got.packs;
  scrapIn(w, got.scrap);
  got.levels = [];
  for (const id of w.hunt.party) {
    const h = w.hero(id), was = h.level;
    w.learn(h, got.xp);
    if (h.level > was) got.levels.push([id, h.level]);
  }
  const quiet = troubled(w);
  w.hunt.trouble = Math.min(H.trouble, w.hunt.trouble + got.packs); // (whatever wakes waits for you)
  got.woken = !quiet && troubled(w);
  got.boss = troubled(w);
  return got;
}

function scrapIn(w, n) {
  w.mats.scrap += n;
  w.hunt.got.scrap += n;
}

/** Fetch what's waiting. */
export function collectHunt(w) {
  const got = waitingFor(w);
  w.hunt.since = w.clock();
  return got && (got.gold || got.xp || got.scrap) ? pay(w, got) : null;
}

/** The game's been closed (or out of sight) for a while. */
export function huntAway(w, minutes) {
  if (!w.exp?.hunt) return collectHunt(w);
  return pay(w, huntPay(w, minutes)); // (they were being watched when it was put away)
}

// ---------------------------------------------------------------- watching

let scenery = null;
/** What stands about in the Wilds: trees and rocks round the shore and between the packs' places. The same every time. */
export function layScenery() {
  if (scenery) return scenery;
  const rng = createRng(41), list = [{ id: 'campfire', x: 0, z: 0.2, solid: 0.45 }, { id: 'bench', x: -1.7, z: -0.5 }, { id: 'keg', x: 1.9, z: -0.9, solid: 0.35 }, { id: 'hay', x: 1.1, z: -1.8, solid: 0.5 }];
  // [picture, how solid, size, how often]
  const kinds = [['pine', 0.42, 1.15, 7], ['node-ore', 0.6, 0.9, 2], ['glowcaps', 0, 0.8, 2], ['berries', 0.3, 0.9, 3], ['daisies', 0, 0.9, 4], ['node-herbs', 0, 0.7, 2], ['node-timber', 0.5, 0.8, 1]];
  const bag = kinds.flatMap((k) => Array(k[3]).fill(k)), clear = (x, z, r) => list.every((s) => Math.hypot(s.x - x, s.z - z) > r) && H.packs.every((p) => Math.hypot(p.at[0] - x, p.at[1] - z) > 2.6) && Math.hypot(x, z) > 4;
  for (let n = 0; n < 900 && list.length < H.scenery; n++) {
    const shore = rng.next() < 0.55, a = rng.range(0, Math.PI * 2), r = H.r * (shore ? rng.range(0.86, 0.94) : Math.sqrt(rng.range(0.05, 0.72))), [id, solid, size] = rng.pick(shore ? bag.slice(0, 9) : bag);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (clear(x, z, shore ? 1.5 : 2.2)) list.push({ id, x, z, solid: solid * size, size: size * rng.range(0.85, 1.15), flip: rng.next() < 0.5 });
  }
  return (scenery = list);
}

/** Go and see how they're getting on. */
export function watchHunt(w) {
  if (!idle(w) || !w.hunt.party.length) return false;
  const waiting = collectHunt(w);
  w.scene = 'isle';
  Object.assign(w, { marks: [], foes: [], shots: [], helpers: [], visitors: [], chat: null, protectId: null });
  w.exp = {
    hunt: true, isle: { id: 'hunt', def: { id: 'hunt', name: 'The Wilds', tough: H.tough } }, land: 'goblin', weather: 'clear', landing: 0,
    nodes: [{ i: 0, x: 0, z: 0, r: H.r, kind: 'camp', art: 0, seen: true, reached: true, done: true }], edges: [], goal: 0, back: 0, pace: 1.8, t: 0,
    packs: H.packs.map((p, i) => ({ i, x: p.at[0], z: p.at[1], foes: p.foes, down: false, t: 0 })), scenery: layScenery(),
    quarry: null, resting: false, finds: [], findT: 7, findId: 0, calm: 0, boss: null, entrance: null, seen: { t: 0, gold: 0, xp: 0, scrap: 0, packs: 0 },
    tally: { gold: 0, slain: 0, found: [], by: {}, xp: 0, timber: 0, crystal: 0, chests: 0, fallen: 0 },
  };
  for (const p of w.exp.packs) fill(w, p);
  w.hunt.party.forEach((id, i) => {
    const h = w.hero(id), a = (i / w.hunt.party.length) * Math.PI * 2 + 0.6;
    Object.assign(h, { at: 'isle', node: 0, crossing: null, bound: null, x: Math.cos(a) * 1.5, z: 0.4 + Math.sin(a) * 1.3, hp: h.maxHp, alive: true, goal: 'march', target: null, retarget: 0, downT: 0, risen: false, revived: false, moving: false, swing: 9, hurt: 9, smokeT: 0 });
  });
  w.changed();
  w.events.emit('scene', { scene: 'isle' });
  w.events.emit('watching', { boss: troubled(w), got: waiting });
  return true;
}

/** Leave them to it. */
export function leaveHunt(w) {
  if (!w.exp?.hunt) return false;
  measure(w, true);
  w.scene = 'home';
  Object.assign(w, { exp: null, marks: [], foes: [], shots: [], helpers: [], protectId: null });
  for (const id of w.hunt.party) Object.assign(w.hero(id), { at: 'hunt', node: null, crossing: null, alive: true, target: null, goal: 'idle', speech: null, moving: false });
  w.hunt.since = w.clock();
  w.changed();
  w.events.emit('scene', { scene: 'home' });
  return true;
}

function fill(w, p) {
  p.down = false;
  p.t = 0;
  p.foes.forEach((type, i) => {
    const a = (i / p.foes.length) * Math.PI * 2 + p.i, r = p.foes.length > 1 ? 1.05 : 0;
    const f = w.spawn(type, 'isle', p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, H.tough);
    f.node = 0;
    f.pack = p.i;
  });
}

const alive = (w, p) => w.foes.filter((f) => f.alive && f.pack === p.i);
const middle = (list) => [list.reduce((t, u) => t + u.x, 0) / list.length, list.reduce((t, u) => t + u.z, 0) / list.length];

/** Who heroes may go for: whoever's up and about, and the pack they've come for once they're near enough. */
export const fairGame = (w, f) => f.awake || (w.exp.quarry !== null && f.pack === w.exp.quarry && w.exp.near);

export function updateHunt(w, dt) {
  const e = w.exp, party = w.party(), out = w.hunt.party.map((id) => w.hero(id));
  // Whoever's fallen wakes up at the camp.
  for (const h of out) if (!h.alive && (h.downT = (h.downT ?? 0) + dt) > H.wake) Object.assign(h, { alive: true, downT: 0, hp: h.maxHp * 0.7, x: w.rng.range(-1, 1), z: 1.6, goal: 'idle', target: null, hurt: 9 }), w.events.emit('woke', { hero: h });
  for (const p of e.packs) {
    if (p.down) {
      p.t += dt;
      if (p.t > H.back && !out.some((h) => Math.hypot(h.x - p.x, h.z - p.z) < H.shy)) fill(w, p), w.events.emit('puff', { x: p.x, z: p.z });
    } else if (!alive(w, p).length) seenTo(w, p);
    else if (alive(w, p).every((f) => f.awake && !f.target)) for (const f of alive(w, p)) {
      // (Nobody left to chase: home, and back to whatever it was.)
      if (Math.hypot(f.x - f.home[0], f.z - f.home[1]) < 0.6) f.awake = false, (f.hp = f.maxHp);
    }
  }
  if (!party.length) return;
  measure(w, false, dt);
  turnUp(w, dt, party);
  e.pace = Math.min(...party.map((h) => h.def.speed)) * 1.35;
  const fighting = w.foes.some((f) => f.alive && f.awake), [mx, mz] = middle(party);
  e.calm = fighting ? 0 : e.calm + dt;
  // Trees and rocks are gone round.
  for (const u of [...party, ...w.foes]) if (!u.def.fly) for (const s of e.scenery) {
    if (!s.solid) continue;
    const dx = u.x - s.x, dz = u.z - s.z, d = Math.hypot(dx, dz) || 0.01, gap = s.solid + 0.2;
    if (d < gap) (u.x += (dx / d) * (gap - d) - (dz / d) * dt * 0.9), (u.z += (dz / d) * (gap - d) + (dx / d) * dt * 0.9);
  }
  if (fighting) return void (e.resting = false);
  const fit = party.reduce((t, h) => t + h.hp / h.maxHp, 0) / party.length;
  if (e.resting || fit < H.rest[0]) {
    e.resting = fit < H.rest[1];
    for (const h of party) w.mend(h, h.maxHp * H.breath * dt, true);
    if (e.resting) return;
  }
  if (troubled(w) && !e.boss && e.calm > H.boss.calm) return stir(w, mx, mz);
  // Whoever's nearest.
  const q = e.packs[e.quarry];
  if (!q || q.down) e.quarry = e.packs.filter((p) => !p.down).sort((a, b) => Math.hypot(a.x - mx, a.z - mz) - Math.hypot(b.x - mx, b.z - mz))[0]?.i ?? null;
  const to = e.packs[e.quarry];
  e.near = Boolean(to) && Math.hypot(to.x - mx, to.z - mz) < H.close;
}

/** Between fights: together, to wherever they're bound. */
export function prowl(w, h, dt) {
  const e = w.exp, party = w.party(), i = party.indexOf(h), a = (i / Math.max(1, party.length)) * Math.PI * 2 + 0.7, to = e.resting ? null : e.packs[e.quarry];
  h.goal = 'march';
  if (!to) return void (h.moving = false);
  if (walk(h, to.x + Math.cos(a) * 0.95, to.z + Math.sin(a) * 0.8, e.pace, dt, 0.2)) h.moving = false;
}

/** A pack's been seen to. */
function seenTo(w, p) {
  const e = w.exp;
  Object.assign(p, { down: true, t: 0 });
  if (e.quarry === p.i) e.quarry = null;
  const scrap = w.rng.next() < H.scrap ? 1 : 0;
  scrapIn(w, scrap);
  w.hunt.got.packs++;
  e.seen.packs++;
  e.seen.scrap += H.scrap; // (what it comes to on the whole)
  if (!e.boss) w.hunt.trouble = Math.min(H.trouble, w.hunt.trouble + 1);
  w.events.emit('packDown', { pack: p, scrap, trouble: w.hunt.trouble });
  const party = w.party();
  if (party.length && w.rng.next() < 0.4) w.say(w.rng.pick(party), 'win');
}

/** Something big wakes, a little way off. */
function stir(w, mx, mz) {
  const e = w.exp, B = H.boss, a = -Math.PI / 2 + (mx > 0 ? -0.5 : 0.5), k = Math.min(1, (H.r * 0.82) / Math.hypot(mx + Math.cos(a) * 5, mz + Math.sin(a) * 5)), x = (mx + Math.cos(a) * 5) * k, z = (mz + Math.sin(a) * 5) * k; // (beyond them, so that nobody's hidden behind it)
  const f = w.spawn(B.type, 'isle', x, z, 1 + B.more * Math.min(B.most, w.hunt.bosses));
  Object.assign(f, { node: 0, pack: -1, face: x > mx ? -1 : 1 });
  e.boss = f;
  e.quarry = null;
  e.entrance = { t: 0, foe: f };
  for (const h of w.party()) (h.moving = false), (h.face = x > h.x ? 1 : -1);
  w.events.emit('entrance', { foe: f, times: w.hunt.bosses });
}

/** While it's making its entrance, everybody stands and stares. */
export function huntStill(w, dt) {
  const n = w.exp?.entrance;
  if (!n) return false;
  n.t += dt;
  if (n.t < H.boss.entrance) return true;
  w.exp.entrance = null;
  n.foe.awake = true;
  return false;
}

/** Straight past the introductions. */
export const skipEntrance = (w) => { if (w.exp?.entrance?.t > 0.4) w.exp.entrance.t = H.boss.entrance; };

export function huntSlain(w, f, there) {
  const e = w.exp, S = e.seen;
  S.xp += f.def.xp * H.pay.xp * 1.1;
  S.gold += f.def.gold * H.pay.gold;
  if (f !== e.boss) return;
  const B = H.boss, k = 1 + B.more * Math.min(B.most, w.hunt.bosses), got = { gold: Math.round(B.gold * k), scrap: Math.round(B.scrap * k), xp: Math.round(B.xp * k) };
  e.boss = null;
  w.hunt.bosses++;
  w.hunt.trouble = 0;
  w.earn(got.gold, f);
  scrapIn(w, got.scrap);
  w.hunt.got.bosses++;
  // (Whoever it called over has seen enough.)
  for (const q of w.foes) if (q.alive && q.pack === -1) Object.assign(q, { alive: false, gone: 0 });
  for (const id of w.hunt.party) w.learn(w.hero(id), got.xp);
  for (const h of there) h.cheer = 2.4;
  if (w.rng.next() < B.keepsake) keep(w, got);
  w.events.emit('bossDown', { foe: f, times: w.hunt.bosses, ...got });
}

function keep(w, got) {
  got.keepsake = w.findKeepsake();
  if (got.keepsake) w.hunt.got.keepsakes.push(got.keepsake);
}

/** Little chests turn up near the party, and don't stay long. */
function turnUp(w, dt, party) {
  const e = w.exp, F = H.finds;
  for (const f of e.finds) f.t += dt;
  e.finds = e.finds.filter((f) => f.t < F.life);
  e.findT -= dt;
  if (e.findT > 0 || e.finds.length >= F.most) return;
  const [mx, mz] = middle(party);
  for (let n = 0; n < 12; n++) {
    const a = w.rng.range(0, Math.PI * 2), r = w.rng.range(2.2, 4), x = mx + Math.cos(a) * r, z = mz + Math.sin(a) * r;
    if (Math.hypot(x, z) > H.r * 0.84 || [...e.scenery, ...e.finds].some((s) => Math.hypot(s.x - x, s.z - z) < 1.1)) continue;
    const grand = w.rng.next() < F.grand.chance, kind = grand ? 'grand' : 'small', f = { id: ++e.findId, kind, x, z, t: 0, taps: F[kind].taps };
    e.finds.push(f);
    e.findT = w.rng.range(...F.every);
    return void w.events.emit('turnedUp', { find: f });
  }
}

/** Tap a chest: open, or, if it's a grand one, nearly. What's in it is on top of what they earn, and doesn't count towards what they're paid while they're alone. */
export function openFind(w, id) {
  const e = w.exp, f = e?.hunt && e.finds.find((q) => q.id === id);
  if (!f) return false;
  f.taps--;
  f.t = Math.max(0, f.t - 2); // (it won't vanish from under your finger)
  if (f.taps > 0) {
    w.events.emit('knock', { find: f });
    return true;
  }
  e.finds = e.finds.filter((q) => q !== f);
  const F = H.finds[f.kind], got = { ...w.rng.pick(F.holds) }, G = w.hunt.got;
  if (got.gold) w.earn(got.gold, f);
  if (got.scrap) scrapIn(w, got.scrap);
  for (const m of ['timber', 'crystal']) if (got[m]) (w.mats[m] += got[m]), (G[m] += got[m]);
  if (got.xp) for (const q of w.hunt.party) w.learn(w.hero(q), got.xp);
  if (F.keepsake && w.rng.next() < F.keepsake) keep(w, got);
  G.chests++;
  w.events.emit('opened', { find: f, got });
  return true;
}

/** How they're doing an hour, going by what's been seen (bosses aside): what they're paid by when they're left to it. */
function measure(w, done, dt = 0) {
  const S = w.exp.seen;
  if (!w.exp.boss) S.t += dt;
  if (S.t < H.measure || !S.packs || (!done && S.t < (S.next ?? 0))) return;
  S.next = S.t + 10;
  const an = (n) => Math.round((n * 3600) / S.t);
  w.hunt.rate = { gold: an(S.gold), xp: an(S.xp), scrap: an(S.scrap), packs: an(S.packs) };
}

