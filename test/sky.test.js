import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SKY } from '../src/sim/config.js';
import { canSave, comeBack, errandGives, errandTime, errandsOut, fromSave, sendOnErrand, toSave } from '../src/sim/sky/away.js';
import { BANTER, CAST, FIRESIDE, HERO_IDS } from '../src/sim/sky/cast.js';
import { DEEDS, claim, toClaim } from '../src/sim/sky/deeds.js';
import { optionsFor } from '../src/sim/sky/events.js';
import { choices, joined } from '../src/sim/sky/expedition.js';
import { bondLevel, sceneReady, seeScene } from '../src/sim/sky/friends.js';
import { GAMES, played } from '../src/sim/sky/games.js';
import { chooseTarget } from '../src/sim/sky/minds.js';
import { bounty, lookOut, post, prepare, raidersLeft, setTrap } from '../src/sim/sky/raids.js';
import { SKILLS, canLearn, pointsLeft } from '../src/sim/sky/skills.js';
import { SkyWorld } from '../src/sim/sky/SkyWorld.js';
import { armour, blow, levelCap, maxHp } from '../src/sim/sky/stats.js';
import { HOW, TASKS, chapter, known, newAt, perk, progress, unfinished, waiting } from '../src/sim/sky/goals.js';
import { CHAPTERS, STEPS, chapterOf } from '../src/sim/sky/story.js';
import { WAYS as SHOWN } from '../src/sky/guide.js';
import { startAt } from '../src/sim/sky/starts.js';
import { STOPS, tourWorld } from '../src/sim/sky/tour.js';
import { BOARDS, inWorld, layAreas, middleOf } from '../src/sim/sky/boards.js';
import { active, aims, answer, at, canUse, endTurn, everyone, fetch, goOn, heat, isleBattle, isleReady, settleBattle, skillsOf, startBattle, think, trialRaid, useSkill, walk, walks } from '../src/sim/sky/battle.js';
import { createRng } from '../src/sim/rng.js';
import { CAPTAINS, CHOICES, FRIENDS, LETTERS, TREASURES, VISITORS } from '../src/sim/sky/tales.js';
import { PARTS, SHOPS, canFill, chipIn, collectAll, callers, fillOrder, improve, inTills, mind, priceOf, renown, tillMost, rivalCalls, rivalDone, specialise, takeOrders, tier, tradeFor, wants } from '../src/sim/sky/town.js';
import { WAY_IDS, stranger, waysideToday } from '../src/sim/sky/wayside.js';
import { doorstep, findPath, frontage, isOpen, openSpot, townMap } from '../src/sim/sky/paths.js';
import { FEET } from '../src/sim/sky/feet.js';
import { WAYS } from '../src/sim/sky/ways.js';
import { PIECES, engineNews, newLand, pieceState, toFit } from '../src/sim/sky/engine.js';
import { huntRate, troubled, waitingFor } from '../src/sim/sky/hunt.js';
import { BESIDE, BOARD, DECOR, standing } from '../src/sim/sky/decor.js';

