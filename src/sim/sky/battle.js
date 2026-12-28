import { SKY } from '../config.js';
import { BOARDS } from './boards.js';
import { armour, might } from './stats.js';

/**
 * Turn-based battles, a trial: heroes and foes on a board of squares (boards.js), each acting in turn, the quickest first. Everything that
 * happens is also written down in `steps`, in order, for the screen to act out in its own time (src/sky/battle.js). Numbers are in SKY.battle.
 */
const B = SKY.battle, NEXT = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const key = (c) => `${c[0]},${c[1]}`;
const same = (a, b) => a[0] === b[0] && a[1] === b[1];
export const gap = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
const near = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])); // (cornerwise counts)

/** What a foe can do, as skills: its blow, and mending if it has any. */
const foeSkills = (u) => ({ blow: { name: 'Blow', ap: 2, on: 'foe', range: u.range, times: 1, splash: u.splash }, ...(u.mends ? { mend: { name: 'Mend', ap: 2, on: 'friend', range: 4, amount: u.mends } } : {}) });
export const skillsOf = (u) => (u.side === 'hero' ? Object.fromEntries(B.kits[u.kit].map((id) => [id, B.skills[id]])) : foeSkills(u));

function unit(def, side, cell, more = {}) {
  return { armour: 0, range: 1, move: 2, speed: 1, size: 1, fly: false, ...def, side, cell: [...cell], maxHp: def.maxHp ?? def.hp, ap: 0, used: [], alive: true, shield: 0, guard: false, dodge: 0, watch: 0, held: 0, stunned: 0, weak: 0, taunt: null, back: side === 'hero', left: false, ...more };
}

/** Set one up. `goal` is 'all', or the id of whoever has to fall. */
export function startBattle({ board, heroes, foes, goal = 'all', name, rng, potions = { mend: 1, spark: 1 } }) {
  const b = { board, field: BOARDS[board], name, goal, rng, potions: { ...potions }, units: [], order: [], turn: -1, round: 0, spark: B.spark.start, steps: [], over: null, nextId: 1, vent: B.vent.every };
  b.floor = new Set(b.field.squares.map(key));
  heroes.forEach((h, i) => b.units.push(unit(h, 'hero', b.field.heroes[i])));
  const spots = b.field.foes.filter((c) => !same(c, b.field.core) || !foes.some((f) => f.core));
  let n = 0;
  for (const f of foes) b.units.push(unit(f, 'foe', f.core ? b.field.core : spots[n++ % spots.length], { left: false }));
  for (const u of b.units) u.uid = b.nextId++;
  begin(b);
  return b;
}

export const at = (b, c) => b.units.find((u) => u.alive && same(u.cell, c)) ?? null;
const open = (b, c) => b.floor.has(key(c));
const side = (b, s) => b.units.filter((u) => u.alive && u.side === s);
export const active = (b) => (b.over ? null : b.order[b.turn] ?? null);
const say = (b, type, more) => b.steps.push({ type, ...more });

// ---------------------------------------------------------------- whose turn it is
function begin(b) {
  b.round++;
  b.order = b.units.filter((u) => u.alive).sort((x, y) => y.speed - x.speed || (x.side === 'hero' ? -1 : 1));
  b.turn = -1;
  say(b, 'round', { n: b.round });
  next(b);
}

function next(b) {
  if (b.over) return;
  b.turn++;
  while (b.turn < b.order.length && !b.order[b.turn].alive) b.turn++;
  if (b.turn >= b.order.length) return ended(b);
  const u = b.order[b.turn];
  Object.assign(u, { ap: B.ap, used: [], guard: false, watch: 0 });
  if (u.side === 'hero') b.spark = Math.min(B.spark.max, b.spark + B.spark.turn);
  say(b, 'turn', { who: u.uid });
  if (u.stunned > 0) {
    u.stunned--;
    say(b, 'note', { who: u.uid, text: 'Stunned' });
    endTurn(b);
  }
}

/** The active one's done. */
export function endTurn(b) {
  const u = active(b);
  if (!u) return;
  u.held = Math.max(0, u.held - 1);
  u.weak = Math.max(0, u.weak - 1);
  u.taunt = null;
  u.ap = 0;
  if (u.makes && b.round % u.makes.every === 0 && side(b, 'foe').filter((f) => f.type === u.makes.type).length < u.makes.most) call(b, u, u.makes.type, 1);
  next(b);
}

