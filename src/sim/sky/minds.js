import { SKY } from '../config.js';
import { apart, look, reach, walk } from './move.js';
import { orders } from './ship.js';

/**
 * How heroes think. They look after themselves: they choose who to fight, run when badly hurt, come back once mended.
 * The player leans on that choice, but doesn't make it, with marks (1, 2, 3), the standing order of kinds, and someone
 * to protect: each adds to a foe's score below.
 */
export function score(w, h, f) {
  const T = SKY.targets;
  let s = 10 - T.near * apart(h, f);
  const mark = w.marks.indexOf(f.id);
  if (mark >= 0) s += T.mark[mark];
  s += T.order[w.order.indexOf(f.def.kind)] ?? 0;
  if (f.target === h) s += T.attacker;
  if (h.target === f) s += T.keep;
  s += T.vs * ((h.def.vs[f.def.kind] ?? 1) - 1);
  if (w.protectId && f.target?.id === w.protectId) s += T.protect;
  if (mark < 0 && f.def.kind !== 'beast') s -= T.crowd * w.heroes.filter((q) => q !== h && q.alive && q.target === f).length;
  return s;
}

/** The foe `h` would go for now, or null. */
export function chooseTarget(w, h) {
  let best = null, top = -Infinity;
  for (const f of w.foes) {
    if (!f.alive || f.at !== h.at) continue;
    const s = score(w, h, f);
    if (s > top) (top = s), (best = f);
  }
  return best;
}

export function updateHero(w, h, dt) {
  h.cooldown -= dt;
  h.swing += dt;
  h.hurt += dt;
  if (!h.alive) {
    h.back -= dt;
    if (h.back > 0) return;
    Object.assign(h, { alive: true, hp: h.maxHp, at: 'home', x: SKY.home.hall[0] + w.rng.range(-0.6, 0.6), z: SKY.home.hall[1] + 1.9, goal: 'idle', target: null });
    w.events.emit('returned', { hero: h });
    return;
  }
  const { flee, back } = SKY.heroes;
  const fit = h.hp / h.maxHp;
  if (h.at === 'ship') {
    h.hp = Math.min(h.maxHp, h.hp + SKY.heroes.aboard * dt);
    h.goal = 'aboard';
    h.target = null;
    return; // (ship.js sees to going ashore)
  }
  if (h.at === 'home') {
    const inns = w.building('inn').length;
    if (!w.foes.some((f) => f.alive && f.at === 'home') || h.goal === 'flee') h.hp = Math.min(h.maxHp, h.hp + (SKY.heroes.rest + inns * SKY.buildings.inn.heal) * dt);
  }
  if (orders(w, h, dt)) return; // the ship is calling

  // Badly hurt: away from it, home to the Hall or back to the ship, till mended.
  if (h.goal === 'flee' ? fit < back : fit < flee) {
    h.goal = 'flee';
    h.target = null;
    const to = h.at === 'home' ? [w.hall.x + (h.id % 2 ? 1.9 : -1.9), w.hall.z + 1.2] : landing(w, h.at);
    if (walk(h, to[0], to[1], h.def.speed * 1.15, dt, 0.3) && h.at !== 'home') h.at = 'ship';
    return;
  }

  h.retarget -= dt;
  if (h.retarget <= 0 || !h.target?.alive || h.target.at !== h.at) {
    h.retarget = 0.4 + (h.id % 5) * 0.05;
    h.target = chooseTarget(w, h);
  }
  const t = h.target;
  if (!t) return stroll(w, h, dt);
  h.goal = 'fight';
  const d = apart(h, t);
  if (d > reach(h, t)) return void walk(h, t.x, t.z, h.def.speed, dt);
  // Archers and wizards keep their distance from someone coming at them.
  if (h.def.range > 2 && d < 1.3 && t.target === h && h.cooldown > 0.25) {
    const g = w.ground(h.at);
    const out = Math.hypot(h.x - g.x, h.z - g.z) / g.r;
    if (out < 0.85) return void walk(h, h.x - (t.x - h.x), h.z - (t.z - h.z), h.def.speed * 0.8, dt);
  }
  h.moving = false;
  look(h, t.x - h.x, t.z - h.z);
  if (h.cooldown > 0) return;
  h.cooldown = h.def.every;
  h.swing = 0;
  const damage = w.heroDamage(h, t);
  if (h.def.range > 2) w.shoot(h.cls === 'wizard' ? 'bolt' : 'arrow', h, t, damage, { splash: h.def.splash });
  else {
    w.hurt(t, damage, h);
    w.events.emit('hit', { kind: 'blade', x: t.x, z: t.z, y: (t.def.fly ?? 0) + 0.45 });
  }
}

const landing = (w, at) => [w.isle(at).x + SKY.ship.landing[0], w.isle(at).z + SKY.ship.landing[1] + 0.5];

/** Nothing to fight: amble about, stopping here and there. */
function stroll(w, h, dt) {
  h.goal = h.at === 'home' && h.hp < h.maxHp * 0.95 ? 'rest' : 'idle';
  h.wait -= dt;
  if (h.wait > 0) return void (h.moving = false);
  if (walk(h, h.tx, h.tz, h.def.speed * 0.55, dt, 0.15) || h.wait < -7) {
    const g = w.ground(h.at);
    const a = w.rng.range(0, Math.PI * 2), r = g.r * w.rng.range(0.3, 0.8);
    h.tx = g.x + Math.cos(a) * r;
    h.tz = g.z + Math.sin(a) * r;
    h.wait = w.rng.range(0.6, 3.5);
  }
}