const run = (w, seconds, until = () => false) => {
  for (let i = 0; i < seconds * 30 && !until(); i++) w.update(1 / 30);
  return w;
};
const stepOf = (id) => STEPS.findIndex((s) => s.id === id);
const count = (e, n) => { let k = 0; e.on(n, () => k++); return () => k; };
/** A world with gold to spend, some way into the story, and a clock the test can turn. */
function world({ step = 0, gold = 5000, heroes = [], seed = 3, first = 'osric' } = {}) {
  const time = { now: 1.7e12 };
  const w = new SkyWorld({ seed, first, clock: () => time.now });
  Object.assign(w, { step, gold });
  Object.assign(w.mats, { timber: 500, crystal: 500 });
  for (const id of heroes) w.join(id, { quiet: true });
  return Object.assign(w, { time_: time });
}
/** A party landed on an isle. */
function landed(isle = 'goblin', heroes = ['gwen', 'bjorn', 'amity']) {
  const w = world({ step: stepOf('dragon'), heroes });
  w.hall.level = 3;
  for (const h of w.heroes) w.learn(h, 400);
  w.ship.crew = w.heroes.map((h) => h.id);
  // Whatever's in the way gets the first answer that they can give.
  w.events.on('choice', ({ node }) => w.choose(node.i, optionsFor(w, node.choice).find((o) => o.can).i));
  expect(w.chooseIsle(isle)).toBe(true);
  expect(w.sail()).toBe(true);
  run(w, 90, () => w.ship.state === 'landed');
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
/** A town with one shop in it. */
function shop(type = 'forge', opts = {}) {
  const w = world({ step: STEPS.length, ...opts });
  w.hall.level = 3;
  expect(w.build(type, 1)).toBe(true);
  return { w, b: w.building(type)[0] };
}

describe('Sky Isles: the cast', () => {
  it('gives every hero numbers, words, a trick, three paths, a treasure and letters', () => {
    expect(HERO_IDS.length).toBe(10);
    for (const id of HERO_IDS) {
      const c = CAST[id];
      expect(SKY.heroes[id].ability.kind, id).toBeTruthy();
      expect(SKILLS[id], id).toHaveLength(3);
      for (const p of SKILLS[id]) expect(p.skills, `${id} ${p.name}`).toHaveLength(3);
      expect(TREASURES[id], id).toBeTruthy();
      expect(LETTERS[id], id).toBeTruthy();
      expect(SKY.errands[c.loves], id).toBeTruthy();
      for (const k of Object.keys(SKY.errands)) expect(c.tales[k], `${id} ${k}`).toBeTruthy();
      for (const k of ['idle', 'foe', 'win', 'hurt', 'trick_']) expect(c[k].length > 1, `${id} ${k}`).toBe(true);
      if (c.face) expect(existsSync(new URL(`../src/assets/ui/portraits/hp-${c.face}.webp`, import.meta.url)), id).toBe(true);
    }
    for (const [a, b] of BANTER) expect(Boolean(CAST[a] && CAST[b])).toBe(true);
    for (const [who, line] of FIRESIDE) expect(Boolean(CAST[who] && line)).toBe(true);
  });
  it('has three scenes for every friendship, between people who exist', () => {
    for (const f of FRIENDS) {
      expect(f.pair.every((id) => CAST[id]), f.pair.join()).toBe(true);
      expect(f.scenes).toHaveLength(3);
      for (const [, ...lines] of f.scenes) for (const [who] of lines) expect(f.pair.includes(who), `${f.pair} ${who}`).toBe(true);
      expect(Boolean(f.duet.name && f.duet.text)).toBe(true);
    }
  });
});

describe('Sky Isles: how it opens up', () => {
  it('begins at the bar: nobody, till somebody is chosen', () => {
    const w = new SkyWorld({ seed: 1 });
    expect(w.heroes).toHaveLength(0);
    run(w, 1);
    expect(w.start('merrick')).toBeTruthy();
    expect(w.heroes.map((h) => h.id)).toEqual(['merrick']);
    expect(Object.keys(SKY.buildings).filter((t) => w.canBuild(t))).toEqual([]);
    expect(w.sights.map((i) => i.id)).toEqual(['goblin']);
  });
  it('someone who suits them wants to come along when they first board', () => {
    for (const [first, second] of [['osric', 'gwen'], ['gwen', 'osric'], ['merrick', 'bjorn']]) {
      const w = new SkyWorld({ seed: 2, first });
      w.chooseIsle('goblin');
      expect(w.sail()).toBe(true);
      expect(w.heroes.map((h) => h.id)).toEqual([first, second]);
      expect(w.ship.crew).toEqual([first, second]);
    }
  });
  it('a kitchen brings Amity, and a yard brings Nib', () => {
    const w = world({ step: stepOf('kitchen') });
    w.build('kitchen', 1);
    run(w, 0.2);
    expect(Boolean(w.hero('amity'))).toBe(true);
    w.step = stepOf('yard');
    w.build('warriors', 2);
    run(w, 0.2);
    expect(Boolean(w.hero('nib'))).toBe(true);
  });
  it('allows one of each building, and has room for all of them once isles are won', () => {
    const w = world({ step: STEPS.length });
    expect(w.build('market', 1)).toBe(true);
    expect(w.canBuild('market')).toBe(false);
    const isles = SKY.home.towSlots.length * SKY.home.isle.plots.length;
    expect(SKY.home.plots.length + isles >= Object.keys(SKY.buildings).length).toBe(true);
  });
  it('gives every step a goal, a reason and somewhere to go', () => {
    for (const s of STEPS) expect(['sail', 'build', 'shops', 'heroes', 'chart', 'orders', 'hall'].includes(s.to) && Boolean(s.goal && s.why), s.id).toBe(true);
  });
});

describe('Sky Isles: the day', () => {
  it('is so many trips, then an evening, then the morning', () => {
    const w = world({ step: stepOf('evening') });
    Object.assign(w, { tripsLeft: 0, tripsToday: w.tripsMost });
    run(w, 1);
    expect(w.phase).toBe('evening');
    expect(w.sail()).toBe(false);
    const { day } = w;
    expect(w.nextDay()).toBeTruthy();
    expect(w.day).toBe(day + 1);
    expect(w.phase).toBe('day');
    expect(w.tripsLeft).toBeGreaterThan(0);
  });
  it('can be called early, but not before the first trip', () => {
    const w = new SkyWorld({ seed: 1, first: 'gwen' });
    expect(Boolean(w.callItADay())).toBe(false);
    w.step = stepOf('smithy');
    expect(Boolean(w.callItADay())).toBe(true);
    expect(w.phase).toBe('evening');
  });
  it('has games of an evening, each played once, paying what they say', () => {
    const w = world({ step: STEPS.length, heroes: HERO_IDS.filter((id) => id !== 'osric') });
    w.callItADay();
    expect(w.evening.games.length).toBeGreaterThan(0);
    const [g] = w.evening.games;
    expect(GAMES[g.id]).toBeTruthy();
    expect(played(w, g.id, 1)).toBeTruthy();
    expect(w.best[g.id]).toBe(1);
    expect(Boolean(played(w, g.id, 1))).toBe(false);
  });
});

describe('Sky Isles: expeditions', () => {
  it('lays out islets, all joined to the landing, with a lord on the last', () => {
    for (let seed = 1; seed < 12; seed++) for (const id of ['frost', 'library', 'wreck', 'crown']) {
      const w = world({ step: STEPS.length, seed });
      expect(w.chooseIsle(id), id).toBe(true);
      w.sail();
      run(w, 60, () => w.scene === 'isle');
      const e = w.exp, seen = new Set([0]), queue = [0];
      while (queue.length) for (const n of joined(e, queue.shift())) if (!seen.has(n)) seen.add(n), queue.push(n);
      expect(seen.size).toBe(e.nodes.length);
      expect(e.nodes.filter((n) => n.kind === 'lord')).toHaveLength(1);
      for (const a of e.nodes) for (const b of e.nodes) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z) > a.r + b.r).toBe(true);
    }
  });
  it('goes only where it can see, over bridges, and finds what is there', () => {
    const w = landed();
    const far = w.exp.nodes.find((n) => !n.seen);
    if (far) expect(w.goTo(far.i)).toBe(false);
    const [next] = choices(w.exp);
    expect(w.goTo(next.i)).toBe(true);
    run(w, 90, () => next.done);
    expect(next.done).toBe(true);
  });
  it('is won when its lord falls; the isle comes home with room to build, and frees whoever was kept there', () => {
    const w = landed();
    const plots = w.plots().length;
    w.setAuto(true);
    run(w, 900, () => w.exp?.won);
    expect(w.exp.won).toBe(true);
    let tale = null;
    w.events.on('homecoming', (t) => (tale = t));
    w.recall();
    run(w, 120, () => w.ship.state === 'berth');
    expect(w.isle('goblin').state).toBe('home');
    expect(w.plots()).toHaveLength(plots + 2);
    expect(Boolean(w.hero('pip'))).toBe(true);
    expect(tale.won).toBe(true);
    expect(w.heroes.every((h) => h.alive && h.at === 'home')).toBe(true);
    expect(w.heroes.some((h) => h.purse > 0)).toBe(true);
    // What's built there is as good as at home.
    if (w.phase === 'evening') w.nextDay();
    expect(w.build('forge', plots)).toBe(true);
  });
  it('can be given up, and the fallen come home too', () => {
    const w = landed();
    w.hurt(w.hero('gwen'), 1e6, null);
    expect(w.hero('gwen').alive).toBe(false);
    expect(w.recall()).toBe(true);
    run(w, 120, () => w.ship.state === 'berth');
    expect(w.hero('gwen').alive).toBe(true);
    expect(w.isle('goblin').state).toBe('wild');
  });
  it('asks nothing that can’t be answered: every choice has one for free', () => {
    for (const c of CHOICES) {
      const w = world({ gold: 0 });
      Object.assign(w.mats, { timber: 0, crystal: 0 });
      expect(optionsFor(w, c.id).some((o) => o.can), c.id).toBe(true);
    }
  });
  it('has the same isle for everyone each day, and another tomorrow', () => {
    const a = world({ seed: 1 }), b = world({ seed: 2 });
    const same = (q) => JSON.stringify([q.def.land, q.def.name, q.seed]);
    expect(same(a.todays())).toBe(same(b.todays()));
    b.time_.now += 864e5;
    expect(same(a.todays()) === same(b.todays())).toBe(false);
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
  it('Rowan holds them still; Amity mends her friends', () => {
    const r = ready('rowan'), f = r.foe('goblin', 2);
    r.w.trick('rowan');
    run(r.w, 0.1);
    expect(f.held).toBeGreaterThan(1);
    const a = ready('amity');
    a.foe('goblin', 3);
    a.h.hp = 40;
    a.w.trick('amity');
    run(a.w, 0.1);
    expect(a.h.hp).toBeGreaterThan(60);
  });
  it('every hero’s trick does something, and none of them crash', () => {
    for (const id of HERO_IDS) {
      const { w, h, foe } = ready(id);
      foe('ogre', 1.2);
      foe('goblin', 2);
      h.hp = h.maxHp * 0.5;
      run(w, 0.5);
      if (h.wait4 <= 0) expect(w.trick(id), id).toBe(true);
      run(w, 4);
      expect(w.time).toBeGreaterThan(4);
    }
  });
});

describe('Sky Isles: growing', () => {
  it('learns skills in order along a path, a point a level, and can think again', () => {
    const w = world(), o = w.hero('osric');
    expect(w.learnSkill('osric', 1)).toBe(false);
    w.learn(o, 1e4);
    const hp = maxHp(w, o), points = pointsLeft(o);
    expect(w.learnSkill('osric', 1)).toBe(true); // Second helpings: +20% health
    run(w, 0.1);
    expect(maxHp(w, o)).toBeGreaterThan(hp);
    expect(pointsLeft(o)).toBe(points - SKY.skillCost[0]);
    expect(w.learnSkill('osric', 1)).toBe(true);
    expect(w.learnSkill('osric', 1)).toBe(true);
    expect(canLearn(o, 1)).toBe(false);
    expect(w.unlearn('osric')).toBeTruthy();
    expect(o.skills).toEqual([0, 0, 0]);
    expect(pointsLeft(o)).toBe(points);
  });
  it('nobody can ever learn it all', () => {
    const all = 3 * SKY.skillCost.reduce((a, b) => a + b, 0);
    expect(all).toBeGreaterThan(SKY.growth.points - 1 + SKY.growth.books);
  });
  it('carries one keepsake at a time', () => {
    const w = world();
    w.keepsakes = ['pie', 'tin'];
    w.carry('osric', 'pie');
    w.carry('osric', 'tin');
    expect(w.hero('osric').keepsake).toBe('tin');
    expect(w.keepsakes).toEqual(['pie']);
  });
  it('friends have three scenes, one at a time, and hit harder for it', () => {
    const w = world({ heroes: ['amity'] });
    expect(sceneReady(w)).toBe(null);
    const key = ['amity', 'osric'].join('+');
    w.bonds[key] = 1e4;
    for (let i = 0; i < 3; i++) {
      const s = sceneReady(w);
      expect(s.step).toBe(i);
      seeScene(w, s);
    }
    expect(sceneReady(w)).toBe(null);
    expect(bondLevel(w, 'osric', 'amity')).toBe(3);
  });
  it('pays for a deed once', () => {
    const w = world({ heroes: ['gwen', 'pip'] });
    const [d] = toClaim(w), { gold } = w;
    expect(DEEDS.includes(d)).toBe(true);
    expect(claim(w, d.id)).toBeTruthy();
    expect(claim(w, d.id) || false).toBe(false);
    expect(w.gold + w.mats.timber + w.mats.crystal > gold).toBe(true);
    expect(toClaim(w).includes(d)).toBe(false);
  });
});

describe('Sky Isles: the shops', () => {
  it('are built up part by part, each dearer than the last, and only so far', () => {
    const { w, b } = shop();
    expect(SHOPS).toEqual(['forge', 'kitchen', 'curio', 'apothecary']);
    for (const part of SKY.shops.parts) for (const type of SHOPS) expect(PARTS[part][type], `${type} ${part}`).toBeTruthy();
    const start = w.gold;
    w.gold = 1e6;
    let last = 0;
    while (b.shop.parts.works < 3) {
      const { gold } = w;
      expect(improve(w, b.id, 'works')).toBeTruthy();
      expect(gold - w.gold).toBeGreaterThan(last);
      last = gold - w.gold;
    }
    expect(improve(w, b.id, 'works') || false).toBe(false);
    expect(specialise(w, b.id, SKY.shops.specs.forge[0].id)).toBeTruthy();
    expect(start).toBeGreaterThan(0);
  });
  it('sells to travellers, fills its till, and no further', () => {
    const { w, b } = shop('kitchen');
    b.shop.stock = 4;
    tradeFor(w, 24 * 3600);
    const full = inTills(w);
    expect(full).toBeGreaterThan(0);
    tradeFor(w, 7 * 24 * 3600);
    b.shop.stock = 0;
    const { gold } = w;
    collectAll(w);
    expect(w.gold).toBeGreaterThan(gold);
    expect(inTills(w)).toBe(0);
  });
  it('heroes save their wages for gear, and you can chip in', () => {
    const { w } = shop();
    const o = w.hero('osric'), it_ = wants(w, o);
    expect(it_.cost).toBeGreaterThan(0);
    o.purse = 0;
    expect(chipIn(w, 'osric')).toBeTruthy();
    run(w, 40, () => o.gear.weapon + o.gear.armour > 0);
    expect(o.gear.weapon + o.gear.armour).toBeGreaterThan(0);
  });
  it('someone can mind the counter; fills orders from what’s in stock', () => {
    const { w, b } = shop();
    expect(mind(w, b.id, 'osric')).toBeTruthy();
    expect(b.shop.keeper).toBe('osric');
    w.orders = [];
    takeOrders(w);
    expect(w.orders.length).toBeGreaterThan(0);
    const o = w.orders.find((q) => q.shop === 'forge') ?? w.orders[0], { gold } = w;
    Object.assign(o, { shop: 'forge', grade: 1 });
    b.shop.stock = 0;
    expect(canFill(w, o) || false).toBe(false);
    b.shop.stock = o.n;
    expect(fillOrder(w, o.id)).toBeTruthy();
    expect(w.gold).toBeGreaterThan(gold);
  });
  it('the better known you are, the further up the list', () => {
    const w = world(), was = renown(w);
    for (const i of w.isles.slice(0, 5)) i.state = 'home';
    w.fame += 200;
    expect(renown(w)).toBeGreaterThan(was);
    expect(tier(w).i).toBeGreaterThan(0);
  });
});

describe('Sky Isles: company', () => {
  it('a fair drifts by now and then: nobody to fight, and a prize at the end', () => {
    const w = world({ step: STEPS.length, heroes: ['gwen'] });
    w.events.on('choice', ({ node }) => w.choose(node.i, optionsFor(w, node.choice).find((o) => o.can && !o.then.some((t) => t.fight))?.i ?? 0));
    w.drifts = SKY.fair.first;
    expect(w.drift().def.fair).toBe(true);
    w.ship.crew = ['osric', 'gwen'];
    expect(w.chooseIsle('drift')).toBe(true);
    w.sail();
    run(w, 90, () => w.ship.state === 'landed');
    expect(w.foes).toHaveLength(0);
    w.setAuto(true);
    run(w, 400, () => w.exp?.won);
    expect(w.exp.won).toBe(true);
    w.recall();
    run(w, 120, () => w.ship.state === 'berth');
    expect(w.stats.fairs).toBe(1);
  });
  it('a full Shipyard has a second crew, of whoever’s idle at home', () => {
    const w = world({ step: STEPS.length, heroes: ['gwen', 'pip'] });
    w.hall.level = 3;
    expect(w.secondCrew()).toBe(null);
    w.build('shipyard', 1);
    w.building('shipyard')[0].level = 3;
    const { gold } = w, trip = w.secondCrew();
    expect(trip.crew).toHaveLength(3);
    expect(w.gold).toBeGreaterThan(gold);
  });
  it('Mr Grimble sets up against somebody famous, and pays when he’s outsold', () => {
    const { w } = shop('kitchen');
    w.fame = 1e3;
    rivalCalls(w);
    expect(w.rival.need).toBeGreaterThan(0);
    w.stats.sold += w.rival.need;
    const { gold } = w;
    rivalDone(w);
    expect(w.gold).toBeGreaterThan(gold);
    expect(w.rival).toBe(null);
    rivalCalls(w); // (not again the same day)
    expect(w.rival).toBe(null);
  });
  it('the Sky King asks a legend one thing, once, and is grateful for good', () => {
    const { w, b } = shop('kitchen');
    w.fame = 1e3;
    w.orders = [];
    takeOrders(w);
    const o = w.orders.find((q) => q.royal), hp = maxHp(w, w.hero('osric'));
    Object.assign(b.shop.parts, { works: 3, store: 3 });
    b.shop.stock = o.n;
    expect(fillOrder(w, o.id)).toBe(true);
    expect(maxHp(w, w.hero('osric'))).toBeGreaterThan(hp);
    w.orders = [];
    takeOrders(w);
    expect(w.orders.some((q) => q.royal)).toBe(false);
  });
});

describe('Sky Isles: the long table', () => {
  it('takes gold for ever once there’s a Citadel, each bench dearer, and does everyone good', () => {
    const w = world({ step: STEPS.length, gold: 1e5 });
    expect(w.benchCost()).toBe(null);
    w.hall.level = 3;
    const first = w.benchCost().gold, hp = maxHp(w, w.hero('osric'));
    for (let i = 0; i < 5; i++) expect(w.addBench()).toBe(true);
    expect(w.benchCost().gold).toBeGreaterThan(first);
    expect(maxHp(w, w.hero('osric'))).toBeGreaterThan(hp);
  });
});

describe('Sky Isles: raids', () => {
  const spotted = (heroes = ['gwen', 'bjorn', 'amity']) => {
    const w = world({ step: stepOf('yard'), heroes });
    for (const h of w.heroes) w.learn(h, 300);
    w.nextRaid = w.day;
    lookOut(w);
    expect(w.raid).toBeTruthy();
    return w;
  };
  it('are seen coming, days off, and wait for you to be ready', () => {
    const w = spotted();
    expect(w.raid.due).toBeGreaterThan(w.day);
    const early = bounty(w);
    w.raid.due = w.day;
    expect(early).toBeGreaterThan(bounty(w));
    run(w, 60);
    expect(w.phase).toBe('day');
  });
  it('let you place everyone, and set traps, then come over the edge', () => {
    const w = spotted(), won = count(w.events, 'raidWon');
    w.build('forge', 1);
    expect(w.prepareRaid()).toBeTruthy();
    // (Everyone has a place on open ground to begin with.)
    for (const h of w.heroes) for (const b of w.buildings) expect(Math.hypot(h.post[0] - b.x, h.post[1] - b.z)).toBeGreaterThan(1.2);
    expect(post(w, 'osric', 2, 3)).toBe(true);
    const [kind] = Object.entries(SKY.raids.traps.list).find(([, t]) => w.level(t.from));
    expect(setTrap(w, kind, 3, 3)).toBe(true);
    expect(w.beginRaid()).toBe(true);
    expect(raidersLeft(w)).toBeGreaterThan(2);
    run(w, 240, () => w.phase !== 'raid');
    expect(won()).toBe(1);
    expect(w.stats.raids).toBe(1);
    expect(w.raid).toBe(null);
  });
  it('cost some gold when lost, and nothing else', () => {
    const w = spotted();
    w.prepareRaid();
    w.beginRaid();
    const { gold } = w;
    run(w, 1);
    w.hurt(w.hall, 1e6, null);
    run(w, 1);
    expect(['day', 'evening'].includes(w.phase)).toBe(true); // (it takes one of the day's trips)
    expect(gold).toBeGreaterThan(w.gold);
    expect(gold - w.gold <= SKY.raids.lose.most).toBe(true);
    expect(w.hall.hp).toBe(w.hall.maxHp);
    expect(w.buildings.every((b) => b.alive)).toBe(true);
  });
  it('captains have a plan each time, and something to say when it’s over', () => {
    for (const [k, c] of Object.entries(CAPTAINS)) {
      expect(c.plans.length, k).toBeGreaterThan(1);
      for (const p of c.plans) expect(Boolean(p.title && p.text && p.come && p.lose), k).toBe(true);
      expect(Boolean(c.after && c.gift), k).toBe(true);
    }
  });
});

describe('Sky Isles: while you’re away', () => {
  const minutes = (n) => n * 60000;
  it('errands take real time, and bring home gold, learning and a tale', () => {
    const w = world({ step: stepOf('errand'), heroes: ['gwen'] });
    expect(sendOnErrand(w, 'gwen', 'map')).toBe(true);
    expect(w.ship.crew.includes('gwen')).toBe(false);
    run(w, 0.1); // (it's a goal of the story too, and that pays)
    const { gold } = w, { xp } = w.hero('gwen');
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
    // (Some of it's their wages.)
    expect(Math.round(w.gold - gold + w.hero('gwen').purse)).toBe(gives.gold);
    expect(w.hero('gwen').xp).toBeGreaterThan(xp);
    expect(w.hero('gwen').at).toBe('home');
  });
  it('only so many can be out at once', () => {
    const w = world({ step: stepOf('keep'), heroes: ['gwen', 'pip', 'amity'] });
    expect(['osric', 'gwen', 'pip'].map((id) => sendOnErrand(w, id, 'fish'))).toEqual([true, true, false]);
    expect(errandsOut(w)).toHaveLength(2);
  });
  it('shops carry on selling, till the tills are full; a few minutes bring nothing', () => {
    const gone = (n) => { const { w } = shop('kitchen'), since = w.clock(); w.time_.now += minutes(n); return comeBack(w, since); };
    expect(gone(2)).toBe(null);
    const day = gone(1440), week = gone(7 * 1440);
    expect(day.gold).toBeGreaterThan(0);
    expect(week.gold >= day.gold).toBe(true);
    expect(SKY.shops.till[3] * 4 > week.gold).toBe(true);
  });
  it('saves and comes back the same', () => {
    const w = world({ step: STEPS.length, gold: 5000, heroes: ['gwen', 'pip'] });
    w.build('kitchen', 2);
    improve(w, w.building('kitchen')[0].id, 'counter');
    w.learn(w.hero('gwen'), 500);
    w.learnSkill('gwen', 1);
    w.keepsakes = ['tin', 'pie'];
    w.carry('pip', 'pie');
    Object.assign(w.isle('goblin'), { state: 'home', slot: SKY.home.towSlots[0] });
    [w.isle('goblin').x, w.isle('goblin').z] = SKY.home.towSlots[0];
    w.build('forge', 8);
    sendOnErrand(w, 'pip', 'barge');
    run(w, 0.2);
    expect(canSave(w)).toBe(true);
    const save = JSON.parse(JSON.stringify(toSave(w)));
    const v = new SkyWorld({ seed: 9, clock: w.clock, first: 'osric' });
    expect(fromSave(v, save)).toBe(true);
    const again = JSON.parse(JSON.stringify(toSave(v)));
    expect(again.nextId >= save.nextId).toBe(true); // (numbers for things only go up)
    expect({ ...again, nextId: 0 }).toEqual({ ...save, nextId: 0 });
    expect(v.hero('pip').at).toBe('errand');
    expect(v.hero('gwen').maxHp).toBe(w.hero('gwen').maxHp);
    run(v, 5);
  });
  it('an evening is kept too', () => {
    const w = world({ step: STEPS.length, heroes: ['gwen', 'pip', 'bjorn'] });
    w.callItADay();
    run(w, 3);
    const v = new SkyWorld({ seed: 9, clock: w.clock, first: 'osric' });
    expect(fromSave(v, JSON.parse(JSON.stringify(toSave(w))))).toBe(true);
    expect(v.phase).toBe('evening');
    run(v, 3);
    expect(v.nextDay()).toBeTruthy();
  });
  it('knows a game from before the shops, and brings everyone along', () => {
    const v = new SkyWorld({ seed: 9, first: 'osric' });
    const old = { v: 1, saved: 1.7e12, step: 9, day: 6, phaseTimer: 30, gold: 432, won: false, stats: { nights: 4, slain: 60, errands: 2, trips: 5 }, order: [...SKY.kinds], drifts: 0, keepsakes: ['tin'], dest: null, crew: ['osric', 'gwen'], met: [], hall: [2, 1500], buildings: [['inn', 1, 420], ['market', 2, 300]], isles: ['goblin'], heroes: ['osric', 'gwen', 'pip'].map((id) => ({ id, level: 3, xp: 200, hp: 90, talent: 0, keepsake: null, errand: null })) };
    expect(fromSave(v, old)).toBe(true);
    expect(v.gold).toBe(432);
    expect(v.heroes.map((h) => h.id)).toEqual(['osric', 'gwen', 'pip']);
    expect(v.isle('goblin').state).toBe('home');
    run(v, 5);
  });
});

/** Out to a quiet isle and back; `on` once they've landed. */
function quiet(w, way, on = () => {}) {
  for (const id of WAY_IDS) if (id !== way) w.ways[id] ??= 1;
  expect(waysideToday(w)?.way).toBe(way);
  expect(w.chooseIsle('way')).toBe(true);
  expect(w.sail()).toBe(true);
  run(w, 90, () => w.ship.state === 'landed');
  expect(w.exp.quiet).toBe(true);
  on(w);
  run(w, 150, () => w.exp.won);
  expect(w.exp.won).toBe(true);
  w.recall();
  run(w, 120, () => w.ship.state === 'berth');
}

describe('Sky Isles: quiet isles', () => {
  it('each has three things to gather, somewhere to stand, and somebody who lives there', () => {
    for (const id of WAY_IDS) {
      const d = SKY.wayside.list[id];
      expect(d.has.every((k) => SKY.wayside.finds[k]), id).toBe(true);
      expect(WAYS[id].spots.length, id).toBe(d.has.length);
      for (const [x, z] of WAYS[id].spots) expect(Math.hypot(x, z) < SKY.wayside.room, id).toBe(true);
      expect(d.pet ? Boolean(SKY.pets[d.pet]?.wild) : Boolean(VISITORS[d.who]?.meet && SKY.visitors[d.who]), id).toBe(true);
    }
    // Every wild creature lives somewhere, and only there.
    expect(Object.keys(SKY.pets).filter((p) => SKY.pets[p].wild).sort()).toEqual(WAY_IDS.map((id) => SKY.wayside.list[id].pet).filter(Boolean).sort());
  });
  it('every one can be called at: all gathered, nobody fought, and the day moves on to another', () => {
    const w = world({ step: STEPS.length, heroes: ['gwen', 'pip'] });
    for (const id of WAY_IDS) {
      const before = w.stats.trips;
      w.tripsLeft = 3;
      quiet(w, id);
      expect(w.stats.slain).toBe(0);
      expect(w.stats.trips).toBe(before + 1);
      expect(stranger(w, id), id).toBe(false);
      expect(waysideToday(w)).toBe(null); // (one a day)
      w.wayDay = 0;
      for (const k of WAY_IDS) if (w.ways[k] === 1 && k !== id && stranger(w, k)) delete w.ways[k];
    }
    expect(w.regulars).toHaveLength(5);
    expect(callers(w).includes('lad')).toBe(true);
    expect(w.eggs).toBe(0);
  });
  it('goes round in the order it is told, and brings home what was there', () => {
    const w = world({ step: STEPS.length, heroes: ['gwen'] }), had = { ...w.mats }, order = [];
    w.events.on('gathered', ({ spot }) => order.push(spot.i));
    quiet(w, 'orchard', () => expect(w.gather(2)).toBe(true));
    expect(order[0]).toBe(2);
    expect(order).toHaveLength(3);
    expect(w.mats.timber).toBe(had.timber + 2 * SKY.wayside.finds.timber.timber);
    expect(w.pets).toEqual(['squirrel']);
    expect(w.heroes.some((h) => h.pet === 'squirrel')).toBe(true);
    expect(w.ship.dest).toBe(null);
    expect(w.isles.every((i) => i.state === 'wild')).toBe(true); // (it isn't towed home)
  });
  it('can be left early; wild creatures never come out of eggs', () => {
    const w = world({ step: STEPS.length, heroes: ['gwen'] });
    w.chooseIsle('way');
    w.sail();
    run(w, 90, () => w.ship.state === 'landed');
    w.recall();
    run(w, 120, () => w.ship.state === 'berth');
    expect(w.pets).toEqual([]);
    expect(Object.keys(w.ways)).toEqual([]);
    expect(w.petsLeft().some((p) => SKY.pets[p].wild)).toBe(false);
  });
  it('is remembered by a save', () => {
    const w = world({ step: STEPS.length, heroes: ['gwen'] });
    quiet(w, 'outpost');
    const v = new SkyWorld({ seed: 9, clock: w.clock, first: 'osric' });
    expect(fromSave(v, JSON.parse(JSON.stringify(toSave(w))))).toBe(true);
    expect(v.regulars).toEqual(['guard']);
    expect(v.ways.outpost).toBe(1);
    expect(waysideToday(v)).toBe(null);
  });
});

describe('Sky Isles: the seven later buildings', () => {
  const town = (...types) => {
    const w = world({ step: STEPS.length, heroes: ['gwen'] });
    w.hall.level = 3;
    types.forEach((t, i) => expect(w.build(t, i + 1), t).toBe(true));
    return w;
  };
  const morning = (w) => { let news; w.events.on('morning', (n) => (news = n)); w.nextRaid = Infinity; w.tripsToday = w.tripsMost; w.callItADay(); w.nextDay(); return news; };
  it('bring timber, rent and tonic in the morning', () => {
    const w = town('carpenter', 'mill', 'herbalist'), plain = world({ step: STEPS.length, heroes: ['gwen'] });
    plain.hall.level = 3;
    const news = morning(w);
    expect(news.timber).toBe(SKY.buildings.carpenter.grow.timber[0]);
    expect(news.rent - morning(plain).rent).toBe(SKY.buildings.mill.grow.rent[0]);
    expect(w.potions.mend).toBe(1);
    for (let i = 0; i < 9; i++) morning(w);
    expect(w.potions.mend).toBe(w.potionsMost); // (and no more than can be carried)
  });
  it('make meals last, tills deeper, prices better and errands shorter', () => {
    const w = town('kitchen'), b = w.building('kitchen')[0], till = tillMost(w, b), price = priceOf(w, b), minutes = errandTime(w, 'map');
    w.cook('stew');
    const trips = w.meal.trips;
    for (const [i, t] of ['bakery', 'potter', 'clock'].entries()) expect(w.build(t, i + 2)).toBe(true);
    w.cook('stew');
    expect(w.meal.trips).toBe(trips + 1);
    expect(tillMost(w, b)).toBeGreaterThan(till);
    expect(priceOf(w, b)).toBeGreaterThan(price);
    expect(errandTime(w, 'map')).toBe(Math.round(minutes * 0.9));
    sendOnErrand(w, 'gwen', 'map');
    expect((w.hero('gwen').errand.ends - w.clock()) / 60000).toBe(errandTime(w, 'map'));
  });
  it('the nets catch something now and then', () => {
    const w = town('fishery');
    let caught = 0;
    for (let i = 0; i < 60; i++) { const n = morning(w); if (n.net || n.netted) caught++; }
    expect(caught > 1 && caught < 30).toBe(true);
  });
  it('a watchtower shoots, stays where it is, and can be brought down', () => {
    const { w, h, foe } = field('gwen'), t = foe('tower', 3);
    let shots = 0;
    w.events.on('hurt', () => shots++);
    run(w, 6);
    expect([t.x, t.z]).toEqual([3, 3]);
    expect(h.hp < h.maxHp).toBe(true);
    run(w, 90, () => !t.alive || !h.alive);
    expect(t.alive && h.alive).toBe(false);
  });
});

describe('Sky Isles: goals', () => {
  it('every step of the story is in one chapter, in order, and every goal teaches something, pays, and can be pointed at', () => {
    expect(CHAPTERS.flatMap((c) => c.steps)).toEqual(STEPS.map((s) => s.id));
    expect(SKY.goals).toHaveLength(CHAPTERS.length);
    const tasks = Object.values(TASKS).flat();
    expect(new Set([...tasks, ...STEPS].map((t) => t.id)).size).toBe(tasks.length + STEPS.length);
    for (const t of tasks) expect(Boolean(t.name && t.how.length > 40 && t.how.length < 190) && (!t.from || stepOf(t.from) >= 0), t.id).toBe(true);
    for (const { id } of [...tasks, ...STEPS]) expect(SHOWN[id]?.length > 0, id).toBe(true);
    SKY.goals.forEach((g, i) => expect(g.step.gold > g.task.gold && g.chest.gold > g.step.gold && (!i || g.step.gold > SKY.goals[i - 1].step.gold)).toBe(true));
  });
  it('a step pays, says what is new, and how each thing works can be looked up from then on', () => {
    const w = world({ step: stepOf('smithy'), gold: 100 }), told = [];
    w.events.on('step', (e) => told.push(e));
    w.build('forge', 1);
    run(w, 0.2);
    expect(told.map((e) => e.done.id)).toEqual(['smithy']);
    expect(w.gold).toBe(100 - SKY.buildings.forge.cost + SKY.goals[1].step.gold);
    expect(newAt(told[0].step).how.map((h) => h.id)).toEqual(['shops']);
    expect(newAt(told[0].step).buildings).toEqual(['kitchen']);
    expect(known(w).some((h) => h.id === 'shops')).toBe(true);
    expect(known(w).some((h) => h.id === 'orders')).toBe(false);
    // All of it's told by the end, and never too much at once.
    expect(known(world({ step: STEPS.length }))).toHaveLength(HOW.length);
    for (let i = 1; i <= STEPS.length; i++) expect(newAt(i).how.length <= 4, String(i)).toBe(true);
  });
  it('a task is announced once when it’s done, and pays once', () => {
    const w = world({ step: stepOf('part') }), told = count(w.events, 'task');
    run(w, 1);
    expect(told()).toBe(0);
    expect(w.claimTask('skill')).toBe(null);
    w.learn(w.heroes[0], 200);
    w.learnSkill('osric', 0);
    run(w, 2);
    expect(told()).toBe(1);
    expect(waiting(w)).toBe(1);
    const { gold } = w;
    expect(Boolean(w.claimTask('skill'))).toBe(true);
    expect(w.gold - gold).toBe(SKY.goals[1].task.gold);
    expect(w.claimTask('skill')).toBe(null);
    expect(waiting(w)).toBe(0);
    // Nothing from a chapter that hasn't come yet.
    w.stats.minded = 1;
    expect(w.claimTask('mind')).toBe(null);
  });
  it('a chapter’s chest opens when everything in it is done, even later on, and what’s for good stays', () => {
    const w = world({ step: stepOf('errand'), heroes: ['gwen'] });
    expect(chapter(w)).toBe(2);
    expect(unfinished(w).map((c) => c.id)).toEqual(['c1', 'c2']);
    expect(w.claimChest('c2')).toBe(null);
    Object.assign(w.stats, { games: 1, skills: 1, till: 5, gear: 1, cooked: 1 });
    const recipes = w.recipes.length, { gold } = w;
    expect(perk(w, 'meals')).toBe(0);
    expect(w.claimChest('c2').found).toHaveLength(1);
    expect(w.gold - gold).toBe(SKY.goals[1].chest.gold + TASKS.c2.length * SKY.goals[1].task.gold);
    expect(w.recipes).toHaveLength(recipes + 1);
    expect(perk(w, 'meals')).toBe(1);
    expect(w.claimChest('c2')).toBe(null);
    expect(progress(w, 1).opened).toBe(true);
    const again = new SkyWorld({ seed: 9, first: 'osric' });
    fromSave(again, JSON.parse(JSON.stringify(toSave(w))));
    expect(perk(again, 'meals')).toBe(1);
    expect(again.claimChest('c2')).toBe(null);
  });
  it('a save from before there were goals can collect what it’s done, without a fuss', () => {
    const w = world({ step: stepOf('errand'), heroes: ['gwen'] });
    Object.assign(w.stats, { games: 4, till: 90 });
    const s = JSON.parse(JSON.stringify(toSave(w)));
    for (const k of ['noted', 'tasks', 'chests', 'lastHaul']) delete s[k];
    const again = new SkyWorld({ seed: 9, first: 'osric' }), told = count(again.events, 'task');
    fromSave(again, s);
    run(again, 2);
    expect(told()).toBe(0);
    expect(waiting(again)).toBe(2);
  });
  it('playing counts: leading, marking, tricks', () => {
    const w = landed('goblin');
    expect(w.stats.led).toBe(0);
    w.goTo(choices(w.exp).find((n) => n.i !== w.exp.goal).i);
    expect(w.stats.led).toBe(1);
    const f = w.foes[0];
    w.mark(f.id);
    expect(w.stats.marks).toBe(1);
    expect(chapterOf(STEPS.length + 5)).toBe(CHAPTERS.length - 1);
  });
});

describe('Sky Isles: testing from any chapter', () => {
  it('starts each with what the story has asked for, and goes on from there', () => {
    for (let i = 1; i < CHAPTERS.length; i++) {
      const a = startAt(i), w = new SkyWorld({ seed: 4, first: 'osric' }), told = count(w.events, 'step');
      expect(fromSave(w, JSON.parse(JSON.stringify(toSave(a)))), CHAPTERS[i].id).toBe(true);
      run(w, 3);
      expect(w.goal.id, CHAPTERS[i].id).toBe(CHAPTERS[i].steps[0]);
      expect(told()).toBe(0);
      expect(w.day).toBe(SKY.testing.starts[i].day);
      expect(w.heroes.length >= i + 1, CHAPTERS[i].id).toBe(true);
      w.ship.crew = w.heroes.slice(0, w.partySize).map((h) => h.id);
      w.chooseIsle(w.sights[0].id);
      expect(w.sail(), CHAPTERS[i].id).toBe(true);
    }
  });
});

describe('Sky Isles: the ship’s hold', () => {
  it('keeps what’s won on an isle till the ship’s home, then it’s yours', () => {
    const w = landed('goblin'), { gold } = w, timber = w.mats.timber;
    w.earn(50, w.hall);
    w.haul({ timber: 4 }, w.hall);
    const k = w.findKeepsake();
    expect([w.gold, w.mats.timber]).toEqual([gold, timber]);
    expect(w.hold.gold >= 50 && w.hold.timber >= 4).toBe(true);
    expect(w.hold.things.some((t) => t.kind === 'keepsake' && t.k === k)).toBe(true);
    expect(w.lookInHold()).toBe(w.hold);
    const { gold: aboard, timber: logs } = w.hold;
    let unloaded = null;
    w.events.on('unloaded', (e) => (unloaded = e.haul));
    w.recall();
    run(w, 90, () => w.ship.state === 'berth');
    expect(unloaded.gold >= aboard).toBe(true);
    expect(w.mats.timber >= timber + logs).toBe(true);
    expect(w.gold > gold).toBe(true); // (less wages)
    expect(w.hold).toEqual({ gold: 0, timber: 0, crystal: 0, things: [] });
    expect(w.lastHaul.name).toBe('Goblin Isle');
    expect(w.lookInHold()).toBe(w.lastHaul);
    const again = new SkyWorld({ seed: 9, first: 'osric' });
    fromSave(again, JSON.parse(JSON.stringify(toSave(w))));
    expect(again.lastHaul.things).toEqual(w.lastHaul.things);
  });
});

describe('Sky Isles: getting about town', () => {
  /** Every plot built on, every isle but one moored, everything as big as it gets. */
  const full = () => { const { world: w } = tourWorld('summer', 5); for (const b of w.buildings) b.type === 'hall' || (b.shop ? (b.shop.parts.works = 3) : (b.level = 3)); w.hall.level = 3; return w; };
  const inWall = (w, u) => w.buildings.find((b) => { const f = frontage(b, u.x - b.x); return f && u.z - b.z < f[0] && u.z - b.z > f[1]; });
  it('every building has a footprint, keeps to its island and clear of its neighbours', () => {
    for (const type of Object.keys(SKY.buildings)) for (const n of ['', '-2', '-3']) expect(Boolean(FEET[type + n]), type + n).toBe(true);
    const w = full(), { r, isle } = SKY.home;
    const corners = (b) => { const q = FEET[b.type === 'hall' ? 'hall-3' : `${b.type}-3`]; return q.flatMap(([x, f, k]) => [[b.x + x, b.z + f], [b.x + x, b.z + k]]); };
    for (const b of w.buildings) {
      const [cx, cz, cr] = b.isle ? [w.isle(b.isle).x, w.isle(b.isle).z, isle.r] : [0, 0, r];
      for (const [x, z] of corners(b)) expect(Math.hypot(x - cx, z - cz) < cr * 0.98, `${b.type} at plot ${b.plot}`).toBe(true);
      for (const [x, z] of corners(b)) expect(w.buildings.find((o) => o !== b && inWall({ buildings: [o] }, { x, z }))?.type, b.type).toBe(undefined);
    }
  });
  it('there is a way to every door, over the bridges too, and it goes through nothing', () => {
    const w = full();
    for (const b of w.buildings) {
      const door = doorstep(b), path = findPath(w, SKY.home.pier, door);
      expect(Math.hypot(path.at(-1)[0] - door[0], path.at(-1)[1] - door[1]) < 0.7, b.type).toBe(true);
      let [x, z] = openSpot(w, ...SKY.home.pier);
      for (const [a, c] of path) { for (let i = 1; i <= 40; i++) expect(inWall(w, { x: x + ((a - x) * i) / 40, z: z + ((c - z) * i) / 40 })?.type, b.type).toBe(undefined); [x, z] = [a, c]; }
    }
  });
  it('wherever people choose to build, every door can be reached', () => {
    const w = full(), bs = w.buildings.filter((b) => b.type !== 'hall');
    let seed = 1, cut = 0;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 20; k++) {
      for (let i = bs.length - 1; i > 0; i--) {
        const o = bs[Math.floor(rnd() * (i + 1))], { type, level, shop } = bs[i];
        Object.assign(bs[i], { type: o.type, level: o.level, shop: o.shop });
        Object.assign(o, { type, level, shop });
      }
      for (const b of w.buildings) { const d = doorstep(b), [x, z] = openSpot(w, ...d); if (Math.hypot(x - d[0], z - d[1]) > 0.6) cut++; }
    }
    expect(cut).toBe(0);
  });
  it('nobody walks through a building, a tree or anything else, by day, in the evening or in a raid', () => {
    for (const stop of ['summer', 'evening', 'raid']) {
      const { world: w } = tourWorld(stop, 4);
      if (stop === 'raid') prepare(w), w.beginRaid();
      const solid = [...SKY.home.trees.map(([x, z]) => ({ x, z, r: 0.4 })), ...standing(w).map((d) => ({ ...d, r: d.r * (d.size ?? 1) }))];
      let steps = 0, bad = 0;
      run(w, 60, () => {
        for (const u of [...w.heroes, ...w.visitors, ...w.foes]) {
          if (u.at !== 'home' || !u.alive || u.def?.fly || (u.x > 0.4 && u.x < 1.6 && u.z > 7)) continue;
          steps++;
          if (inWall(w, u) || solid.some((d) => Math.hypot(d.x - u.x, d.z - u.z) < d.r)) bad++;
        }
        return false;
      });
      expect(steps > 3000, stop).toBe(true);
      expect(bad / steps < 0.004, `${stop}: ${bad} of ${steps}`).toBe(true); // (a shove in a fight may last a moment)
    }
  });
  it('visitors get to a shop across a bridge and back to their boat', () => {
    const { world: w } = tourWorld('summer', 2), far = w.buildings.find((b) => b.shop && b.isle) ?? w.buildings.find((b) => b.shop);
    run(w, 240, () => w.stats.sold > 0 && w.visitors.length > 3);
    const v = w.visitors.find((q) => q.state !== 'out') ?? w.visitors[0];
    Object.assign(v, { shop: far.id, state: 'in', t: 0 });
    run(w, 60, () => v.state === 'look');
    expect(Math.hypot(v.x - doorstep(far)[0], v.z - doorstep(far)[1]) < 0.9).toBe(true);
    run(w, 60, () => v.gone);
    expect(v.gone).toBe(true);
  });
  it('the map is only made again when the town changes', () => {
    const w = full(), a = townMap(w);
    run(w, 2);
    expect(townMap(w) === a).toBe(true);
    w.buildings.at(-1).shut = true;
    w.sell?.(w.buildings.at(-1).id);
    expect(townMap(w) === a).toBe(false);
  });
});