/** Everyone's had a go: the vents may blow, and round it goes. */
function ended(b) {
  if (--b.vent <= 0) {
    b.vent = B.vent.every;
    say(b, 'vent', { cells: b.field.vents });
    for (const u of b.units) if (u.alive && !u.fly && b.field.vents.some((c) => same(c, u.cell))) hurt(b, u, u.maxHp * B.vent.part, null, true);
  }
  if (!b.over) begin(b);
}

// ---------------------------------------------------------------- walking
/** Every square `u` could walk to, and how: { cell, ap, path }. */
export function walks(b, u, ap = u.ap) {
  const far = u.held > 0 ? 0 : u.move * ap, seen = new Map([[key(u.cell), []]]), queue = [u.cell], out = [];
  while (queue.length) {
    const c = queue.shift(), path = seen.get(key(c));
    if (path.length >= far) continue;
    for (const [i, j] of NEXT) {
      const n = [c[0] + i, c[1] + j];
      if (seen.has(key(n)) || !open(b, n)) continue;
      const who = at(b, n);
      if (who && who.side !== u.side && !u.fly) continue;
      const p = [...path, n];
      seen.set(key(n), p);
      queue.push(n);
      if (!who) out.push({ cell: n, ap: Math.ceil(p.length / u.move), path: p });
    }
  }
  return out;
}

export function walk(b, cell) {
  const u = active(b), w = u && walks(b, u).find((q) => same(q.cell, cell));
  if (!w) return false;
  u.ap -= w.ap;
  let from = u.cell;
  const went = [from];
  for (const c of w.path) {
    face(u, from, c);
    u.cell = c;
    went.push(c);
    from = c;
    // Somebody lying in wait?
    const spy = b.units.find((q) => q.alive && q.side !== u.side && q.watch && gap(q.cell, c) <= q.watch);
    if (spy && !at2(b, u, c)) {
      say(b, 'move', { who: u.uid, path: went.splice(0) });
      went.push(c);
      spy.watch = 0;
      face(spy, spy.cell, c);
      say(b, 'shot', { who: spy.uid, to: c, look: 'arrow' });
      hurt(b, u, spy.power * 1.2, spy);
      if (!u.alive) return next(b), true;
    }
  }
  if (went.length > 1) say(b, 'move', { who: u.uid, path: went });
  if (u.side === 'hero' && u.ap <= 0) endTurn(b);
  return true;
}
/** (Passing through a friend's square: no stopping there.) */
const at2 = (b, u, c) => b.units.some((q) => q !== u && q.alive && same(q.cell, c));

/** Which way somebody's turned: `back` to us or not, and to the `left` or not. */
function face(u, from, to) {
  const i = to[0] - from[0], j = to[1] - from[1];
  if (!i && !j) return;
  // On the screen i runs down to the right, and j down to the left.
  const x = i - j, y = i + j;
  if (y) u.back = y < 0;
  if (x) u.left = x < 0;
}

// ---------------------------------------------------------------- skills
export function canUse(b, u, id) {
  const s = skillsOf(u)[id];
  return Boolean(s) && u.ap >= s.ap && !u.used.includes(id) && (u.side !== 'hero' || b.spark >= (s.ep ?? 0));
}

/** The squares a skill can be aimed at from `from`. One that isn't aimed gives its user's own square. */
export function aims(b, u, id, from = u.cell) {
  const s = skillsOf(u)[id], within = (c) => gap(from, c) <= s.range, foes = b.units.filter((q) => q.alive && q.side !== u.side), friends = side(b, u.side);
  if (s.on === 'foe') {
    const list = foes.filter((q) => within(q.cell) && (!s.beside || beside(b, q, u))), must = u.taunt && list.find((q) => q.uid === u.taunt);
    return (must ? [must] : list).map((q) => q.cell);
  }
  if (s.on === 'friend') return friends.filter((q) => (q === u || within(q.cell)) && !q.core && (!(s.heal || s.amount) || q.hp < q.maxHp)).map((q) => (q === u ? from : q.cell));
  if (s.on === 'square') return b.field.squares.filter(within);
  if (s.on === 'empty') return b.field.squares.filter((c) => within(c) && !at(b, c));
  if (s.on === 'near') return foes.some((q) => near(q.cell, from) <= s.reach) ? [from] : [];
  if (s.on === 'nearest') return foes.some((q) => within(q.cell)) ? [from] : [];
  return [from];
}

