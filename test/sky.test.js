import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SKY } from '../src/sim/config.js';
import { canSave, comeBack, errandGives, errandsOut, fromSave, sendOnErrand, toSave } from '../src/sim/sky/away.js';
import { BANTER, CAST, HERO_IDS } from '../src/sim/sky/cast.js';
import { choices, joined } from '../src/sim/sky/expedition.js';
import { chooseTarget } from '../src/sim/sky/minds.js';
import { SkyWorld } from '../src/sim/sky/SkyWorld.js';
import { armour, blow } from '../src/sim/sky/stats.js';
import { STEPS } from '../src/sim/sky/story.js';

const run = (w, seconds, until = () => false) => {
  for (let i = 0; i < seconds * 30 && !until(); i++) w.update(1 / 30);
  return w;
};
const stepOf = (id) => STEPS.findIndex((s) => s.id === id);
/** A world with gold to spend, some way into the story, and a clock the test can turn. */
function world({ step = 0, gold = 5000, heroes = [], seed = 3 } = {}) {
  const time = { now: 1e12 };
  const w = new SkyWorld({ seed, clock: () => time.now });
  Object.assign(w, { step, gold });
  for (const id of heroes) w.join(id, { quiet: true });
  return Object.assign(w, { time_: time });
}
/** A party landed on an isle. */
function landed(isle = 'goblin', heroes = ['gwen', 'bjorn', 'amity']) {
  const w = world({ step: stepOf('dragon'), heroes });
  w.hall.level = 3;
  for (const h of w.heroes) w.learn(h, 400);
  w.ship.crew = w.heroes.map((h) => h.id);
  expect(w.chooseIsle(isle)).toBe(true);
  expect(w.sail()).toBe(true);
  run(w, 60, () => w.ship.state === 'landed');
  run(w, 5);
  return w;
}
/** Foes and heroes on open ground at home. */
function field(id = 'osric') {
  const w = world({ heroes: id === 'osric' ? [] : [id] });
  w.heroes = w.heroes.filter((h) => h.id === id);
  const h = w.heroes[0];
  Object.assign(h, { x: 0, z: 3 });
  const foe = (type, x, z = 3) => Object.assign(w.spawn(type, 'home', x, z), { awake: true });
  return { w, h, foe };
}

describe('Sky Isles: the cast', () => {
  it('gives every hero numbers, words, a trick, two talents and a friend', () => {
    expect(HERO_IDS.length).toBe(8);
    for (const id of HERO_IDS) {
      const c = CAST[id];
      expect(SKY.heroes[id].ability.kind, id).toBeTruthy();
      expect(SKY.talents[id], id).toHaveLength(2);
      expect(c.talents, id).toHaveLength(2);
      expect(CAST[c.friend].friend, id).toBe(id);
      expect(SKY.errands[c.loves], id).toBeTruthy();
      for (const k of Object.keys(SKY.errands)) expect(c.tales[k], `${id} ${k}`).toBeTruthy();
      for (const k of ['idle', 'foe', 'win', 'hurt', 'trick_']) expect(c[k].length > 1, `${id} ${k}`).toBe(true);
      expect(existsSync(new URL(`../src/assets/ui/portraits/hp-${c.face}.webp`, import.meta.url)), id).toBe(true);
    }
    for (const [a, b] of BANTER) expect(Boolean(CAST[a] && CAST[b])).toBe(true);
  });
});

describe('Sky Isles: how it opens up', () => {
  it('starts with one hero, one building to build, and no nights', () => {
    const w = new SkyWorld({ seed: 1 });
    expect(w.heroes.map((h) => h.id)).toEqual(['osric']);
    expect(Object.keys(SKY.buildings).filter((t) => w.canBuild(t))).toEqual(['inn']);
    expect(w.sights).toHaveLength(0);
    run(w, SKY.day + 30);
    expect(w.phase).toBe('day');
  });
  it('an Inn brings Gwen, and the ship; the first night brings Amity', () => {
    const w = world();
    w.build('inn', 0);
    run(w, 0.1);
    expect(Boolean(w.hero('gwen'))).toBe(true);
    expect(w.sights.map((i) => i.id)).toEqual(['goblin']);
    w.step = stepOf('night');
    w.stats.nights = 1;
    run(w, 0.1);
    expect(Boolean(w.hero('amity'))).toBe(true);
  });
  it('allows one of each building, and a second Market with a Citadel', () => {
    const w = world({ step: STEPS.length });
    expect(w.build('market', 0)).toBe(true);
    expect(w.canBuild('market')).toBe(false);
    w.hall.level = 3;
    expect(w.canBuild('market')).toBe(true);
  });
  it('has room at a Keep for every building the story asks for', () => {
    expect(SKY.home.plotHall.filter((l) => l <= 2).length >= Object.keys(SKY.buildings).length).toBe(true);
  });
});

