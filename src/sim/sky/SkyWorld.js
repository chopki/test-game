import { fitPiece, newLand } from './engine.js';
import { SKY } from '../config.js';
import { EventBus } from '../EventBus.js';
import { createRng } from '../rng.js';
import { trickReady, updateHelpers } from './abilities.js';
import { errandsHome } from './away.js';
import { BANTER, CAST, FIRESIDE } from './cast.js';
import { choose } from './events.js';
import { layDrift, layToday, pointTo, updateExpedition, win } from './expedition.js';
import { updateFoe } from './foes.js';
import { closer, together as spentTime } from './friends.js';
import { gamesTonight } from './games.js';
import { updateHero } from './minds.js';
import { apart, together } from './move.js';
import { begin, lookOut, prepare, updateRaid, updateRafts } from './raids.js';
import { settle, updateShip } from './ship.js';
import { claimChest, claimTask, perk, updateGoals } from './goals.js';
import { empty, look, stow, unload } from './hold.js';
import { collectHunt, huntCall, huntSend, huntSlain, huntStill, leaveHunt, newHunt, openFind, watchHunt } from './hunt.js';
import { canLearn } from './skills.js';
import { armour, forget, gives, levelCap, maxHp } from './stats.js';
import { STEPS, open, updateStory } from './story.js';
import { TREASURES } from './tales.js';
import { settle as stepOut } from './paths.js';
import { waysideToday, gatherAt } from './wayside.js';
import { finishShopping, merchantCalls, mind, minding, newShop, payWages, rivalCalls, rivalDone, spec, startEvening, stockCurio, stockMost, takeOrders, tradeFor, updateVisitors } from './town.js';

/**
 * Sky Isles: the state and rules of the game. Like World, it's plain JS with no DOM or drawing: `update(dt)` moves it on, the command methods
 * below change it, and `events` says what happened. What belongs to one part of the game has a file of its own (town, raids, friends, skills…).
 *
 * There are two scenes: 'home', and 'isle' while the party is out on an expedition (`exp`: see expedition.js). Home holds its breath meanwhile.
 * Home goes through phases: 'day' (so many trips), 'evening' (shops, the fire, games), and 'prep' then 'raid' when raiders are faced.
 * Heroes carry `at`: 'home', 'isle', 'ship', 'errand' or 'hunt'. `clock` gives the real time in milliseconds, for errands and time away.
 */
export class SkyWorld {
  /** `first`: the hero to begin with; without one there's nobody till start() is called (the choice at the bar). */
  constructor({ seed = 1, clock = () => Date.now(), first = null } = {}) {
    this.rng = createRng(seed);
    this.clock = clock;
    this.events = new EventBus();
    this.time = 0;
    this.scene = 'home';
    this.step = 0; // how far the story has come (story.js)
    this.first = null;
    this.day = 1;
    this.phase = 'day';
    this.tripsLeft = SKY.trips[0];
    this.tripsToday = 0;
    this.won = false;
    this.gold = SKY.startingGold;
    this.mats = { timber: 0, crystal: 0, scrap: 0 };
    this.nextId = 1;
    this.buildings = [];
    this.heroes = [];
    this.foes = [];
    this.shots = [];
    this.helpers = []; // Gerald
    this.rafts = [];
    this.queue = []; // raiders still to come: [{ t, load, from }]
    this.marks = []; // foe ids, first to strike first
    this.order = [...SKY.kinds];
    this.protectId = null;
    this.spells = Object.fromEntries(Object.keys(SKY.spells).map((k) => [k, 0]));
    this.keepsakes = []; // found, and not being carried
    this.polished = {}; // keepsake → 1 or 2
    this.met = []; // heroes who've been introduced
    this.fitted = []; // the pieces of the engine that are back in it, and the notes about them that have been read (engine.js)
    this.heard = [];
    this.drifts = 0; // drifting isles won
    this.called = 0; // and passed over for another
    this.books = 0; // found, not yet read
    this.booksFound = 0;
    this.eggs = 0;
    this.egg = null; // trips till the one in the Nursery hatches
    this.pets = [];
    this.ways = {}; // quiet isles: how many times each has been called at
    this.wayDay = 0; // and the day of the last
    this.regulars = []; // visitors met out there, who call at the shops now
    this.recipes = ['stew'];
    this.meal = null; // { id, trips, times }
    this.stock = 0; // a good night at the big pot makes the next meal better
    this.potions = {};
    this.trophies = [];
    this.deeds = [];
    this.rival = null; // { from, need } while Mr Grimble's in town
    this.rivalDay = 0;
    this.rivalWins = 0;
    this.benches = 0; // at the long table (SKY.table)
    this.tasks = []; // goals whose rewards have been collected (goals.js)
    this.noted = []; // …and those that have been announced
    this.chests = []; // chapters whose chests have been opened
    this.hold = empty(); // the ship's (hold.js)
    this.lastHaul = null;
    this.fame = 0; // renown for things that happened once
    this.verses = 40;
    this.best = {}; // each mini game's best
    this.bonds = {};
    this.scenes = {}; // how many each pair has had
    this.duets = {}; // when each is ready again
    this.lately = []; // choices met, so they don't come round too soon
    this.orders = [];
    this.merchant = null;
    this.merchantDay = 0;
    this.boxDay = 0;
    this.curio = []; // what the Curio Shop has today
    this.visitors = [];
    this.visitWait = 6;
    this.raid = null;
    this.nextRaid = SKY.raids.first;
    this.captains = { grub: 0, corsair: 0, thistle: 0 };
    this.traps = [];
    this.evening = null;
    this.today = { date: '', best: 0, won: false };
    this.stats = { slain: 0, raids: 0, raidsLost: 0, errands: 0, trips: 0, evenings: 0, parts: 0, orders: 0, sold: 0, till: 0, bought: 0, gear: 0, scenes: 0, choices: 0, games: 0, royal: 0, fairs: 0, led: 0, marks: 0, tricks: 0, skills: 0, cooked: 0, minded: 0, posts: 0, casts: 0, drunk: 0, grown: 0, hold: 0 };
    this.isles = SKY.isles.map((def) => ({ id: def.id, def, x: 0, z: -40, state: 'wild', slot: null, level: 1 }));
    this.exp = null;
    this.hunt = newHunt();
    this.ship = { x: SKY.home.berth[0], z: SKY.home.berth[1], heading: 1, state: 'berth', t: 0, next: 0, dest: null, isle: null, crew: [], tow: null, tale: null, figurehead: null, landing: 0 };
    this.chat = null;
    this.chatWait = 6;
    this.hush = 0;
    const [hx, hz] = SKY.home.hall;
    this.hall = this.raise('hall', hx, hz, -1);
    this.raise('inn', ...SKY.home.plots[0], 0);
    if (first) this.start(first);
  }

  /** The choice at the bar: who the story begins with. */
  start(id) {
    if (this.heroes.length || !SKY.starters[id]) return false;
    this.first = id;
    this.join(id, { quiet: true });
    this.ship.dest = 'goblin';
    this.events.emit('began', { hero: this.hero(id) });
    return true;
  }

  // ---------------------------------------------------------------- questions