describe('Sky Isles: pictures', () => {
  const dir = new URL('../public/sky/', import.meta.url);
  const atlas = JSON.parse(readFileSync(new URL('sky.json', dir), 'utf8'));
  it('has every sheet, by day and (but for some) by night', () => {
    for (const p of atlas.pages) for (const t of atlas.dayOnly.includes(p) ? ['day'] : ['day', 'night']) expect(existsSync(new URL(`${p}-${t}.webp`, dir)), `${p}-${t}`).toBe(true);
    expect(atlas.groups).toHaveLength(atlas.pages.length);
  });
  it('has a picture for everything in the rules', () => {
    const need = ['isle-home', 'ship', 'ship-side', 'raft', 'captain', 'chest', 'chest-open', 'cage', 'ice', 'shrine', 'sheep', 'campfire', 'merchant', 'egg', 'bar-room', ...SKY.hall.map((_, i) => `hall-${i + 1}`)];
    for (const type of Object.keys(SKY.buildings)) need.push(type, `${type}-2`, `${type}-3`);
    for (const { id, land } of SKY.isles) need.push(`isle-${land}`, `mark-${id}-1`, `mark-${id}-2`, `mark-${id}-3`, `bit-${land}-0`, `bit-${land}-1`);
    for (const type of SHOPS) for (const part of SKY.shops.parts) need.push(`part-${type}-${part}`);
    for (const type of SHOPS) for (const n of [1, 2, 3]) need.push(`room-${type}-${n}`);
    for (const id of HERO_IDS) for (const p of ['idle', 'walk1', 'walk2', 'hit1', 'hit2']) need.push(`${id}-front-${p}`, `${id}-back-${p}`);
    for (const id of HERO_IDS) need.push(`${id}-front-cheer`, `big-${id}`, `big-${id}-fine`);
    for (const k of Object.keys(SKY.pets)) need.push(`pet-${k}`);
    for (const k of Object.keys(SKY.raids.traps.list)) need.push(`trap-${k}`);
    for (const c of Object.values(CAPTAINS)) if (c.face !== 'corsair') need.push(c.face);
    need.push('guest', 'barge', 'bear-front', 'bear-back', 'hut', 'tower', 'post', BOARD.id, ...DECOR.map((d) => d.id), ...Object.values(BESIDE));
    for (const v of Object.values(VISITORS)) need.push(`${v.looks}-front`, `${v.looks}-back`);
    for (const id of WAY_IDS) need.push(`way-${id}`);
    for (const k of Object.keys(SKY.wayside.finds)) need.push(`node-${k}`);
    const missing = need.filter((id) => !atlas.sprites[id]);
    expect(missing).toEqual([]);
  });
});

