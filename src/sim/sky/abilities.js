import { SKY } from '../config.js';
import { duetFor } from './friends.js';
import { apart, look, together } from './move.js';
import { go } from './paths.js';
import { blow, gives, knowsTrick, might, trickWait } from './stats.js';

/**
 * Each hero's trick. `want` says whether it's worth it just now (they use it themselves); `can` whether it would do anything at all (the
 * player can ask for it any time it would); `go` does it. `g` is everything their skills and gear give (stats.js): the third skill on each path
 * changes the trick.
 */
const foesNear = (w, h, r) => w.foes.filter((f) => f.alive && f.awake && together(f, h) && apart(f, h) < r + 0.3 * (f.def.size ?? 1));
const friends = (w, h, r) => w.heroes.filter((q) => q.alive && q.at === h.at && apart(q, h) < r);
const biggest = (list) => [...list].sort((a, b) => b.hp - a.hp)[0];
const crowd = (list, r) => list.map((f) => [f, list.filter((q) => apart(q, f) < r).length + (f.def.kind === 'beast' ? 1.5 : 0)]).sort((a, b) => b[1] - a[1])[0];
const grand = (f) => f.def.lord || f.def.captain;
const shield = (h, lasts, by) => { h.guardBy = Math.max(h.guard > 0 ? h.guardBy : 0, by); h.guard = Math.max(h.guard, lasts); };
const hurry = (h, lasts, by) => { h.haste = lasts; h.hasteBy = by; };

