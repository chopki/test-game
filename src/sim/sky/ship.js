import { SKY } from '../config.js';
import { walk } from './move.js';

/**
 * The ship: she lies at the jetty, takes a crew aboard, flies to an isle, sets them down, and brings them home, with
 * the isle in tow once it's been cleared.
 *
 * States: berth → boarding → out → landed → gather → home → landing-home → berth.
 */
export const aboard = (w) => w.heroes.filter((h) => h.alive && h.at === 'ship');

const ISLE_LAND = (w) => { const i = w.isle(w.ship.dest); return { x: i.x + SKY.ship.landing[0], z: i.z + SKY.ship.landing[1] }; };

/** The ship's call on a hero: walk to her and hop aboard. True while it holds them. */
export function orders(w, h, dt) {
  const s = w.ship;
  if (h.at === 'home' && s.state === 'boarding' && s.crew.includes(h.id)) {
    h.goal = 'board';
    h.target = null;
    const [px, pz] = SKY.home.pier;
    // Along the path to the jetty first, then out along it.
    const lined = Math.abs(h.x - px) < 0.35 || h.z > SKY.home.r * 0.8;
    if (walk(h, px, lined ? pz : SKY.home.r * 0.72, h.def.speed * 1.2, dt, 0.25) && lined && h.z > pz - 0.4) h.at = 'ship';
    return true;
  }
  if (h.at === s.dest && s.state === 'gather') {
    h.goal = 'board';
    h.target = null;
    const l = ISLE_LAND(w);
    if (walk(h, l.x, l.z + 0.5, h.def.speed * 1.2, dt, 0.3)) h.at = 'ship';
    return true;
  }
  return false;
}

export function updateShip(w, dt) {
  const s = w.ship;
  const here = aboard(w);
  s.timer -= dt;
  if (s.state === 'boarding') {
    const ready = w.crewReady();
    if (here.length && (ready.every((h) => h.at === 'ship') || s.timer <= 0)) {
      s.state = 'out';
      s.sent = here.length;
      w.events.emit('sailed', { isle: w.isle(s.dest), crew: here.length });
    } else if (!ready.length) s.state = 'landing-home';
  } else if (s.state === 'out') {
    const i = w.isle(s.dest);
    if (fly(s, i.x + SKY.ship.berth[0], i.z + SKY.ship.berth[1], SKY.ship.speed, dt)) {
      s.state = 'landed';
      s.timer = 0;
      w.events.emit('arrived', { isle: i });
    }
  } else if (s.state === 'landed') {
    const i = w.isle(s.dest);
    if (i.state !== 'wild') {
      s.state = 'gather';
      s.timer = 25;
    } else if (!here.length && !w.heroes.some((h) => h.alive && h.at === i.id)) {
      s.state = 'home'; // nobody left: the captain takes her back
      w.regroup(i);
      w.events.emit('beaten', { isle: i });
    } else if (s.sent > 1 && here.length + w.heroes.filter((h) => h.alive && h.at === i.id).length <= s.sent * SKY.ship.giveUp) {
      w.recall(); // most of them have fallen: the captain calls the rest back
      w.events.emit('beaten', { isle: i });
    } else if (s.timer <= 0) {
      const next = here.find((h) => h.hp >= h.maxHp * SKY.heroes.back);
      if (next) ashore(w, next, i.id, ISLE_LAND(w));
      s.timer = SKY.ship.hop;
    }
  } else if (s.state === 'gather') {
    const i = w.isle(s.dest);
    const left = w.heroes.filter((h) => h.alive && h.at === i.id);
    if (left.length && s.timer > 0) return;
    for (const h of left) h.at = 'ship';
    s.state = 'home';
    if (i.state === 'cleared') {
      i.state = 'towing';
      s.towing = i.id;
      w.events.emit('towing', { isle: i });
    } else w.regroup(i);
  } else if (s.state === 'home') {
    const [bx, bz] = SKY.home.berth;
    const tow = s.towing && w.isle(s.towing);
    if (tow) {
      // The isle comes along behind, and lets go near home to drift to its place on the chain.
      const d = Math.hypot(s.x - tow.x, s.z - tow.z), pull = 6.2;
      if (d > pull) (tow.x += ((s.x - tow.x) / d) * (d - pull)), (tow.z += ((s.z - tow.z) / d) * (d - pull));
      if (Math.hypot(s.x - bx, s.z - bz) < 11) moor(w, tow);
    }
    if (fly(s, bx, bz, SKY.ship.speed * (tow ? SKY.ship.tow + 0.2 : 1.15), dt)) {
      if (s.towing) moor(w, tow);
      s.state = 'landing-home';
      s.timer = 0;
      w.events.emit('home', { crew: here.length });
    }
  } else if (s.state === 'landing-home') {
    if (!here.length) {
      s.state = 'berth';
      if (w.isle(s.dest)?.state !== 'wild') s.dest = null;
      s.crew = s.crew.filter((id) => w.heroes.some((h) => h.id === id));
    } else if (s.timer <= 0) {
      ashore(w, here[0], 'home', { x: SKY.home.pier[0], z: SKY.home.pier[1] - 0.3 });
      s.timer = SKY.ship.hop * 0.7;
    }
  }
  for (const i of w.isles) {
    if (i.state !== 'home' || !i.slot) continue;
    i.x += (i.slot[0] - i.x) * Math.min(1, dt * 0.9);
    i.z += (i.slot[1] - i.z) * Math.min(1, dt * 0.9);
  }
}

function ashore(w, h, at, { x, z }) {
  Object.assign(h, { at, x: x + w.rng.range(-0.25, 0.25), z, goal: 'idle', target: null, retarget: 0, wait: 0 });
  h.tx = x + w.rng.range(-1.5, 1.5);
  h.tz = z - 2;
}

function moor(w, isle) {
  const used = w.isles.filter((i) => i.slot).length;
  isle.state = 'home';
  isle.slot = SKY.home.towSlots[used];
  w.ship.towing = null;
  w.events.emit('chained', { isle });
}

function fly(s, x, z, speed, dt) {
  const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz);
  s.v = Math.min(speed, (s.v ?? 0) + dt * 1.8, 0.5 + d * 1.2); // she gathers way, and slows to come alongside
  const step = s.v * dt;
  if (d > 0.4 && Math.abs(dx) > 0.5) s.heading = Math.sign(dx);
  if (d <= Math.max(step, 0.05)) return (s.x = x), (s.z = z), (s.v = 0), (s.heading = 1), true;
  s.x += (dx / d) * step;
  s.z += (dz / d) * step;
  return false;
}