describe('the tour', () => {
  it('has a stop for every lord, and a party that can win there', () => {
    expect(STOPS.filter((s) => s.kind === 'lord').map((s) => s.id)).toEqual(SKY.isles.map((i) => i.id));
    for (const s of STOPS.filter((q) => q.kind === 'lord')) {
      for (const seed of [1, 2, 3]) {
        const { world: w } = tourWorld(s.id, seed);
        expect(w.scene, s.id).toBe('isle');
        expect(new Set(w.foes.map((f) => w.exp.nodes[f.node].kind)), s.id).toEqual(new Set(['lord']));
        run(w, 150, () => w.exp.won || w.exp.lost);
        expect(w.exp.won, `${s.id}, ${seed}`).toBe(true);
      }
    }
  });
  it('calls at every quiet isle', () => {
    for (const s of STOPS.filter((q) => q.kind === 'way')) {
      const { world: w } = tourWorld(s.id);
      expect(w.exp?.way, s.id).toBe(s.way);
      run(w, 150, () => w.exp.won);
      expect(w.exp.won, s.id).toBe(true);
    }
  });
  it('has a grown-up town by day and of an evening, and a raid to see off', () => {
    const { world: w } = tourWorld('summer');
    expect(w.phase).toBe('day');
    expect(w.isles.filter((i) => i.state === 'home').length).toBe(SKY.isles.length - 1);
    expect(w.buildings.length).toBeGreaterThan(12);
    expect(tourWorld('evening').world.phase).toBe('evening');
    expect(prepare(tourWorld('raid').world)).toBe(true);
  });
});

