import { SKY } from '../config.js';
import { apart } from './move.js';
import { CAPTAINS, FLEET } from './tales.js';

/**
 * Raids: now and then a captain with a grudge is seen on the chart, days off. You choose when to face them: go out to meet them early for more
 * bounty, or wait till they're at the door. You place your heroes and a few traps first. Losing costs some gold and a bit of pride, never a
 * building or a hero; and nothing ever comes while the game's closed.
 */
const R = SKY.raids;
const ORDER = [['grub', 0], ['corsair', 0], ['grub', 1], ['corsair', 1], ['thistle', 0], ['corsair', 2], ['thistle', 1], ['grub', 2], ['thistle', 2]];
const LOADS = [['goblin'], ['goblin', 'goblin', 'slinger'], ['goblin', 'imp', 'slinger'], ['goblin', 'imp', 'slinger', 'shaman', 'goblin', 'ogre'], ['suit', 'ghost', 'goblin', 'imp', 'ogre', 'shaman', 'slinger']];

export const captainOf = (raid) => (raid.who === 'fleet' ? FLEET : CAPTAINS[raid.who]);
export const planOf = (raid) => { const c = captainOf(raid); return c.plans[Math.min(raid.stage, c.plans.length - 1)]; };
export const daysOff = (w) => (w.raid ? Math.max(0, w.raid.due - w.day) : 0);
export const bounty = (w) => Math.round((R.bounty[0] + R.bounty[1] * w.raid.n) * (daysOff(w) > 0 ? 1 + R.early : 1));

/** Each morning: has anyone been seen? Is anyone here? */
export function lookOut(w) {
  if (!w.open('raids')) return;
  if (!w.raid && w.day >= w.nextRaid) {
    const n = w.stats.raids + w.stats.raidsLost;
    const next = ORDER.find(([who, stage]) => w.captains[who] === stage && (who !== 'corsair' || w.hall.level > 1 || w.captains.grub > 1) && (who !== 'thistle' || w.hall.level > 1));
    const [who, stage] = next ?? ['fleet', 0];
    w.raid = { who, stage, n, due: w.day + R.notice, side: w.rng.pick(['west', 'east']), here: false };
    w.events.emit('spotted', { raid: w.raid });
  } else if (w.raid && !w.raid.here && w.day >= w.raid.due) {
    w.raid.here = true;
    w.events.emit('raidHere', { raid: w.raid });
  }
}

/** Get ready to face them: everyone to their places. */
export function prepare(w) {
  if (!w.raid || w.phase !== 'day' || w.ship.state !== 'berth' || w.scene !== 'home') return false;
  w.phase = 'prep';
  w.chat = null;
  w.traps = [];
  w.visitors.forEach((v) => (v.state = 'out'));
  const s = w.raid.side === 'west' ? -1 : 1, home = w.heroes.filter((h) => h.at === 'home');
  const taken = [];
  home.sort((a, b) => a.def.range - b.def.range).forEach((h, i) => {
    const back = h.def.range > 2;
    h.post = clearing(w, s * (back ? 1.4 : 3.2), 2.2 + (i % 4) * 0.9, taken);
    taken.push(h.post);
  });
  w.events.emit('prepare', { raid: w.raid });
  return true;
}
/** The nearest open ground to a spot: not in a building, nor on somebody's toes. */
function clearing(w, x, z, taken = []) {
  const far = (px, pz, list, d) => list.every(([a, b]) => Math.hypot(px - a, pz - b) >= d), walls = w.buildings.map((b) => [b.x, b.z]);
  let best = null, bd = Infinity;
  for (let i = -11; i <= 11; i++) for (let j = -2; j <= 11; j++) {
    const px = i * 0.5, pz = j * 0.5, d = Math.hypot(px - x, pz - z);
    if (d < bd && Math.hypot(px, pz) < SKY.home.r * 0.84 && far(px, pz, walls, 1.45) && far(px, pz, [SKY.home.hall], 2.4) && far(px, pz, taken, 0.95)) (best = [px, pz]), (bd = d);
  }
  return best ?? [x, z];
}
const onGround = (x, z) => { const d = Math.hypot(x, z), r = SKY.home.r * 0.88; return d > r ? [(x / d) * r, (z / d) * r] : [x, z]; };
export function post(w, id, x, z) {
  const h = w.hero(id);
  if (w.phase !== 'prep' || h?.at !== 'home') return false;
  h.post = onGround(x, z);
  return true;
}
export const trapsFor = (w) => Object.entries(R.traps.list).filter(([, t]) => w.level(t.from) > 0);
export function setTrap(w, kind, x, z) {
  const t = R.traps.list[kind];
  if (w.phase !== 'prep' || !t || !w.level(t.from) || w.traps.length >= R.traps.most || !w.pay({ gold: t.cost })) return false;
  [x, z] = onGround(x, z);
  w.traps.push({ id: w.nextId++, kind, x, z, t: 0, used: false });
  return true;
}
export function takeTrap(w, id) {
  const t = w.traps.find((q) => q.id === id);
  if (w.phase !== 'prep' || !t) return false;
  w.traps = w.traps.filter((q) => q !== t);
  w.gold += R.traps.list[t.kind].cost;
  return true;
}

