import { SKY } from '../config.js';
import { apart, look, together } from './move.js';
import { blow, gives, knowsTrick, trickWait } from './stats.js';

/**
 * Each hero's trick. `want` says whether it's worth it just now (they use it themselves); `can` whether it would do anything at all (the
 * player can ask for it any time it would); `go` does it.
 */
const foesNear = (w, h, r) => w.foes.filter((f) => f.alive && f.awake && together(f, h) && apart(f, h) < r + 0.3 * (f.def.size ?? 1));
const friends = (w, h, r) => w.heroes.filter((q) => q.alive && q.at === h.at && apart(q, h) < r);
const biggest = (list) => [...list].sort((a, b) => b.hp - a.hp)[0];
const crowd = (list, r) => list.map((f) => [f, list.filter((q) => apart(q, f) < r).length + (f.def.kind === 'beast' ? 1.5 : 0)]).sort((a, b) => b[1] - a[1])[0];

const TRICKS = {
  taunt: {
    can: (w, h, a) => foesNear(w, h, a.radius).length > 0,
    want: (w, h, a) => { const n = foesNear(w, h, a.radius); return n.length > 1 || n.some((f) => f.def.kind === 'beast' && f.target !== h); },
    go(w, h, a) {
      h.guard = a.lasts;
      for (const f of foesNear(w, h, a.radius)) Object.assign(f, { target: h, taunted: a.lasts, retarget: 0 });
    },
  },
  volley: {
    can: (w, h) => foesNear(w, h, 6).length > 0,
    want: (w, h) => { const n = foesNear(w, h, 6); return n.length > 2 || n.some((f) => f.hp > 200); },
    go(w, h, a) {
      const list = foesNear(w, h, 6).sort((p, q) => apart(p, h) - apart(q, h));
      for (let i = 0; i < a.shots + (gives(h).shots ?? 0); i++) { const f = list[i % list.length]; w.shoot('arrow', h, f, blow(w, h, f) * a.times, { delay: i * 0.05 }); }
    },
  },
  backstab: {
    can: (w, h, a) => foesNear(w, h, a.range).some((f) => !f.def.fly),
    want: (w, h, a) => foesNear(w, h, a.range).some((f) => !f.def.fly && f.hp > 70),
    go(w, h, a) {
      const f = biggest(foesNear(w, h, a.range).filter((q) => !q.def.fly));
      w.events.emit('puff', { x: h.x, z: h.z });
      Object.assign(h, { x: f.x - f.face * (0.5 + 0.2 * (f.def.size ?? 1)), z: f.z - 0.1, target: f, swing: 0 });
      look(h, f.x - h.x, 0.1);
      w.events.emit('puff', { x: h.x, z: h.z });
      w.earn(Math.round(a.gold * (1 + (gives(h).purse ?? 0))), h);
      w.hurt(f, blow(w, h, f) * a.times, h);
    },
  },
  prayer: {
    can: (w, h, a) => friends(w, h, a.radius).some((q) => q.hp < q.maxHp),
    want: (w, h, a) => { const n = friends(w, h, a.radius); return n.filter((q) => q.hp < q.maxHp * 0.62).length > 1 || n.some((q) => q.hp < q.maxHp * 0.35); },
    go(w, h, a) {
      const more = 1 + (h.level - 1) * SKY.growth.each * 0.6;
      for (const q of friends(w, h, a.radius)) w.mend(q, a.heal * more * (1 + (gives(h).mends ?? 0)));
    },
  },
  boom: {
    can: (w, h) => foesNear(w, h, 6).length > 0,
    want: (w, h, a) => { const n = foesNear(w, h, 6); return n.length > 0 && crowd(n, a.radius)[1] >= 2.5; },
    go(w, h, a) {
      const wide = 1 + (gives(h).splash ?? 0) * 0.5;
      const [f] = crowd(foesNear(w, h, 6), a.radius * wide);
      const oops = w.rng.next() < (gives(h).oops ?? a.oops);
      look(h, f.x - h.x, f.z - h.z);
      for (const q of w.foes.filter((p) => p.alive && together(p, f) && apart(p, f) < a.radius * wide)) {
        // (Lords and buildings are too grand to be sheep.)
        if (oops && !q.def.lord && q.def.kind !== 'building') Object.assign(q, { sheep: a.sheep, target: null });
        else w.hurt(q, blow(w, h, q) * a.times * (oops ? 0.7 : 1), h);
      }
      w.events.emit('boom', { x: f.x, z: f.z, radius: a.radius * wide, sheep: oops });
      return oops ? 'Hm. Sheep.' : null;
    },
  },
  whirl: {
    can: (w, h, a) => foesNear(w, h, a.radius).length > 0,
    want: (w, h, a) => { const n = foesNear(w, h, a.radius); return n.length > 1 || n.some((f) => f.hp > 150); },
    go(w, h, a) {
      h.spin = 0.7;
      for (const f of foesNear(w, h, a.radius)) w.hurt(f, blow(w, h, f) * a.times, h);
    },
  },
  roots: {
    can: (w, h) => foesNear(w, h, 5.5).some((f) => !f.def.fly),
    want: (w, h, a) => { const n = foesNear(w, h, 5.5).filter((f) => !f.def.fly); return n.length > 0 && crowd(n, a.radius)[1] >= 2; },
    go(w, h, a) {
      const [f] = crowd(foesNear(w, h, 5.5).filter((q) => !q.def.fly), a.radius);
      for (const q of w.foes.filter((p) => p.alive && !p.def.fly && together(p, f) && apart(p, f) < a.radius)) {
        q.held = (a.lasts + (gives(h).lasts ?? 0)) * (q.def.lord ? 0.4 : 1);
        w.hurt(q, blow(w, h, q) * a.times, h);
      }
      w.events.emit('roots', { x: f.x, z: f.z, radius: a.radius });
    },
  },
  charge: {
    can: (w, h, a) => foesNear(w, h, a.range).length > 0,
    want: (w, h, a) => foesNear(w, h, a.range).some((f) => f.hp > 110),
    go(w, h, a) {
      const f = biggest(foesNear(w, h, a.range));
      look(h, f.x - h.x, f.z - h.z);
      const d = apart(h, f) || 1, stop = 0.7 + 0.2 * (f.def.size ?? 1);
      w.events.emit('puff', { x: h.x, z: h.z });
      if (d > stop) (h.x = f.x - ((f.x - h.x) / d) * stop), (h.z = f.z - ((f.z - h.z) / d) * stop);
      Object.assign(h, { target: f, swing: 0 });
      f.held = a.stun * (f.def.lord ? 0.5 : 1);
      w.hurt(f, blow(w, h, f) * a.times, h);
    },
  },
};

/** Could `h` use their trick this moment? */
export const trickReady = (w, h) => h.alive && knowsTrick(h) && h.wait4 <= 0 && h.at !== 'ship' && TRICKS[h.def.ability.kind].can(w, h, h.def.ability);

export function useTrick(w, h, asked) {
  const a = h.def.ability, t = TRICKS[a.kind];
  if (!trickReady(w, h) || (!asked && !t.want(w, h, a))) return false;
  h.wait4 = trickWait(h);
  h.swing = 0;
  const line = t.go(w, h, a);
  w.say(h, line ?? 'trick_', true);
  w.events.emit('trick', { hero: h, kind: a.kind, radius: a.radius });
  return true;
}