describe('turn-based battles (a trial)', () => {
  const hero = (kit, more = {}) => ({ id: kit, name: kit, look: kit, kit, hp: 200, maxHp: 200, power: 40, armour: 0, move: 3, speed: 5, ...more });
  const foe = (more = {}) => ({ id: 'f', type: 'scrap', name: 'Scrap', look: 'scrap', hp: 100, maxHp: 100, power: 20, range: 1, move: 2, speed: 1, ...more });
  const fight = (kit, foes = [foe()], more = {}) => startBattle({ board: 'dock', name: 'x', rng: createRng(1), heroes: [hero(kit, more)], foes });
  const auto = (b) => { let n = 0; while (!b.over && n++ < 4000) think(b); return b; };

  it('has boards all in one piece, with everything on a square of its own, inside the picture', () => {
    for (const [id, f] of Object.entries(BOARDS)) {
      const on = new Set(f.squares.map(String));
      expect(on.size, id).toBe(f.squares.length);
      for (const c of [...f.land, ...f.heroes, ...f.foes, ...f.vents, ...f.things, f.core, f.door.by, f.out.by]) expect(on.has(String(c)), `${id} ${c}`).toBe(true);
      for (const list of [f.land, f.heroes, f.foes]) expect(new Set([...list, ...f.things].map(String)).size, id).toBe(list.length + f.things.length);
      for (const c of f.squares) for (const v of middleOf(f, c)) expect(v > 0 && v < 1024, `${id} ${c}`).toBe(true);
      // Everywhere can be walked to, even with something on every spot for things.
      const free = new Set([...on].filter((k) => !f.things.some((t) => String(t) === k))), seen = new Set([String(f.heroes[0])]), queue = [f.heroes[0]];
      while (queue.length) { const [i, j] = queue.pop(); for (const c of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) if (free.has(String(c)) && !seen.has(String(c))) seen.add(String(c)), queue.push(c); }
      expect(seen.size, id).toBe(free.size);
    }
  });
  it('lays areas out one beyond another, each up the sky from the last, with a bridge between', () => {
    const land = layAreas(['dock', 'foundry', 'dock', 'foundry', 'dock']);
    for (let n = 1; n < land.length; n++) {
      const [x0, y0] = inWorld(land[n - 1], BOARDS[land[n - 1].id].out.at), [x1, y1] = inWorld(land[n], BOARDS[land[n].id].door.at);
      expect(y0).toBeGreaterThan(y1);
      expect(240).toBeGreaterThan(Math.hypot(x1 - x0, y1 - y0));
    }
  });
  it('goes quickest first, and a turn has only so many actions', () => {
    const b = fight('archer');
    expect(active(b).side).toBe('hero');
    expect(active(b).ap).toBe(SKY.battle.ap);
    const to = walks(b, active(b)).find((w) => w.ap === 1);
    expect(walk(b, to.cell)).toBe(true);
    expect(active(b).cell).toEqual(to.cell);
    expect(active(b).ap).toBe(SKY.battle.ap - 1);
    expect(walk(b, [99, 99])).toBe(false);
    endTurn(b);
    expect(active(b).side).toBe('foe');
  });
  it('only hits what it can reach, and winning takes the last of them', () => {
    const b = fight('knight', [foe({ hp: 10 })]), [u, f] = b.units, id = Object.keys(skillsOf(u))[0];
    f.cell = [1, -6];
    expect(aims(b, u, id)).toEqual([]);
    f.cell = [u.cell[0] + 1, u.cell[1]];
    expect(at(b, f.cell)).toBe(f);
    expect(canUse(b, u, id)).toBe(true);
    expect(useSkill(b, id, f.cell)).toBe(true);
    expect(f.alive).toBe(false);
    expect(b.over).toBe('won');
  });
  it('is lost when nobody is left standing', () => {
    const b = fight('healer', [foe({ power: 900, speed: 9, hp: 5000, maxHp: 5000 })]);
    expect(auto(b).over).toBe('lost');
  });
  it('always ends: everyone hits harder as it drags on', () => {
    const b = fight('knight', [foe({ hp: 9000, maxHp: 9000, power: 1 })], { power: 1 });
    expect(heat(b)).toBe(1);
    expect(auto(b).over).toBeTruthy();
    expect(b.round).toBeGreaterThan(SKY.battle.hot.from);
  });
  it('has a trial isle that can be won, area by area, by breaking the Core at the end', () => {
    for (let s = 1; s <= 5; s++) {
      const b = auto(trialRaid(createRng(s)));
      expect(b.over).toBe('won');
      expect(b.a).toBe(b.areas.length - 1);
      expect(everyone(b).find((u) => u.id === 'core').alive).toBe(false);
      expect(b.steps.filter((q) => q.type === 'cross').length).toBe(b.areas.length - 1);
    }
  });
  it('is calm between areas: a breather, things to fetch, and on over the bridge', () => {
    const b = startBattle({ name: 'x', rng: createRng(1), heroes: [hero('knight', { hp: 100 }), hero('archer', { hp: 1 })], areas: [{ board: 'dock', foes: [foe({ hp: 1 })], things: [{ id: 'c', kind: 'chest' }, { id: 's', kind: 'shrine' }] }, { board: 'foundry', foes: [foe({ id: 'g' })] }] });
    expect(goOn(b)).toBe(false);
    const [u, v] = b.units, f = b.units.find((q) => q.side === 'foe');
    v.alive = false;
    while (active(b) !== u) endTurn(b);
    f.cell = [u.cell[0] + 1, u.cell[1]];
    expect(useSkill(b, Object.keys(skillsOf(u))[0], f.cell)).toBe(true);
    expect([b.calm, b.over, active(b)]).toEqual([true, null, null]);
    expect(u.hp).toBeGreaterThan(100);
    expect(v.alive).toBe(true);
    const [c, s] = b.areas[0].things, had = b.potions.mend + b.potions.spark;
    expect(fetch(b, c)).toBe(true);
    expect(fetch(b, c)).toBe(false);
    expect(b.potions.mend + b.potions.spark).toBe(had + 1);
    expect(fetch(b, s)).toBe(true);
    expect([u.hp, v.hp]).toEqual([u.maxHp, v.maxHp]);
    expect(goOn(b)).toBe(true);
    expect([b.a, b.calm, b.board]).toEqual([1, false, 'foundry']);
    expect(b.units.filter((q) => q.side === 'foe').map((q) => q.id)).toEqual(['g']);
    expect(b.units.every((q) => q.area === 1)).toBe(true);
  });
  it('makes one battle of a whole isle, and gives back how it went', () => {
    for (const seed of [3, 4, 5, 6]) {
      const w = startAt(2, { seed });
      w.ship.crew = w.heroes.slice(0, w.partySize).map((h) => h.id);
      w.chooseIsle(w.goal && w.isle(w.goal.id) ? w.goal.id : w.sights[0].id);
      expect(w.sail()).toBe(true);
      run(w, 60, () => isleReady(w));
      const e = w.exp, crew = w.party().length, b = isleBattle(w);
      expect(isleBattle(w)).toBe(null); // (once is enough)
      expect(b.units.filter((u) => u.side === 'hero').length).toBe(crew);
      expect(crew).toBe(w.ship.crew.length);
      expect(b.areas.length).toBe(e.nodes.filter((n) => ['camp', 'lord'].includes(n.kind)).length);
      expect(everyone(b).filter((u) => u.side === 'foe').length).toBe(w.foes.filter((f) => f.alive).length);
      expect(b.areas.flatMap((q) => q.things).length).toBe(e.nodes.filter((n) => !['landing', 'camp', 'lord'].includes(n.kind)).length);
      for (let n = 0; !b.over && n < 4000; n++) {
        if (b.asking) expect(answer(b, b.asking.options.find((o) => o.can).i).text).toBeTruthy();
        else think(b);
      }
      expect(b.over).toBe('won');
      settleBattle(w, b);
      expect(e.won).toBe(true);
      expect(w.foes.some((f) => f.alive)).toBe(false);
      w.recall();
      run(w, 120, () => w.scene === 'home');
      expect(w.scene).toBe('home');
    }
  });
});

