import { SKY } from '../config.js';
import { EventBus } from '../EventBus.js';
import { createRng } from '../rng.js';
import { updateFoe } from './foes.js';
import { updateHero } from './minds.js';
import { aboard, updateShip } from './ship.js';

/**
 * Sky Isles: the state and rules of the game. Like World, it's plain JS with no DOM or drawing: `update(dt)` moves it
 * on, the command methods below change it, and `events` says what happened.
 *
 * Everything shares one flat sky: `x` runs right, `z` towards the viewer, the home isle's middle at (0, 0). Units and
 * buildings carry `at`, the place they're on: 'home', the id of a raided isle, or 'ship'.
 */
export class SkyWorld {
  constructor({ seed = 1 } = {}) {
    this.rng = createRng(seed);
    this.events = new EventBus();
    this.time = 0;
    this.day = 1;
    this.phase = 'day'; // 'day', 'night' or 'over'
    this.phaseTimer = SKY.firstDay;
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
    this.stats = { slain: 0, lost: 0, nights: 0 };
    this.isles = SKY.isles.map((def) => ({ id: def.id, def, x: def.at[0], z: def.at[1], state: 'wild', slot: null }));
    this.ship = { x: SKY.home.berth[0], z: SKY.home.berth[1], heading: 1, state: 'berth', dest: null, crew: [], timer: 0, towing: null };
    const [hx, hz] = SKY.home.hall;
    this.hall = this._raise('hall', hx, hz, -1);
    this._raise('warriors', ...SKY.home.plots[0], 0);
    for (const isle of this.isles) this._fillCamp(isle);
    this.hire('warrior', { free: true });
    this.hire('warrior', { free: true });
  }

  // ---------------------------------------------------------------- questions

  isle(id) {
    return this.isles.find((i) => i.id === id);
  }

  /** The middle and radius of the place `at`. */
  ground(at) {
    if (at === 'home') return { x: 0, z: 0, r: SKY.home.r * 0.93 };
    const i = this.isle(at);
    return { x: i.x, z: i.z, r: SKY.raidRadius * 0.88 };
  }

  building(type) {
    return this.buildings.filter((b) => b.type === type);
  }

  foe(id) {
    return this.foes.find((f) => f.id === id);
  }

  get gifts() {
    return this.isles.filter((i) => i.state === 'home').map((i) => i.def.gift);
  }

  get hallLevel() {
    return this.hall.level;
  }

  get beds() {
    return SKY.hall[this.hall.level - 1].beds + this.building('inn').length * SKY.buildings.inn.beds + this.gifts.reduce((n, g) => n + (g.beds ?? 0), 0);
  }

  get shipHolds() {
    return SKY.hall[this.hall.level - 1].ship;
  }

  /** Gold a minute. */
  get income() {
    return SKY.income + this.building('market').length * SKY.buildings.market.income + this.gifts.reduce((n, g) => n + (g.income ?? 0), 0);
  }

  /** Is there a fight on that wants watching: raiders at home, or a landing under way? */
  get fighting() {
    return this.foes.some((f) => f.alive && (f.at === 'home' || (f.at === this.ship.dest && f.awake)));
  }

  /** Living heroes and their part in it: how many are at a place. */
  heroesAt(at) {
    return this.heroes.filter((h) => h.alive && h.at === at);
  }

  plotFree(i) {
    return !this.buildings.some((b) => b.plot === i);
  }

  plotOpen(i) {
    return this.plotFree(i) && SKY.home.plotHall[i] <= this.hallLevel;
  }

  // ---------------------------------------------------------------- commands: each says whether it was done

  build(type, plot) {
    const def = SKY.buildings[type];
    if (!def || this.phase === 'over' || !this.plotOpen(plot) || (def.hall ?? 1) > this.hallLevel || !this._spend(def.cost)) return false;
    const b = this._raise(type, ...SKY.home.plots[plot], plot);
    this.events.emit('built', { building: b });
    return true;
  }

  sell(id) {
    const b = this.buildings.find((q) => q.id === id);
    if (!b || b.type === 'hall') return false;
    this._earn(Math.round(b.def.cost * SKY.sellBack * (b.hp / b.maxHp)), b);
    this._remove(b);
    return true;
  }

