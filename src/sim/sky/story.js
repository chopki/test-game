import { SKY } from '../config.js';

/**
 * How the game opens up: one thing to aim for at a time. Each step has a goal and what comes of it; `OPENS` says at which step each part of
 * the game appears (nothing that isn't there yet is shown, so the first minutes are one hero, one building and a ladle).
 */
export const STEPS = [
  { id: 'inn', goal: 'Build an Inn', why: 'Somebody’s bound to want a bed.', done: (w) => w.building('inn').length > 0, then: (w) => w.join('gwen') },
  { id: 'goblin', goal: 'Take the ship to Goblin Isle', why: 'There’s someone in a cage there, shouting.', done: (w) => w.isle('goblin').state === 'home' },
  { id: 'night', goal: 'Hold the Hall through a night', why: 'The goblins noticed. Get ready: they come after dark.', done: (w) => w.stats.nights > 0, then: (w) => w.join('amity') },
  { id: 'errand', goal: 'Send a hero on an errand', why: 'Tap a hero. Errands carry on while you’re away.', done: (w) => w.stats.errands > 0 },
  { id: 'keep', goal: 'Raise your Hall to a Keep', why: 'Tap the Hall. Room for more of everything.', done: (w) => w.hall.level > 1 },
  { id: 'crystal', goal: 'Win Crystal Isle', why: 'What IS that light? And the banging?', done: (w) => w.isle('crystal').state === 'home' },
  { id: 'grove', goal: 'Plant an Old Grove', why: 'Something out there has been waiting for one.', done: (w) => w.building('rangers').length > 0, then: (w) => w.join('rowan') },
  { id: 'frost', goal: 'Win Frost Pass', why: 'There’s a man in the ice. He’s smiling.', done: (w) => w.isle('frost').state === 'home' },
  { id: 'citadel', goal: 'Raise your Keep to a Citadel', why: 'A certain sort of knight only calls at Citadels.', done: (w) => w.hall.level > 2, then: (w) => w.join('caspian') },
  { id: 'dragon', goal: 'Beat the dragon on Dragon Rock', why: 'Everyone’s ready. Well. Everyone’s here.', done: (w) => w.isle('dragon').state === 'home' },
];
const at = (id) => STEPS.findIndex((s) => s.id === id);
const OPENS = {
  heroes: at('goblin'), ship: at('goblin'), goblin: at('goblin'), realm: at('night'), nights: at('night'), market: at('night'), watch: at('night'), warriors: at('errand'), errands: at('errand'),
  forge: at('keep'), hall2: at('keep'), drift: at('keep'), wizards: at('crystal'), crystal: at('crystal'), rangers: at('grove'), frost: at('frost'), hall3: at('citadel'), dragon: at('dragon'), inn: 0,
};

/** Has this part of the game opened up yet? */
export const open = (w, key) => (w.step >= (OPENS[key] ?? 0) ? true : false);

export function updateStory(w) {
  const s = STEPS[w.step];
  if (!s || !s.done(w)) return;
  w.step++;
  if (s.id === 'goblin') w.phaseTimer = SKY.day;
  w.events.emit('step', { done: s, next: STEPS[w.step] ?? null });
  s.then?.(w);
}
