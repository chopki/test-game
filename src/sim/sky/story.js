import { SKY } from '../config.js';

/**
 * How the game opens up: one thing to aim for at a time. Each step has a goal and what comes of it; `OPENS` says at which step each part of
 * the game appears (nothing that isn't there yet is shown, so the first minutes are one hero, a tavern and a ship).
 */
const has = (type) => (w) => w.level(type) > 0;
const won = (id) => (w) => w.isle(id).state === 'home';
export const STEPS = [
  { id: 'sail', goal: 'Set sail for Goblin Isle', why: 'There’s someone in a cage there, shouting.', to: 'sail', done: (w) => w.stats.trips > 0 || w.scene === 'isle' },
  { id: 'goblin', goal: 'Win Goblin Isle', why: 'Its king won’t move out by himself.', to: 'sail', done: won('goblin') },
  { id: 'evening', goal: 'Spend an evening at home', why: 'It comes round once the day’s trips are done.', to: 'sail', done: (w) => w.stats.evenings > 0 },
  { id: 'smithy', goal: 'Build a Smithy', why: 'Your heroes have wages, and nowhere to spend them.', to: 'build', done: has('forge') },
  { id: 'kitchen', goal: 'Build a Kitchen', why: 'Somebody ought to see that they eat their greens.', to: 'build', done: has('kitchen'), then: (w) => w.join('amity') },
  { id: 'part', goal: 'Improve a part of a shop', why: 'Tap a shop and look round inside.', to: 'shops', done: (w) => w.stats.parts > 0 },
  { id: 'market', goal: 'Build a Market', why: 'There’s a merchant who can’t find anywhere to moor.', to: 'build', done: has('market') },
  { id: 'errand', goal: 'Send a hero on an errand', why: 'Errands carry on while you’re away.', to: 'heroes', done: (w) => w.stats.errands > 0 },
  { id: 'raid', goal: 'See off King Grubnose', why: 'He’d like his isle back. Look for him on the chart.', to: 'chart', done: (w) => w.stats.raids > 0 },
  { id: 'yard', goal: 'Build a Training Yard', why: 'One of the goblins stayed behind. He’s waving.', to: 'build', done: has('warriors'), then: (w) => w.join('nib') },
  { id: 'order', goal: 'Fill an order', why: 'Word’s got round. People are asking for things.', to: 'orders', done: (w) => w.stats.orders > 0 },
  { id: 'keep', goal: 'Raise your Hall to a Keep', why: 'Room for more of everything, and one more in the party.', to: 'hall', done: (w) => w.hall.level > 1 },
  { id: 'crystal', goal: 'Win Crystal Isle', why: 'What IS that light? And the banging?', to: 'chart', done: won('crystal') },
  { id: 'grove', goal: 'Plant an Old Grove', why: 'Something out there has been waiting for one.', to: 'build', done: has('rangers'), then: (w) => w.join('rowan') },
  { id: 'apothecary', goal: 'Build an Apothecary', why: 'Some things can only be solved by throwing a bottle at them.', to: 'build', done: has('apothecary') },
  { id: 'frost', goal: 'Win Frost Pass', why: 'It’s cold, and somebody up there is singing.', to: 'chart', done: won('frost') },
  { id: 'citadel', goal: 'Raise your Keep to a Citadel', why: 'A certain sort of knight only calls at Citadels.', to: 'hall', done: (w) => w.hall.level > 2, then: (w) => w.join('caspian') },
  { id: 'dragon', goal: 'Beat the dragon on Dragon Rock', why: 'Everyone’s ready. Well. Everyone’s here.', to: 'chart', done: won('dragon') },
  { id: 'library', goal: 'Return a book to the Overdue Library', why: 'It’s two hundred years late. It was Merrick’s.', to: 'chart', done: won('library') },
  { id: 'wreck', goal: 'Lay the Ghost Ship to rest', why: 'She’s been going round and round for a hundred years.', to: 'chart', done: won('wreck') },
  { id: 'crown', goal: 'Turn the Upside-Down Isle the right way up', why: 'Its king says it’s the rest of the sky that’s wrong.', to: 'chart', done: won('crown') },
];
/** The story in chapters: which steps are in each, in order. */
export const CHAPTERS = [
  { id: 'c1', name: 'A ship and a tavern', steps: ['sail', 'goblin', 'evening'] },
  { id: 'c2', name: 'Open for business', steps: ['smithy', 'kitchen', 'part', 'market'] },
  { id: 'c3', name: 'Word gets round', steps: ['errand', 'raid', 'yard', 'order', 'keep'] },
  { id: 'c4', name: 'Further out', steps: ['crystal', 'grove', 'apothecary', 'frost'] },
  { id: 'c5', name: 'Everyone’s here', steps: ['citadel', 'dragon', 'library'] },
  { id: 'c6', name: 'Off the edge of the chart', steps: ['wreck', 'crown'] },
];
/** Which chapter a step is in, from 0. */
export const chapterOf = (step) => { const id = STEPS[Math.min(step, STEPS.length - 1)].id; return CHAPTERS.findIndex((c) => c.steps.includes(id)); };
const at = (id) => STEPS.findIndex((s) => s.id === id);
const OPENS = {
  goblin: 0, inn: 0, heroes: 0,
  build: at('smithy'), forge: at('smithy'), gear: at('smithy'), games: at('smithy'),
  shops: at('kitchen'), kitchen: at('kitchen'),
  market: at('market'), orders: at('order'), merchant: at('errand'), deeds: at('market'), curio: at('errand'),
  chart: at('evening'), drift: at('evening'), evenings: at('evening'),
  errands: at('errand'), raids: at('errand'),
  warriors: at('yard'), hall2: at('keep'), treasures: at('keep'), levels: at('crystal'),
  crystal: at('crystal'), today: at('apothecary'), wizards: at('crystal'), library: at('grove'), books: at('grove'), rangers: at('grove'), bandstand: at('grove'), apothecary: at('apothecary'), watch: at('apothecary'),
  engine: at('evening'), wayside: at('order'), hunt: at('order'), carpenter: at('crystal'), fishery: at('crystal'), mill: at('grove'), bakery: at('apothecary'), potter: at('apothecary'), herbalist: at('apothecary'), clock: at('frost'),
  shipyard: at('frost'), frost: at('frost'), hall3: at('citadel'), trophies: at('dragon'), nursery: at('dragon'), dragon: at('dragon'), library2: at('library'), wreck: at('wreck'), crown: at('crown'), table: at('library'),
};
/** At which step something opens. */
export const opensAt = (key) => OPENS[key] ?? 0;
/** (The isle and the building called Library open at different times.) */
const NAMES = { 'isle:library': 'library2' };

/** Has this part of the game opened up yet? */
export const open = (w, key) => w.step >= (OPENS[NAMES[key] ?? key.replace('isle:', '')] ?? 0);

export function updateStory(w) {
  const s = STEPS[w.step];
  if (!s || !s.done(w)) return;
  const got = SKY.goals[chapterOf(w.step)].step;
  w.step++;
  // (Paid at home, whenever it was earned.)
  w.earn(got.gold, w.hall);
  w.haul(got, null);
  w.events.emit('step', { done: s, next: STEPS[w.step] ?? null, got, step: w.step });
  s.then?.(w);
  if (s.id === 'market') w.takeOrders();
}
