import { SKY } from '../config.js';
import { useTrick } from './abilities.js';
import { step } from './expedition.js';
import { apart, look, reach, together, walk } from './move.js';
import { orders } from './ship.js';
import { blow, every, gives, speed } from './stats.js';

/** What each hero's own nature adds to a foe's score, in parts of SKY.targets.trait. */
const NATURE = {
  osric: (w, h, f) => (f.target && f.target !== h && f.target.def.ability ? 0.8 : 0), // whoever's hitting his friends
  pip: (w, h, f) => (1 - f.hp / f.maxHp) + (f.maxHp < 120 ? 0.4 : 0), // the weakest
  caspian: (w, h, f) => (f.def.lord ? 1.6 : f.def.kind === 'beast' ? 1 : 0), // the grandest
  rowan: (w, h, f) => (f.def.range > 2 ? 0 : 0.4), // whoever would trample her friends
};

/**
 * How heroes think. They look after themselves: they choose who to fight, run when badly hurt, come back once mended. The player leans on that
 * choice, but doesn't make it, with marks (1, 2, 3), the standing order of kinds, and someone to protect: each adds to a foe's score below.
 */
export function score(w, h, f) {
  const T = SKY.targets;
  let s = 10 - T.near * apart(h, f);
  const mark = w.marks.indexOf(f.id);
  if (mark >= 0) s += T.mark[mark];
  s += T.order[w.order.indexOf(f.def.kind)] ?? 0;
  if (f.target === h) s += T.attacker;
  if (h.target === f) s += T.keep;
  s += T.vs * ((h.def.vs?.[f.def.kind] ?? 1) - 1);
  s += T.trait * (NATURE[h.id]?.(w, h, f) ?? 0);
  if (w.protectId && f.target?.id === w.protectId) s += T.protect;
  if (f.sheep > 0) s -= 4;
  if (mark < 0 && f.def.kind !== 'beast') s -= T.crowd * w.heroes.filter((q) => q !== h && q.alive && q.target === f).length;
  return s;
}

/** The foe `h` would go for now, or null. */
export function chooseTarget(w, h) {
  let best = null, top = -Infinity;
  for (const f of w.foes) {
    if (!f.alive || !together(f, h)) continue;
    const s = score(w, h, f);
    if (s > top) (top = s), (best = f);
  }
  return best;
}

export function updateHero(w, h, dt) {
  h.cooldown -= dt;
  h.swing += dt;
  h.hurt += dt;
  h.cheer = Math.max(0, h.cheer - dt);
  h.spin = Math.max(0, h.spin - dt);
  h.guard = Math.max(0, h.guard - dt);
  h.wait4 = Math.max(0, h.wait4 - dt);
  h.streakT -= dt;
  if (h.streakT <= 0) h.streak = 0;
  if (!h.alive || h.at === 'errand') return;
  if (h.at === 'ship') return void ((h.goal = 'aboard'), (h.target = null), (h.moving = false)); // (ship.js sees to going ashore)

  const quiet = h.hurt > SKY.mind.calmAfter;
  if (h.at === 'home') {
    if (!w.foes.length || h.goal === 'flee') w.mend(h, (SKY.mind.rest + (w.building('inn').length ? SKY.buildings.inn.heal : 0)) * dt, true);
  } else if (quiet) w.mend(h, SKY.mind.calm * dt, true);
  const soup = gives(h).healFriends;
  if (soup) for (const q of w.heroes) if (q !== h && q.alive && q.at === h.at && apart(q, h) < 2.6) w.mend(q, soup * dt, true);
  if (orders(w, h, dt)) return; // the ship is calling
  if (h.spin > 0) return;

  // Badly hurt: away from it, till mended.
  const fit = h.hp / h.maxHp;
  if (h.goal === 'flee' ? fit < SKY.mind.back : h.def.flee && fit < h.def.flee) {
    if (h.goal !== 'flee') w.say(h, 'hurt');
    h.goal = 'flee';
    h.target = null;
    if (h.at === 'home') walk(h, w.hall.x + (h.face > 0 ? 1.9 : -1.9), w.hall.z + 1.3, speed(h) * 1.15, dt, 0.3);
    else {
      const e = w.exp, safe = e.nodes[e.back];
      if (h.node === e.back && !w.foes.some((f) => f.alive && f.node === h.node && f.awake)) h.moving = false;
      else step(w, h, { x: safe.x, z: safe.z + 1, node: e.back }, speed(h) * 1.2, dt, true);
    }
    return;
  }
  if (h.goal === 'flee') h.goal = 'idle';
  if (h.crossing !== null) return void step(w, h, h.bound, speed(h), dt, true); // (nobody fights on a bridge)

  if (w.foes.some((f) => f.alive && f.awake) && useTrick(w, h, h.asked)) h.asked = false;

  // The healer sees to her friends first.
  if (h.def.mends) {
    h.mendT -= dt;
    const m = h.def.mends;
    const worst = w.heroes.filter((q) => q.alive && q.at === h.at && q.hp < q.maxHp * 0.92 && apart(q, h) < m.range + 2).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (worst && w.foes.some((f) => f.alive && f.awake && f.at === h.at)) {
      if (worst !== h && apart(worst, h) > m.range) return void walk(h, worst.x, worst.z, speed(h), dt);
      if (h.mendT <= 0) {
        h.mendT = m.every;
        h.swing = 0;
        h.goal = 'mend';
        look(h, worst.x - h.x, worst.z - h.z);
        w.mend(worst, m.hp * (1 + (h.level - 1) * SKY.growth.each * 0.7) * (1 + (gives(h).mends ?? 0)));
      }
      if (h.swing < 0.6) return void (h.moving = false);
    }
  }

  h.retarget -= dt;
  if (h.retarget <= 0 || !h.target?.alive || !together(h.target, h)) {
    h.retarget = 0.4 + w.rng.next() * 0.2;
    h.target = chooseTarget(w, h);
  }
  const t = h.target;
  if (!t) {
    if (h.at === 'isle') return void march(w, h, dt);
    return void stroll(w, h, dt);
  }
  if (h.goal !== 'fight' && w.rng.next() < 0.5) w.say(h, 'foe');
  h.goal = 'fight';
  const d = apart(h, t);
  if (d > reach(h, t)) return void walk(h, t.x, t.z, speed(h), dt);
  // Archers and wizards keep their distance from someone coming at them.
  if (h.def.range > 2 && d < 1.3 && t.target === h && h.cooldown > 0.25) {
    const g = w.ground(h);
    if (Math.hypot(h.x - g.x, h.z - g.z) / g.r < 0.85) return void walk(h, h.x - (t.x - h.x), h.z - (t.z - h.z), speed(h) * 0.8, dt);
  }
  h.moving = false;
  look(h, t.x - h.x, t.z - h.z);
  if (h.cooldown > 0) return;
  h.cooldown = every(h);
  h.swing = 0;
  const damage = blow(w, h, t);
  if (h.def.range > 2) w.shoot({ merrick: 'bolt', amity: 'light', rowan: 'thorn' }[h.id] ?? 'arrow', h, t, damage, { splash: h.def.splash && h.def.splash * (1 + (gives(h).splash ?? 0)) });
  else {
    w.hurt(t, damage, h);
    if (gives(h).leech) w.mend(h, damage * gives(h).leech, true);
    w.events.emit('hit', { kind: 'blade', x: t.x, z: t.z, y: (t.def.fly ?? 0) + 0.45 });
  }
}