  isle(id) {
    return this.isles.find((i) => i.id === id);
  }

  hero(id) {
    return this.heroes.find((h) => h.id === id);
  }

  foe(id) {
    return this.foes.find((f) => f.id === id);
  }

  building(type) {
    return this.buildings.filter((b) => b.type === type);
  }

  /** How far a kind of building has grown: 0 if there's none. (For a shop: its works.) */
  level(type) {
    const b = this.building(type)[0];
    return b ? (b.shop ? b.shop.parts.works : b.level) : 0;
  }

  /** What a building gives of `what` at the level it's at. */
  gain(type, what) {
    const l = this.level(type);
    return l ? (SKY.buildings[type].grow?.[what]?.[l - 1] ?? 0) : 0;
  }

  /** What won isles' landmarks give of `what`, all together. */
  markGain(what) {
    return this.isles.reduce((n, i) => n + (i.state === 'home' ? (i.def.mark.grow[what]?.[i.level - 1] ?? 0) : 0), 0);
  }

  open(key) {
    return open(this, key);
  }

  /** The ground a unit stands on: its middle and how far one may go from it. */
  ground(u) {
    if (u.at !== 'isle' || !this.exp) return { x: 0, z: 0, r: SKY.home.r * 0.93 };
    const n = this.exp.nodes[u.node];
    return { x: n.x, z: n.z, r: n.r * 0.88 };
  }

  /** The heroes out on the isle and on their feet. */
  party() {
    return this.heroes.filter((h) => h.alive && h.at === 'isle');
  }

  get partySize() {
    return SKY.hall[this.hall.level - 1].party + this.gain('shipyard', 'berths');
  }

  /** What a full day's trips bring in by themselves: the Hall, the Market and the isles. */
  get rent() {
    return Math.round(SKY.rent * this.hall.level + this.gain('mill', 'rent') + this.gain('fishery', 'rent') + this.gain('market', 'rent') * (this.captains.grub >= 3 ? 1.5 : 1) + this.markGain('rent'));
  }

  get tripsMost() {
    return SKY.trips[Math.min(this.day, SKY.trips.length) - 1];
  }

  get potionsMost() {
    const b = this.building('apothecary')[0];
    return SKY.potions.carry + perk(this, 'potions') + (b ? b.shop.parts.store + (spec(b)?.id === 'plenty' ? 2 : 0) : 0);
  }

  /** Is there a fight on that wants watching? */
  get fighting() {
    return this.foes.some((f) => f.alive && f.awake);
  }

  /** The isles that could be sailed to now: the next in the story, the drifting one, and today's. */
  get sights() {
    const list = this.isles.filter((i) => i.state === 'wild' && this.open(`isle:${i.id}`));
    if (this.open('drift')) list.push(this.drift());
    if (this.open('today')) list.push(this.todays());
    const way = waysideToday(this);
    if (way) list.push(way);
    return list;
  }

  /** A drifting isle, as tough as its number: the same one till it's been won, or another's called. */
  drift() {
    const n = this.drifts, key = `${n}/${this.called}`;
    if (this._drift?.key !== key) this._drift = Object.assign(layDrift(n, this.called), { key });
    return this._drift;
  }

  /** Today's isle: the same for everybody, whatever day it is. */
  todays() {
    const d = new Date(this.clock()), date = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    if (this._today?.date !== date) this._today = layToday(date);
    if (this.today.date !== date) this.today = { date, best: 0, won: false };
    return this._today;
  }

  sight(id) {
    return this.sights.find((i) => i.id === id);
  }

  /** The crew who could go now. */
  crewReady() {
    return this.heroes.filter((h) => h.alive && ['home', 'ship'].includes(h.at) && this.ship.crew.includes(h.id));
  }

  /** Every plot there is just now: at home, then two on each isle that's been won. */
  plots() {
    const { plots, plotHall, isle } = SKY.home;
    const list = plots.map(([x, z], i) => ({ i, x, z, need: plotHall[i], isle: null }));
    this.isles.forEach((q, k) => q.slot && this.ship.tow !== q.id && isle.plots.forEach(([dx, dz], j) => list.push({ i: plots.length + k * isle.plots.length + j, x: q.x + dx, z: q.z + dz, need: 1, isle: q.id })));
    const land = newLand(this);
    land?.plots.forEach(([dx, dz], j) => list.push({ i: land.first + j, x: land.at[0] + dx, z: land.at[1] + dz, need: 1, isle: null }));
    return list;
  }

  /** Fit a piece of the engine that's come home. */
  fitPiece(id) {
    return fitPiece(this, id);
  }

  plotOpen(i) {
    const p = this.plots().find((q) => q.i === i);
    return Boolean(p) && p.need <= this.hall.level && !this.buildings.some((b) => b.plot === i);
  }

  canBuild(type) {
    const def = SKY.buildings[type];
    return this.open(type) && (def.hall ?? 1) <= this.hall.level && !this.building(type).length;
  }

  trickReady(h) {
    return trickReady(this, h);
  }

  /** What raising a building (not a shop) a level costs, or null. `need` is the Hall level it waits for. */
  growCost(b) {
    if (b.type === 'hall' || b.shop || b.level >= 3) return null;
    const G = SKY.grow, l = b.level - 1;
    return { gold: Math.round((b.def.cost * G.cost[l]) / 5) * 5, timber: G.timber[l], crystal: G.crystal[l], need: b.level + 1 };
  }

  /** And a won isle's landmark. */
  markCost(i) {
    if (i.state !== 'home' || i.level >= 3) return null;
    const k = 1 + SKY.isles.indexOf(i.def) * 0.3;
    return { gold: Math.round(([260, 900][i.level - 1] * k) / 10) * 10, timber: [8, 18][i.level - 1], crystal: [4, 14][i.level - 1], need: i.level + 1 };
  }

  canPay(c) {
    return this.gold >= (c.gold ?? c.cost ?? 0) && this.mats.timber >= (c.timber ?? 0) && this.mats.crystal >= (c.crystal ?? 0);
  }

  // ---------------------------------------------------------------- commands: each says whether it was done

  build(type, plot) {
    if (!SKY.buildings[type] || this.phase !== 'day' || !this.canBuild(type) || !this.plotOpen(plot) || !this.pay({ gold: SKY.buildings[type].cost })) return false;
    const p = this.plots().find((q) => q.i === plot);
    this.events.emit('built', { building: this.raise(type, p.x, p.z, plot, p.isle) });
    if (type === 'curio') stockCurio(this);
    this.changed();
    return true;
  }

  sell(id) {
    const b = this.buildings.find((q) => q.id === id);
    if (!b || b.type === 'hall' || b.shop || this.phase !== 'day') return false;
    this.earn(Math.round(b.def.cost * SKY.sellBack), b);
    this._remove(b);
    this.changed();
    return true;
  }

  /** Pick a building up and put it down on another plot. */
  move(id, plot) {
    const b = this.buildings.find((q) => q.id === id), p = this.plots().find((q) => q.i === plot);
    if (!b || b.type === 'hall' || !p || !this.plotOpen(plot) || this.phase !== 'day') return false;
    Object.assign(b, { x: p.x, z: p.z, plot, isle: p.isle, age: 0 });
    this.events.emit('built', { building: b, moved: true });
    return true;
  }

