import { SKY } from '../config.js';
import { CHAPTERS, STEPS, chapterOf, opensAt } from './story.js';

/**
 * Goals. The story (story.js) comes in chapters. Beside its steps, each chapter has a few small tasks that teach one thing each, with a reward to
 * collect, and a chest for doing them all. `count` says how far along a task is, out of `of`; `from` is the step it can first be done at. Numbers
 * are in SKY.goals; where each thing is on the screen, for the arrow that shows the way, is in src/sky/guide.js.
 */
const heroes = (w, f) => w.heroes.filter(f).length;
const task = (id, name, how, count, from = null) => ({ id, name, how, count, from, of: 1 });
export const TASKS = {
  c1: [
    task('lead', 'Choose the way', 'Out on an isle, a sign shows what’s on the next islet: a fight, a chest, a hero in trouble. Tap one and the party goes there.', (w) => w.stats.led),
    task('mark', 'Mark a foe', 'Tap a foe and everybody goes for it first. You can mark three, and they’re taken in order.', (w) => w.stats.marks),
    task('trick', 'Use a hero’s trick', 'Heroes learn a trick at level 2. When a face at the bottom glows, tap it.', (w) => w.stats.tricks),
    task('hold', 'Look in the ship’s hold', 'Everything won on an isle goes into the hold, and is unloaded when the ship’s home. Tap the chest to look inside.', (w) => w.stats.hold),
  ],
  c2: [
    task('game', 'Play an evening game', 'Of an evening, tap a red dice. A game takes less than a minute, and pays in gold, practice or potions.', (w) => w.stats.games),
    task('skill', 'Learn a skill', 'Every level brings a skill point. Open a hero, choose Skills, and pick one. You can change your mind for nothing.', (w) => w.stats.skills),
    task('till', 'Empty a till', 'Travellers buy things, and the gold waits in the shop’s till. Tap the coin over the door, or collect it all from Shops.', (w) => (w.stats.till > 0 ? 1 : 0), 'kitchen'),
    task('gear', 'See a hero buy some gear', 'Heroes save their wages and buy at the Smithy of an evening. Open it and choose Gear to chip in.', (w) => w.stats.gear, 'kitchen'),
    task('meal', 'Cook a meal', 'A meal from the Kitchen does the whole party good for its next few trips. Look under Meals.', (w) => w.stats.cooked, 'part'),
  ],
  c3: [
    task('mind', 'Put somebody behind a counter', 'A shop with a hero minding it sells more. They can’t go sailing meanwhile. Look under Counter.', (w) => w.stats.minded),
    task('post', 'Choose where a hero stands in a raid', 'Before raiders land you can place everybody. Tap a face, then the ground.', (w) => w.stats.posts, 'raid'),
    task('drift', 'Win a drifting isle', 'There’s always one within reach, on the chart, and each is tougher than the last.', (w) => w.drifts),
    task('quiet', 'Call at a quiet isle', 'Nobody to fight, three things to gather, and somebody new to meet. One comes by each day.', (w) => Object.keys(w.ways).length, 'order'),
  ],
  c4: [
    task('grow', 'Upgrade a building', 'Now that you’ve a Keep, buildings can reach level 2. Tap one to see what it would do.', (w) => w.stats.grown),
    task('keepsake', 'Give a hero a keepsake', 'Keepsakes do nothing in a box. Open a hero, choose Gear, and give them one to carry.', (w) => heroes(w, (h) => h.keepsake)),
    task('spell', 'Cast a spell', 'Build a Wizards’ Tower, and you can cast Storm and Mend yourself. In a fight, tap Magic, choose one, and tap where it should land.', (w) => w.stats.casts),
    task('potion', 'Use a potion', 'Buy one at the Apothecary, and use it from Magic in the middle of a fight.', (w) => w.stats.drunk, 'frost'),
  ],
  c5: [
    task('scene', 'See two heroes become friends', 'Take the same two on trips together. When they’ve something to say, it’s in the evening. Friends fight better side by side.', (w) => w.stats.scenes),
    task('book', 'Have a hero read a book', 'Books turn up on isles. Read in the Library, each is worth a skill point.', (w) => heroes(w, (h) => h.books)),
    task('polish', 'Polish a keepsake', 'The Curio Shop can polish one until it works half as well again. Look under Keepsakes.', (w) => Object.keys(w.polished).length),
    task('best', 'Choose what a shop’s best at', 'Bring a shop’s works up to level 3, and it can have a speciality. Look under Counter.', (w) => w.buildings.filter((b) => b.shop?.spec).length),
  ],
  c6: [
    task('pet', 'Find a hero some small company', 'Eggs hatch in the Nursery, and wild creatures live on the quiet isles. Each helps whoever it follows about.', (w) => heroes(w, (h) => h.pet)),
    task('figure', 'Choose a figurehead', 'The Shipyard will carve one, and each does the party a different sort of good.', (w) => (w.ship.figurehead ? 1 : 0)),
    task('bench', 'Add a bench to the long table', 'Once there’s a Citadel there’s always room for one more bench, and each does everybody a little good. Tap the Citadel.', (w) => w.benches),
  ],
};
const ALL = CHAPTERS.flatMap((c, i) => TASKS[c.id].map((t) => ({ ...t, chapter: i })));
const byId = (id) => ALL.find((t) => t.id === id);
const stepOf = (id) => STEPS.findIndex((s) => s.id === id);

