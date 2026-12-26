import { SKY } from '../config.js';
import { pointTo } from './expedition.js';
import { SkyWorld } from './SkyWorld.js';
import { STEPS } from './story.js';
import { WAY_IDS } from './wayside.js';

/**
 * The tour: worlds a long way into the game, to look round and play in without having got there. Nothing in them is kept. Each stop is a town
 * full of shops with everyone home, by day or by night; a raid about to land; or a party on its way to an isle's lord, the camps behind it.
 */
export const STOPS = [
  { id: 'summer', kind: 'town', name: 'Your town in summer', season: '' },
  { id: 'winter', kind: 'town', name: 'Your town in the snow', season: '-winter' },
  { id: 'evening', kind: 'evening', name: 'An evening by the fire' },
  { id: 'raid', kind: 'raid', name: 'A raid on the way' },
  ...SKY.isles.map((d) => ({ id: d.id, kind: 'lord', name: SKY.foes[d.lord[0]].name, where: d.name })),
  ...WAY_IDS.map((way) => ({ id: `way-${way}`, kind: 'way', way, name: SKY.wayside.list[way].name })),
];
const FRIENDS = ['osric', 'pip', 'amity', 'merrick', 'bjorn', 'rowan', 'nib', 'caspian'];
const TOWN = ['forge', 'kitchen', 'market', 'curio', 'bakery', 'apothecary', 'clock', 'bandstand', 'mill', 'potter', 'carpenter', 'herbalist', 'fishery', 'warriors', 'shipyard', 'library', 'wizards', 'nursery', 'trophies', 'rangers', 'watch'];
const STEP = 1 / 30;

export function tourWorld(id, seed = 7) {
  const stop = STOPS.find((s) => s.id === id) ?? STOPS[0], T = SKY.tour;
  const w = new SkyWorld({ seed, first: 'gwen' });
  Object.assign(w, { step: STEPS.length - 1, day: T.day, gold: 99999, nextRaid: T.day + 9, tripsLeft: 3, tripsToday: 0 });
  Object.assign(w.mats, { timber: T.timber, crystal: T.crystal });
  Object.assign(w.stats, { trips: 30, evenings: 20, raids: 3 });
  for (const h of FRIENDS) if (!w.hero(h)) w.join(h, { quiet: true });
  w.hall.level = SKY.hall.length;
  // Every isle is ours but the last, and the one whose lord is being called on.
  const won = w.isles.filter((i) => i.id !== 'crown' && i.id !== id);
  won.forEach((i, n) => {
    i.slot = SKY.home.towSlots[n];
    [i.x, i.z] = i.slot;
    Object.assign(i, { state: 'home', level: 1 + ((n + 1) % 3) });
  });
  for (const type of TOWN) {
    const plot = w.plots().find((q) => w.plotOpen(q.i) && !w.buildings.some((b) => b.plot === q.i));
    if (plot) w.build(type, plot.i);
  }
  w.buildings.forEach((b, n) => {
    if (b.shop) Object.assign(b.shop.parts, { works: 3, counter: 2, window: 2, bench: 2, store: 1, sign: 2 }), (b.shop.till = T.till);
    else if (b.type !== 'hall') b.level = 1 + (n % 3);
  });
  for (const h of w.heroes) {
    w.learn(h, T.xp);
    Object.assign(h, { skills: [2, 2, 1], gear: { ...h.gear, weapon: 3, armour: 3 }, purse: T.purse });
    h.hp = h.maxHp;
  }
  w.gold = T.gold;
  const run = (seconds, until = () => false) => { for (let i = 0; i < seconds / STEP && !until(); i++) w.update(STEP); };
  run(4);
  if (stop.kind === 'evening') w.callItADay();
  if (stop.kind === 'raid') w.raid = { who: 'grub', stage: 1, n: 4, due: w.day, side: 'west', here: true };
  if (stop.kind === 'lord') toLord(w, id, run);
  if (stop.kind === 'way') toWayside(w, stop.way, run);
  return { world: w, stop };
}

/** Sail there, and up to the last islet before the lord's, with nobody left on the way. */
function toLord(w, id, run) {
  w.ship.crew = T_CREW.filter((h) => w.hero(h)).slice(0, w.partySize);
  w.chooseIsle(id);
  w.sail();
  run(400, () => w.ship.state === 'landed' && w.party().length === w.ship.crew.length);
  const e = w.exp, lord = e.nodes.find((n) => n.kind === 'lord'), from = e.nodes[e.edges.find((q) => q.includes(lord.i)).find((i) => i !== lord.i)];
  w.foes = w.foes.filter((f) => f.node === lord.i);
  for (const f of w.foes) f.hp = f.maxHp *= SKY.tour.lord[id];
  for (const n of e.nodes) if (n !== lord) Object.assign(n, { seen: true, reached: true, done: true, chosen: true });
  lord.seen = true;
  w.party().forEach((h, i) => Object.assign(h, { node: from.i, crossing: null, x: from.x - 1.4 + (i % 3) * 1.4, z: from.z + 0.2 + Math.floor(i / 3) * 1.1, hp: h.maxHp }));
  e.goal = from.i;
  pointTo(w, lord.i);
}
/** Ashore on a quiet isle, everything still to do. */
function toWayside(w, way, run) {
  for (const q of WAY_IDS) if (q !== way) w.ways[q] = 1;
  w.ship.crew = T_CREW.filter((h) => w.hero(h)).slice(0, w.partySize);
  w.chooseIsle('way');
  w.sail();
  run(60, () => w.ship.state === 'landed');
}
const T_CREW = ['gwen', 'osric', 'merrick', 'amity', 'bjorn', 'caspian'];