  grow(id) {
    const b = this.buildings.find((q) => q.id === id), c = b && this.growCost(b);
    if (!c || c.need > this.hall.level || !this.pay(c)) return false;
    b.level++;
    b.age = 0;
    this.stats.grown++;
    this.changed();
    this.events.emit('grown', { building: b });
    return true;
  }

  growMark(id) {
    const i = this.isle(id), c = i && this.markCost(i);
    if (!c || c.need > this.hall.level || !this.pay(c)) return false;
    i.level++;
    this.stats.grown++;
    this.changed();
    this.events.emit('markGrown', { isle: i });
    return true;
  }

  /** Moor a won isle somewhere else (whoever's there already swaps with it). */
  moor(id, slot) {
    const i = this.isle(id), S = SKY.home.towSlots;
    if (!i?.slot || !S[slot]) return false;
    const other = this.isles.find((q) => q.slot === S[slot]);
    if (other) other.slot = i.slot;
    i.slot = S[slot];
    return true;
  }

  upgradeHall() {
    const next = SKY.hall[this.hall.level];
    if (!next || !this.open(`hall${this.hall.level + 1}`) || this.phase !== 'day' || !this.pay({ ...next, gold: next.cost })) return false;
    this.hall.level++;
    this.hall.hp = this.hall.maxHp = next.hp;
    this.changed();
    this.events.emit('hallRaised', { level: this.hall.level, name: next.name });
    return true;
  }

  /** What another bench at the long table costs, or null before there's a Citadel to put it in. */
  benchCost() {
    const T = SKY.table;
    return this.hall.level >= SKY.hall.length && this.open('table') ? { gold: Math.round((T.cost * T.more ** this.benches) / 10) * 10, timber: T.timber } : null;
  }

  /** One more bench: everybody's a little better for it. */
  addBench() {
    const c = this.benchCost();
    if (!c || !['day', 'evening'].includes(this.phase) || !this.pay(c)) return false;
    this.benches++;
    this.changed();
    this.events.emit('bench', { n: this.benches });
    return true;
  }

  /** A hero joins. `quiet`: without a word (at the start, or from a save). */
  join(id, { quiet = false, at = 'home', node = null, x = SKY.home.pier[0], z = SKY.home.pier[1] - 0.5, line = 'join' } = {}) {
    if (this.hero(id)) return this.hero(id);
    const who = CAST[id], def = SKY.heroes[id];
    const h = {
      id, name: who.name, def, friend: who.friend, haunt: who.haunt, level: 1, xp: 0, skills: [0, 0, 0], books: 0, gear: { weapon: 0, armour: 0 }, purse: 0, keepsake: null, pet: null, treasure: 0, done: {}, errand: null,
      at, node, crossing: null, bound: null, x: quiet ? who.haunt[0] : x, z: quiet ? who.haunt[1] : z, hp: def.hp, maxHp: def.hp, alive: true, goal: 'idle', target: null, post: null,
      cooldown: 0, swing: 9, hurt: 9, retarget: 0, wait4: 0, asked: false, guard: 0, guardBy: 0, haste: 0, hasteBy: 0, spin: 0, cheer: quiet ? 0 : 2, streak: 0, streakT: 0, mendT: 0, blows: 0, risen: false, revived: false, smokeT: 0,
      face: 1, away: false, moving: false, wait: 1, tx: who.haunt[0], tz: who.haunt[1], atHaunt: quiet, speech: null,
    };
    // Whoever joins on the road is a level behind the best of you, not back at the start.
    const best = Math.max(1, ...this.heroes.map((q) => q.level));
    if (!quiet && best > 2) (h.level = best - 1), (h.xp = SKY.growth.xp[h.level - 2]);
    this.heroes.push(h);
    this.refit(h);
    h.hp = h.maxHp;
    if (at === 'home' && this.ship.crew.length < this.partySize && this.ship.state === 'berth') this.ship.crew.push(id);
    // (Someone left at the bar that first night has something to say about it.)
    const passed = this.first && line === 'join' && SKY.starters[id] && id !== this.first;
    if (!quiet) this.say(h, passed ? 'passed' : line, true);
    if (!this.met.includes(id)) this.met.push(id);
    if (!quiet) this.events.emit('joined', { hero: h, line: passed ? 'passed' : line });
    return h;
  }

  /** Who's waiting to be found on an isle: whoever it's known for, or else someone who was left at the bar. */
  lostOn(isle) {
    const id = isle.def.hero;
    if (!id) return null;
    return [id, 'gwen', 'osric', 'merrick', 'bjorn'].find((q) => !this.hero(q)) ?? null;
  }

  /** Work out a hero's health afresh after a level, a skill or something new to carry. */
  refit(h) {
    h._gives = null;
    const max = maxHp(this, h);
    h.hp = Math.max(1, h.hp + max - h.maxHp);
    h.maxHp = max;
  }

  /** Something that helps everybody has changed. */
  changed() {
    forget(this);
    for (const h of this.heroes) this.refit(h);
  }

  /** Learn the next skill on a hero's path `i`. */
  learnSkill(id, i) {
    const h = this.hero(id);
    if (!h || !canLearn(h, i)) return false;
    h.skills[i]++;
    this.stats.skills++;
    this.changed();
    h.cheer = 1.5;
    this.events.emit('skill', { hero: h, path: i, n: h.skills[i] });
    return true;
  }

  /** Take every point back, for nothing. */
  unlearn(id) {
    const h = this.hero(id);
    if (!h || this.scene !== 'home' || !h.skills.some(Boolean)) return false;
    h.skills = [0, 0, 0];
    this.changed();
    return true;
  }

  drillCost(h) {
    return SKY.growth.drill.cost * h.level;
  }

  /** Pay for a day's hard drill at the Training Yard. */
  drill(id) {
    const h = this.hero(id), G = SKY.growth;
    if (!h || h.at !== 'home' || !h.alive || h.level > G.xp.length || h.drilled === this.day || !this.level('warriors') || !this.pay({ gold: this.drillCost(h) })) return false;
    h.drilled = this.day;
    this.learn(h, ((G.xp[h.level - 1] - (G.xp[h.level - 2] ?? 0)) * G.drill.part) / (1 + (gives(this, h).xp ?? 0)));
    h.cheer = 0.8;
    return true;
  }

  /** Give a hero a keepsake to carry (or take it back: null); what they had goes back in the box. */
  carry(id, keepsake) {
    const h = this.hero(id);
    if (!h || this.scene !== 'home' || (keepsake && !this.keepsakes.includes(keepsake))) return false;
    if (h.keepsake) this.keepsakes.push(h.keepsake);
    if (keepsake) this.keepsakes.splice(this.keepsakes.indexOf(keepsake), 1);
    h.keepsake = keepsake;
    this.refit(h);
    return true;
  }

  polishCost(k) {
    const n = (this.polished[k] ?? 0) + 1, P = SKY.polish, b = this.building('curio')[0];
    if (!b || n > 2) return null;
    const half = spec(b)?.id === 'shiny' ? 0.5 : 1;
    return { gold: Math.round(P.cost[n] * half * (1 - 0.1 * b.shop.parts.bench)), crystal: Math.ceil(P.crystal[n] * half), works: n };
  }