/** The chapter the story has got to, from 0 (the last one, once it's over). */
export const chapter = (w) => chapterOf(w.step);
/** Something about a chapter chest that's for good, all together. */
export const perk = (w, what) => w.chests.reduce((n, id) => n + (SKY.goals[CHAPTERS.findIndex((c) => c.id === id)]?.chest.perk?.[what] ?? 0), 0);

/** 'later' (not till a step further on), 'open', 'done' (its reward's waiting) or 'collected'. */
export function taskState(w, t) {
  if (w.tasks.includes(t.id)) return 'collected';
  if (t.count(w) >= t.of) return 'done';
  return t.from && w.step < stepOf(t.from) ? 'later' : 'open';
}
/** How a chapter's going: its steps and tasks, how many are done of how many, and whether its chest can be opened. */
export function progress(w, i) {
  const c = CHAPTERS[i], steps = c.steps.map((id) => ({ ...STEPS[stepOf(id)], done: w.step > stepOf(id), now: w.step === stepOf(id) })), tasks = TASKS[c.id].map((t) => ({ ...t, state: taskState(w, t) }));
  const done = steps.filter((s) => s.done).length + tasks.filter((t) => ['done', 'collected'].includes(t.state)).length, of = steps.length + tasks.length;
  return { ...c, i, steps, tasks, done, of, opened: w.chests.includes(c.id), ready: done === of && !w.chests.includes(c.id) };
}
const reached = (w) => CHAPTERS.slice(0, chapter(w) + 1).map((_, i) => progress(w, i));
/** Rewards waiting: how many. */
export const waiting = (w) => reached(w).reduce((n, c) => n + c.tasks.filter((t) => t.state === 'done').length + (c.ready ? 1 : 0), 0);
/** Earlier chapters with something still to do or collect. */
export const unfinished = (w) => reached(w).slice(0, -1).filter((c) => !c.opened);

function pay(w, p) {
  if (p.gold) w.earn(p.gold, w.hall);
  w.haul(p, null);
}

export function claimTask(w, id) {
  const t = byId(id);
  if (!t || t.chapter > chapter(w) || w.scene !== 'home' || taskState(w, t) !== 'done') return null;
  w.tasks.push(id);
  const got = SKY.goals[t.chapter].task;
  pay(w, got);
  w.events.emit('taskPaid', { task: t, got });
  return got;
}

