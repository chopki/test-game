import { SKY } from '../config.js';
import { apart, look, reach, walk } from './move.js';

/** Goblins and the rest: raiders make for the nearest hero in their way, or else the town; camps wait till roused. */
export function updateFoe(w, f, dt) {
  f.cooldown -= dt;
  f.swing += dt;
  f.hurt += dt;
  if (!f.alive) return;
  const { def } = f;
  f.moving = false;
  if (!f.awake) {
    if (w.heroes.some((h) => h.alive && h.at === f.at && apart(h, f) < SKY.aggro)) w._wake(f.at);
    return;
  }
  if (def.heals) {
    f.timer -= dt;
    if (f.timer <= 0) {
      const hurt = w.foes.filter((q) => q.alive && q !== f && q.at === f.at && q.hp < q.maxHp && q.def.kind !== 'building' && apart(f, q) < def.heals.range).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      if (hurt) {
        f.timer = def.heals.every;
        hurt.hp = Math.min(hurt.maxHp, hurt.hp + def.heals.hp);
        f.swing = 0;
        w.events.emit('mended', { by: f, who: hurt });
      }
    }
  }
  if (def.spawns) {
    f.timer -= dt;
    if (f.timer <= 0) {
      f.timer = def.spawns.every;
      if (w.heroes.some((h) => h.alive && h.at === f.at) && w.foes.filter((q) => q.alive && q.at === f.at && q.type === def.spawns.type).length < def.spawns.max) w.spawn(def.spawns.type, f.at, f.x + 0.3, f.z + 1.2).awake = true;
    }
    return;
  }

  f.retarget -= dt;
  if (f.retarget <= 0 || !f.target?.alive || f.target.at !== f.at) {
    f.retarget = 0.5 + (f.id % 5) * 0.06;
    f.target = choose(w, f);
  }
  const t = f.target;
  if (!t) return void walk(f, f.home[0], f.home[1], def.speed * 0.6, dt, 0.2);
  const d = apart(f, t);
  if (d > reach(f, t)) return void walk(f, t.x, t.z, def.speed, dt);
  look(f, t.x - f.x, t.z - f.z);
  if (f.cooldown > 0) return;
  f.cooldown = def.every;
  f.swing = 0;
  if (def.range > 2) w.shoot(def.breath ? 'fire' : 'curse', f, t, def.damage, { splash: def.splash, from: def.breath ? 1 : 0.8 });
  else {
    w.hurt(t, def.damage, f);
    w.events.emit('hit', { kind: 'club', x: t.x, z: t.z, y: 0.5 });
  }
}

function choose(w, f) {
  let best = null, top = Infinity;
  const consider = (u, cost) => cost < top && ((top = cost), (best = u));
  for (const h of w.heroes) {
    if (!h.alive || h.at !== f.at) continue;
    const d = apart(f, h);
    // At home they're after the town: only heroes close by turn their heads (beasts hardly at all, unless hit).
    if (f.at === 'home' && d > (f.def.kind === 'beast' ? 1.6 : 2.8) && f.lastHitBy !== h) continue;
    consider(h, d - (f.lastHitBy === h ? 1 : 0) - (f.target === h ? 0.8 : 0));
  }
  if (f.at === 'home') for (const b of w.buildings) consider(b, apart(f, b) + 1.5 - (f.target === b ? 0.8 : 0));
  return best;
}