  /** Polish a keepsake at the Curio Shop, whoever's carrying it. */
  polish(k) {
    const c = this.polishCost(k), has = this.keepsakes.includes(k) || this.heroes.some((h) => h.keepsake === k);
    if (!c || !has || this.level('curio') < c.works || !this.pay(c)) return false;
    this.polished[k] = c.works;
    this.changed();
    return true;
  }

  /** Read a book: a skill point for whoever does. */
  readBook(id) {
    const h = this.hero(id);
    if (!h || !this.books || !this.level('library') || h.books >= SKY.growth.books || h.at !== 'home') return false;
    this.books--;
    h.books++;
    h.cheer = 1.2;
    this.events.emit('read', { hero: h });
    return true;
  }

  /** A creature goes to live with a hero (one each). */
  givePet(id, pet) {
    const h = this.hero(id);
    if (!h || (pet && !this.pets.includes(pet))) return false;
    for (const q of this.heroes) if (q.pet === pet) (q.pet = null), this.refit(q);
    h.pet = pet;
    this.refit(h);
    return true;
  }

  // ---- things found
  keepsakesLeft() {
    const have = [...this.keepsakes, ...this.heroes.map((h) => h.keepsake)];
    return Object.keys(SKY.keepsakes).filter((k) => !have.includes(k));
  }

  /** Something small and wonderful turns up: one nobody has yet, while there are any. */
  findKeepsake() {
    const fresh = this.keepsakesLeft();
    if (!fresh.length) return null;
    const k = this.rng.pick(fresh);
    this.keepsakes.push(k);
    this.exp?.tally.found.push(SKY.keepsakes[k].name);
    stow(this, 'keepsake', k);
    return k;
  }

  booksLeft() {
    return Object.keys(CAST).length * SKY.growth.books - this.booksFound;
  }

  findBook() {
    if (this.booksLeft() <= 0) return false;
    this.books++;
    this.booksFound++;
    this.exp?.tally.found.push('A book');
    stow(this, 'book');
    return true;
  }

  petsLeft() {
    return Object.keys(SKY.pets).filter((p) => !SKY.pets[p].wild && !this.pets.includes(p)).slice(this.eggs + (this.egg === null ? 0 : 1));
  }

  findEgg() {
    if (!this.petsLeft().length) return false;
    this.eggs++;
    this.exp?.tally.found.push('An egg');
    stow(this, 'egg');
    return true;
  }

  recipesLeft() {
    return Object.keys(SKY.meals.list).filter((r) => !this.recipes.includes(r));
  }

  findRecipe(id = null) {
    const left = this.recipesLeft();
    const r = id ? (left.includes(id) ? id : null) : left.length ? this.rng.pick(left) : null;
    if (!r) return null;
    this.recipes.push(r);
    this.exp?.tally.found.push(`Recipe: ${SKY.meals.list[r].name}`);
    stow(this, 'recipe', r);
    return r;
  }

  // ---- meals and potions
  /** Cook something for the next few trips. */
  cook(id) {
    const m = SKY.meals.list[id], b = this.building('kitchen')[0];
    if (!m || !b || !this.recipes.includes(id) || this.scene !== 'home' || !this.pay({ gold: m.cost })) return false;
    const best = spec(b)?.id;
    this.meal = { id, trips: SKY.meals.lasts + perk(this, 'meals') + this.gain('bakery', 'trips') + (best === 'hearty' ? 2 : 0) + (b.shop.parts.works > 1 ? 1 : 0), times: 1 + SKY.shops.bench * b.shop.parts.bench + (best === 'sweet' ? 0.5 : 0) + this.gain('bakery', 'good') + 0.4 * this.stock };
    this.stock = 0;
    this.stats.cooked++;
    if (this.hero('osric')) this.did(this.hero('osric'), 'meals', 1);
    this.changed();
    this.events.emit('cooked', { meal: m });
    return true;
  }

  potionCost(k) {
    return Math.round((SKY.potions.list[k].cost * (this.captains.thistle >= 3 ? 0.67 : 1)) / 2) * 2;
  }

  brew(k) {
    const p = SKY.potions.list[k];
    if (!p || this.level('apothecary') < p.works || (this.potions[k] ?? 0) >= this.potionsMost || !this.pay({ gold: this.potionCost(k) })) return false;
    this.potions[k] = (this.potions[k] ?? 0) + 1;
    return true;
  }

  /** Use a potion, wherever the fight is. */
  drink(k) {
    const p = SKY.potions.list[k], here = this.heroes.filter((h) => h.alive && h.at === this.scene), lead = here[0];
    if (!p || !(this.potions[k] > 0) || !lead || (k !== 'mend' && !this.fighting)) return false;
    this.potions[k]--;
    this.stats.drunk++;
    const b = this.building('apothecary')[0], up = 1 + (b ? SKY.shops.bench * b.shop.parts.bench + (spec(b)?.id === 'strong' ? 0.4 : 0) : 0) + (k === 'mend' ? this.gain('herbalist', 'strong') : 0);
    if (p.heal) for (const h of here) this.mend(h, h.maxHp * p.heal * up);
    const foes = this.foes.filter((f) => f.alive && f.awake);
    if (p.hold) for (const f of foes) f.held = p.hold * up * (f.def.lord || f.def.captain ? 0.5 : 1);
    if (p.damage) for (const f of foes) this.hurt(f, p.damage * up * (1 + 0.1 * (Math.max(...here.map((h) => h.level)) - 1)), null);
    if (k === 'zest') for (const h of here) h.wait4 = 0;
    this.events.emit('drunk', { potion: k, foes, here });
    return true;
  }

  // ---- the ship
  toggleCrew(id) {
    const s = this.ship;
    if (s.state !== 'berth') return false;
    if (this.hero(id)?.at === 'hunt') this.callHunters(id); // (back at once, for this)
    if (s.crew.includes(id)) s.crew = s.crew.filter((q) => q !== id);
    else if (s.crew.length < this.partySize && this.hero(id)?.at === 'home') {
      const b = minding(this, id);
      if (b) mind(this, b.id, null);
      s.crew.push(id);
    } else return false;
    return true;
  }

  chooseIsle(id) {
    if (this.ship.state !== 'berth' || !this.sight(id)) return false;
    this.ship.dest = id;
    return true;
  }

  setFigurehead(id) {
    if (!this.level('shipyard') || !SKY.figureheads[id]) return false;
    this.ship.figurehead = id;
    this.changed();
    return true;
  }

  /** Have the Observatory call a different drifting isle closer: free once a day when it's as big as it gets. */
  callAnother() {
    if (!this.level('watch') || !this.open('drift')) return false;
    const free = this.level('watch') >= 3 && this.calledDay !== this.day;
    if (!free && !this.pay({ gold: SKY.drift.call })) return false;
    if (free) this.calledDay = this.day;
    this.called++;
    return true;
  }

