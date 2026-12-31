import { SKY } from '../config.js';
import { PIECES } from './engine.js';
import { noteAll } from './goals.js';
import { SkyWorld } from './SkyWorld.js';
import { CHAPTERS, STEPS } from './story.js';

/**
 * For testing: a game at the start of a chapter, with everything the story has asked for so far done, and about the gold and practice one would
 * have by then (SKY.testing). A game like any other from there on.
 */
const BUILT = { smithy: 'forge', kitchen: 'kitchen', market: 'market', yard: 'warriors', grove: 'rangers', apothecary: 'apothecary' };
const DONE = { sail: { trips: 1 }, evening: { evenings: 1 }, part: { parts: 1 }, errand: { errands: 1 }, raid: { raids: 1 }, order: { orders: 1 } };
const MET = { sail: 'osric', goblin: 'pip', crystal: 'merrick', frost: 'bjorn' };

export function startAt(chapter, { seed = 1, clock } = {}) {
  const w = new SkyWorld({ seed, first: 'gwen', ...(clock ? { clock } : {}) }), S = SKY.testing.starts[chapter];
  const step = STEPS.findIndex((s) => s.id === CHAPTERS[chapter].steps[0]);
  w.gold = 1e6;
  for (; w.step < step; w.step++) {
    const s = STEPS[w.step], isle = w.isle(s.id);
    if (isle) {
      Object.assign(isle, { state: 'home', slot: SKY.home.towSlots.find((q) => !w.isles.some((i) => i.slot === q)) });
      [isle.x, isle.z] = isle.slot;
      w.stats.trips += 4;
    }
    if (s.id === 'keep' || s.id === 'citadel') w.hall.level++;
    if (BUILT[s.id]) w.build(BUILT[s.id], w.plots().find((p) => w.plotOpen(p.i)).i);
    Object.assign(w.stats, DONE[s.id]);
    if (MET[s.id]) w.join(MET[s.id], { quiet: true });
    s.then?.(w);
  }
  if (w.building('forge')[0]) w.building('forge')[0].shop.parts.window = Math.min(1, w.stats.parts);
  Object.assign(w, { day: S.day, gold: S.gold, nextRaid: S.day + 2, tripsLeft: SKY.trips[Math.min(S.day, SKY.trips.length) - 1], tripsToday: 0 });
  Object.assign(w.mats, { timber: S.timber ?? 0, crystal: S.crystal ?? 0 });
  w.stats.evenings = Math.max(w.stats.evenings, S.day - 1);
  for (const h of w.heroes) w.learn(h, S.xp);
  w.changed();
  for (const h of w.heroes) Object.assign(h, { hp: h.maxHp, speech: null });
  w.ship.dest = null;
  if (w.open('orders')) w.takeOrders();
  noteAll(w);
  w.heard = PIECES.map((p) => `got:${p.id}`); // (no notes on arrival: the way to the cellar's beside the town)
  return w;
}
