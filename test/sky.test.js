import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SKY } from '../src/sim/config.js';
import { chooseTarget } from '../src/sim/sky/minds.js';
import { SkyWorld } from '../src/sim/sky/SkyWorld.js';

const run = (w, seconds, until = () => false) => {
  for (let i = 0; i < seconds * 30 && !until(); i++) w.update(1 / 30);
  return w;
};
const world = (gold = 5000) => Object.assign(new SkyWorld({ seed: 3 }), { gold });
/** A raid under way on `isle` with a full crew. */
function raid(isle = 'goblin') {
  const w = world();
  w.build('rangers', 1);
  w.hire('ranger');
  w.phaseTimer = 9999;
  w.chooseIsle(isle);
  expect(w.sail()).toBe(true);
  run(w, 60, () => w.ship.state === 'landed');
  return w;
}

describe('Sky Isles: the town', () => {
  it('starts with a Hall, a guild and two warriors in the crew', () => {
    const w = new SkyWorld({ seed: 1 });
    expect(w.buildings.map((b) => b.type)).toEqual(['hall', 'warriors']);
    expect(w.heroes).toHaveLength(2);
    expect(w.ship.crew).toEqual(w.heroes.map((h) => h.id));
  });
  it('builds on free, open plots only, for gold', () => {
    const w = world(200);
    expect(w.build('inn', 0)).toBe(false); // taken
    expect(w.build('inn', 6)).toBe(false); // needs a Citadel
    expect(w.build('wizards', 1)).toBe(false); // needs a Keep
    expect(w.build('inn', 1)).toBe(true);
    expect(w.gold).toBe(200 - SKY.buildings.inn.cost);
    expect(w.build('forge', 2)).toBe(true);
    expect(w.build('market', 3)).toBe(false); // too dear now
  });
  it('hires only with a guild, a bed and the gold', () => {
    const w = world();
    expect(w.whyNoHire('ranger')).toBe('no guild');
    w.build('rangers', 1);
    expect(w.hire('ranger')).toBeTruthy();
    expect(w.whyNoHire('ranger')).toBe('no beds');
    w.build('inn', 2);
    expect(w.whyNoHire('ranger')).toBe('');
  });
  it('raises the Hall: more beds, a bigger ship, more plots', () => {
    const w = world();
    const beds = w.beds;
    w.upgradeHall();
    expect(w.beds).toBeGreaterThan(beds);
    expect(w.shipHolds).toBe(SKY.hall[1].ship);
    expect(w.plotOpen(4)).toBe(true);
  });
});

describe('Sky Isles: the ship', () => {
  it('needs a course and a crew to sail', () => {
    const w = world();
    expect(w.sail()).toBe(false);
    w.chooseIsle('goblin');
    w.ship.crew = [];
    expect(w.sail()).toBe(false);
  });
  it('takes only the crew; the rest stay home', () => {
    const w = world();
    const [a, b] = w.heroes;
    w.toggleCrew(b.id);
    w.phaseTimer = 9999;
    w.chooseIsle('goblin');
    w.sail();
    run(w, 60, () => w.ship.state === 'landed');
    expect(a.at).not.toBe('home');
    expect(b.at).toBe('home');
  });
  it('wins an isle, tows it home and has its gift', () => {
    const w = raid();
    const income = w.income;
    run(w, 240, () => w.isle('goblin').state === 'home');
    expect(w.isle('goblin').state).toBe('home');
    expect(w.income).toBe(income + 14);
    run(w, 60, () => w.ship.state === 'berth');
    expect(w.ship.state).toBe('berth');
    expect(w.heroes.every((h) => !h.alive || h.at === 'home')).toBe(true);
  });
  it('can be called home, and the camp gathers itself again', () => {
    const w = raid();
    run(w, 3);
    const camp = w.isle('goblin').def.camp.length;
    expect(w.recall()).toBe(true);
    run(w, 60, () => w.ship.state === 'berth');
    expect(w.ship.state).toBe('berth');
    expect(w.foes.filter((f) => f.at === 'goblin')).toHaveLength(camp);
    expect(w.isle('goblin').state).toBe('wild');
  });
});