  upgradeHall() {
    const next = SKY.hall[this.hall.level];
    if (!next || this.phase === 'over' || !this._spend(next.cost)) return false;
    const hurt = this.hall.maxHp - this.hall.hp;
    this.hall.level++;
    this.hall.maxHp = next.hp;
    this.hall.hp = next.hp - hurt;
    this.events.emit('hallRaised', { level: this.hall.level, name: next.name });
    return true;
  }

  /** Why no `cls` can be hired just now, or '' if one can. */
  whyNoHire(cls) {
    const def = SKY.heroes.classes[cls];
    if (!this.buildings.some((b) => b.def.guild === cls)) return 'no guild';
    if (this.heroes.length >= this.beds) return 'no beds';
    return this.gold < def.cost ? 'gold' : '';
  }

  hire(cls, { free = false } = {}) {
    const def = SKY.heroes.classes[cls];
    if (!free && (this.whyNoHire(cls) || !this._spend(def.cost))) return null;
    const guild = this.buildings.find((b) => b.def.guild === cls) ?? this.hall;
    const taken = this.heroes.map((h) => h.name);
    const names = SKY.heroes.names[cls];
    const name = names.find((n) => !taken.includes(n)) ?? `${names[this.heroes.length % names.length]} II`;
    const h = {
      id: this.nextId++, name, cls, def, at: 'home', x: guild.x + this.rng.range(-0.4, 0.4), z: guild.z + 1.2, level: 1, xp: 0, hp: def.hp, maxHp: def.hp,
      alive: true, goal: 'idle', target: null, cooldown: 0, swing: 9, hurt: 9, retarget: 0, face: 1, away: false, moving: false, wait: 0, tx: 0, tz: 0, back: 0,
    };
    this.heroes.push(h);
    if (this.ship.crew.length < this.shipHolds && this.ship.state === 'berth') this.ship.crew.push(h.id);
    this.events.emit('hired', { hero: h });
    return h;
  }

  /** Put a hero in the ship's crew, or take them out (only while she lies at home). */
  toggleCrew(id) {
    const s = this.ship;
    if (s.state !== 'berth') return false;
    if (s.crew.includes(id)) s.crew = s.crew.filter((q) => q !== id);
    else if (s.crew.length < this.shipHolds) s.crew.push(id);
    else return false;
    return true;
  }

  chooseIsle(id) {
    if (this.ship.state !== 'berth' || this.isle(id)?.state !== 'wild') return false;
    this.ship.dest = id;
    this.events.emit('course', { isle: this.isle(id) });
    return true;
  }

  sail() {
    const s = this.ship;
    if (this.phase === 'over' || s.state !== 'berth' || this.isle(s.dest)?.state !== 'wild' || !this.crewReady().length) return false;
    s.state = 'boarding';
    s.timer = 18; // she won't wait for ever
    this.events.emit('boarding', { isle: this.isle(s.dest) });
    return true;
  }

  /** The crew who could go now. */
  crewReady() {
    return this.heroes.filter((h) => h.alive && this.ship.crew.includes(h.id));
  }

  /** Bring the ship home: she turns about, or calls everyone back aboard first. */
  recall() {
    const s = this.ship;
    if (s.state === 'boarding') s.state = 'landing-home';
    else if (s.state === 'out') s.state = 'home';
    else if (s.state === 'landed') s.state = 'gather';
    else return false;
    s.timer = 25;
    this.events.emit('recalled', {});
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
      this._wake(f.at);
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
    if (def.damage) for (const f of this.foes.filter((q) => q.alive && near(q))) this.hurt(f, def.damage, null);
    if (def.heal) for (const u of [...this.heroes, ...this.buildings]) if (u.alive && u.at !== 'ship' && near(u)) u.hp = Math.min(u.maxHp, u.hp + def.heal);
    this.events.emit('cast', { spell, x, z, radius: def.radius });
    return true;
  }

  /** Bring on the night early. */
  nightNow() {
    if (this.phase !== 'day') return false;
    this.phaseTimer = Math.min(this.phaseTimer, 0.01);
    return true;
  }

  // ---------------------------------------------------------------- time