const TRICKS = {
  taunt: {
    can: (w, h, a) => foesNear(w, h, a.radius).length > 0,
    want: (w, h, a) => { const n = foesNear(w, h, a.radius); return n.length > 1 || n.some((f) => f.def.kind === 'beast' && f.target !== h); },
    go(w, h, a, g) {
      shield(h, a.lasts, a.guard);
      for (const f of foesNear(w, h, a.radius)) {
        Object.assign(f, { target: h, taunted: a.lasts, retarget: 0 });
        if (g.bellBang) w.hurt(f, might(w, h) * g.bellBang, h);
      }
      for (const q of friends(w, h, a.radius)) {
        if (g.bellGuard && q !== h) shield(q, a.lasts, 0.22);
        if (g.bellHeal) w.mend(q, q.maxHp * g.bellHeal);
      }
    },
  },
  volley: {
    can: (w, h) => foesNear(w, h, 6).length > 0,
    want: (w, h) => { const n = foesNear(w, h, 6); return n.length > 2 || n.some((f) => f.hp > 200); },
    go(w, h, a, g) {
      const list = foesNear(w, h, 6).sort((p, q) => apart(p, h) - apart(q, h));
      for (let i = 0; i < a.shots + (g.shots ?? 0); i++) { const f = list[i % list.length]; w.shoot('arrow', h, f, blow(w, h, f) * a.times, { delay: i * 0.05 }); }
      if (g.oneArrow) { const f = biggest(list); w.shoot('great', h, f, blow(w, h, f) * g.oneArrow, { delay: 0.25 }); }
      if (g.hawkHold) list[0].held = g.hawkHold * (grand(list[0]) ? 0.5 : 1);
    },
  },
  backstab: {
    can: (w, h, a) => foesNear(w, h, a.range).some((f) => !f.def.fly),
    want: (w, h, a) => foesNear(w, h, a.range).some((f) => !f.def.fly && f.hp > 70),
    go(w, h, a, g) {
      const f = biggest(foesNear(w, h, a.range).filter((q) => !q.def.fly));
      w.events.emit('puff', { x: h.x, z: h.z });
      Object.assign(h, { x: f.x - f.face * (0.5 + 0.2 * (f.def.size ?? 1)), z: f.z - 0.1, target: f, swing: 0 });
      look(h, f.x - h.x, 0.1);
      w.events.emit('puff', { x: h.x, z: h.z });
      w.earn(Math.round(a.gold * (1 + (g.purse ?? 0))), h);
      if (g.steal && grand(f) && !f.robbed) (f.robbed = true), w.haul({ [w.rng.pick(['timber', 'crystal'])]: g.steal }, h);
      if (g.smokeBomb) for (const q of foesNear(w, h, 2.2)) if (!grand(q)) q.dazed = g.smokeBomb;
      w.hurt(f, blow(w, h, f) * a.times * (1 + (g.trickTimes ?? 0)), h);
    },
  },
  prayer: {
    can: (w, h, a) => friends(w, h, a.radius).some((q) => q.hp < q.maxHp),
    want: (w, h, a, g) => { const n = friends(w, h, a.radius); return n.filter((q) => q.hp < q.maxHp * 0.62).length > 1 || n.some((q) => q.hp < q.maxHp * 0.35) || (g.revive && !h.revived && fallen(w, h)); },
    go(w, h, a, g) {
      const more = 1 + (h.level - 1) * SKY.growth.each * 0.6;
      for (const q of friends(w, h, a.radius)) w.mend(q, a.heal * more * (1 + (g.mends ?? 0) + (g.prayer ?? 0)), false, h);
      if (g.prayerBurn) for (const f of foesNear(w, h, a.radius)) w.shoot('light', h, f, blow(w, h, f) * g.prayerBurn);
      const down = g.revive && !h.revived && fallen(w, h);
      if (!down) return;
      h.revived = true;
      Object.assign(down, { alive: true, hp: down.maxHp * g.revive, goal: 'idle', node: h.node, crossing: null, x: h.x + 0.6, z: h.z + 0.4 });
      w.events.emit('risen', { hero: down });
    },
  },
  boom: {
    can: (w, h) => foesNear(w, h, 6).length > 0,
    want: (w, h, a) => { const n = foesNear(w, h, 6); return n.length > 0 && crowd(n, a.radius)[1] >= 2.5; },
    go(w, h, a, g) {
      const wide = 1 + (g.splash ?? 0) * 0.3 + (g.trickWide ?? 0);
      const [f] = crowd(foesNear(w, h, 6), a.radius * wide);
      const oops = w.rng.next() < a.oops + (g.oops ?? 0);
      look(h, f.x - h.x, f.z - h.z);
      for (const q of w.foes.filter((p) => p.alive && together(p, f) && apart(p, f) < a.radius * wide)) {
        // (Lords and buildings are too grand to be sheep.)
        if (oops && !grand(q) && q.def.kind !== 'building') Object.assign(q, { sheep: a.sheep + (g.sheepLast ?? 0), butts: (g.sheepFight ?? 0) * (1 + 0.14 * (h.level - 1)), target: null });
        else w.hurt(q, blow(w, h, q) * a.times * (oops ? 0.7 : 1), h);
      }
      w.events.emit('boom', { x: f.x, z: f.z, radius: a.radius * wide, sheep: oops });
      if (g.surprise) return surprise(w, h);
      return oops ? 'Hm. Sheep.' : null;
    },
  },
  whirl: {
    can: (w, h, a) => foesNear(w, h, a.radius).length > 0,
    want: (w, h, a) => { const n = foesNear(w, h, a.radius); return n.length > 1 || n.some((f) => f.hp > 150); },
    go(w, h, a, g) {
      h.spin = 0.7;
      for (const f of foesNear(w, h, a.radius)) {
        w.hurt(f, blow(w, h, f) * a.times * (1 + (g.trickTimes ?? 0)), h);
        if (g.fling && !grand(f) && f.def.kind !== 'building') {
          const d = apart(f, h) || 1;
          Object.assign(f, { x: f.x + ((f.x - h.x) / d) * 1.7, z: f.z + ((f.z - h.z) / d) * 1.7, dazed: g.fling });
        }
      }
    },
  },
  roots: {
    can: (w, h) => foesNear(w, h, 5.5).some((f) => !f.def.fly),
    want: (w, h, a) => { const n = foesNear(w, h, 5.5).filter((f) => !f.def.fly); return n.length > 0 && crowd(n, a.radius)[1] >= 2; },
    go(w, h, a, g) {
      const r = a.radius * (1 + (g.trickWide ?? 0)), [f] = crowd(foesNear(w, h, 5.5).filter((q) => !q.def.fly), r);
      const list = w.foes.filter((p) => p.alive && !p.def.fly && together(p, f) && apart(p, f) < r);
      for (const q of list) {
        q.held = (a.lasts + (g.lasts ?? 0)) * (grand(q) ? 0.4 : 1);
        q.squeeze = (g.squeeze ?? 0) * (1 + 0.14 * (h.level - 1));
        w.hurt(q, blow(w, h, q) * a.times, h);
      }
      w.did(h, 'rooted', list.length);
      if (g.bloom) for (const q of friends(w, h, 4)) w.mend(q, g.bloom * (1 + 0.1 * (h.level - 1)), false, h);
      if (g.bear) w.helpers.push({ id: w.nextId++, kind: 'bear', by: h, at: h.at, node: h.node, x: h.x + 0.7, z: h.z + 0.3, t: g.bear, cooldown: 0.4, swing: 9, face: 1, away: false, moving: false, target: null, def: { range: 1.1, size: 1.5 }, alive: true });
      w.events.emit('roots', { x: f.x, z: f.z, radius: r });
    },
  },
  charge: {
    can: (w, h, a) => foesNear(w, h, a.range).length > 0,
    want: (w, h, a) => foesNear(w, h, a.range).some((f) => f.hp > 110),
    go(w, h, a, g) {
      const f = biggest(foesNear(w, h, a.range));
      look(h, f.x - h.x, f.z - h.z);
      const d = apart(h, f) || 1, stop = 0.7 + 0.2 * (f.def.size ?? 1);
      w.events.emit('puff', { x: h.x, z: h.z });
      if (d > stop) (h.x = f.x - ((f.x - h.x) / d) * stop), (h.z = f.z - ((f.z - h.z) / d) * stop);
      Object.assign(h, { target: f, swing: 0 });
      f.held = (a.stun + (g.daze ?? 0)) * (grand(f) ? 0.5 : 1);
      if (g.gleam) shield(h, g.gleam, 0.5);
      if (g.chorus) for (const q of friends(w, h, 7)) hurry(q, 5, g.chorus);
      w.hurt(f, blow(w, h, f) * a.times * (1 + (g.trickTimes ?? 0)), h);
    },
  },
  broadside: {
    can: (w, h) => foesNear(w, h, 7).length > 0,
    want: (w, h, a) => { const n = foesNear(w, h, 7); return n.length > 2 || n.some((f) => f.hp > 220) || (n.length > 0 && crowd(n, a.radius)[1] >= 2); },
    go(w, h, a, g) {
      const n = a.shots + (g.shots ?? 0), sky = { x: h.x - 7 * h.face, z: h.z + 3, def: h.def, id: h.id };
      for (let i = 0; i < n; i++) {
        const list = foesNear(w, h, 7), f = i ? list[i % list.length] : crowd(list, a.radius)[0];
        w.shoot('ball', sky, f, blow(w, h, f) * a.times, { from: 6, splash: a.radius * (1 + (g.trickWide ?? 0)), delay: 0.35 + i * 0.22, then: g.bootyShot ? () => w.earn(g.bootyShot, f) : null });
        w.shots.at(-1).by = h;
      }
    },
  },
  squire: {
    can: (w, h) => foesNear(w, h, 7).length > 0,
    want: (w, h) => { const n = foesNear(w, h, 7); return n.length > 1 || n.some((f) => f.hp > 180); },
    go(w, h, a, g) {
      const lasts = a.lasts * (1 + (g.trickLong ?? 0));
      for (const q of friends(w, h, a.radius)) {
        shield(q, lasts, a.guard);
        hurry(q, lasts, a.haste);
        if (g.squireHeal) w.mend(q, q.maxHp * g.squireHeal);
      }
      if (g.squireTaunt) for (const f of foesNear(w, h, 4)) Object.assign(f, { target: h, taunted: g.squireTaunt, retarget: 0 });
    },
  },
};
const fallen = (w, h) => w.heroes.find((q) => !q.alive && q.at === h.at);