/** Who'd be hit by a skill aimed at `cell`. */
export function struck(b, u, id, cell, from = u.cell) {
  const s = skillsOf(u)[id], foes = b.units.filter((q) => q.alive && q.side !== u.side);
  if (s.on === 'foe') return foes.filter((q) => same(q.cell, cell) || (s.splash && gap(q.cell, cell) <= 1));
  if (s.on === 'square') return foes.filter((q) => gap(q.cell, cell) <= (s.area ?? 0));
  if (s.on === 'near') return foes.filter((q) => near(q.cell, from) <= s.reach);
  if (s.on === 'nearest') return foes.filter((q) => gap(q.cell, from) <= s.range).sort((x, y) => gap(x.cell, from) - gap(y.cell, from)).slice(0, s.count);
  return [];
}

/** What a skill would take off somebody (before shields and luck: there's no luck). */
/** How much harder everybody hits, once a battle's gone on a while. */
export const heat = (b) => 1 + Math.max(0, b.round - B.hot.from + 1) * B.hot.more;

export function harm(b, u, id, q, cell = q.cell) {
  const s = skillsOf(u)[id], flank = s.flank && b.units.some((f) => f.alive && f !== u && f.side === u.side && gap(f.cell, q.cell) === 1) ? s.flank : 1;
  return u.power * (s.times ?? 0) * flank * (u.weak ? 1 - B.weak : 1) * heat(b) * (s.splash && !same(q.cell, cell) ? 0.5 : 1);
}
export const taken = (q, n) => (q.dodge ? 0 : Math.max(0, Math.round(n * (1 - q.armour) * (q.guard ? B.guard : 1)) - q.shield));

/** A free square next to `q`, the nearest to `u`. */
const beside = (b, q, u) => NEXT.map(([i, j]) => [q.cell[0] + i, q.cell[1] + j]).filter((c) => open(b, c) && (!at(b, c) || same(c, u.cell))).sort((x, y) => gap(x, u.cell) - gap(y, u.cell))[0];

export function useSkill(b, id, cell) {
  const u = active(b);
  if (!u || !canUse(b, u, id)) return false;
  const s = skillsOf(u)[id], aim = aims(b, u, id).find((c) => same(c, cell)) ?? (['near', 'nearest', 'self', 'friends'].includes(s.on) && aims(b, u, id)[0]);
  if (!aim) return false;
  u.ap -= s.ap;
  u.used.push(id);
  if (u.side === 'hero') b.spark -= s.ep ?? 0;
  const hit = struck(b, u, id, aim);
  if (!same(aim, u.cell)) face(u, u.cell, aim);
  else if (hit[0]) face(u, u.cell, hit[0].cell);
  if (s.leap || s.beside) {
    const to = s.leap ? aim : beside(b, hit[0], u);
    say(b, 'leap', { who: u.uid, from: u.cell, to });
    u.cell = [...to];
    if (hit[0]) face(u, u.cell, hit[0].cell);
  }
  say(b, 'skill', { who: u.uid, id, to: aim, hit: hit.map((q) => q.uid), far: Math.max(0, ...hit.map((q) => gap(q.cell, u.cell))) > 1 || s.on === 'square' });
  for (const q of hit) {
    if (!q.alive) continue;
    const n = harm(b, u, id, q, aim), from = [...u.cell];
    if (n) hurt(b, q, n, u);
    if (!q.alive || b.over) continue;
    if (s.stun && !q.core) (q.stunned = s.stun), say(b, 'note', { who: q.uid, text: 'Stunned' });
    if (s.hold && q.move) (q.held = s.hold), say(b, 'note', { who: q.uid, text: 'Snared' });
    if (s.weaken) (q.weak = 1), say(b, 'note', { who: q.uid, text: 'Shaken' });
    if (s.push) shove(b, q, from, u);
    if (s.pull) {
      const to = beside(b, u, q);
      if (to && q.move && !same(to, q.cell)) say(b, 'slide', { who: q.uid, from: q.cell, to }), (q.cell = [...to]);
    }
  }
  if (!b.over) {
    const pal = at(b, aim);
    if (s.shield) (pal.shield += Math.round(u.power * s.shield)), say(b, 'shield', { who: pal.uid, n: pal.shield });
    if (s.heal && s.on === 'friends') for (const q of side(b, u.side)) mend(b, q, q.maxHp * s.heal);
    else if (s.heal) mend(b, s.on === 'self' ? u : pal, (s.on === 'self' ? u : pal).maxHp * s.heal);
    if (s.amount) mend(b, pal, s.amount);
    if (s.guard) (u.guard = true), say(b, 'note', { who: u.uid, text: 'Guarding' });
    if (s.dodge) (u.dodge = 1), say(b, 'note', { who: u.uid, text: 'Ready to dodge' });
    if (s.watch) (u.watch = s.watch), say(b, 'note', { who: u.uid, text: 'Lying in wait' });
    if (s.taunt) for (const q of b.units) if (q.alive && q.side !== u.side && gap(q.cell, u.cell) <= s.taunt) q.taunt = u.uid;
    if (u.alive && u.side === 'hero' && u.ap <= 0) endTurn(b);
  }
  return true;
}