describe('the Long Hunt', () => {
  const FIVE = ['gwen', 'osric', 'pip', 'amity', 'nib'];
  const hunt = (seed = 1, ids = FIVE) => {
    const time = { now: 1.7e12 }, w = startAt(3, { seed, clock: () => time.now });
    w.sendHunting(ids);
    return { w, time };
  };

  it('opens with the Training Yard, and has room for so many', () => {
    const early = world({ step: stepOf('yard') });
    expect(early.sendHunting(['osric'])).toBe(false);
    const { w } = hunt();
    expect(w.hunt.party).toEqual(FIVE);
    expect(w.heroes.every((h) => h.at === 'hunt')).toBe(true);
    expect(w.sendHunting(['gwen'])).toBe(false);
  });

  it('is watched as one big isle, where packs are fought, and come back', () => {
    const { w } = hunt(), down = count(w.events, 'packDown');
    expect(w.watchHunt()).toBe(true);
    run(w, 120);
    expect(down()).toBeGreaterThan(w.exp.packs.length);
    expect(w.foes.filter((f) => f.alive).length).toBeGreaterThan(8);
    for (const u of [...w.party(), ...w.foes]) expect(Math.hypot(u.x, u.z) < SKY.hunt.r).toBe(true);
  });

  it('leaves the rest of a camp asleep while one pack is fought', () => {
    const { w } = hunt();
    w.watchHunt();
    run(w, 60, () => w.fighting);
    expect(new Set(w.foes.filter((f) => f.alive && f.awake).map((f) => f.pack)).size < 3).toBe(true);
  });

  it('pays into your own purse, not the hold, and uses no trip', () => {
    const { w } = hunt(), was = w.gold, trips = w.tripsLeft;
    w.watchHunt();
    run(w, 240);
    expect(w.gold).toBeGreaterThan(was);
    expect(w.hold.gold).toBe(0);
    expect(w.mats.scrap).toBeGreaterThan(0);
    w.leaveHunt();
    expect(w.scene).toBe('home');
    expect(w.tripsLeft).toBe(trips);
  });

  it('wakes something big when the trouble bar’s full: it makes an entrance, and starts again once it’s beaten', () => {
    const { w } = hunt(), beaten = count(w.events, 'bossDown');
    w.watchHunt();
    run(w, 300, () => w.exp.entrance);
    const foe = w.exp.entrance.foe, at = w.time;
    run(w, 1);
    expect(w.time).toBe(at); // (everyone's staring)
    expect(foe.awake).toBe(false);
    run(w, 180, beaten);
    expect(beaten()).toBe(1);
    expect(w.hunt.bosses).toBe(1);
    expect(w.hunt.trouble < 3).toBe(true);
    expect(w.scene).toBe('isle');
  });

  it('gets the fallen up again', () => {
    const { w } = hunt();
    w.watchHunt();
    w.hurt(w.hero('pip'), 1e6, null);
    expect(w.hero('pip').alive).toBe(false);
    run(w, SKY.hunt.wake + 1, () => w.hero('pip').alive);
    expect(w.hero('pip').alive).toBe(true);
  });

  it('turns up little chests to tap, which don’t stay, and a grand one takes a few', () => {
    const { w } = hunt(), F = SKY.hunt.finds;
    w.watchHunt();
    run(w, 60, () => w.exp.finds.length);
    const [f] = w.exp.finds, id = f.id;
    expect(Math.hypot(f.x, f.z) < SKY.hunt.r * 0.85).toBe(true);
    run(w, F.life + 1);
    expect(w.exp.finds.some((q) => q.id === id)).toBe(false);
    expect(w.openFind(id)).toBe(false);
    for (const kind of ['small', 'grand']) {
      const chests = w.hunt.got.chests, find = { id: 900 + F[kind].taps, kind, x: 0, z: 0, t: 0, taps: F[kind].taps };
      w.exp.finds.push(find);
      for (let n = 1; n < F[kind].taps; n++) expect(w.openFind(find.id)).toBe(true);
      expect(w.hunt.got.chests).toBe(chests);
      expect(w.openFind(find.id)).toBe(true);
      expect(w.hunt.got.chests).toBe(chests + 1);
      expect(w.openFind(find.id)).toBe(false);
    }
  });

  it('keeps count of what’s been won, hero by hero, till everybody’s home and sent out again', () => {
    const { w, time } = hunt(), gold = w.gold, scrap = w.mats.scrap, xp = w.hero('pip').xp;
    time.now += 2 * 3600000;
    w.watchHunt();
    run(w, 200);
    const G = w.hunt.got;
    expect(G.gold).toBe(w.gold - gold);
    expect(G.scrap).toBe(w.mats.scrap - scrap);
    expect(Math.abs(G.xp.pip - (w.hero('pip').xp - xp)) < 0.01).toBe(true);
    expect(G.xp.pip).toBeGreaterThan(100);
    expect(G.packs).toBeGreaterThan(20);
    w.leaveHunt();
    w.callHunters();
    expect(w.hunt.got.gold).toBe(G.gold);
    w.sendHunting(FIVE);
    expect(w.hunt.got.gold).toBe(0);
  });

  it('pays by the clock when it’s left alone, up to so many hours', () => {
    const { w, time } = hunt(), H = SKY.hunt, was = w.gold;
    time.now += 3600000;
    expect(waitingFor(w).gold).toBe(Math.floor(huntRate(w).gold * H.away));
    time.now += 99 * 3600000;
    expect(waitingFor(w).full).toBe(true);
    const got = w.collectHunt();
    expect(got.gold).toBe(Math.floor(huntRate(w).gold * H.away * H.hours));
    expect(w.gold).toBe(was + got.gold);
    expect(troubled(w)).toBe(true); // (and it waits to be watched)
    expect(w.hunt.bosses).toBe(0);
    expect(waitingFor(w).gold).toBe(0);
  });

  it('is paid by how the party did while it was watched', () => {
    const { w } = hunt();
    w.watchHunt();
    run(w, SKY.hunt.measure + 30);
    w.leaveHunt();
    expect(w.hunt.rate.xp).toBeGreaterThan(50);
    w.callHunters('gwen');
    expect(w.hunt.rate).toBe(null);
  });

  it('lets anybody go at once for something else', () => {
    const { w } = hunt();
    w.ship.crew = [];
    expect(w.toggleCrew('gwen')).toBe(true);
    expect(w.hero('gwen').at).toBe('home');
    expect(w.hunt.party).toHaveLength(4);
    w.callHunters();
    expect(w.heroes.every((h) => h.at === 'home')).toBe(true);
  });

  it('is saved, watched or not', () => {
    for (const watched of [false, true]) {
      const { w, time } = hunt();
      if (watched) w.watchHunt();
      expect(canSave(w)).toBe(true);
      const again = new SkyWorld({ seed: 2, clock: () => time.now });
      expect(fromSave(again, JSON.parse(JSON.stringify(toSave(w))))).toBe(true);
      expect(again.hunt.party).toEqual(FIVE);
      expect(again.hero('pip').at).toBe('hunt');
      const since = time.now;
      time.now += 4 * 3600000;
      expect(comeBack(again, since).hunt.xp).toBeGreaterThan(100);
    }
  });

  it('stops at a level cap that each lord raises', () => {
    const w = new SkyWorld({ seed: 1, first: 'gwen' }), h = w.hero('gwen'), C = SKY.growth.cap;
    w.learn(h, 1e6);
    expect(h.level).toBe(C.base);
    expect(h.xp).toBe(SKY.growth.xp[C.base - 1]); // (one level's worth put by)
    w.isle('goblin').state = 'home';
    w.learn(h, 0);
    expect(h.level).toBe(C.base + 1);
    for (const i of w.isles) i.state = 'home';
    expect(levelCap(w)).toBe(C.base + C.seal * 7);
    w.learn(h, 1e6);
    expect(h.level).toBe(SKY.growth.xp.length + 1);
  });
});