/** Merrick's trick, with one thing more. He doesn't know what either. */
function surprise(w, h) {
  const here = friends(w, h, 9);
  const [text, does] = w.rng.pick([
    ['Ooh! Coins!', () => w.earn(8 + 3 * h.level, h)],
    ['Is it warm in here?', () => here.forEach((q) => w.mend(q, q.maxHp * 0.25))],
    ['Everyone’s so QUICK!', () => here.forEach((q) => hurry(q, 6, 0.35))],
    ['They’ve stopped. Why have they stopped?', () => foesNear(w, h, 9).forEach((f) => (f.held = grand(f) ? 1.5 : 3))],
    ['I meant to do that.', () => here.forEach((q) => shield(q, 5, 0.35))],
  ]);
  does();
  return text;
}

/** Could `h` use their trick this moment? */
export const trickReady = (w, h) => h.alive && knowsTrick(h) && h.wait4 <= 0 && ['home', 'isle'].includes(h.at) && TRICKS[h.def.ability.kind].can(w, h, h.def.ability);

export function useTrick(w, h, asked) {
  const a = h.def.ability, t = TRICKS[a.kind], g = gives(w, h);
  if (!trickReady(w, h) || (!asked && !t.want(w, h, a, g))) return false;
  h.wait4 = trickWait(w, h);
  h.swing = 0;
  const line = t.go(w, h, a, g);
  w.events.emit('trick', { hero: h, kind: a.kind, radius: a.radius });
  const duet = duetFor(w, h);
  if (duet) return playDuet(w, h, duet), true;
  w.say(h, line ?? 'trick_', true);
  return true;
}