describe('Sky Isles: expeditions', () => {
  it('lays out islets, all joined to the landing, with a lord on the last', () => {
    for (let seed = 1; seed < 12; seed++) {
      const w = world({ step: stepOf('dragon'), seed });
      w.chooseIsle('frost');
      w.sail();
      run(w, 60, () => w.scene === 'isle');
      const e = w.exp, seen = new Set([0]), queue = [0];
      while (queue.length) for (const n of joined(e, queue.shift())) if (!seen.has(n)) seen.add(n), queue.push(n);
      expect(seen.size).toBe(e.nodes.length);
      expect(e.nodes.filter((n) => n.kind === 'lord')).toHaveLength(1);
      expect(e.nodes.filter((n) => n.kind === 'hero')).toHaveLength(1);
      for (const a of e.nodes) for (const b of e.nodes) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z) > a.r + b.r).toBe(true);
    }
  });
  it('goes only where it can see, over bridges, and finds what is there', () => {
    const w = landed();
    const far = w.exp.nodes.find((n) => !n.seen);
    expect(w.goTo(far.i)).toBe(false);
    const [next] = choices(w.exp);
    expect(w.goTo(next.i)).toBe(true);
    run(w, 90, () => next.done);
    expect(next.done).toBe(true);
    expect(w.party().every((h) => h.node === next.i || h.crossing !== null || !w.fighting)).toBe(true);
  });
  it('is won when its lord falls; the isle comes home and frees whoever was kept there', () => {
    const w = landed();
    const income = w.income;
    w.setAuto(true);
    run(w, 600, () => w.exp?.won);
    expect(w.exp.won).toBe(true);
    let tale = null;
    w.events.on('homecoming', (t) => (tale = t));
    w.recall();
    run(w, 90, () => w.ship.state === 'berth');
    expect(w.isle('goblin').state).toBe('home');
    expect(w.income).toBe(income + SKY.isles[0].gift.income);
    expect(Boolean(w.hero('pip'))).toBe(true);
    expect(tale.won).toBe(true);
    expect(w.heroes.every((h) => h.alive && h.at === 'home')).toBe(true);
  });
  it('can be given up, and the fallen come home too', () => {
    const w = landed();
    w.hurt(w.hero('gwen'), 1e6, null);
    expect(w.hero('gwen').alive).toBe(false);
    expect(w.recall()).toBe(true);
    run(w, 90, () => w.ship.state === 'berth');
    expect(w.hero('gwen').alive).toBe(true);
    expect(w.isle('goblin').state).toBe('wild');
  });
  it('holds home’s breath meanwhile, and uses up part of the day', () => {
    const w = landed();
    const { gold, phaseTimer } = w;
    run(w, 10);
    expect(w.phaseTimer).toBe(phaseTimer);
    expect(w.gold).toBe(gold);
  });
});

describe('Sky Isles: how heroes think', () => {
  it('goes for the nearer of two alike, but a mark pulls harder', () => {
    const { w, h, foe } = field('gwen');
    const near = foe('goblin', 1.5), far = foe('goblin', 5);
    expect(chooseTarget(w, h)).toBe(near);
    w.mark(far.id);
    expect(chooseTarget(w, h)).toBe(far);
    w.mark(far.id);
    expect(chooseTarget(w, h)).toBe(near);
  });
  it('keeps three marks at most, dropping the oldest', () => {
    const { w, foe } = field();
    const f = [1, 2, 3, 4].map((x) => foe('goblin', x));
    for (const q of f) w.mark(q.id);
    expect(w.marks).toEqual(f.slice(1).map((q) => q.id));
  });
  it('each has their own nature: Pip picks on the weak, Caspian on the grand', () => {
    for (const [id, want] of [['pip', 'goblin'], ['caspian', 'ogre']]) {
      const { w, h, foe } = field(id);
      w.order = ['foot', 'beast', 'healer', 'flyer', 'building'];
      const goblin = foe('goblin', 2), ogre = foe('ogre', -2);
      goblin.hp *= 0.3;
      w.order = id === 'pip' ? w.order : ['healer', 'foot', 'beast', 'flyer', 'building'];
      expect(chooseTarget(w, h), id).toBe(want === 'ogre' ? ogre : goblin);
    }
  });
  it('runs when badly hurt, whatever is marked, unless it’s Bjorn', () => {
    for (const [id, runs] of [['gwen', true], ['bjorn', false]]) {
      const { w, h, foe } = field(id);
      w.mark(foe('ogre', 3).id);
      h.hp = h.maxHp * 0.1;
      run(w, 0.2);
      expect(h.goal === 'flee', id).toBe(runs);
    }
  });
  it('hits harder beside a friend, and Bjorn when he’s hurt', () => {
    const { w, foe } = field('bjorn');
    const f = foe('goblin', 1), b = w.hero('bjorn');
    const alone = blow(w, b, f);
    w.join('caspian', { quiet: true });
    Object.assign(w.hero('caspian'), { x: b.x + 1, z: b.z });
    expect(blow(w, b, f)).toBeGreaterThan(alone);
    const well = blow(w, b, f);
    b.hp = b.maxHp * 0.2;
    expect(blow(w, b, f)).toBeGreaterThan(well);
  });
});