describe('the engine under the tavern', () => {
  it('has a piece on each of the story’s isles, and the first ones say what they’re for', () => {
    expect(PIECES.map((p) => p.id)).toEqual(SKY.isles.map((i) => i.id));
    for (const p of PIECES.filter((q) => q.memory)) {
      for (const [id] of p.memory.says) expect(HERO_IDS.includes(id), id).toBe(true);
      expect(Boolean(p.bill && p.gives && p.pic)).toBe(true);
    }
  });

  it('takes a piece once its isle’s been won, tells of it once, and remembers', () => {
    const w = world({ step: stepOf('smithy') });
    expect(w.fitPiece('goblin')).toBe(false);
    expect(engineNews(w)).toBe(null);
    Object.assign(w.isle('goblin'), { state: 'home', slot: SKY.home.towSlots[0] });
    expect(toFit(w).map((p) => p.id)).toEqual(['goblin']);
    expect(engineNews(w).kind).toBe('got');
    w.heard.push(engineNews(w).key);
    expect(engineNews(w)).toBe(null);
    expect(w.fitPiece('goblin')).toBe(true);
    expect(w.fitPiece('goblin')).toBe(false);
    expect(engineNews(w).kind).toBe('bill');
    const again = new SkyWorld({ first: 'osric' });
    fromSave(again, JSON.parse(JSON.stringify(toSave(w))));
    expect(pieceState(again, 'goblin')).toBe('fitted');
    expect(again.heard).toEqual(w.heard);
  });

  it('brings up new land with its second piece, with room to build, that people can walk to', () => {
    const w = startAt(4), n = w.plots().length;
    expect(newLand(w)).toBe(null);
    w.fitPiece('crystal');
    const fresh = w.plots().filter((p) => p.i >= 100);
    expect(w.plots()).toHaveLength(n + 2);
    expect(new Set(w.plots().map((p) => p.i)).size).toBe(n + 2);
    const [x, z] = newLand(w).at;
    expect(isOpen(w, x, z + 2.5)).toBe(true);
    expect(findPath(w, SKY.home.pier, [x, z + 2.5]).length).toBeGreaterThan(1);
    const type = Object.keys(SKY.buildings).find((t) => w.canBuild(t));
    w.gold = 1e5;
    expect(w.build(type, fresh[0].i)).toBeTruthy();
    const again = new SkyWorld({ first: 'gwen' });
    fromSave(again, JSON.parse(JSON.stringify(toSave(w))));
    expect(again.building(type)[0].plot).toBe(fresh[0].i);
  });
});
