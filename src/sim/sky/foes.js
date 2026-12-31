import { SKY } from '../config.js';
import { go } from './paths.js';
import { apart, look, reach, together } from './move.js';

/** Goblins and the rest: raiders make for the nearest hero in their way, or else the town; camps wait on their islets till roused. */
export function updateFoe(w, f, dt) {
  f.cooldown -= dt;
  f.swing += dt;
  f.hurt += dt;
  // What roots, bees and the sun do to them.
  if (f.alive && f.squeeze && f.held > 0) w.hurt(f, f.squeeze * dt, null);
  if (f.alive && f.sting && f.slow > 0) w.hurt(f, f.sting * dt, null);
  for (const k of ['held', 'sheep', 'taunted', 'slow', 'dazed']) f[k] = Math.max(0, f[k] - dt);
  if (!f.alive) return;
  const { def } = f;
  f.moving = false;
  if (f.sheep > 0) {
    if (f.butts && f.cooldown <= 0) {
      const near = w.foes.find((q) => q !== f && q.alive && q.sheep <= 0 && together(q, f) && apart(q, f) < 1.8);
      if (near) (f.cooldown = 1), (f.swing = 0), look(f, near.x - f.x, 0.1), w.hurt(near, f.butts, null);
    }
    return;
  }
  if (f.dazed > 0) return;
  if (!f.awake) {
    if (w.heroes.some((h) => h.alive && together(h, f) && h.crossing === null && apart(h, f) < SKY.aggro)) w.wake(f);
    return;
  }
  const c = def.calls;
  if (c && f.called < c.at.length && f.hp < f.maxHp * c.at[f.called]) {
    f.called++;
    f.speech = { text: c.say, t: 2.4 };
    for (let i = 0; i < c.count; i++) Object.assign(w.spawn(c.type, f.at, f.x + (i - (c.count - 1) / 2) * 1.3, f.z - 1, w.exp?.isle.def.tough ?? 1), { node: f.node, awake: true, pack: f.pack });
    w.events.emit('called', { foe: f });
  }
  if (def.heals) {
    f.timer -= dt;
    if (f.timer <= 0) {
      const hurt = w.foes.filter((q) => q.alive && q !== f && together(q, f) && q.hp < q.maxHp && q.def.kind !== 'building' && apart(f, q) < def.heals.range).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      if (hurt) {
        f.timer = def.heals.every;
        hurt.hp = Math.min(hurt.maxHp, hurt.hp + def.heals.hp);
        f.swing = 0;
        w.events.emit('mended', { who: hurt });
      }
    }
  }
  if (def.spawns) {
    f.timer -= dt;
    if (f.timer <= 0) {
      f.timer = def.spawns.every;
      if (w.heroes.some((h) => h.alive && together(h, f)) && w.foes.filter((q) => q.alive && together(q, f) && q.type === def.spawns.type).length < def.spawns.max) Object.assign(w.spawn(def.spawns.type, f.at, f.x + 0.3, f.z + 1.2), { node: f.node, awake: true });
    }
    return;
  }

  f.retarget -= dt;
  if ((f.retarget <= 0 && !f.taunted) || !f.target?.alive || !together(f.target, f)) {
    f.retarget = 0.5 + w.rng.next() * 0.3;
    f.target = choose(w, f);
  }
  const t = f.target;
  if (!t) return void (f.held > 0 || go(w, f, f.home[0], f.home[1], def.speed * 0.6, dt, 0.2));
  const d = apart(f, t);
  if (d > reach(f, t)) return void (f.held > 0 || go(w, f, t.x, t.z, def.speed * (f.slow > 0 ? 0.5 : 1) * (w.exp?.weather === 'snow' ? 0.82 : 1), dt));
  look(f, t.x - f.x, t.z - f.z);
  if (f.cooldown > 0 || (f.held > 0 && def.range < 2)) return;
  f.cooldown = def.every;
  f.swing = 0;
  if (def.shot) w.shoot(def.shot, f, t, def.damage * f.force * (w.exp?.weather === 'wind' ? 0.8 : 1), { splash: def.splash, from: def.from ?? (def.shot === 'fire' ? 1 : 0.8) });
  else {
    w.hurt(t, def.damage * f.force, f);
    if (def.splash) for (const h of w.heroes) if (h !== t && h.alive && together(h, f) && apart(h, t) < def.splash) w.hurt(h, def.damage * f.force * 0.5, f);
    w.events.emit('hit', { kind: 'club', x: t.x, z: t.z, y: 0.5 });
  }
}

function choose(w, f) {
  let best = null, top = Infinity;
  const consider = (u, cost) => cost < top && ((top = cost), (best = u));
  for (const h of w.heroes) {
    if (!h.alive || !together(h, f) || h.crossing !== null) continue;
    if (w.exp?.hunt && !f.def.captain && Math.hypot(h.x - f.home[0], h.z - f.home[1]) > SKY.hunt.leash) continue; // (that's far enough from home)
    const d = apart(f, h);
    // At home they're after the town: only heroes close by turn their heads (beasts hardly at all, unless hit).
    if (f.at === 'home' && d > (f.def.kind === 'beast' ? 1.6 : 2.8) && f.lastHitBy !== h) continue;
    consider(h, d - (f.lastHitBy === h ? 1 : 0) - (f.target === h ? 0.8 : 0));
  }
  if (f.at === 'home') for (const b of w.buildings) if (b.alive && !b.isle) consider(b, apart(f, b) + 1.5 - (f.target === b ? 0.8 : 0));
  return best;
}