/** Open a chapter's chest: some gold, something found, and usually something for good. */
export function claimChest(w, id) {
  const i = CHAPTERS.findIndex((c) => c.id === id);
  if (i < 0 || i > chapter(w) || w.scene !== 'home' || !progress(w, i).ready) return null;
  // (Whatever hadn't been collected comes with it.)
  for (const t of TASKS[id]) if (!w.tasks.includes(t.id)) claimTask(w, t.id);
  w.chests.push(id);
  const { finds = [], fame = 0, perk: good, ...rest } = SKY.goals[i].chest, found = [];
  pay(w, rest);
  w.fame += fame;
  for (const f of finds) {
    const k = f === 'keepsake' ? w.findKeepsake() : f === 'recipe' ? w.findRecipe() : w.findBook();
    if (k) found.push({ kind: f, k });
    else w.earn(60, w.hall); // (there are none left to find)
  }
  w.changed();
  const got = { ...rest, fame, found, perk: good ?? null };
  w.events.emit('chapterChest', { chapter: CHAPTERS[i], got });
  return got;
}

/** A game from before there were goals: what's been done already can be collected, but isn't news. */
export const noteAll = (w) => (w.noted = ALL.filter((t) => t.count(w) >= t.of).map((t) => t.id));

/** Say so when a task's been done. */
export function updateGoals(w, dt) {
  if ((w._goalT = (w._goalT ?? 0) - dt) > 0) return;
  w._goalT = 0.5;
  const now = chapter(w);
  for (const t of ALL) {
    if (t.chapter > now || w.noted.includes(t.id) || w.tasks.includes(t.id) || t.count(w) < t.of) continue;
    w.noted.push(t.id);
    w.events.emit('task', { task: t });
  }
}

// ---------------------------------------------------------------- how things work

/**
 * What there is to know, a card each: shown when it opens (`opens`: a key of the story's OPENS), and kept to look back at. Buildings have
 * their own words (`blurb`).
 */