  /** Why the ship can't go, if she can't: 'raid', 'trips', 'crew' or 'isle'. */
  get stuck() {
    if (this.raid?.here) return 'raid';
    if (this.phase !== 'day' || this.tripsLeft < 1) return 'trips';
    if (!this.sight(this.ship.dest)) return 'isle';
    return this.crewReady().length ? null : 'crew';
  }

  sail() {
    const s = this.ship, isle = this.sight(s.dest);
    if (this.stuck || s.state !== 'berth' || this.scene !== 'home') return false;
    // The first time, somebody else would like to come.
    const partner = SKY.starters[this.first];
    if (!this.stats.trips && partner && !this.hero(partner)) this.join(partner, { x: SKY.home.pier[0] - 0.6, z: SKY.home.r * 0.55, line: 'boards' });
    Object.assign(s, { state: 'boarding', t: 0, isle });
    this.chat = null;
    for (const h of this.heroes) h.risen = h.revived = false;
    this.events.emit('boarding', { isle });
    return true;
  }

  /** Call the party back to the ship, and home: when it's won, or when it's gone wrong. */
  recall() {
    const s = this.ship;
    if (s.state !== 'landed') return false;
    s.state = 'gather';
    s.t = 0;
    this.events.emit('recalled', { won: this.exp.won });
    return true;
  }

  /** Point the party to an islet it can see. */
  goTo(node) {
    const ok = pointTo(this, node);
    if (ok !== false) this.stats.led++;
    return ok;
  }

  /** On a quiet isle: what to gather next. */
  gather(i) {
    return gatherAt(this, i);
  }

  /** Answer something met on the way. */
  choose(node, option) {
    const n = this.exp?.nodes[node];
    return n?.choice ? choose(this, n, option) : null;
  }

  setAuto(on) {
    if (this.exp) this.exp.auto = on;
  }

  /** Ask a hero to use their trick now. */
  trick(id) {
    const h = this.hero(id);
    if (!h || !trickReady(this, h)) return false;
    h.asked = true;
    this.stats.tricks++;
    return true;
  }

  /** Mark a foe to strike next (up to three), or take its mark away. */
  mark(id) {
    const f = this.foe(id);
    if (!f?.alive) return false;
    if (this.marks.includes(id)) this.marks = this.marks.filter((q) => q !== id);
    else {
      if (this.marks.length >= SKY.targets.maxMarks) this.marks.shift();
      this.marks.push(id);
      this.stats.marks++;
      // A mark on an islet the party can see is also where to go.
      if (this.exp && f.node !== this.exp.goal) pointTo(this, f.node);
    }
    for (const h of this.heroes) h.retarget = 0;
    this.events.emit('marked', { foe: f });
    return true;
  }

  clearMarks() {
    this.marks = [];
  }

  /** Move a kind of foe to the front of the standing order. */
  strikeFirst(kind) {
    if (!this.order.includes(kind)) return;
    this.order = [kind, ...this.order.filter((k) => k !== kind)];
    for (const h of this.heroes) h.retarget = 0;
  }

  /** Ask heroes to look after a building or a hero (or nobody, if it's them already). */
  protect(id) {
    this.protectId = this.protectId === id ? null : id;
    for (const h of this.heroes) h.retarget = 0;
  }

  canCast() {
    return this.level('wizards') > 0;
  }

  cast(spell, x, z) {
    const def = SKY.spells[spell];
    if (!def || !this.canCast() || this.spells[spell] > 0) return false;
    this.stats.casts++;
    const mark = this.isle('crystal').state === 'home' ? this.markGain('spells') : 1;
    this.spells[spell] = def.cooldown * mark * this.gain('wizards', 'wait');
    const near = (u) => Math.hypot(u.x - x, u.z - z) < def.radius + (u.def.size ?? 1) * 0.3;
    const up = (1 + 0.25 * (this.hall.level - 1) + 0.05 * this.drifts) * this.gain('wizards', 'power');
    if (def.damage) for (const f of this.foes.filter((q) => q.alive && near(q))) this.hurt(f, def.damage * up, null);
    if (def.heal) for (const u of [...this.heroes, ...(this.scene === 'home' ? this.buildings : [])]) if (u.alive && ['home', 'isle'].includes(u.at) && near(u)) this.mend(u, def.heal * up);
    this.events.emit('cast', { spell, x, z, radius: def.radius });
    return true;
  }

  // ---- the Long Hunt
  sendHunting(ids) {
    return huntSend(this, ids);
  }

  /** Call a hunter home, or everybody. */
  callHunters(id = null) {
    return huntCall(this, id);
  }

  collectHunt() {
    return collectHunt(this);
  }

  watchHunt() {
    return watchHunt(this);
  }

  leaveHunt() {
    return leaveHunt(this);
  }

  /** On the hunt: open a chest that's turned up. */
  openFind(id) {
    return openFind(this, id);
  }

  // ---- goals, and the hold
  claimTask(id) {
    return claimTask(this, id);
  }

  claimChest(id) {
    return claimChest(this, id);
  }

  lookInHold() {
    return look(this);
  }

  // ---- days and evenings
  /** Enough for one day: light the lamps. */
  callItADay() {
    if (this.phase !== 'day' || this.ship.state !== 'berth' || this.scene !== 'home' || this.raid?.here || this.step < 2) return false;
    startEvening(this);
    return true;
  }

  /** Back from a save made of an evening: the lamps are still lit. */
  resumeEvening() {
    const seen = this.stats.evenings, bonds = { ...this.bonds };
    startEvening(this);
    this.stats.evenings = seen;
    this.bonds = bonds;
  }

  gamesTonight() {
    return gamesTonight(this);
  }

  closer(a, b, by) {
    closer(this, a, b, by);
  }

  takeOrders() {
    takeOrders(this);
  }

  prepareRaid() {
    if (this.raid && this.hunt.party.length && this.scene === 'home') this.callHunters(); // (all hands)
    return prepare(this);
  }

  beginRaid() {
    return begin(this);
  }

  /** Part of the day's gone: a trip, or a raid. */
  useTrip() {
    this.tripsLeft--;
    this.tripsToday++;
  }

  /** Morning. (After a day with nothing done in it, nothing's changed but the light.) */
  nextDay() {
    if (this.phase !== 'evening') return false;
    finishShopping(this);
    const part = Math.min(1, this.tripsToday / this.tripsMost), news = { rent: 0, timber: 0, crystal: 0, day: this.day };
    this.evening = null;
    this.phase = 'day';
    if (part > 0) {
      rivalDone(this);
      news.rent = Math.round(this.rent * part);
      news.timber = this.markGain('timber') + this.gain('carpenter', 'timber');
      news.crystal = this.markGain('crystal');
      this.earn(news.rent, this.hall);
      this.haul(news, null);
      this.day++;
      news.day = this.day;
      this.tripsLeft = this.tripsMost;
      this.tripsToday = 0;
      if (this.isle('frost').state === 'home' && this.rng.next() < this.markGain('eggs')) news.egg = this.findEgg();
      // A bottle or two from the herb garden, and whatever's in the nets.
      const tonic = Math.min(this.gain('herbalist', 'tonic'), this.potionsMost - (this.potions.mend ?? 0));
      if (tonic > 0) this.potions.mend = (this.potions.mend ?? 0) + (news.tonic = tonic);
      if (this.rng.next() < this.gain('fishery', 'net')) this.rng.next() < 0.4 && this.keepsakesLeft().length ? (news.net = this.findKeepsake()) : this.haul({ [(news.netted = this.rng.pick(['timber', 'crystal']))]: 3 }, null);
      takeOrders(this);
      merchantCalls(this);
      rivalCalls(this);
      stockCurio(this);
      lookOut(this);
    } else this.tripsLeft = this.tripsMost;
    for (const h of this.heroes) if (h.at === 'home') Object.assign(h, { hp: h.maxHp, alive: true, goal: 'idle', wait: this.rng.range(0, 2), tx: h.haunt[0], tz: h.haunt[1] });
    this.events.emit('morning', news);
    return true;
  }