/** Two old friends, together. */
function playDuet(w, h, { friend, pair, key }) {
  const d = pair.duet, foes = foesNear(w, h, 6.5), both = might(w, h) + might(w, friend), here = friends(w, h, 7);
  w.duets[key] = w.time + SKY.bonds.duet;
  const [first] = pair.pair;
  const says = { [pair.pair[0]]: d.say[0], [pair.pair[1]]: d.say[1] };
  h.speech = { text: says[h.id], t: 2.4 };
  friend.speech = { text: says[friend.id], t: 2.9 };
  h.cheer = friend.cheer = 0.6;
  const hit = d.one ? [biggest(foes)].filter(Boolean) : foes;
  for (const f of hit) {
    if (d.hold) f.held = Math.max(f.held, d.hold * (grand(f) ? 0.5 : 1));
    if (d.damage) w.hurt(f, (both * d.damage) / (d.one ? 1 : Math.sqrt(hit.length)) / 1.6, h);
  }
  for (const q of here) {
    if (d.heal) w.mend(q, q.maxHp * d.heal);
    if (d.guard) shield(q, d.guard, 0.3);
    if (d.haste) hurry(q, d.haste, 0.3);
  }
  if (d.gold) w.earn(Math.round(d.gold * (1 + 0.12 * h.level)), h);
  w.events.emit('duet', { a: w.hero(first), b: friend, x: (h.x + friend.x) / 2, z: (h.z + friend.z) / 2, name: d.name });
}

/** Gerald: goes for whatever's biggest, for as long as he stays. */
export function updateHelpers(w, dt) {
  for (const b of w.helpers) {
    b.t -= dt;
    b.cooldown -= dt;
    b.swing += dt;
    if (!b.target?.alive || !together(b.target, b)) b.target = biggest(w.foes.filter((f) => f.alive && f.awake && together(f, b))) ?? null;
    if (!b.target) { b.moving = false; continue; }
    if (apart(b, b.target) > 1.1 + 0.25 * (b.target.def.size ?? 1)) { go(w, b, b.target.x, b.target.z, 2.3, dt); continue; }
    b.moving = false;
    look(b, b.target.x - b.x, b.target.z - b.z);
    if (b.cooldown > 0) continue;
    b.cooldown = 1.1;
    b.swing = 0;
    w.hurt(b.target, might(w, b.by) * 1.5, b.by);
    w.events.emit('hit', { kind: 'club', x: b.target.x, z: b.target.z, y: 0.6 });
  }
  w.helpers = w.helpers.filter((b) => b.t > 0 && b.at === w.scene);
}