/** Knocked a square away from `from`. Into something, it hurts. */
function shove(b, q, from, by) {
  if (!q.move) return;
  const i = Math.sign(q.cell[0] - from[0]), j = Math.sign(q.cell[1] - from[1]), to = Math.abs(q.cell[0] - from[0]) >= Math.abs(q.cell[1] - from[1]) ? [q.cell[0] + i, q.cell[1]] : [q.cell[0], q.cell[1] + j];
  const who = at(b, to);
  if (open(b, to) && !who) {
    say(b, 'slide', { who: q.uid, from: q.cell, to });
    q.cell = to;
    return;
  }
  say(b, 'crash', { who: q.uid, from: q.cell, to });
  hurt(b, q, by.power * B.crash, by);
  if (who && who !== by) hurt(b, who, by.power * B.crash, by);
}

function mend(b, q, n) {
  const got = Math.min(q.maxHp - q.hp, Math.round(n));
  if (got <= 0) return;
  q.hp += got;
  say(b, 'mend', { who: q.uid, n: got, hp: q.hp });
}

function hurt(b, q, n, by, raw = false) {
  if (!q.alive || b.over) return;
  if (q.dodge && !raw) {
    q.dodge = 0;
    say(b, 'miss', { who: q.uid });
    return;
  }
  const left = Math.max(1, Math.round(n * (raw ? 1 : (1 - q.armour) * (q.guard ? B.guard : 1)))), soaked = Math.min(q.shield, left), d = Math.min(q.hp, left - soaked);
  q.shield -= soaked;
  q.hp -= d;
  say(b, 'hurt', { who: q.uid, by: by?.uid ?? null, n: d, soaked, hp: q.hp, shield: q.shield });
  if (q.hp > 0) {
    const c = q.calls;
    if (c && q.called < c.at.length && q.hp < q.maxHp * c.at[q.called]) q.called++, call(b, q, c.type, Math.min(2, c.count));
    return;
  }
  q.alive = false;
  q.by = by?.uid ?? null;
  say(b, 'die', { who: q.uid });
  if (q.side === 'foe' && by?.side === 'hero') b.spark = Math.min(B.spark.max, b.spark + B.spark.kill);
  if (!side(b, 'hero').length) b.over = 'lost';
  else if (b.goal === 'all' ? !side(b, 'foe').length : q.id === b.goal || !side(b, 'foe').length) b.over = 'won';
  if (b.over) say(b, 'over', { how: b.over });
}

/** More of them, on whatever's free near `u`. */
function call(b, u, type, n) {
  for (let k = 0; k < n; k++) {
    const c = b.field.squares.filter((q) => !at(b, q)).sort((x, y) => gap(x, u.cell) - gap(y, u.cell))[0], def = b.more?.(type) ?? { ...B.trial.foes[type], type };
    if (!c || !def) return;
    const f = unit(def, 'foe', c, { uid: b.nextId++ });
    b.units.push(f);
    b.order.push(f); // (acts at the end of this round)
    say(b, 'come', { who: f.uid });
  }
}

/** Drink something: it costs no actions, but there's only so much. */
export function drink(b, what) {
  const u = active(b);
  if (!u || u.side !== 'hero' || !b.potions[what] || (what === 'mend' ? u.hp >= u.maxHp : b.spark >= B.spark.max)) return false;
  b.potions[what]--;
  if (what === 'mend') mend(b, u, u.maxHp * B.potion.mend);
  else (b.spark = Math.min(B.spark.max, b.spark + B.potion.spark)), say(b, 'note', { who: u.uid, text: `+${B.potion.spark} spark` });
  return true;
}

// ---------------------------------------------------------------- minds
/** What a foe's about to do, for the list at the side: 'strike', 'shoot', 'mend', 'make', or 'stunned'. */
export const means = (b, u) => (u.stunned ? 'stunned' : u.mends && side(b, u.side).some((q) => q !== u && q.hp < q.maxHp * 0.7) ? 'mend' : u.makes && b.round % u.makes.every === 0 ? 'make' : u.range > 1 ? 'shoot' : 'strike');