describe('Sky Isles: tricks', () => {
  const ready = (id) => {
    const q = field(id);
    q.w.learn(q.h, SKY.growth.xp[0]);
    return q;
  };
  it('are learnt at level 2, and take a while to come back', () => {
    const { w, h, foe } = field('bjorn');
    foe('goblin', 0.8);
    expect(w.trickReady(h)).toBe(false);
    w.learn(h, SKY.growth.xp[0]);
    expect(w.trick(h.id)).toBe(true);
    run(w, 0.3);
    expect(h.wait4).toBeGreaterThan(1);
    expect(w.trick(h.id)).toBe(false);
  });
  it('Osric draws every foe nearby', () => {
    const { w, h, foe } = ready('osric');
    const f = [foe('goblin', 1), foe('goblin', -1.5), foe('goblin', 2)];
    w.trick('osric');
    run(w, 0.1);
    expect(f.every((q) => q.target === h)).toBe(true);
    expect(armour(w, h)).toBeGreaterThan(h.def.armour);
  });
  it('Rowan holds them still; Amity mends her friends; Pip takes their purses', () => {
    const r = ready('rowan'), f = r.foe('goblin', 2);
    r.w.trick('rowan');
    run(r.w, 0.1);
    expect(f.held).toBeGreaterThan(1);
    const a = ready('amity');
    a.foe('goblin', 3);
    a.h.hp = 40;
    a.w.trick('amity');
    run(a.w, 0.1);
    expect(a.h.hp).toBeGreaterThan(80);
    const p = ready('pip');
    p.foe('ogre', 4);
    const { gold } = p.w;
    p.w.trick('pip');
    run(p.w, 0.05);
    expect(p.w.gold).toBeGreaterThan(gold + 5);
  });
  it('Merrick sometimes makes sheep, but never of a lord', () => {
    const { w, h, foe } = ready('merrick');
    w.learn(h, 1e4);
    h.talent = 0;
    const g = foe('goblin', 2), k = foe('king', 2.6);
    let sheep = 0;
    for (let i = 0; i < 12; i++) {
      Object.assign(g, { hp: 1e5, sheep: 0 });
      Object.assign(k, { hp: 1e5, sheep: 0 });
      h.wait4 = 0;
      w.trick('merrick');
      run(w, 0.05);
      if (g.sheep > 0) sheep++;
      expect(k.sheep).toBe(0);
    }
    expect(sheep).toBeGreaterThan(4);
  });
});

describe('Sky Isles: growing', () => {
  it('chooses one talent, at level 4', () => {
    const w = world();
    const o = w.hero('osric');
    expect(w.chooseTalent('osric', 0)).toBe(false);
    w.learn(o, SKY.growth.xp[2]);
    const { maxHp } = o;
    expect(w.chooseTalent('osric', 0)).toBe(true);
    expect(o.maxHp).toBeGreaterThan(maxHp);
    expect(w.chooseTalent('osric', 1)).toBe(false);
  });
  it('carries one keepsake at a time', () => {
    const w = world();
    w.keepsakes = ['pie', 'tin'];
    w.carry('osric', 'pie');
    w.carry('osric', 'tin');
    expect(w.hero('osric').keepsake).toBe('tin');
    expect(w.keepsakes).toEqual(['pie']);
  });
});

describe('Sky Isles: night', () => {
  it('sends raiders, then dawn once they are beaten', () => {
    const w = world({ step: stepOf('night'), heroes: ['gwen', 'bjorn'] });
    w.nightNow();
    run(w, 0.1);
    expect(w.phase).toBe('night');
    expect(w.sail()).toBe(false);
    run(w, 150, () => w.phase === 'day');
    expect(w.day).toBe(2);
  });
  it('is lost when the Hall falls', () => {
    const w = world();
    w.hurt(w.hall, 1e6, null);
    expect(w.phase).toBe('over');
  });
});