/** Here they come. */
export function begin(w) {
  if (w.phase !== 'prep') return false;
  const { raid } = w, late = raid.n;
  w.phase = 'raid';
  w.raidT = 0;
  const size = Math.round(R.size[0] + R.size[1] * late), pool = LOADS[Math.min(LOADS.length - 1, late < 1 ? 0 : late < 3 ? 1 : late < 5 ? 2 : late < 10 ? 3 : 4)];
  w.raidHp = R.tough[0] + R.tough[1] * late;
  const list = Array.from({ length: size }, () => w.rng.pick(pool)), loads = [];
  while (list.length) loads.push(list.splice(0, R.rafts.holds));
  const other = raid.side === 'west' ? 'east' : 'west';
  w.queue = loads.map((load, i) => ({ t: 1 + i * R.rafts.gap, load, from: i % 3 === 2 ? other : raid.side }));
  if (raid.who !== 'fleet') w.queue.push({ t: 1 + loads.length * R.rafts.gap, load: [raid.who], from: raid.side });
  w.events.emit('raid', { raid, count: size });
  return true;
}

/** Raiders still to beat. */
export const raidersLeft = (w) => w.foes.filter((f) => f.alive).length + w.rafts.reduce((n, r) => n + r.load.length, 0) + w.queue.reduce((n, q) => n + q.load.length, 0);

export function updateRaid(w, dt) {
  w.raidT += dt;
  for (const q of w.queue) q.t -= dt;
  for (const q of w.queue.filter((r) => r.t <= 0)) {
    const west = q.from === 'west', a = (west ? Math.PI : 0) + w.rng.range(-0.35, 0.65) * (west ? -1 : 1), r = SKY.home.r * 0.98, d = R.rafts.from;
    const land = [Math.cos(a) * r, Math.sin(a) * r];
    w.rafts.push({ id: w.nextId++, x: land[0] + Math.cos(a) * d, z: land[1] + Math.sin(a) * d, land, a, load: q.load, state: 'in', heading: Math.cos(a) > 0 ? -1 : 1 });
  }
  w.queue = w.queue.filter((q) => q.t > 0);
  for (const t of w.traps) {
    t.t += dt;
    if (t.used) continue;
    const def = R.traps.list[t.kind];
    if (!w.foes.some((f) => f.alive && !f.def.fly && Math.hypot(f.x - t.x, f.z - t.z) < def.radius * 0.6)) continue;
    t.used = true;
    t.t = 0;
    for (const f of w.foes) {
      if (!f.alive || Math.hypot(f.x - t.x, f.z - t.z) > def.radius + 0.4) continue;
      if (def.hold) f.held = def.hold * (f.def.captain ? 0.5 : 1);
      if (def.slow) f.slow = def.slow;
      if (def.damage) w.hurt(f, def.damage * (1 + 0.15 * w.raid.n), null);
    }
    w.events.emit('trap', { trap: t });
  }
  w.traps = w.traps.filter((t) => !t.used || t.t < 1.5);
  if (w.hallLost || !w.heroes.some((h) => h.at === 'home' && h.alive)) return lose(w);
  if (!raidersLeft(w)) win(w);
}