  // ---------------------------------------------------------------- time

  update(dt) {
    if (huntStill(this, dt)) return; // (something big's making an entrance)
    this.time += dt;
    this.hush -= dt;
    for (const k in this.spells) this.spells[k] = Math.max(0, this.spells[k] - dt);
    for (const u of [...this.heroes, ...this.foes]) if (u.speech && (u.speech.t -= dt) <= 0) u.speech = null;
    updateShip(this, dt);
    if (this.scene === 'home') this._home(dt);
    else updateExpedition(this, dt);
    for (const h of this.heroes) if (this.scene === 'home' || h.at !== 'home') updateHero(this, h, dt);
    for (const f of this.foes) updateFoe(this, f, dt);
    updateHelpers(this, dt);
    this._updateShots(dt);
    this._spread(dt);
    updateGoals(this, dt);
    this.foes = this.foes.filter((f) => f.alive || (f.gone += dt) < 1.2);
    this.marks = this.marks.filter((id) => this.foe(id)?.alive);
    if (this.protectId && ![...this.buildings, ...this.heroes].some((u) => u.id === this.protectId && u.alive)) this.protectId = null;
  }

  _home(dt) {
    if (this.phase === 'raid') updateRaid(this, dt);
    else if (this.phase === 'evening') this._evening(dt);
    updateRafts(this, dt);
    updateVisitors(this, dt);
    this._updateBuildings(dt);
    settle(this, dt);
    this._chat(dt);
    if (!this.heroes.length) return;
    updateStory(this);
    if (this.phase !== 'day' || this.ship.state !== 'berth') return;
    for (const tale of errandsHome(this)) this.events.emit('errandHome', tale);
    if (this.tripsLeft < 1 && !this.raid?.here) startEvening(this);
  }

  /** Round the fire: now and then somebody says something. */
  _evening(dt) {
    const E = this.evening;
    E.t += dt;
    if ((E.fireside -= dt) > 0) return;
    E.fireside = this.rng.range(6, 11);
    const list = FIRESIDE.filter(([id]) => this.hero(id)?.goal === 'fire' && E.said !== id);
    if (!list.length) return;
    const [id, text] = this.rng.pick(list);
    E.said = id;
    this.say(this.hero(id), text, true);
  }

  _updateBuildings(dt) {
    for (const b of this.buildings) {
      b.age += dt;
      b.hurt += dt;
      const attack = b.type === 'hall' ? SKY.hallAttack : b.def.attack;
      if (this.phase !== 'raid' || !attack || b.shut || (b.cooldown -= dt) > 0) continue;
      const list = this.foes.filter((f) => f.alive && apart(f, b) < attack.range);
      if (!list.length) continue;
      const rank = (f) => (this.marks.includes(f.id) ? this.marks.indexOf(f.id) : 9);
      b.cooldown = attack.every;
      this.shoot('arrow', b, list.sort((p, q) => rank(p) - rank(q) || apart(p, b) - apart(q, b))[0], attack.damage * b.level, { from: b.type === 'hall' ? 3 : 2.6 });
    }
  }

  // ---------------------------------------------------------------- talk

  /** `h` says one of their lines of a kind (or `kind` itself, if it's words). Not all at once, unless it `matters`. */
  say(h, kind, matters = false) {
    if (!matters && this.hush > 0) return;
    const lines = CAST[h.id][kind];
    const text = Array.isArray(lines) ? this.rng.pick(lines) : lines ?? kind;
    h.speech = { text, t: 1.6 + text.length * 0.045 };
    this.hush = 3.2;
  }

  /** By day, now and then two of them fall to talking. */
  _chat(dt) {
    const c = this.chat;
    if (c) {
      c.t += dt;
      if (this.ship.state !== 'berth' || this.phase !== 'day' || c.t > 16) return void (this.chat = null);
      if (c.said === 0 && (apart(c.a, c.b) < 1.1 || c.t > 9)) (c.said = 1), (c.t = 9), this.say(c.a, c.lines[0], true);
      else if (c.said === 1 && c.t > 9 + 1.3 + c.lines[0].length * 0.045) (c.said = 2), this.say(c.b, c.lines[1], true);
      else if (c.said === 2 && c.t > 14.5) this.chat = null;
      return;
    }
    if (this.phase !== 'day' || this.ship.state !== 'berth' || (this.chatWait -= dt) > 0) return;
    this.chatWait = this.rng.range(14, 26);
    const free = (id) => this.heroes.find((h) => h.id === id && h.at === 'home' && h.alive && ['idle', 'rest'].includes(h.goal) && !minding(this, id));
    const pairs = BANTER.filter(([a, b], i) => i !== this.lastChat && free(a) && free(b));
    if (!pairs.length) return;
    const pick = this.rng.pick(pairs);
    this.lastChat = BANTER.indexOf(pick);
    this.chat = { a: free(pick[0]), b: free(pick[1]), lines: pick.slice(2), said: 0, t: 0 };
  }

  // ---------------------------------------------------------------- fighting

  /** Loose a shot at `target`; it lands on them wherever they've got to. */
  shoot(kind, by, target, damage, { from = 0.75, splash = 0, delay = 0, then = null } = {}) {
    this.shots.push({ id: this.nextId++, kind, x: by.x, z: by.z, y: from, target, damage, splash: splash ?? 0, by, t: -delay, then });
  }

  _updateShots(dt) {
    const speed = { arrow: 10, great: 14, bolt: 7, curse: 6, fire: 5, light: 8, thorn: 8, stone: 7, ball: 11 };
    for (const s of this.shots) {
      s.t += dt;
      if (s.t < 0) continue;
      const { target } = s;
      const ty = (target.def.fly ?? 0) + 0.45, dx = target.x - s.x, dz = target.z - s.z, dy = ty - s.y, d = Math.hypot(dx, dz, dy), step = speed[s.kind] * dt;
      if (d > step && s.t < 4) {
        (s.x += (dx / d) * step), (s.z += (dz / d) * step), (s.y += (dy / d) * step);
        s.dir = [dx / d, dy / d, dz / d];
        continue;
      }
      s.done = true;
      this.events.emit('hit', { kind: s.kind, x: target.x, z: target.z, y: ty });
      this.hurt(target, s.damage, s.by);
      s.then?.(target);
      if (!s.splash) continue;
      for (const u of s.by.foe ? [...this.heroes, ...(this.scene === 'home' ? this.buildings : [])] : this.foes) if (u !== target && u.alive && together(u, target) && apart(u, target) < s.splash) this.hurt(u, s.damage * 0.5, s.by);
    }
    this.shots = this.shots.filter((s) => !s.done);
  }