/** One thing done by whoever's turn it is, foe or (playing by itself) hero. */
export function think(b) {
  const u = active(b);
  if (!u) return;
  const foes = b.units.filter((q) => q.alive && q.side !== u.side), list = [{ cell: u.cell, ap: 0 }, ...walks(b, u)], hot = (c) => b.vent <= 1 && !u.fly && b.field.vents.some((v) => same(v, c));
  let best = null;
  for (const id of Object.keys(skillsOf(u))) {
    const s = skillsOf(u)[id];
    if (!canUse(b, u, id)) continue;
    for (const w of list) {
      if (u.ap - w.ap < s.ap) continue;
      for (const aim of aims(b, u, id, w.cell)) {
        let worth = 0;
        for (const q of struck(b, u, id, aim, w.cell)) {
          const n = Math.min(q.hp, taken(q, harm(b, u, id, q, aim)));
          worth += n * (1 + 0.6 * (1 - q.hp / q.maxHp)) + (n >= q.hp ? 45 : 0) + (q.id === b.goal ? n * 0.4 : 0) + (s.stun ? 14 : 0) + (s.hold && q.range <= 1 ? 6 : 0) + (s.weaken ? 9 : 0);
        }
        const pal = b.units.find((q) => q.alive && q.side === u.side && same(q === u ? w.cell : q.cell, aim)), need = (q) => q.maxHp - q.hp;
        if (s.heal && s.on === 'friends') worth += side(b, u.side).reduce((n, q) => n + Math.min(need(q), q.maxHp * s.heal) * (q.hp < q.maxHp * 0.5 ? 1 : 0.4), 0);
        else if (s.heal || s.amount) { const q = s.on === 'self' ? u : pal; worth += Math.min(need(q), s.amount ?? q.maxHp * s.heal) * (q.hp < q.maxHp * 0.55 ? 1.2 : 0.3); }
        if (s.shield && pal) worth += pal.shield ? 1 : 12 + 14 * (1 - pal.hp / pal.maxHp);
        if (s.guard || s.dodge) worth += foes.filter((q) => gap(q.cell, w.cell) <= 2).length * 6;
        if (s.watch) worth += 9;
        if (s.leap) worth += foes.some((q) => q.range <= 1 && gap(q.cell, u.cell) <= 1) && u.range > 1 ? 10 : 0;
        worth -= w.ap * 3 + (s.ap - 1) * 7 + (s.ep ?? 0) * 1.5 + (hot(w.cell) ? 30 : 0);
        // Keep out of reach, for anyone who can fight from a way off.
        if ((s.range ?? 1) > 1) worth += Math.min(3, Math.min(...foes.map((q) => gap(q.cell, w.cell)))) * 2.5;
        if (worth > 2 && (!best || worth > best.worth)) best = { id, aim, w, worth };
      }
    }
  }
  if (best) {
    if (best.w.ap && !walk(b, best.w.cell)) return endTurn(b);
    if (active(b) !== u || !u.alive) return; // (somebody was lying in wait)
    if (useSkill(b, best.id, best.aim)) return;
    return active(b) === u ? endTurn(b) : undefined;
  }
  // Nothing to do from anywhere in reach: come closer, then that's that.
  const aim = u.taunt ? foes.filter((q) => q.uid === u.taunt) : foes, close = (c) => Math.min(...(aim.length ? aim : foes).map((q) => steps(b, c, q.cell)));
  const now = close(u.cell), to = !u.used.length && list.slice(1).filter((w) => !hot(w.cell)).sort((x, y) => close(x.cell) - close(y.cell) || x.ap - y.ap)[0];
  if (to && (close(to.cell) < now || hot(u.cell)) && now > 1) walk(b, to.cell);
  if (active(b) === u) endTurn(b);
}

/** How many squares' walk it is, never mind who's in the way. */
function steps(b, from, to) {
  const m = ((b.far ??= {})[key(to)] ??= (() => {
    const d = new Map([[key(to), 0]]), q = [to];
    while (q.length) { const c = q.shift(); for (const [i, j] of NEXT) { const n = [c[0] + i, c[1] + j]; if (open(b, n) && !d.has(key(n))) d.set(key(n), d.get(key(c)) + 1), q.push(n); } }
    return d;
  })());
  return m.get(key(from)) ?? 99;
}