describe('Sky Isles: while you’re away', () => {
  const minutes = (n) => n * 60000;
  it('errands take real time, and bring home gold, learning and a tale', () => {
    const w = world({ step: stepOf('errand'), heroes: ['gwen'] });
    expect(sendOnErrand(w, 'gwen', 'map')).toBe(true);
    expect(w.ship.crew.includes('gwen')).toBe(false);
    const { gold } = w, xp = w.hero('gwen').xp;
    const gives = errandGives(w, w.hero('gwen'), 'map');
    expect(gives.loved).toBe(true);
    let tale = null;
    w.events.on('errandHome', (t) => (tale = t));
    w.time_.now += minutes(59);
    run(w, 0.1);
    expect(tale).toBe(null);
    w.time_.now += minutes(2);
    run(w, 0.1);
    expect(tale.text).toBe(`Gwen ${CAST.gwen.tales.map}`);
    expect(w.gold > gold + gives.gold - 1).toBe(true);
    expect(w.hero('gwen').xp).toBeGreaterThan(xp);
    expect(w.hero('gwen').at).toBe('home');
  });
  it('only so many can be out at once', () => {
    const w = world({ step: stepOf('keep'), heroes: ['gwen', 'pip', 'amity'] });
    expect(['osric', 'gwen', 'pip'].map((id) => sendOnErrand(w, id, 'fish'))).toEqual([true, true, false]);
    expect(errandsOut(w)).toHaveLength(2);
  });
  it('fills the coffer over eight hours and no more; a few minutes bring nothing', () => {
    const gone = (n) => { const w = world(), since = w.clock(); w.time_.now += minutes(n); return comeBack(w, since); };
    expect(gone(2)).toBe(null);
    const night = gone(480), week = gone(7 * 1440);
    expect(night.gold).toBe(Math.round(SKY.income * SKY.away.income));
    expect(week.gold).toBe(night.gold);
    expect(gone(240).gold * 2).toBe(night.gold);
  });
  it('saves and comes back the same', () => {
    const w = world({ step: 5, gold: 321, heroes: ['gwen', 'pip'] });
    w.build('inn', 2);
    w.learn(w.hero('gwen'), 500);
    w.chooseTalent('gwen', 1);
    w.keepsakes = ['tin', 'pie'];
    w.carry('pip', 'pie');
    Object.assign(w.isle('goblin'), { state: 'home', slot: SKY.home.towSlots[0] });
    sendOnErrand(w, 'pip', 'barge');
    expect(canSave(w)).toBe(true);
    const save = JSON.parse(JSON.stringify(toSave(w)));
    const v = new SkyWorld({ seed: 9, clock: w.clock });
    expect(fromSave(v, save)).toBe(true);
    expect(JSON.parse(JSON.stringify(toSave(v)))).toEqual(save);
    expect(v.hero('pip').at).toBe('errand');
    expect(v.hero('gwen').maxHp).toBe(w.hero('gwen').maxHp);
  });
});

describe('Sky Isles: pictures', () => {
  const dir = new URL('../public/sky/', import.meta.url);
  const atlas = JSON.parse(readFileSync(new URL('sky.json', dir), 'utf8'));
  it('has every sheet, by day and (but for the isles’ land) by night', () => {
    for (const p of atlas.pages) for (const t of atlas.dayOnly.includes(p) ? ['day'] : ['day', 'night']) expect(existsSync(new URL(`${p}-${t}.webp`, dir)), p).toBe(true);
  });
  it('has a picture for everything in the rules', () => {
    const need = ['isle-home', 'ship', 'ship-side', 'raft', 'captain', 'chest', 'chest-open', 'cage', 'ice', 'shrine', 'sheep', ...Object.keys(SKY.buildings), ...SKY.hall.map((_, i) => `hall-${i + 1}`)];
    for (const { id, land } of SKY.isles) need.push(`isle-${land}`, `tow-${id}`, `bit-${land}-0`, `bit-${land}-1`);
    for (const id of HERO_IDS) for (const p of ['idle', 'walk1', 'walk2', 'hit1', 'hit2']) need.push(`${id}-front-${p}`, `${id}-back-${p}`);
    for (const id of HERO_IDS) need.push(`${id}-front-cheer`);
    for (const k of Object.keys(SKY.foes)) need.push(...(['hut', 'dragon'].includes(k) ? [k] : [`${k}-front`, `${k}-back`]));
    for (const id of need) expect(atlas.sprites[id], id).toBeTruthy();
  });
});