export function updateRafts(w, dt) {
  const V = R.rafts.speed;
  for (const r of w.rafts) {
    if (r.state === 'in') {
      const dx = r.land[0] + Math.cos(r.a) * 1.5 - r.x, dz = r.land[1] + Math.sin(r.a) * 1.1 - r.z, d = Math.hypot(dx, dz), step = V * dt;
      if (d > step) (r.x += (dx / d) * step), (r.z += (dz / d) * step);
      else {
        r.load.forEach((type, i) => {
          const f = w.spawn(type, 'home', r.land[0] * 0.86 + (i % 2) * 0.6 - 0.3, r.land[1] * 0.86 + i * 0.35 - 0.5, w.raidHp);
          f.awake = true;
          if (f.def.captain) (f.speech = { text: planOf(w.raid).come, t: 3.4 }), w.events.emit('captain', { foe: f });
        });
        r.load = [];
        r.state = 'off';
      }
    } else (r.x += Math.cos(r.a) * dt * V * 1.4), (r.z += Math.sin(r.a) * dt * V * 1.4);
  }
  w.rafts = w.rafts.filter((r) => r.state === 'in' || Math.hypot(r.x, r.z) < 24);
}

/** The Hall's door is in: they help themselves, and leave. */
export function lose(w) {
  const gold = Math.round(Math.min(w.gold * R.lose.part, R.lose.most)), { raid } = w;
  w.gold -= gold;
  w.stats.raidsLost++;
  over(w);
  w.events.emit('raidLost', { raid, gold });
}
function win(w) {
  const { raid } = w, gold = bounty(w);
  w.stats.raids++;
  w.earn(gold, w.hall);
  w.haul({ timber: R.timber + raid.n }, w.hall);
  let after = null;
  if (raid.who !== 'fleet') {
    const c = CAPTAINS[raid.who];
    w.captains[raid.who]++;
    if (!w.trophies.includes(c.trophy)) w.trophies.push(c.trophy);
    if (w.captains[raid.who] === 3) {
      after = c;
      if (raid.who !== 'corsair') w.fame += 15;
    }
  }
  for (const h of w.heroes) if (h.at === 'home') {
    h.cheer = 2.4;
    w.learn(h, 14 + 9 * raid.n);
    if (h.alive) w.did(h, 'lords', raid.who === 'fleet' || h.id !== 'nib' ? 0 : 1);
  }
  over(w);
  w.events.emit('raidWon', { raid, gold, after });
  if (after?.joins) w.join(after.joins);
}
/** Win or lose, it's done: everyone's patched up, and it's used up part of the day. */
function over(w) {
  Object.assign(w, { queue: [], rafts: [], foes: [], shots: [], marks: [], traps: [], raid: null, hallLost: false, phase: 'day' });
  w.nextRaid = w.day + w.rng.int(...R.gap);
  for (const b of w.buildings) Object.assign(b, { hp: b.maxHp, alive: true, shut: false });
  for (const h of w.heroes) if (h.at === 'home') Object.assign(h, { alive: true, hp: Math.max(h.hp, h.maxHp * 0.5), goal: 'idle', target: null, post: null, x: h.alive ? h.x : SKY.home.hall[0] + 1, z: h.alive ? h.z : SKY.home.hall[1] + 1.9 });
  w.useTrip();
}
export const nearTrap = (w, x, z) => w.traps.find((t) => apart(t, { x, z }) < 0.8) ?? null;