// ---------------------------------------------------------------- from an isle, and back
/** The trial raid: four heroes, and a Core to break. */
export function trialRaid(rng) {
  const T = B.trial;
  return startBattle({ board: 'dock', name: 'Raid the Airship Dock', goal: 'core', rng, heroes: T.heroes.map((h) => ({ ...h })), foes: T.raid.map((type) => ({ id: type, type, ...T.foes[type], core: type === 'core' })) });
}

const squaresFor = (speed) => Math.max(2, Math.min(4, Math.round(1 + speed)));
function asFoe(w, f) {
  const d = f.def, mask = B.masks[f.type], still = d.kind === 'building';
  return { id: `foe-${f.id}`, type: f.type, ref: f.id, name: mask ? B.trial.foes[mask].name : d.name, look: mask ?? d.looks ?? f.type, hp: Math.ceil(f.hp), maxHp: f.maxHp, power: Math.max(4, (d.damage / d.every) * f.force * B.foeBlow), range: d.range > 1.6 ? Math.min(4, Math.round(d.range)) : 1, move: still ? 0 : squaresFor(d.speed), speed: d.speed, fly: Boolean(d.fly),
    size: mask ? B.trial.foes[mask].size ?? 1 : d.lord || d.captain ? 1.7 : d.size ?? 1, lord: d.lord, splash: Boolean(d.splash), mends: d.heals ? Math.round(d.heals.hp * 2.2) : 0, makes: d.spawns ? { type: d.spawns.type, every: 3, most: 3 } : null, calls: d.calls ?? null, called: f.called ?? 0 };
}

/** The camp the party's just walked into, as a battle; null if there's nobody to fight. */
export function campBattle(w) {
  const awake = w.foes.find((f) => f.alive && f.awake), e = w.exp;
  if (!awake || !e || e.quiet) return null;
  const there = w.foes.filter((f) => f.alive && f.node === awake.node), party = w.party().slice(0, 6), node = e.nodes[awake.node], lord = there.find((f) => f.def.lord);
  if (!party.length) return null;
  const heroes = party.map((h) => {
    const kit = B.heroes[h.id];
    return { id: h.id, ref: h.id, name: h.name ?? h.id, look: { osric: 'knight', merrick: 'mage', nib: 'golem' }[h.id] ?? h.id, kit, hp: Math.ceil(h.hp), maxHp: Math.round(h.maxHp), power: Math.max(B.least, (might(w, h) / h.def.every) * B.blow), armour: armour(w, h), move: squaresFor(h.def.speed), speed: h.def.speed + 0.3 };
  });
  const b = startBattle({ board: node.i % 2 ? 'dock' : 'foundry', name: e.isle.def.name, goal: lord ? `foe-${lord.id}` : 'all', rng: w.rng, heroes, foes: there.map((f) => asFoe(w, f)), potions: { mend: w.potions.mend ?? 0, spark: w.potions.zest ?? 0 } });
  b.node = node.i;
  b.had = { ...b.potions };
  b.more = (type) => {
    const f = w.spawn(type, 'isle', node.x, node.z - 1, e.isle.def.tough ?? 1);
    Object.assign(f, { node: node.i, awake: true });
    return asFoe(w, f);
  };
  return b;
}

/** Back on the isle: who's hurt, who's fallen and what was drunk. */
export function settleBattle(w, b) {
  for (const [p, q] of [['mend', 'mend'], ['spark', 'zest']]) if (b.had) (w.potions[q] = b.potions[p]), (w.stats.drunk += b.had[p] - b.potions[p]);
  const heroes = b.units.filter((u) => u.side === 'hero');
  for (const u of heroes) {
    const h = w.hero(u.ref);
    if (!h?.alive) continue;
    if (u.alive) h.hp = Math.min(h.maxHp, u.hp);
    else w.hurt(h, 1e9, null);
  }
  const by = (u) => w.hero(heroes.find((h) => h.uid === u.by && h.alive)?.ref) ?? w.party()[0] ?? null;
  // (The lord last: everybody else is beaten by then.)
  for (const u of b.units.filter((q) => q.side === 'foe').sort((x, y) => Number(Boolean(x.lord)) - Number(Boolean(y.lord)))) {
    const f = w.foes.find((q) => q.id === u.ref);
    if (!f?.alive) continue;
    if (u.alive) f.hp = u.hp;
    else w.hurt(f, 1e9, by(u));
  }
  if (b.over === 'lost') for (const h of w.party()) w.hurt(h, 1e9, null);
}
