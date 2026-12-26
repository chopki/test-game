import { SKY } from '../config.js';
import { EventBus } from '../EventBus.js';
import { createRng } from '../rng.js';
import { trickReady } from './abilities.js';
import { errandsHome } from './away.js';
import { BANTER, CAST } from './cast.js';
import { pointTo, updateExpedition, win } from './expedition.js';
import { updateFoe } from './foes.js';
import { updateHero } from './minds.js';
import { apart, together } from './move.js';
import { settle, updateShip } from './ship.js';
import { armour, gives, maxHp } from './stats.js';
import { open, updateStory } from './story.js';

/**
 * Sky Isles: the state and rules of the game. Like World, it's plain JS with no DOM or drawing: `update(dt)` moves it on, the command methods
 * below change it, and `events` says what happened.
 *
 * There are two scenes: 'home', and 'isle' while the party is out on an expedition (`exp`: see expedition.js). Home holds its breath meanwhile.
 * Heroes carry `at`: 'home', 'isle', 'ship' or 'errand'. `clock` gives the real time in milliseconds, for errands and time away.
 */
export class SkyWorld {
  constructor({ seed = 1, clock = () => Date.now() } = {}) {
    this.rng = createRng(seed);
    this.clock = clock;
    this.events = new EventBus();
    this.time = 0;
    this.scene = 'home';
    this.step = 0; // how far the story has come (story.js)
    this.day = 1;
    this.phase = 'day'; // 'day', 'night' or 'over'
    this.phaseTimer = SKY.day;
    this.won = false;
    this.gold = SKY.startingGold;
    this.nextId = 1;
    this.buildings = [];
    this.heroes = [];
    this.foes = [];
    this.shots = [];
    this.rafts = [];
    this.queue = []; // tonight's rafts still to come: [{ t, load, from }]
    this.marks = []; // foe ids, first to strike first
    this.order = [...SKY.kinds];
    this.protectId = null;
    this.spells = Object.fromEntries(Object.keys(SKY.spells).map((k) => [k, 0]));
    this.keepsakes = []; // found, and not being carried
    this.met = []; // heroes who've been introduced
    this.drifts = 0; // drifting isles won
    this.stats = { slain: 0, nights: 0, errands: 0, trips: 0 };
    this.isles = SKY.isles.map((def) => ({ id: def.id, def, x: 0, z: -40, state: 'wild', slot: null }));
    this.exp = null;
    this.ship = { x: SKY.home.berth[0], z: SKY.home.berth[1], heading: 1, state: 'berth', t: 0, next: 0, dest: null, isle: null, crew: [], tow: null, tale: null };
    this.chat = null;
    this.chatWait = 6;
    this.hush = 0;
    const [hx, hz] = SKY.home.hall;
    this.hall = this.raise('hall', hx, hz, -1);
    this.join('osric', { quiet: true });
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

  get gifts() {
    return this.isles.filter((i) => i.state === 'home').map((i) => i.def.gift);
  }

  get partySize() {
    return SKY.hall[this.hall.level - 1].party;
  }

  /** Gold a minute. */
  get income() {
    return SKY.income + this.building('market').length * SKY.buildings.market.income + this.gifts.reduce((n, g) => n + (g.income ?? 0), 0);
  }

  /** Is there a fight on that wants watching? */
  get fighting() {
    return this.foes.some((f) => f.alive && f.awake);
  }

  /** The isles that could be sailed to now: the next in the story, and the drifting one. */
  get sights() {
    const list = this.isles.filter((i) => i.state === 'wild' && this.open(i.id));
    if (this.open('drift')) list.push(this.drift());
    return list;
  }

  /** A drifting isle, as tough as its number: the same one till it's been won. */
  drift() {
    const D = SKY.drift, n = this.drifts;
    if (this._drift?.n === n) return this._drift;
    const rng = createRng(n * 7919 + 17);
    const path = rng.shuffle(D.camps).slice(0, Math.min(4, 2 + Math.floor(n / 3)));
    return (this._drift = { id: 'drift', n, drift: true, state: 'wild', def: { ...D, land: rng.pick(D.lands), path, sides: rng.shuffle(['chest', 'chest', 'shrine']).slice(0, 2), lord: [D.lords[n % D.lords.length], rng.pick(['goblin', 'imp', 'slinger'])], tough: D.tough[0] + D.tough[1] * n, loot: D.loot + D.lootPer * n, skulls: Math.min(5, 1 + Math.floor(n / 2)) } });
  }

  /** The crew who could go now. */
  crewReady() {
    return this.heroes.filter((h) => h.alive && ['home', 'ship'].includes(h.at) && this.ship.crew.includes(h.id));
  }

  plotOpen(i) {
    return !this.buildings.some((b) => b.plot === i) && SKY.home.plotHall[i] <= this.hall.level;
  }

  canBuild(type) {
    const def = SKY.buildings[type], has = this.building(type).length;
    return this.open(type) && (def.hall ?? 1) <= this.hall.level && (!has || (has === 1 && this.hall.level >= (def.second ?? 9)));
  }

  trickReady(h) {
    return trickReady(this, h);
  }

  forge(what) {
    return Math.min(3, this.building('forge').length) * SKY.buildings.forge[what];
  }

  // ---------------------------------------------------------------- commands: each says whether it was done

  build(type, plot) {
    if (!SKY.buildings[type] || this.phase === 'over' || !this.canBuild(type) || !this.plotOpen(plot) || !this._spend(SKY.buildings[type].cost)) return false;
    this.events.emit('built', { building: this.raise(type, ...SKY.home.plots[plot], plot) });
    return true;
  }

  sell(id) {
    const b = this.buildings.find((q) => q.id === id);
    if (!b || b.type === 'hall') return false;
    this.earn(Math.round(b.def.cost * SKY.sellBack * (b.hp / b.maxHp)), b);
    this._remove(b);
    return true;
  }

  upgradeHall() {
    const next = SKY.hall[this.hall.level];
    if (!next || !this.open(`hall${this.hall.level + 1}`) || this.phase === 'over' || !this._spend(next.cost)) return false;
    const hurt = this.hall.maxHp - this.hall.hp;
    this.hall.level++;
    this.hall.maxHp = next.hp;
    this.hall.hp = next.hp - hurt;
    this.events.emit('hallRaised', { level: this.hall.level, name: next.name });
    return true;
  }

  /** A hero joins. `quiet`: without a word (at the start, or from a save). */
  join(id, { quiet = false, at = 'home', node = null, x = SKY.home.pier[0], z = SKY.home.pier[1] - 0.5 } = {}) {
    if (this.hero(id)) return this.hero(id);
    const who = CAST[id], def = SKY.heroes[id];
    const h = {
      id, name: who.name, def, friend: who.friend, haunt: who.haunt, level: 1, xp: 0, talent: null, keepsake: null, errand: null,
      at, node, crossing: null, bound: null, x: quiet ? who.haunt[0] : x, z: quiet ? who.haunt[1] : z, hp: def.hp, maxHp: def.hp, alive: true, goal: 'idle', target: null,
      cooldown: 0, swing: 9, hurt: 9, retarget: 0, wait4: 0, asked: false, guard: 0, spin: 0, cheer: quiet ? 0 : 2, streak: 0, streakT: 0, mendT: 0, risen: false,
      face: 1, away: false, moving: false, wait: 1, tx: who.haunt[0], tz: who.haunt[1], atHaunt: quiet, speech: null,
    };
    // Whoever joins on the road is a level behind the best of you, not back at the start.
    const best = Math.max(1, ...this.heroes.map((q) => q.level));
    if (!quiet && best > 2) (h.level = best - 1), (h.xp = SKY.growth.xp[h.level - 2]);
    this.refit(h);
    h.hp = h.maxHp;
    this.heroes.push(h);
    if (at === 'home' && this.ship.crew.length < this.partySize && this.ship.state === 'berth') this.ship.crew.push(id);
    if (!quiet) this.say(h, 'join', true);
    if (!quiet || !this.met.includes(id)) this.met.push(id);
    if (!quiet) this.events.emit('joined', { hero: h });
    return h;
  }

  /** Work out a hero's health afresh after a level, a talent or a keepsake. */
  refit(h) {
    const max = maxHp(h);
    h.hp = Math.max(1, h.hp + max - h.maxHp);
    h.maxHp = max;
  }

  chooseTalent(id, i) {
    const h = this.hero(id);
    if (!h || h.talent !== null || h.level < SKY.growth.talent || !(i in SKY.talents[id])) return false;
    h.talent = i;
    this.refit(h);
    h.cheer = 1.5;
    this.events.emit('talent', { hero: h });
    return true;
  }

  drillCost(h) {
    return SKY.growth.drill.cost * h.level;
  }

  /** Pay for a day's hard drill at the Training Yard. */
  drill(id) {
    const h = this.hero(id), G = SKY.growth;
    if (!h || h.at !== 'home' || !h.alive || h.level > G.xp.length || !this.building('warriors').length || !this._spend(this.drillCost(h))) return false;
    this.learn(h, ((G.xp[h.level - 1] - (G.xp[h.level - 2] ?? 0)) * G.drill.part) / (1 + (gives(h).xp ?? 0)));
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

  /** Something small and wonderful turns up: one nobody has yet, while there are any. */
  findKeepsake() {
    const have = [...this.keepsakes, ...this.heroes.map((h) => h.keepsake)];
    const fresh = Object.keys(SKY.keepsakes).filter((k) => !have.includes(k));
    if (!fresh.length) return null;
    const k = this.rng.pick(fresh);
    this.keepsakes.push(k);
    if (this.exp) this.exp.tally.found.push(k);
    return k;
  }

  toggleCrew(id) {
    const s = this.ship;
    if (s.state !== 'berth') return false;
    if (s.crew.includes(id)) s.crew = s.crew.filter((q) => q !== id);
    else if (s.crew.length < this.partySize && this.hero(id)?.at === 'home') s.crew.push(id);
    else return false;
    return true;
  }

  chooseIsle(id) {
    if (this.ship.state !== 'berth' || !this.sights.some((i) => i.id === id)) return false;
    this.ship.dest = id;
    return true;
  }

  /** Raiders come at dusk: by then the ship stays home. */
  get tooLate() {
    return this.open('nights') && this.phaseTimer < SKY.dusk;
  }

  sail() {
    const s = this.ship, isle = this.sights.find((i) => i.id === s.dest);
    if (this.phase !== 'day' || this.tooLate || s.state !== 'berth' || !isle || !this.crewReady().length) return false;
    Object.assign(s, { state: 'boarding', t: 0, isle });
    this.chat = null;
    for (const h of this.heroes) h.risen = false;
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
    return pointTo(this, node);
  }

  setAuto(on) {
    if (this.exp) this.exp.auto = on;
  }

  /** Ask a hero to use their trick now. */
  trick(id) {
    const h = this.hero(id);
    if (!h || !trickReady(this, h)) return false;
    h.asked = true;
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
      // A mark on an islet the party can see is also where to go.
      if (this.exp && f.node !== this.exp.goal) this.goTo(f.node);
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
    return this.building('wizards').length > 0;
  }

  cast(spell, x, z) {
    const def = SKY.spells[spell];
    if (!def || !this.canCast() || this.spells[spell] > 0 || this.phase === 'over') return false;
    this.spells[spell] = def.cooldown * this.gifts.reduce((n, g) => n * (g.spells ?? 1), 1);
    const near = (u) => Math.hypot(u.x - x, u.z - z) < def.radius + (u.def.size ?? 1) * 0.3;
    const grow = 1 + 0.15 * (this.hall.level - 1);
    if (def.damage) for (const f of this.foes.filter((q) => q.alive && near(q))) this.hurt(f, def.damage * grow, null);
    if (def.heal) for (const u of [...this.heroes, ...(this.scene === 'home' ? this.buildings : [])]) if (u.alive && ['home', 'isle'].includes(u.at) && near(u)) this.mend(u, def.heal * grow);
    this.events.emit('cast', { spell, x, z, radius: def.radius });
    return true;
  }

  /** Bring on the night early. */
  nightNow() {
    if (this.phase !== 'day' || !this.open('nights') || this.ship.state !== 'berth') return false;
    this.phaseTimer = Math.min(this.phaseTimer, 0.01);
    return true;
  }

  // ---------------------------------------------------------------- time

  update(dt) {
    if (this.phase === 'over') return;
    this.time += dt;
    this.hush -= dt;
    for (const k in this.spells) this.spells[k] = Math.max(0, this.spells[k] - dt);
    for (const u of [...this.heroes, ...this.foes]) if (u.speech && (u.speech.t -= dt) <= 0) u.speech = null;
    updateShip(this, dt);
    if (this.scene === 'home') this._home(dt);
    else updateExpedition(this, dt);
    for (const h of this.heroes) if (this.scene === 'home' || h.at !== 'home') updateHero(this, h, dt);
    for (const f of this.foes) updateFoe(this, f, dt);
    this._updateShots(dt);
    this._spread(dt);
    this.foes = this.foes.filter((f) => f.alive || (f.gone += dt) < 1.2);
    this.marks = this.marks.filter((id) => this.foe(id)?.alive);
    if (this.protectId && ![...this.buildings, ...this.heroes].some((u) => u.id === this.protectId && u.alive)) this.protectId = null;
  }

  _home(dt) {
    this.gold += (this.income / 60) * dt;
    if (this.phase === 'night') this._updateNight(dt);
    else if (this.open('nights') && this.ship.state === 'berth') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) this._nightfall();
    }
    this._updateRafts(dt);
    this._updateBuildings(dt);
    settle(this, dt);
    this._chat(dt);
    updateStory(this);
    if (this.phase === 'day' && this.ship.state === 'berth') for (const tale of errandsHome(this)) this.events.emit('errandHome', tale);
  }