export const HOW = [
  { id: 'trips', opens: 'inn', name: 'Trips', text: 'Tap Sail, choose who’s going, and set off. A day is one trip to begin with, then two, then three. Whoever stays at home learns a little too.' },
  { id: 'isles', opens: 'inn', name: 'Finding the way', text: 'An isle is a string of islets. Tap a sign to lead the party there. The lord is on the last one: beat him and the isle comes home with you.' },
  { id: 'fights', opens: 'inn', name: 'Fights', text: 'Heroes fight by themselves. Tap a foe to mark it and they’ll all go for it. Tap a hero’s face, along the bottom, to use their trick once it glows; tap the hero to see how they’re doing. If it goes badly, go home: you keep what’s in the hold.' },
  { id: 'hold', opens: 'inn', name: 'The ship’s hold', text: 'What you win on an isle goes into the hold, and is unloaded at home. The chest at the side of the screen shows what’s aboard, and everything else you’ve put by.' },
  { id: 'evenings', opens: 'evenings', name: 'Evenings', text: 'When the day’s trips are done, everyone sits by the fire. Say good night and the rents come in with the morning. You can call it a day early, from Sail.' },
  { id: 'chart', opens: 'chart', name: 'The sky chart', text: 'Everywhere you can sail to. Tap an isle to see how tough it is, and set a course. Skulls show how hard a fight to expect.' },
  { id: 'drift', opens: 'drift', name: 'Drifting isles', text: 'There’s always one going by. They’re good for gold and practice when the next isle in your story is too tough.' },
  { id: 'engine', opens: 'engine', name: 'Under the tavern', text: 'Something in the cellar has been humming for years. Tap your Hall and try the door. Each lord on the way turns out to have a piece of it.' },
  { id: 'build', opens: 'build', name: 'Building', text: 'Tap Build, choose something, then tap a green spot. You can move a building later for nothing. A small ! means that it could be better.' },
  { id: 'wages', opens: 'gear', name: 'Wages and gear', text: 'Heroes keep a share of every trip. Of an evening they spend it on better weapons and armour, if there’s a Smithy to sell them any. You can always chip in.' },
  { id: 'skills', opens: 'gear', name: 'Skills', text: 'A level brings a point to spend on one of three paths. The last skill on a path changes a hero’s trick. Starting again costs nothing.' },
  { id: 'games', opens: 'games', name: 'Evening games', text: 'Two are on offer each evening: look for the red dice. They pay in gold, practice, potions or a better supper.' },
  { id: 'shops', opens: 'shops', name: 'Shops', text: 'Each trip a shop makes goods, and travellers buy them, even while you’re away. The gold waits in the till until you collect it. Inside, every part can be improved.' },
  { id: 'merchant', opens: 'merchant', name: 'The travelling merchant', text: 'He moors at your Market every few days, with things you won’t find in the shops. You can swap timber and crystal there too.' },
  { id: 'deeds', opens: 'deeds', name: 'Deeds and renown', text: 'Deeds are for the long run: collect them here, beside your goals. They add to your renown, and the better known you are, the more people come to buy.' },
  { id: 'errands', opens: 'errands', name: 'Errands', text: 'Send a hero off from their own page. Errands run on the real clock, whether the game’s open or not, and everyone comes back with a story.' },
  { id: 'raids', opens: 'raids', name: 'Raids', text: 'Raiders are seen on the chart days before they come. Face them when you’re ready: early pays more. Place your heroes, set a trap or two, and let them land. Losing costs some gold and nothing else.' },
  { id: 'orders', opens: 'orders', name: 'Orders', text: 'People ask for so many of something, by a certain day. If your shop has made enough of them, fill the order for a good price. Missing one costs nothing.' },
  { id: 'wayside', opens: 'wayside', name: 'Quiet isles', text: 'A trip with nobody to fight. Tap what you’d like gathered first. Somebody lives on each, and they may come home with you.' },
  { id: 'hunt', opens: 'hunt', name: 'The Long Hunt', text: 'Send up to five heroes to camp in the Wilds. They fight by themselves, whether you watch or not, and foes always come back. While you watch, tap any chests that turn up: they don’t stay long.' },
  { id: 'hall', opens: 'hall2', name: 'A bigger Hall', text: 'Tap your Hall to raise it. A Keep takes four to a party, opens more spots to build on, and lets buildings and shops reach level 2.' },
  { id: 'treasures', opens: 'treasures', name: 'Heroes’ treasures', text: 'From level 5, each hero is looking for something of their own. Their page says what they need to do to find it. It makes them stronger for good.' },
  { id: 'landmarks', opens: 'levels', name: 'Landmarks', text: 'An isle you’ve won has a landmark that helps the whole town, and room for two buildings. Tap it to make it better.' },
  { id: 'today', opens: 'today', name: 'Today’s Isle', text: 'The same for everybody, and different every day. You’re scored on how quickly and how neatly you win it.' },
  { id: 'books', opens: 'books', name: 'Books and keepsakes', text: 'Books are read in a Library, for a skill point each. Keepsakes are for a hero to carry. Both turn up in chests, and wait in the hold until you use them.' },
  { id: 'magic', opens: 'wizards', name: 'Magic', text: 'With a Wizards’ Tower you can cast Storm and Mend yourself. In a fight, tap Magic, choose a spell, then tap where it should land.' },
  { id: 'potions', opens: 'apothecary', name: 'Potions', text: 'Buy them at the Apothecary before you sail, and use them from Magic when things get hot. There’s only room to carry a few of each.' },
  { id: 'eggs', opens: 'nursery', name: 'Eggs', text: 'An egg found on an isle hatches in the Nursery after a few trips. Whatever comes out will follow one of your heroes about, and help.' },
  { id: 'table', opens: 'table', name: 'The long table', text: 'Gold to spare? Add a bench to the long table in your Citadel. Each makes everybody a little stronger, for as long as you like.' },
];
/** What can be looked up by now. */
export const known = (w) => HOW.filter((h) => w.step >= opensAt(h.opens));
/** What has just opened, on coming to a step: things to know about, and buildings that can now be put up. */
export function newAt(step) {
  return {
    how: step ? HOW.filter((h) => opensAt(h.opens) === step) : [],
    buildings: Object.keys(SKY.buildings).filter((t) => t !== 'inn' && step && opensAt(t) === step),
  };
}