  update(dt) {
    if (this.phase === 'over') return;
    this.time += dt;
    this.gold += (this.income / 60) * dt;
    for (const k in this.spells) this.spells[k] = Math.max(0, this.spells[k] - dt);
    if (this.phase === 'day') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) this._nightfall();
    } else this._updateNight(dt);
    updateShip(this, dt);
    this._updateRafts(dt);
    for (const h of this.heroes) updateHero(this, h, dt);
    for (const f of this.foes) updateFoe(this, f, dt);
    this._updateBuildings(dt);
    this._updateShots(dt);
    this._spread(dt);
    this.foes = this.foes.filter((f) => f.alive || (f.gone += dt) < 1.2);
    this.marks = this.marks.filter((id) => this.foe(id)?.alive);
    if (this.protectId && ![...this.buildings, ...this.heroes].some((u) => u.id === this.protectId && u.alive)) this.protectId = null;
  }

  _nightfall() {
    this.phase = 'night';
    const n = this.day;
    const table = SKY.nights;
    const extra = Math.max(0, n - table.length);
    const list = [];
    for (const [type, count] of table[Math.min(n, table.length) - 1]) for (let i = 0; i < count; i++) list.push(type);
    for (let i = 0; i < extra * SKY.nightGrow; i++) list.push(i % 4 === 3 ? 'ogre' : 'goblin');
    this.nightHp = 1 + (n - 1) * SKY.nightTough;
    const side = this.rng.pick(['west', 'east']);
    this.nightFrom = side;
    // Fill the rafts in a mixed order, and send them one after another.
    const loads = [];
    const mixed = this.rng.shuffle(list);
    while (mixed.length) loads.push(mixed.splice(0, SKY.raft.holds));
    this.queue = loads.map((load, i) => ({ t: 1 + i * SKY.raft.gap, load, from: i % 3 === 2 ? (side === 'west' ? 'east' : 'west') : side }));
    this.events.emit('nightfall', { night: n, from: side, count: list.length });
  }

  /** Tonight's raiders still to beat. */
  get raidersLeft() {
    return this.foes.filter((f) => f.alive && f.at === 'home').length + this.rafts.reduce((n, r) => n + r.load.length, 0) + this.queue.reduce((n, q) => n + q.load.length, 0);
  }

  _updateNight(dt) {
    for (const q of this.queue) q.t -= dt;
    for (const q of this.queue.filter((r) => r.t <= 0)) {
      const a = (q.from === 'west' ? Math.PI : 0) + this.rng.range(-0.35, 0.65) * (q.from === 'west' ? -1 : 1);
      const { r } = SKY.home;
      const land = [Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.98];
      const d = SKY.raft.from;
      this.rafts.push({ id: this.nextId++, x: land[0] + Math.cos(a) * d, z: land[1] + Math.sin(a) * d, land, a, load: q.load, state: 'in', heading: Math.cos(a) > 0 ? -1 : 1 });
    }
    this.queue = this.queue.filter((q) => q.t > 0);
    if (this.raidersLeft) return;
    this.stats.nights++;
    const bonus = SKY.nightBonus + SKY.nightBonusPer * this.day;
    this._earn(bonus, this.hall);
    this.day++;
    this.phase = 'day';
    this.phaseTimer = SKY.day;
    this.events.emit('dawn', { day: this.day, bonus });
  }

  _updateRafts(dt) {
    for (const r of this.rafts) {
      if (r.state === 'in') {
        const [lx, lz] = [r.land[0] + Math.cos(r.a) * 1.5, r.land[1] + Math.sin(r.a) * 1.1];
        const dx = lx - r.x, dz = lz - r.z, d = Math.hypot(dx, dz), step = SKY.raft.speed * dt;
        if (d > step) (r.x += (dx / d) * step), (r.z += (dz / d) * step);
        else {
          r.load.forEach((type, i) => this.spawn(type, 'home', r.land[0] * 0.86 + (i % 2) * 0.6 - 0.3, r.land[1] * 0.86 + i * 0.35 - 0.5, this.nightHp));
          r.load = [];
          r.state = 'off';
          this.events.emit('landed', { x: r.x, z: r.z });
        }
      } else {
        r.x += Math.cos(r.a) * dt * SKY.raft.speed * 1.4;
        r.z += Math.sin(r.a) * dt * SKY.raft.speed * 1.4;
      }
    }
    this.rafts = this.rafts.filter((r) => r.state === 'in' || Math.hypot(r.x, r.z) < 24);
  }

  _updateBuildings(dt) {
    for (const b of this.buildings) {
      b.age += dt;
      if (this.phase === 'day' && b.hp < b.maxHp) b.hp = Math.min(b.maxHp, b.hp + (b.maxHp / 60) * dt); // mended by day
      const attack = b.type === 'hall' ? SKY.hallAttack : b.def.attack;
      if (!attack) continue;
      b.cooldown -= dt;
      if (b.cooldown > 0) continue;
      const reach = this.foes.filter((f) => f.alive && f.at === 'home' && Math.hypot(f.x - b.x, f.z - b.z) < attack.range);
      if (!reach.length) continue;
      const pick = reach.sort((p, q) => this._markRank(p) - this._markRank(q) || Math.hypot(p.x - b.x, p.z - b.z) - Math.hypot(q.x - b.x, q.z - b.z))[0];
      b.cooldown = attack.every;
      this.shoot('arrow', b, pick, attack.damage, { from: b.type === 'hall' ? 3 : 2.6 });
    }
  }

  _markRank(f) {
    const i = this.marks.indexOf(f.id);
    return i < 0 ? 9 : i;
  }

  // ---------------------------------------------------------------- fighting

  /** Loose a shot at `target`; it lands on them wherever they've got to. */
  shoot(kind, by, target, damage, { from = 0.6, splash = 0 } = {}) {
    this.shots.push({ id: this.nextId++, kind, x: by.x, z: by.z, y: from, target, damage, splash, by: by.cls ? by : null, hostile: Boolean(by.foe), t: 0 });
  }

  _updateShots(dt) {
    const speed = { arrow: 9, bolt: 7, curse: 6, fire: 5 };
    for (const s of this.shots) {
      s.t += dt;
      const { target } = s;
      const ty = (target.def.fly ?? 0) + 0.45;
      const dx = target.x - s.x, dz = target.z - s.z, dy = ty - s.y, d = Math.hypot(dx, dz, dy), step = speed[s.kind] * dt;
      if (d > step && s.t < 4) {
        s.x += (dx / d) * step;
        s.z += (dz / d) * step;
        s.y += (dy / d) * step;
        s.dir = [dx / d, dy / d, dz / d];
        continue;
      }
      s.done = true;
      this.events.emit('hit', { kind: s.kind, x: target.x, z: target.z, y: ty });
      this.hurt(target, s.damage, s.by);
      if (!s.splash) continue;
      const others = s.hostile ? [...this.heroes, ...this.buildings] : this.foes;
      for (const u of others) if (u !== target && u.alive && u.at === target.at && Math.hypot(u.x - target.x, u.z - target.z) < s.splash) this.hurt(u, s.damage * 0.5, s.by);
    }
    this.shots = this.shots.filter((s) => !s.done);
  }

  /** Take `damage` off a hero, foe or building; `by` is the one who did it, if anyone. */
  hurt(u, damage, by) {
    if (!u.alive || this.phase === 'over') return;
    const armour = u.cls ? u.def.armour + this._forge('armour') : 0;
    u.hp -= damage * (1 - armour);
    u.hurt = 0;
    if (u.foe) {
      this._wake(u.at);
      if (by) u.lastHitBy = by;
    } else if (u.cls && by) u.attacker = by;
    if (u.hp > 0) return;
    u.hp = 0;
    u.alive = false;
    if (u.foe) this._slain(u, by);
    else if (u.cls) this._fallen(u);
    else this._razed(u);
  }

  /** What a hero's blow does to `foe`. */
  heroDamage(h, foe) {
    return h.def.damage * (1 + (h.level - 1) * SKY.heroes.grow) * (1 + this._forge('damage')) * (h.def.vs[foe.def.kind] ?? 1);
  }

  _forge(what) {
    return Math.min(3, this.building('forge').length) * SKY.buildings.forge[what];
  }

  _slain(f, by) {
    f.gone = 0;
    this.stats.slain++;
    this._earn(f.def.gold, f);
    // Everyone who fought at that place learns from it, whoever struck last a little more.
    const there = this.heroes.filter((h) => h.alive && h.at === f.at);
    for (const h of there) this._learn(h, (f.def.xp / Math.max(1, there.length)) * (h === by ? 1.5 : 1));
    this.events.emit('slain', { foe: f });
    const isle = this.isle(f.at);
    if (isle?.state === 'wild' && !this.foes.some((q) => q.alive && q.at === f.at)) this._cleared(isle);
  }

  _learn(h, xp) {
    h.xp += xp;
    while (h.level <= SKY.heroes.xp.length && h.xp >= SKY.heroes.xp[h.level - 1]) {
      h.level++;
      const max = Math.round(h.def.hp * (1 + (h.level - 1) * SKY.heroes.grow));
      h.hp += max - h.maxHp;
      h.maxHp = max;
      this.events.emit('levelled', { hero: h });
    }
  }

  _fallen(h) {
    h.back = SKY.heroes.respawn;
    h.goal = 'fallen';
    this.stats.lost++;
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

  _cleared(isle) {
    isle.state = 'cleared';
    this._earn(isle.def.loot, { x: isle.x, z: isle.z });
    this.events.emit('cleared', { isle, loot: isle.def.loot });
    if (isle.def.boss) {
      this.won = true;
      this.events.emit('won', {});
    }
  }

  /** Rouse everyone at a place. */
  _wake(at) {
    for (const f of this.foes) if (f.at === at) f.awake = true;
  }

  spawn(type, at, x, z, hpTimes = 1) {
    const def = SKY.foes[type];
    const hp = Math.round(def.hp * hpTimes);
    const f = { id: this.nextId++, foe: true, type, def, at, x, z, home: [x, z], hp, maxHp: hp, alive: true, awake: at === 'home', target: null, cooldown: this.rng.range(0.2, 0.8), swing: 9, hurt: 9, retarget: 0, face: -1, away: false, moving: false, timer: def.spawns?.every ?? def.heals?.every ?? 0, gone: 0 };
    this.foes.push(f);
    return f;
  }

  _fillCamp(isle) {
    for (const [type, x, z] of isle.def.camp) this.spawn(type, isle.id, isle.x + x, isle.z + z, isle.def.tough);
  }

  /** A raid given up: the camp gathers itself again. */
  regroup(isle) {
    if (isle.state !== 'wild') return;
    this.foes = this.foes.filter((f) => f.at !== isle.id);
    this._fillCamp(isle);
  }

  /** Nobody stands inside anybody else, inside a building, or over the edge. */
  _spread(dt) {
    const push = Math.min(1, dt * 6);
    const units = [...this.heroes, ...this.foes].filter((u) => u.alive && u.at !== 'ship' && !u.def.spawns);
    for (let i = 0; i < units.length; i++) {
      const a = units[i];
      const ra = 0.24 * (a.def.size ?? 1);
      for (let j = i + 1; j < units.length; j++) {
        const b = units[j];
        if (a.at !== b.at || Boolean(a.def.fly) !== Boolean(b.def.fly)) continue;
        const gap = ra + 0.24 * (b.def.size ?? 1), dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.01;
        if (d >= gap) continue;
        const m = ((gap - d) / d) * 0.5 * push, wa = a.def.kind === 'beast' ? 0.2 : 1, wb = b.def.kind === 'beast' ? 0.2 : 1;
        a.x -= dx * m * wa; a.z -= dz * m * wa;
        b.x += dx * m * wb; b.z += dz * m * wb;
      }
      const g = this.ground(a.at);
      if (a.at === 'home' && !a.def.fly) {
        for (const b of this.buildings) {
          const r = (b.type === 'hall' ? 1.45 : 0.95) + ra * 0.5, dx = a.x - b.x, dz = (a.z - b.z) * 1.15, d = Math.hypot(dx, dz) || 0.01;
          if (d < r) (a.x += (dx / d) * (r - d) * 0.6), (a.z += (dz / d) * (r - d) * 0.6);
        }
        if (a.z > SKY.home.r * 0.8 && Math.abs(a.x - SKY.home.pier[0]) < 0.55) continue; // out on the jetty
      }
      const dx = a.x - g.x, dz = a.z - g.z, d = Math.hypot(dx, dz), over = d - g.r * (a.def.fly ? 1.15 : 1);
      if (over > 0) (a.x -= (dx / d) * over), (a.z -= (dz / d) * over);
    }
  }

  // ---------------------------------------------------------------- odds and ends

  _raise(type, x, z, plot) {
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

  _earn(gold, where) {
    if (gold <= 0) return;
    this.gold += gold;
    this.events.emit('earned', { gold, x: where.x, z: where.z });
  }

  /** Everyone aboard the ship. */
  aboard() {
    return aboard(this);
  }
}