  _nightfall() {
    this.phase = 'night';
    this.chat = null;
    const n = this.day, table = SKY.nights, extra = Math.max(0, n - table.length);
    const list = [];
    for (const [type, count] of table[Math.min(n, table.length) - 1]) for (let i = 0; i < count; i++) list.push(type);
    for (let i = 0; i < extra * SKY.nightGrow; i++) list.push(i % 4 === 3 ? 'ogre' : 'goblin');
    this.nightHp = 1 + (n - 1) * SKY.nightTough;
    const side = this.rng.pick(['west', 'east']);
    this.nightFrom = side;
    const loads = [], mixed = this.rng.shuffle(list);
    while (mixed.length) loads.push(mixed.splice(0, SKY.raft.holds));
    this.queue = loads.map((load, i) => ({ t: 1 + i * SKY.raft.gap, load, from: i % 3 === 2 ? (side === 'west' ? 'east' : 'west') : side }));
    this.events.emit('nightfall', { night: n, from: side, count: list.length });
  }

  /** Tonight's raiders still to beat. */
  get raidersLeft() {
    return this.foes.filter((f) => f.alive).length + this.rafts.reduce((n, r) => n + r.load.length, 0) + this.queue.reduce((n, q) => n + q.load.length, 0);
  }

  _updateNight(dt) {
    for (const q of this.queue) q.t -= dt;
    for (const q of this.queue.filter((r) => r.t <= 0)) {
      const west = q.from === 'west', a = (west ? Math.PI : 0) + this.rng.range(-0.35, 0.65) * (west ? -1 : 1), r = SKY.home.r * 0.98, d = SKY.raft.from;
      const land = [Math.cos(a) * r, Math.sin(a) * r];
      this.rafts.push({ id: this.nextId++, x: land[0] + Math.cos(a) * d, z: land[1] + Math.sin(a) * d, land, a, load: q.load, state: 'in', heading: Math.cos(a) > 0 ? -1 : 1 });
    }
    this.queue = this.queue.filter((q) => q.t > 0);
    if (this.raidersLeft) return;
    this.stats.nights++;
    const bonus = SKY.nightBonus + SKY.nightBonusPer * this.day;
    this.earn(bonus, this.hall);
    this.day++;
    this.phase = 'day';
    this.phaseTimer = SKY.day;
    for (const h of this.heroes) {
      if (h.at !== 'home') continue;
      if (!h.alive) Object.assign(h, { alive: true, hp: h.maxHp * 0.4, x: SKY.home.hall[0] + 1, z: SKY.home.hall[1] + 1.9, goal: 'idle', target: null });
      else h.cheer = 2;
    }
    this.events.emit('dawn', { day: this.day, bonus });
  }