  /** Take `damage` off a hero, foe or building; `by` is the one who did it, if anyone. */
  hurt(u, damage, by) {
    if (!u.alive || u.at === 'ship') return;
    const hero = Boolean(u.def.ability);
    const d = Math.min(u.hp, damage * (hero ? 1 - armour(this, u) : 1));
    u.hp -= d;
    u.hurt = 0;
    if (u.foe) {
      this.wake(u);
      if (by && !by.plot && by.def.ability) {
        u.lastHitBy = by;
        if (this.exp) this.exp.tally.by[by.id] = (this.exp.tally.by[by.id] ?? 0) + d;
      }
    } else if (hero && by?.foe && gives(this, u).thorns && apart(u, by) < 2.5) this.hurt(by, damage * gives(this, u).thorns, u);
    if (u.hp > 0.01) return;
    u.hp = 0;
    u.alive = false;
    if (u.foe) this._slain(u, by);
    else if (hero) this._fallen(u);
    else this._razed(u);
  }

  /** Give health back; `softly` without a flourish. */
  mend(u, hp, softly = false, by = null) {
    if (!u.alive || u.hp >= u.maxHp) return;
    if (by) this.did(by, 'mended', Math.min(hp, u.maxHp - u.hp));
    u.hp = Math.min(u.maxHp, u.hp + hp);
    if (!softly) this.events.emit('mended', { who: u, hp: Math.round(hp) });
  }

  _slain(f, by) {
    f.gone = 0;
    this.stats.slain++;
    const hero = by?.def.ability ? by : null;
    const purse = hero ? (hero.def.purse ?? 0) + (gives(this, hero).purse ?? 0) : 0;
    const pay = this.exp?.hunt ? SKY.hunt.pay : { gold: 1, xp: 1 }, coin = f.def.gold * (1 + purse) * pay.gold;
    this.earn(this.exp?.hunt ? Math.floor(coin + this.rng.next()) : Math.round(coin), f);
    if (hero?.def.streak) (hero.streak = Math.min(hero.def.streak.max, hero.streak + 1)), (hero.streakT = hero.def.streak.lasts);
    if (hero) this.did(hero, 'slain', 1);
    const there = this.heroes.filter((h) => h.alive && h.at === f.at);
    for (const h of there) this.learn(h, ((f.def.xp * pay.xp) / (this.exp?.hunt ? 1 : Math.max(1, there.length))) * (h === hero && !this.exp?.hunt ? 1.6 : 1.1));
    if (this.exp) (this.exp.tally.slain++, (this.exp.tally.xp += f.def.xp * pay.xp));
    this.events.emit('slain', { foe: f });
    if (this.exp?.hunt) huntSlain(this, f, there);
    if (f.def.lord) for (const h of there) this.did(h, 'lords', 1);
    if (f.def.lord && this.exp && !this.exp.won) {
      if (SKY.trophies[f.type] && !this.trophies.includes(f.type)) this.trophies.push(f.type), this.exp.tally.found.push(SKY.trophies[f.type].name), stow(this, 'trophy', f.type);
      win(this);
      this.events.emit('isleWon', { isle: this.exp.isle, lord: f });
    }
  }

  learn(h, xp) {
    const G = SKY.growth, cap = levelCap(this), was = h.xp;
    h.xp += xp * (1 + (gives(this, h).xp ?? 0));
    while (h.level < cap && h.xp >= G.xp[h.level - 1]) {
      h.level++;
      this.refit(h);
      this.events.emit('levelled', { hero: h, trick: h.level === G.ability, point: h.level <= G.points, master: h.level === G.master });
    }
    // (As far as they can go till another lord's beaten: the next level's worth is kept for them, and no more.)
    if (h.level >= cap) h.xp = Math.max(was, Math.min(h.xp, G.xp[h.level - 1] ?? h.xp));
    if (this.hunt.party.includes(h.id)) this.hunt.got.xp[h.id] = (this.hunt.got.xp[h.id] ?? 0) + h.xp - was;
  }

  /** Something a hero's done, that their treasure may be waiting on. */
  did(h, what, n) {
    const T = TREASURES[h.id];
    if (T.what !== what || h.treasure === 2 || h.level < 5 || !this.open('treasures')) return;
    h.treasure = 1;
    h.done[what] = (h.done[what] ?? 0) + n;
    if (h.done[what] < T.n) return;
    h.treasure = 2;
    this.refit(h);
    this.events.emit('treasure', { hero: h, treasure: T });
  }

  _fallen(h) {
    const rise = gives(this, h).rise;
    if (rise && !h.risen) {
      Object.assign(h, { risen: true, alive: true, hp: h.maxHp * Math.min(1, rise) });
      this.events.emit('risen', { hero: h });
      return;
    }
    h.goal = 'fallen';
    h.target = null;
    h.speech = null;
    if (this.exp) this.exp.tally.fallen++;
    this.events.emit('fell', { hero: h });
  }

  /** Knocked about in a raid: shut till it's over. If it's the Hall, they've won. */
  _razed(b) {
    b.shut = true;
    this.events.emit('razed', { building: b });
    if (b.type === 'hall') this.hallLost = true;
  }

  /** The party is home: count up how it went, and pay everybody. */
  homecoming(e) {
    this.stats.trips++;
    this.useTrip();
    const crew = this.heroes.filter((h) => h.at === 'ship');
    for (const h of crew) if (!h.alive) Object.assign(h, { alive: true, hp: h.maxHp * 0.3, goal: 'idle' });
    const bench = SKY.growth.bench + this.gain('warriors', 'bench');
    for (const h of this.heroes) if (h.at === 'home') this.learn(h, (e.tally.xp / Math.max(1, crew.length)) * bench);
    for (const h of crew) this.did(h, 'trips', 1);
    if (e.won && e.isle.def.fair) this.stats.fairs++;
    if (e.won && e.isle.drift) this.drifts++, crew.forEach((h) => this.did(h, 'drifts', 1));
    if (this.isle(this.ship.dest)?.state === 'home' || e.isle.drift || e.isle.today || e.quiet) this.ship.dest = null;
    if (e.won && e.isle.def.last) this.won = true;
    // What the hold makes room for, what the isle was good for, and wages.
    const hold = this.gain('shipyard', 'hold') + this.markGain('hold'), extra = Math.round(e.tally.gold * hold);
    this.hold.gold += extra;
    if (e.won) for (const [k, q] of Object.entries(e.isle.def.haul ?? {})) { const n = Math.round(q * (1 + hold)); this.hold[k] += n; e.tally[k] += n; }
    unload(this, e.isle);
    const wages = payWages(this, e.tally.gold, crew);
    this.gold -= wages;
    spentTime(this, crew, SKY.bonds.trip);
    if (this.meal && --this.meal.trips <= 0) this.meal = null;
    const second = this.secondCrew();
    let hatched = null;
    if (this.level('nursery')) {
      if (this.egg === null && this.eggs) this.eggs--, (this.egg = this.gain('nursery', 'hatch'));
      else if (this.egg !== null && --this.egg <= 0) {
        hatched = this.rng.pick(Object.keys(SKY.pets).filter((p) => !SKY.pets[p].wild && !this.pets.includes(p)));
        this.egg = null;
        this.pets.push(hatched);
        const alone = this.heroes.find((h) => !h.pet);
        if (alone) alone.pet = hatched;
      }
    }
    let prize = null, score = null;
    if (e.isle.today) {
      score = this.scoreOf(e);
      prize = e.won && !this.today.won ? SKY.today.prize : null;
      this.today.best = Math.max(this.today.best, score);
      if (prize) (this.today.won = true), this.earn(prize.gold, this.hall), this.haul(prize, null);
    }
    this.changed();
    for (const h of this.heroes) this.learn(h, 0); // (a lord beaten may be a level they'd been waiting for)
    tradeFor(this, Math.min(240, e.t));
    const star = Object.entries(e.tally.by).sort((a, b) => b[1] - a[1])[0];
    this.events.emit('homecoming', { isle: e.isle, won: e.won, tally: e.tally, star: star ? this.hero(star[0]) : null, minutes: e.t / 60, last: Boolean(e.won && e.isle.def.last), wages, extra, hatched, score, prize, second });
  }