/** Out on an isle with nothing to fight: keep with the party, on the way to wherever it's bound. */
function march(w, h, dt) {
  h.goal = 'march';
  const e = w.exp, n = e.nodes[e.goal];
  const party = w.party(), i = party.indexOf(h), a = (i / Math.max(1, party.length)) * Math.PI * 2 + 0.6;
  const there = step(w, h, { x: n.x + Math.cos(a) * 0.95, z: n.z + 0.5 + Math.sin(a) * 0.75, node: e.goal }, e.pace, dt);
  if (there) (h.moving = false), (h.goal = 'idle');
}

/** Nothing to do at home: each has a place they like, and wanders back to it. */
function stroll(w, h, dt) {
  h.goal = h.hp < h.maxHp * 0.95 ? 'rest' : 'idle';
  if (w.chat && (w.chat.a === h || w.chat.b === h)) return void talk(w, h, dt);
  h.wait -= dt;
  if (h.wait > 0) {
    h.moving = false;
    // Gwen practises, Bjorn argues with a tree, Caspian salutes nobody in particular.
    if (h.atHaunt && h.swing > 1.6 && ['gwen', 'bjorn', 'osric'].includes(h.id)) h.swing = 0;
    if (h.atHaunt && h.id === 'caspian' && h.wait < 1 && !h.cheer) h.cheer = 1;
    return;
  }
  if (walk(h, h.tx, h.tz, speed(h) * 0.5, dt, 0.15) || h.wait < -9) {
    h.atHaunt = Math.hypot(h.x - h.haunt[0], h.z - h.haunt[1]) < 0.4;
    h.wait = h.atHaunt ? w.rng.range(5, 11) : w.rng.range(0.8, 3);
    if (w.rng.next() < 0.35) w.say(h, 'idle');
    if (!h.atHaunt && w.rng.next() < 0.6) [h.tx, h.tz] = h.haunt;
    else {
      const a = w.rng.range(0, Math.PI * 2), r = SKY.home.r * w.rng.range(0.25, 0.72);
      h.tx = Math.cos(a) * r;
      h.tz = Math.sin(a) * r;
    }
  }
}

function talk(w, h, dt) {
  const c = w.chat, other = c.a === h ? c.b : c.a;
  if (apart(h, other) > 1) return void walk(h, other.x, other.z, speed(h) * 0.7, dt, 0.95);
  h.moving = false;
  h.wait = 1;
  look(h, other.x - h.x, 0.1);
}