  _updateRafts(dt) {
    for (const r of this.rafts) {
      if (r.state === 'in') {
        const dx = r.land[0] + Math.cos(r.a) * 1.5 - r.x, dz = r.land[1] + Math.sin(r.a) * 1.1 - r.z, d = Math.hypot(dx, dz), step = SKY.raft.speed * dt;
        if (d > step) (r.x += (dx / d) * step), (r.z += (dz / d) * step);
        else {
          r.load.forEach((type, i) => (this.spawn(type, 'home', r.land[0] * 0.86 + (i % 2) * 0.6 - 0.3, r.land[1] * 0.86 + i * 0.35 - 0.5, this.nightHp).awake = true));
          r.load = [];
          r.state = 'off';
        }
      } else (r.x += Math.cos(r.a) * dt * SKY.raft.speed * 1.4), (r.z += Math.sin(r.a) * dt * SKY.raft.speed * 1.4);
    }
    this.rafts = this.rafts.filter((r) => r.state === 'in' || Math.hypot(r.x, r.z) < 24);
  }

  _updateBuildings(dt) {
    for (const b of this.buildings) {
      b.age += dt;
      b.hurt += dt;
      if (this.phase === 'day' && b.hp < b.maxHp) b.hp = Math.min(b.maxHp, b.hp + (b.maxHp / 60) * dt); // mended by day
      const attack = b.type === 'hall' ? SKY.hallAttack : b.def.attack;
      if (!attack || (b.cooldown -= dt) > 0) continue;
      const list = this.foes.filter((f) => f.alive && apart(f, b) < attack.range);
      if (!list.length) continue;
      const rank = (f) => (this.marks.includes(f.id) ? this.marks.indexOf(f.id) : 9);
      b.cooldown = attack.every;
      this.shoot('arrow', b, list.sort((p, q) => rank(p) - rank(q) || apart(p, b) - apart(q, b))[0], attack.damage, { from: b.type === 'hall' ? 3 : 2.6 });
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
    const free = (id) => this.heroes.find((h) => h.id === id && h.at === 'home' && h.alive && ['idle', 'rest'].includes(h.goal));
    const pairs = BANTER.filter(([a, b], i) => i !== this.lastChat && free(a) && free(b));
    if (!pairs.length) return;
    const pick = this.rng.pick(pairs);
    this.lastChat = BANTER.indexOf(pick);
    this.chat = { a: free(pick[0]), b: free(pick[1]), lines: pick.slice(2), said: 0, t: 0 };
  }

  // ---------------------------------------------------------------- fighting

  /** Loose a shot at `target`; it lands on them wherever they've got to. */
  shoot(kind, by, target, damage, { from = 0.75, splash = 0, delay = 0 } = {}) {
    this.shots.push({ id: this.nextId++, kind, x: by.x, z: by.z, y: from, target, damage, splash: splash ?? 0, by, t: -delay });
  }

  _updateShots(dt) {
    const speed = { arrow: 10, bolt: 7, curse: 6, fire: 5, light: 8, thorn: 8, stone: 7 };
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
      if (s.kind === 'thorn') target.slow = 1.6;
      if (!s.splash) continue;
      for (const u of s.by.foe ? [...this.heroes, ...(this.scene === 'home' ? this.buildings : [])] : this.foes) if (u !== target && u.alive && together(u, target) && apart(u, target) < s.splash) this.hurt(u, s.damage * 0.5, s.by);
    }
    this.shots = this.shots.filter((s) => !s.done);
  }