  /** While you were out, whoever had nothing to do took the little ship round the nearer isles. */
  secondCrew() {
    const S = SKY.second, idle = this.heroes.filter((h) => h.at === 'home' && h.alive && !minding(this, h.id)).slice(0, S.most);
    if (this.level('shipyard') < 3 || idle.length < S.from) return null;
    const gold = Math.round((S.gold + S.each * idle.length) * (1 + 0.03 * Math.min(40, this.drifts)));
    this.earn(gold, this.hall);
    this.haul({ timber: S.timber, crystal: S.crystal }, null);
    for (const h of idle) this.learn(h, S.xp + 3 * h.level);
    return { crew: idle.map((h) => h.id), gold, timber: S.timber, crystal: S.crystal };
  }

  /** What a visit to today's isle is worth. */
  scoreOf(e) {
    const P = SKY.today.points;
    return Math.max(0, Math.round(e.tally.slain * P.foe + e.tally.chests * P.chest + e.tally.fallen * P.fallen + (e.won ? P.lord + Math.max(0, P.quick - e.t) : 0)));
  }

  /** Rouse everyone who's with `u`. */
  wake(u) {
    for (const f of this.foes) if (together(f, u) && (!this.exp?.hunt || f.pack === u.pack)) f.awake = true; // (on the hunt, only its own pack)
  }

  spawn(type, at, x, z, hpTimes = 1) {
    const def = SKY.foes[type], hp = Math.round(def.hp * hpTimes);
    const f = { id: this.nextId++, foe: true, type, def, force: hpTimes ** 0.62, at, node: null, x, z, home: [x, z], hp, maxHp: hp, alive: true, awake: false, target: null, cooldown: this.rng.range(0.2, 0.8), swing: 9, hurt: 9, retarget: 0, held: 0, squeeze: 0, slow: 0, sting: 0, sheep: 0, butts: 0, taunted: 0, dazed: 0, called: 0, face: -1, away: false, moving: false, timer: def.spawns?.every ?? def.heals?.every ?? 0, gone: 0, speech: null };
    this.foes.push(f);
    return f;
  }

  /** Nobody stands inside anybody else, inside a building, or over the edge. */
  _spread(dt) {
    const push = Math.min(1, dt * 6);
    const units = [...this.heroes, ...this.foes].filter((u) => u.alive && u.at === this.scene && !u.def.spawns && u.def.speed !== 0 && (u.crossing ?? null) === null);
    for (let i = 0; i < units.length; i++) {
      const a = units[i], ra = 0.27 * (a.def.size ?? 1);
      for (let j = i + 1; j < units.length; j++) {
        const b = units[j];
        if (!together(a, b) || Boolean(a.def.fly) !== Boolean(b.def.fly)) continue;
        const gap = ra + 0.27 * (b.def.size ?? 1), dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.01;
        if (d >= gap) continue;
        const m = ((gap - d) / d) * 0.5 * push, wa = a.def.kind === 'beast' ? 0.2 : 1, wb = b.def.kind === 'beast' ? 0.2 : 1;
        (a.x -= dx * m * wa), (a.z -= dz * m * wa), (b.x += dx * m * wb), (b.z += dz * m * wb);
      }
      if (a.at === 'home' && !a.def.fly) {
        stepOut(this, a, dt);
        continue;
      }
      const g = this.ground(a), dx = a.x - g.x, dz = a.z - g.z, d = Math.hypot(dx, dz), over = d - g.r * (a.def.fly ? 1.15 : 1);
      if (over > 0) (a.x -= (dx / d) * over), (a.z -= (dz / d) * over);
    }
  }

  // ---------------------------------------------------------------- odds and ends

  raise(type, x, z, plot, isle = null) {
    const def = type === 'hall' ? { name: 'Hall', cost: 0, size: 3 } : SKY.buildings[type];
    const hp = type === 'hall' ? SKY.hall[0].hp : def.hp;
    const b = { id: this.nextId++, type, def, at: 'home', x, z, plot, isle, level: 1, hp, maxHp: hp, alive: true, shut: false, cooldown: 0, hurt: 9, age: 0, shop: def.shop ? newShop() : null };
    if (b.shop) b.shop.stock = stockMost(b);
    this.buildings.push(b);
    return b;
  }

  _remove(b) {
    b.alive = false;
    this.buildings = this.buildings.filter((q) => q !== b);
  }

  /** Pay a cost ({ gold, timber, crystal }), if there's enough. */
  pay({ gold = 0, timber = 0, crystal = 0 }) {
    if (!this.canPay({ gold, timber, crystal })) {
      this.events.emit('poor', { gold, timber, crystal });
      return false;
    }
    this.gold -= gold;
    this.mats.timber -= timber;
    this.mats.crystal -= crystal;
    return true;
  }

  earn(gold, where) {
    if (gold <= 0) return;
    // (Out on an isle it goes into the hold.)
    if (this.exp && !this.exp.hunt) (this.hold.gold += gold), (this.exp.tally.gold += gold);
    else this.gold += gold;
    if (this.exp?.hunt) this.hunt.got.gold += gold;
    this.events.emit('earned', { gold, x: where?.x ?? 0, z: where?.z ?? 0 });
  }

  /** Timber and crystal come in. */
  haul({ timber = 0, crystal = 0 }, where = null, e = this.exp) {
    for (const [k, n] of [['timber', timber], ['crystal', crystal]]) {
      if (!(n > 0)) continue;
      if (this.exp) this.hold[k] += n;
      else this.mats[k] += n;
      if (e) e.tally[k] += n;
      if (where) this.events.emit('hauled', { kind: k, n, x: where.x, z: where.z });
    }
  }

  /** Where the story has got to. */
  get goal() {
    return STEPS[this.step] ?? null;
  }
}