describe('Sky Isles: who to fight', () => {
  const setUp = () => {
    const w = world();
    w.foes = [];
    const h = w.heroes[0];
    Object.assign(h, { x: 0, z: 2 });
    w.heroes[1].alive = false;
    return { w, h };
  };
  it('goes for the nearer of two alike', () => {
    const { w, h } = setUp();
    w.spawn('goblin', 'home', 4, 2);
    const near = w.spawn('goblin', 'home', 2, 2);
    expect(chooseTarget(w, h)).toBe(near);
  });
  it('is pulled by a mark, and back when it goes', () => {
    const { w, h } = setUp();
    const far = w.spawn('goblin', 'home', 5, 2);
    const near = w.spawn('goblin', 'home', 1, 2);
    w.mark(far.id);
    expect(chooseTarget(w, h)).toBe(far);
    w.mark(far.id);
    expect(chooseTarget(w, h)).toBe(near);
  });
  it('keeps three marks at most, dropping the oldest', () => {
    const { w } = setUp();
    const f = [1, 2, 3, 4].map((x) => w.spawn('goblin', 'home', x, 2));
    for (const q of f) w.mark(q.id);
    expect(w.marks).toEqual(f.slice(1).map((q) => q.id));
  });
  it('follows the standing order of kinds', () => {
    const { w, h } = setUp();
    const goblin = w.spawn('goblin', 'home', 1.5, 2);
    const shaman = w.spawn('shaman', 'home', 3, 2);
    expect(chooseTarget(w, h)).toBe(shaman); // healers come first to begin with
    w.strikeFirst('foot');
    expect(chooseTarget(w, h)).toBe(goblin);
  });
  it('defends what it is asked to protect', () => {
    const { w, h } = setUp();
    w.spawn('goblin', 'home', 1, 2);
    const raider = w.spawn('goblin', 'home', 5, 2);
    raider.target = w.hall;
    w.protect(w.hall.id);
    expect(chooseTarget(w, h)).toBe(raider);
  });
  it('still runs when badly hurt, whatever is marked', () => {
    const { w, h } = setUp();
    w.mark(w.spawn('ogre', 'home', 3, 2).id);
    h.hp = h.maxHp * 0.1;
    run(w, 0.2);
    expect(h.goal).toBe('flee');
  });
});

describe('Sky Isles: night', () => {
  it('sends raiders, then dawn once they are beaten', () => {
    const w = world();
    w.build('watch', 1);
    w.nightNow();
    run(w, 0.1);
    expect(w.phase).toBe('night');
    expect(w.raidersLeft).toBe(4);
    run(w, 120, () => w.phase === 'day');
    expect(w.day).toBe(2);
  });
  it('is lost when the Hall falls', () => {
    const w = world();
    w.hurt(w.hall, 1e6, null);
    expect(w.phase).toBe('over');
  });
  it('spells need a tower, and then time', () => {
    const w = world();
    const f = w.spawn('goblin', 'home', 0, 3);
    expect(w.cast('storm', 0, 3)).toBe(false);
    w.upgradeHall();
    w.build('wizards', 1);
    expect(w.cast('storm', 0, 3)).toBe(true);
    expect(f.alive).toBe(false);
    expect(w.cast('storm', 0, 3)).toBe(false);
  });
});

describe('Sky Isles: pictures', () => {
  const dir = new URL('../public/sky/', import.meta.url);
  const atlas = JSON.parse(readFileSync(new URL('sky.json', dir), 'utf8'));
  it('has every sheet, by day and by night', () => {
    for (const p of atlas.pages) for (const t of ['day', 'night']) expect(existsSync(new URL(`${p}-${t}.webp`, dir)), p).toBe(true);
  });
  it('has a picture for everything in the rules', () => {
    const need = ['isle-home', 'ship', 'ship-side', 'raft', 'captain', ...Object.keys(SKY.buildings), ...SKY.hall.map((_, i) => `hall-${i + 1}`)];
    for (const { id } of SKY.isles) need.push(`isle-${id}`, `tow-${id}`);
    for (const k of Object.keys(SKY.heroes.classes)) need.push(`${k}-front`, `${k}-back`);
    for (const k of Object.keys(SKY.foes)) need.push(...(['hut', 'dragon'].includes(k) ? [k] : [`${k}-front`, `${k}-back`]));
    for (const id of need) expect(atlas.sprites[id], id).toBeTruthy();
  });
});