  /** Take `damage` off a hero, foe or building; `by` is the one who did it, if anyone. */
  hurt(u, damage, by) {
    if (!u.alive || this.phase === 'over' || u.at === 'ship') return;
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
    } else if (hero && by?.foe && gives(u).thorns && apart(u, by) < 2.5) this.hurt(by, damage * gives(u).thorns, u);
    if (u.hp > 0.01) return;
    u.hp = 0;
    u.alive = false;
    if (u.foe) this._slain(u, by);
    else if (hero) this._fallen(u);
    else this._razed(u);
  }

  /** Give health back; `softly` without a flourish. */
  mend(u, hp, softly = false) {
    if (!u.alive || u.hp >= u.maxHp) return;
    u.hp = Math.min(u.maxHp, u.hp + hp);
    if (!softly) this.events.emit('mended', { who: u, hp: Math.round(hp) });
  }

  _slain(f, by) {
    f.gone = 0;
    this.stats.slain++;
    const hero = by?.def.ability ? by : null;
    const purse = hero ? (hero.def.purse ?? 0) + (gives(hero).purse ?? 0) : 0;
    this.earn(Math.round(f.def.gold * (1 + purse)), f);
    if (hero?.def.streak) (hero.streak = Math.min(hero.def.streak.max, hero.streak + 1)), (hero.streakT = hero.def.streak.lasts);
    const there = this.heroes.filter((h) => h.alive && h.at === f.at);
    for (const h of there) this.learn(h, (f.def.xp / Math.max(1, there.length)) * (h === hero ? 1.6 : 1.1));
    if (this.exp) (this.exp.tally.slain++, (this.exp.tally.xp += f.def.xp));
    this.events.emit('slain', { foe: f });
    if (f.def.lord && this.exp && !this.exp.won) {
      win(this);
      this.events.emit('isleWon', { isle: this.exp.isle, lord: f });
    }
  }

  learn(h, xp) {
    const G = SKY.growth;
    h.xp += xp * (1 + (gives(h).xp ?? 0));
    while (h.level <= G.xp.length && h.xp >= G.xp[h.level - 1]) {
      h.level++;
      this.refit(h);
      this.events.emit('levelled', { hero: h, trick: h.level === G.ability, talent: h.level === G.talent, master: h.level === G.master });
    }
  }

  _fallen(h) {
    if (gives(h).rise && !h.risen) {
      Object.assign(h, { risen: true, alive: true, hp: h.maxHp * gives(h).rise });
      this.events.emit('risen', { hero: h });
      return;
    }
    h.goal = 'fallen';
    h.target = null;
    h.speech = null;
    this.events.emit('fell', { hero: h });
  }

  _razed(b) {
    if (b.type !== 'hall') {
      this.events.emit('razed', { building: b });
      this._remove(b);
      return;
    }
    this.phase = 'over';
    this.events.emit('over', {});
  }

  /** The party is home: count up how it went. */
  homecoming(e) {
    this.stats.trips++;
    if (this.open('nights') && this.step > 1) this.phaseTimer = Math.max(SKY.dusk - 1, this.phaseTimer - SKY.trip);
    for (const h of this.heroes) if (h.at === 'ship' && !h.alive) Object.assign(h, { alive: true, hp: h.maxHp * 0.3, goal: 'idle' });
    const crew = this.heroes.filter((h) => h.at === 'ship').length;
    for (const h of this.heroes) if (h.at === 'home') this.learn(h, (e.tally.xp / Math.max(1, crew)) * SKY.growth.bench);
    if (e.won && e.isle.drift) this.drifts++;
    if (this.isle(this.ship.dest)?.state === 'home' || e.isle.drift) this.ship.dest = null;
    if (e.won && e.isle.def.last) this.won = true;
    const star = Object.entries(e.tally.by).sort((a, b) => b[1] - a[1])[0];
    this.events.emit('homecoming', { isle: e.isle, won: e.won, tally: e.tally, star: star ? this.hero(star[0]) : null, minutes: e.t / 60, last: Boolean(e.won && e.isle.def.last) });
  }

  /** Rouse everyone who's with `u`. */
  wake(u) {
    for (const f of this.foes) if (together(f, u)) f.awake = true;
  }

  spawn(type, at, x, z, hpTimes = 1) {
    const def = SKY.foes[type], hp = Math.round(def.hp * hpTimes);
    const f = { id: this.nextId++, foe: true, type, def, force: Math.sqrt(hpTimes), at, node: null, x, z, home: [x, z], hp, maxHp: hp, alive: true, awake: false, target: null, cooldown: this.rng.range(0.2, 0.8), swing: 9, hurt: 9, retarget: 0, held: 0, slow: 0, sheep: 0, taunted: 0, called: 0, face: -1, away: false, moving: false, timer: def.spawns?.every ?? def.heals?.every ?? 0, gone: 0, speech: null };
    this.foes.push(f);
    return f;
  }

  /** Nobody stands inside anybody else, inside a building, or over the edge. */
  _spread(dt) {
    const push = Math.min(1, dt * 6);
    const units = [...this.heroes, ...this.foes].filter((u) => u.alive && u.at === this.scene && !u.def.spawns && (u.crossing ?? null) === null);
    for (let i = 0; i < units.length; i++) {
      const a = units[i], ra = 0.27 * (a.def.size ?? 1);
      if (a.slow > 0) a.slow -= dt;
      for (let j = i + 1; j < units.length; j++) {
        const b = units[j];
        if (!together(a, b) || Boolean(a.def.fly) !== Boolean(b.def.fly)) continue;
        const gap = ra + 0.27 * (b.def.size ?? 1), dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.01;
        if (d >= gap) continue;
        const m = ((gap - d) / d) * 0.5 * push, wa = a.def.kind === 'beast' ? 0.2 : 1, wb = b.def.kind === 'beast' ? 0.2 : 1;
        (a.x -= dx * m * wa), (a.z -= dz * m * wa), (b.x += dx * m * wb), (b.z += dz * m * wb);
      }
      if (a.at === 'home' && !a.def.fly) {
        for (const b of this.buildings) {
          const r = (b.type === 'hall' ? 1.45 : 0.95) + ra * 0.5, dx = a.x - b.x, dz = (a.z - b.z) * 1.15, d = Math.hypot(dx, dz) || 0.01;
          if (d < r) (a.x += (dx / d) * (r - d) * 0.6), (a.z += (dz / d) * (r - d) * 0.6);
        }
        if (a.z > SKY.home.r * 0.8 && Math.abs(a.x - SKY.home.pier[0]) < 0.55) continue; // out on the jetty
      }
      const g = this.ground(a), dx = a.x - g.x, dz = a.z - g.z, d = Math.hypot(dx, dz), over = d - g.r * (a.def.fly ? 1.15 : 1);
      if (over > 0) (a.x -= (dx / d) * over), (a.z -= (dz / d) * over);
    }
  }

  // ---------------------------------------------------------------- odds and ends

  raise(type, x, z, plot) {
    const def = type === 'hall' ? { name: 'Hall', cost: 0, size: 3 } : SKY.buildings[type];
    const hp = type === 'hall' ? SKY.hall[0].hp : def.hp;
    const b = { id: this.nextId++, type, def, at: 'home', x, z, plot, level: 1, hp, maxHp: hp, alive: true, cooldown: 0, hurt: 9, age: 0 };
    this.buildings.push(b);
    return b;
  }

  _remove(b) {
    b.alive = false;
    this.buildings = this.buildings.filter((q) => q !== b);
  }

  _spend(cost) {
    if (this.gold < cost) {
      this.events.emit('poor', { cost });
      return false;
    }
    this.gold -= cost;
    return true;
  }

  earn(gold, where) {
    if (gold <= 0) return;
    this.gold += gold;
    if (this.exp) this.exp.tally.gold += gold;
    this.events.emit('earned', { gold, x: where.x, z: where.z });
  }
}
