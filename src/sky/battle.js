import { SKY } from '../sim/config.js';
import { BOARDS, inWorld, layAreas, middleOf, onPicture } from '../sim/sky/boards.js';
import { active, aims, answer, at, canUse, drink, endTurn, everyone, fetch as pick, gap, goOn, harm, means, skillsOf, struck, taken, think, useSkill, walk, walks } from '../sim/sky/battle.js';
import { paint, portrait } from './art.js';

/**
 * The turn-based battles' screen, a trial: its own canvas and controls, over everything else. The rules (sim/sky/battle.js) are done at once and
 * written down as steps; `show` is where everybody seems to be meanwhile, as the steps are acted out one by one. Areas are laid out one beyond another
 * (`land`), and every place here is in the pixels of the first one's picture till `_to` puts it on the screen. Pictures: scripts/sky-art/painted/steampunk.py.
 */
const { sin, cos, PI, min, max, abs, hypot, random, round, floor } = Math;
const TAU = PI * 2, clamp = (v, a, b) => min(b, max(a, v)), ease = (t) => t * t * (3 - 2 * t);
const $ = (id) => document.getElementById(id);
const TALL = { knight: 1.12, mage: 1.08, golem: 1.28, scrap: 1.02, spider: 0.62, drone: 0.8, core: 1.15 }; // against a square's `who`
const ICON = { hammer: 'badge-hammer', quake: 'bt-sk-beam', hook: 'trick-rowan', wall: 'bt-sk-shield', axe: 'trick-bjorn', burst: 'trick-vexa', roar: 'trick-nib', patch: 'bt-sk-gear', bolt: 'bt-spark', storm: 'spell-storm', blink: 'bt-sk-turn', ward: 'bt-sk-shield', shot: 'trick-gwen', volley: 'arm-bow', snare: 'trick-rowan', watch: 'bt-sk-turn', stab: 'arm-sword', vanish: 'bt-sk-turn', bomb: 'pot-bang', dodge: 'bt-sk-shield', light: 'arm-wand', prayer: 'trick-amity', tonic: 'pot-mend' };
const MEANS = { strike: ['⚔', 'means to strike'], shoot: ['➶', 'means to shoot'], mend: ['✚', 'means to mend a friend'], make: ['⚙', 'is building another'], stunned: ['✱', 'is stunned'] };
const BLUE = '92,214,255', GOLD = '255,196,86', RED = '255,92,64', GREEN = '126,232,140';
/** What each kind of isle does to the light, and how tall the things lying about are. */
const TINT = { goblin: '#e9efcf', crystal: '#ddd2ff', frost: '#c9defc', dragon: '#ffcdb0', library: '#f6e0bb', wreck: '#bcdcd6', crown: '#ffdcef' };
const THING = { chest: ['chest', 54], book: ['chest', 54], hero: ['cage', 118], shrine: ['shrine', 118], choice: ['lamp', 96] };
/** The ship that's only at the first dock. */
const SHIP = [[30, 90], [486, 90], [486, 285], [446, 292], [420, 328], [374, 336], [344, 338], [300, 352], [262, 377], [140, 398], [30, 398]];
const picture = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(`Could not load ${src}`)); i.src = src; });

let loaded = null;
/** The battlefields, the sky and the figures; loaded the first time there's a battle. */
export function loadBattle(base = './sky/') {
  return (loaded ??= Promise.all([...['dock', 'foundry', 'hall', 'sky', 'units'].map((n) => picture(`${base}bt-${n}.webp`)), fetch(`${base}bt.json`).then((r) => r.json())]).then(([dock, foundry, hall, sky, units, more]) => ({ dock, foundry, hall, sky, units, spots: more.units })));
}

export class BattleScreen {
  /** `done(b)` is called once it's over and has been read. */
  constructor({ art, sound, pics, battle, done, trial = false }) {
    Object.assign(this, { art, sound, pics, b: battle, done, trial, a: 0, land: layAreas(battle.areas.map((q) => q.board)), out: battle.areas.map(() => 0) });
    this.root = $('battle');
    this.canvas = $('bt-canvas');
    this.g = this.canvas.getContext('2d', { alpha: false });
    this.t = 0;
    this.step = null;
    this.read = 0;
    this.show = new Map();
    this.bits = [];
    this.words = [];
    this.skill = null;
    this.aim = null;
    this.look = null;
    this.auto = false;
    this.quick = 1;
    this.shake = 0;
    this.cam = { z: 1, held: false };
    this.paint = {};
    this.cut = {};
    this.faces = {};
    for (const g of ['core', 'town', 'far', 'folk']) art.want(g);
    for (const u of everyone(battle)) this._appear(u);
    // (Where they'll be standing once the ship's in: the steps start from there.)
    [this.cam.x, this.cam.y] = this._middle();
    this.root.hidden = false;
    document.body.classList.add('battling');
    $('bt-end').hidden = $('bt-ask').hidden = $('bt-who').hidden = $('bt-menu').hidden = true;
    this._controls();
    this.size();
    this._resize = () => this.size();
    window.addEventListener('resize', this._resize);
    this.ending = 0;
    this.last = {};
  }

  close() {
    window.removeEventListener('resize', this._resize);
    this.root.hidden = true;
    this.root.onclick = this.canvas.onpointerdown = this.canvas.onpointermove = this.canvas.onpointerup = this.canvas.onwheel = null;
    document.body.classList.remove('battling');
  }

  _appear(u, pop = 0) {
    this.show.set(u.uid, { u, area: u.area, p: this._place(u.area, u.cell), hp: u.hp, shield: u.shield, alive: u.alive, back: u.side === 'hero' && u.area > 0, left: false, flash: 0, lunge: null, die: 0, pop, hop: 0 });
  }

  size() {
    const r = this.root.getBoundingClientRect(), d = min(2.5, window.devicePixelRatio || 1);
    Object.assign(this, { w: r.width, h: r.height, d });
    this.canvas.width = r.width * d;
    this.canvas.height = r.height * d;
    // What's left between the bars, and the board as large as fits.
    this.top = 78;
    this.bottom = $('bt-foot').getBoundingClientRect().height || 190;
    this.fit = min(r.width / 655, (r.height - this.top - this.bottom) / 540);
  }

  // ---- places
  field(a = this.a) {
    return BOARDS[this.b.areas[a].board];
  }

  /** The middle of a square, in the world. */
  _place(a, c) {
    return inWorld(this.land[a], middleOf(this.field(a), c));
  }

  /** Where a spot on an area's picture is in the world. */
  _on(a, p) {
    return inWorld(this.land[a], p);
  }

  /** Whoever has to fall here, to be looked at on the way in. */
  _boss() {
    const goal = this.b.areas[this.a].goal, s = [...this.show.values()].find((q) => q.u.id === goal);
    return goal !== 'all' && s ? s.p : null;
  }

  /** What to look at: the area they're in, and whoever's turn it is. */
  _middle() {
    if (this.crossing) { const l = [...this.show.values()].filter((s) => s.u.side === 'hero' && s.alive); return [l.reduce((n, s) => n + s.p[0], 0) / l.length, l.reduce((n, s) => n + s.p[1], 0) / l.length - 40]; }
    if (this.peek) return this.step?.s.type === 'area' && this.step.t < 1.5 ? this.peek : ((this.peek = null), this._middle());
    const [x, y] = this._on(this.a, this.field().middle), s = this.show.get(this.turn), k = s?.alive && s.area === this.a ? (s.u.side === 'foe' ? 0.8 : 0.55) : 0;
    if (this.b.calm && !k) { const [ox, oy] = this._on(this.a, this.field().out.at); return [x + (ox - x) * 0.4, y + (oy - y) * 0.4]; }
    return [x + ((s?.p[0] ?? x) - x) * k, y + ((s?.p[1] ?? y) - y) * k];
  }

  /** From the world to the screen. */
  _to([x, y]) {
    const k = this.fit * this.cam.z, r = this.shake ? () => (random() - 0.5) * this.shake * 11 : () => 0;
    return [this.w / 2 + (x - this.cam.x) * k + r(), this.top + (this.h - this.top - this.bottom) * 0.52 + (y - this.cam.y) * k + r(), k];
  }

  /** The middle of a square of the area they're in, on the screen. */
  _spot(i, j) {
    return this._to(this._place(this.a, [i, j]));
  }

  /** Which square is under a finger. (Somebody's head counts as where they stand.) */
  _under(x, y) {
    for (const s of [...this.show.values()].filter((q) => q.alive && q.area === this.a).sort((a, b) => b.p[1] - a.p[1])) {
      const [px, py, k] = this._to(s.p), tall = this._tall(s.u) * k;
      if (abs(x - px) < tall * 0.24 && y < py + 4 && y > py - tall * 0.86) return [...s.u.cell];
    }
    let best = null;
    for (const c of this.field().squares) {
      const [px, py, k] = this._spot(...c), d = hypot(x - px, (y - py) * 1.7) / k;
      if (d < 46 && (!best || d < best[0])) best = [d, c];
    }
    return best?.[1] ?? null;
  }

  _tall(u) {
    return this.field().who * (TALL[u.look] ?? (u.look === 'shard' ? 1.2 : u.look === 'dragon' ? 1 : 0.98)) * (['shard'].includes(u.look) ? 1.1 : u.size ?? 1);
  }

  // ---------------------------------------------------------------- controls
  _controls() {
    this.root.onclick = (e) => {
      const b = e.target.closest('[data-bt]');
      if (!b || b.disabled) return;
      const [what, id] = b.dataset.bt.split(':');
      this.sound.hear('tap');
      ({
        skill: () => this._choose(id),
        end: () => (this.b.calm ? this._idle() && !this.auto && goOn(this.b) : this._mine() && (this._clear(), endTurn(this.b))),
        drink: () => this._mine() && drink(this.b, id),
        menu: () => ($('bt-menu').hidden = !$('bt-menu').hidden),
        auto: () => ((this.auto = !this.auto), this._clear(), ($('bt-menu').hidden = true)),
        quick: () => (this.quick = this.quick === 1 ? 2 : 1),
        fly: () => { $('bt-menu').hidden = true; this.b.over ??= 'lost'; this.gaveUp = true; },
        who: () => { const u = this.b.units.find((q) => q.uid === Number(id)); if (u?.side === 'hero') this._who(u); else if (u) this.look = u.uid; },
        whodone: () => ($('bt-who').hidden = true),
        answer: () => { const got = answer(this.b, Number(id)); if (got) (this.told = got), (this.last.ask = null); },
        told: () => { this.told = null; $('bt-ask').hidden = true; },
        done: () => this.done(this.b, id),
      })[what]?.();
      this.last = {};
    };
    const c = this.canvas, on = new Map();
    let moved = 0, spread = 0;
    c.onpointerdown = (e) => { c.setPointerCapture(e.pointerId); on.set(e.pointerId, [e.clientX, e.clientY]); if (on.size === 1) moved = 0; else moved = 99; spread = 0; };
    c.onpointermove = (e) => {
      if (!on.has(e.pointerId)) return;
      const [x, y] = on.get(e.pointerId), dx = e.clientX - x, dy = e.clientY - y, k = this.fit * this.cam.z;
      on.set(e.pointerId, [e.clientX, e.clientY]);
      moved += hypot(dx, dy);
      if (on.size === 2) {
        const [a, b] = [...on.values()], d = hypot(a[0] - b[0], a[1] - b[1]);
        if (spread) this.cam.z = clamp((this.cam.z * d) / spread, 0.8, 2.4);
        spread = d;
      }
      if (moved > 9) (this.cam.held = true), (this.cam.x -= dx / k), (this.cam.y -= dy / k), this._fence();
    };
    c.onpointerup = c.onpointercancel = (e) => { on.delete(e.pointerId); spread = 0; if (e.type === 'pointerup' && moved < 9) this.tap(e.clientX - c.getBoundingClientRect().left, e.clientY - c.getBoundingClientRect().top); };
    c.onwheel = (e) => { e.preventDefault(); this.cam.z = clamp(this.cam.z * Math.exp(-e.deltaY * 0.0012), 0.8, 2.4); };
  }

  /** Not off into the blue. */
  _fence() {
    const xs = this.land.map((q) => q.x), ys = this.land.map((q) => q.y);
    this.cam.x = clamp(this.cam.x, min(...xs) + 150, max(...xs) + 880);
    this.cam.y = clamp(this.cam.y, min(...ys) + 150, max(...ys) + 850);
  }

  /** Has everything that's happened been seen? */
  _idle() {
    return !this.step && this.read >= this.b.steps.length && !this.b.asking && !this.told;
  }

  /** Is it one of ours to move, and has everything finished happening? */
  _mine() {
    const u = active(this.b);
    return Boolean(u && u.side === 'hero' && !this.auto && this._idle());
  }

  _clear() {
    this.skill = this.aim = this.look = null;
  }

  _choose(id) {
    const u = active(this.b);
    if (!this._mine() || !canUse(this.b, u, id)) return void this.sound.hear('no');
    const s = skillsOf(u)[id], still = ['near', 'nearest', 'self', 'friends'].includes(s.on);
    if (this.skill === id && still) return this._use(id, u.cell);
    this.skill = this.skill === id ? null : id;
    this.aim = this.skill && still ? [...u.cell] : null;
    this.look = null;
  }

  _use(id, cell) {
    if (useSkill(this.b, id, cell)) this._clear();
    else this.sound.hear('no');
  }

  /** A finger on the board. */
  tap(x, y) {
    if (!$('bt-menu').hidden) return void ($('bt-menu').hidden = true);
    // One of ours: a look at them, whoever's turn it is. (Unless a skill's being aimed.)
    if (!this.skill && !this.b.over) { const c = this._under(x, y), who = c && at(this.b, c); if (who?.side === 'hero') return this.sound.hear('tap'), this._who(who); }
    // Something lying about, or the way on?
    const thing = this.b.areas[this.a].things.find((t) => { const [px, py, k] = this._spot(...t.cell); return !t.taken && abs(x - px) < 34 * k + 8 && y < py + 18 * k && y > py - 92 * k; });
    if (this.b.calm) {
      if (this.auto || !this._idle()) return;
      if (thing) return void pick(this.b, thing);
      const [ox, oy, k] = this._to(this._on(this.a, this.field().out.at));
      if (y < oy + 50 * k && abs(x - ox) < 190 * k) goOn(this.b);
      return;
    }
    if (thing && !this.skill) return void ((this.look = null), (this.saw = { t: this.t, text: { chest: 'A chest. End a walk beside it to open it.', book: 'A chest. End a walk beside it to open it.', shrine: 'A shrine. End a walk beside it, and everyone’s well again.', hero: 'Somebody’s in there! End a walk beside the cage to let them out.', choice: 'Somebody’s there. End a walk beside them to see what they want.' }[thing.kind] }));
    const c = this._under(x, y), u = active(this.b), same = (a, b) => a && b && a[0] === b[0] && a[1] === b[1];
    if (!c) return void this._clear();
    const who = at(this.b, c);
    if (!this._mine()) return void (who && (this.look = who.uid));
    if (this.skill) {
      const s = skillsOf(u)[this.skill], ok = aims(this.b, u, this.skill).some((q) => same(q, c));
      if (!ok) return void ((this.skill = this.aim = null), (this.look = who?.uid ?? null));
      // One that covers several squares shows which, first.
      if (s.area && !same(this.aim, c)) return void ((this.aim = c), this.sound.hear('tap'));
      return this._use(this.skill, c);
    }
    if (who && who !== u) {
      const first = Object.keys(skillsOf(u))[0];
      if (who.side !== u.side && canUse(this.b, u, first) && aims(this.b, u, first).some((q) => same(q, c))) {
        if (this.look === who.uid) return this._use(first, c);
      }
      this.look = who.uid;
      return void this.sound.hear('tap');
    }
    this.look = null;
    if (!who) walk(this.b, c);
  }

  // ---------------------------------------------------------------- acting it out
  tick(dt) {
    dt = min(dt, 0.05);
    this.t += dt;
    if (!$('bt-who').hidden) return void this.draw(); // (everything waits while somebody's being looked at)
    this._play(dt * this.quick * (this.auto ? 1.3 : 1));
    if (!this.step && this.read >= this.b.steps.length) {
      const u = active(this.b);
      if ((this.b.asking && !this.auto) || this.told) this._ask();
      else if (this.b.over) this._over(dt);
      else if (u?.side === 'foe' || this.auto) {
        // (A moment to see whose turn it is.)
        if ((this.wait = (this.wait ?? 0.32) - dt * this.quick) <= 0) (this.wait = 0.22), think(this.b);
      }
    }
    this.shake = max(0, this.shake - dt * 3.2);
    this.leaving = max(0, (this.leaving ?? 0) - dt * 1.4);
    if (!this.cam.held) { const [x, y] = this._middle(), k = 1 - Math.exp(-dt * (this.crossing ? 4 : 3) * this.quick); (this.cam.x += (x - this.cam.x) * k), (this.cam.y += (y - this.cam.y) * k); }
    this.out = this.out.map((k, n) => (n < this.a || (this.open === n) ? min(1, k + dt * 0.8) : k));
    for (const s of this.show.values()) {
      s.flash = max(0, s.flash - dt * 4);
      s.pop = max(0, s.pop - dt * 2.4);
      if (!s.alive) s.die = min(1, s.die + dt * 1.7);
    }
    for (const p of this.bits) (p.t += dt), (p.x += (p.vx ?? 0) * dt), (p.y += (p.vy ?? 0) * dt), (p.vy = (p.vy ?? 0) + (p.g ?? 0) * dt);
    this.bits = this.bits.filter((p) => p.t < p.life);
    for (const q of this.words) q.t += dt;
    this.words = this.words.filter((q) => q.t < 1.1);
    this.draw();
    this._hud();
  }

  _play(dt) {
    let left = dt;
    for (let n = 0; n < 40 && left > 0; n++) {
      if (!this.step) {
        const s = this.b.steps[this.read];
        if (!s) return;
        this.read++;
        this.step = { s, t: 0, long: this._begin(s) };
      }
      const q = this.step, use = min(left, q.long - q.t);
      q.t += use;
      left -= max(use, 1e-4);
      this._act(q.s, q.long ? q.t / q.long : 1);
      if (q.t >= q.long - 1e-6) (this._end(q.s), (this.step = null));
    }
  }

  /** Turned to go from one place in the world to another. */
  _face(s, [x0, y0], [x1, y1]) {
    if (abs(y1 - y0) > 2) s.back = y1 < y0;
    if (abs(x1 - x0) > 2) s.left = x1 < x0;
  }

  /** A step starts; how long it takes. */
  _begin(s) {
    const q = this.show.get(s.who), cell = (r) => r.p, put = (c) => this._place(this.a, c), hear = (n) => this.sound.hear(n);
    if (s.type === 'round') return s.n > 1 ? ((this.banner = { text: s.n === SKY.battle.hot.from ? 'The boilers run hot: everyone hits harder' : `Round ${s.n}`, t: 0 }), 0.35) : 0;
    if (s.type === 'area') return (this.a = s.n), (this.leaving = s.n ? 1 : 0), (this.crossing = null), (this.cam.held = false), (this.banner = { text: s.name, t: 0 }), hear('bell'), (this.peek = this._boss()) ? 2.1 : 0.7;
    if (s.type === 'turn') return (this.turn = s.who), (this.cam.held = false), 0.14;
    if (s.type === 'clear') return (this.turn = null), (this.open = s.n), (this.banner = { text: 'The way’s clear', t: 0 }), hear('up'), 0.9;
    if (s.type === 'rise') return Object.assign(q, { alive: true, die: 0, hp: s.hp, shield: 0, p: put(s.cell) }), this._word(cell(q), 'Back up!', GREEN, 16, 0), hear('up'), 0.3;
    if (s.type === 'take') return this._burst(put(s.cell), GOLD, 22), s.text && this._word(put(s.cell), s.text, GOLD, 16, 0), (this.got ??= {})[`${this.a}/${s.id}`] = true, hear(s.kind === 'shrine' ? 'magic' : 'coin'), 0.55;
    if (s.type === 'cross') {
      // Each their own way to the bridge, over it, and to where they'll stand: one behind another.
      const A = this._on(s.from, this.field(s.from).out.at), B = this._on(s.to, this.field(s.to).door.at);
      this.crossing = s.who.map((w, n) => { const pts = [...w.path.map((c) => this._place(s.from, c)), A, B, this._place(s.to, this.field(s.to).door.by), this._place(s.to, w.to)], far = [0]; for (let i = 1; i < pts.length; i++) far.push(far.at(-1) + hypot(pts[i][0] - pts[i - 1][0], (pts[i][1] - pts[i - 1][1]) * 1.3)); return { q: this.show.get(w.who), pts, far, wait: n * 0.28 }; });
      this.cam.held = false;
      this.out[s.from] = 1;
      return max(...this.crossing.map((c) => c.wait + c.far.at(-1) / 250));
    }
    if (s.type === 'move') return hear('thud'), 0.17 * (s.path.length - 1) * (q.u.move > 3 ? 0.8 : 1);
    if (s.type === 'slide') return hear('thud'), 0.2;
    if (s.type === 'crash') return hear('boom'), (this.shake = 0.7), 0.22;
    if (s.type === 'leap') return hear('magic'), this._burst(cell(q), BLUE, 16), 0.34;
    if (s.type === 'come') return this._appear(everyone(this.b).find((u) => u.uid === s.who), 1), hear('build'), this._steam(this.show.get(s.who), 9), 0.35;
    if (s.type === 'skill') {
      const k = skillsOf(q.u)[s.id];
      this._face(q, cell(q), s.hit.length ? cell(this.show.get(s.hit[0])) : put(s.to));
      if (q.u.side === 'hero' && k.name && s.id !== 'hammer' && s.id !== 'shot' && s.id !== 'bolt' && s.id !== 'axe' && s.id !== 'stab') this._word(cell(q), k.name, GOLD, 15, 1);
      hear(k.on === 'self' || k.on === 'friend' || k.on === 'friends' ? 'magic' : s.far ? 'arrow' : 'blade');
      return s.id === 'storm' ? 0.62 : s.hit.length || s.far ? (s.far ? 0.42 : 0.3) : 0.25;
    }
    if (s.type === 'shot') return hear('arrow'), this._face(q, cell(q), put(s.to)), 0.3;
    if (s.type === 'hurt') {
      Object.assign(q, { hp: s.hp, shield: s.shield, flash: 1 });
      const by = this.show.get(s.by);
      if (s.n) this._word(cell(q), `${s.n}`, q.u.side === 'hero' ? RED : '255,240,214', 21 + min(9, s.n / 14), 0);
      if (s.soaked) this._word(cell(q), `${s.soaked} blocked`, BLUE, 13, 1);
      this._sparks(q, by && ['mage'].includes(by.u.look) ? '150,190,255' : '255,186,84', 10 + min(14, s.n / 6), by);
      this.shake = max(this.shake, min(0.8, s.n / 120));
      hear(s.n > 60 ? 'boom' : 'thud');
      return 0.15;
    }
    if (s.type === 'miss') return this._word(cell(q), 'Missed', BLUE, 16, 0), 0.25;
    if (s.type === 'mend') return (q.hp = s.hp), this._word(cell(q), `+${s.n}`, GREEN, 20, 0), this._burst(cell(q), GREEN, 12), hear('up'), 0.24;
    if (s.type === 'shield') return (q.shield = s.n), this._word(cell(q), 'Shielded', BLUE, 15, 0), hear('magic'), 0.25;
    if (s.type === 'note') return this._word(cell(q), s.text, GOLD, 15, 0), 0.24;
    if (s.type === 'die') return (q.alive = false), this._steam(q, 14), this._sparks(q, '255,150,60', 22), hear('boom'), 0.3;
    if (s.type === 'vent') {
      for (const c of s.cells) for (let k = 0; k < 9; k++) this._puff(put(c), 1.5);
      this.shake = 0.8;
      hear('boom');
      return 0.4;
    }
    if (s.type === 'over') return hear(s.how === 'won' ? 'joy' : 'sad'), 0.5;
    return 0;
  }

  /** …as it goes on (`k` from 0 to 1)… */
  _act(s, k) {
    const q = this.show.get(s.who), put = (c) => this._place(this.a, c), mix = (a, c, f) => [a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f];
    if (s.type === 'move') {
      const n = s.path.length - 1, at2 = min(n - 1e-6, k * n), i = floor(at2), f = at2 - i, a = put(s.path[i]), c = put(s.path[min(n, i + 1)]);
      this._face(q, a, c);
      Object.assign(q, { p: mix(a, c, f), hop: abs(sin(f * PI)) });
    } else if (s.type === 'cross') {
      for (const c of this.crossing) {
        const d = clamp((k * this.step.long - c.wait) * 250, 0, c.far.at(-1)), i = max(1, c.far.findIndex((x) => x >= d)), f = c.far[i] > c.far[i - 1] ? (d - c.far[i - 1]) / (c.far[i] - c.far[i - 1]) : 1;
        if (d > 0 && d < c.far.at(-1)) this._face(c.q, c.pts[i - 1], c.pts[i]);
        c.q.p = mix(c.pts[i - 1], c.pts[i], f);
        c.q.hop = d < c.far.at(-1) ? abs(sin(d * 0.07)) : 0;
        c.q.area = i > c.pts.length - 3 ? s.to : s.from;
      }
    } else if (s.type === 'slide') q.p = mix(put(s.from), put(s.to), ease(k));
    else if (s.type === 'crash') { const F = this.field(), a = put(s.from), c = this._on(this.a, onPicture(F, s.to[0] + 0.5, s.to[1] + 0.5, s.from)); q.p = mix(a, c, sin(k * PI) * 0.35); }
    else if (s.type === 'leap') { q.fade = k < 0.5 ? 1 - k * 2 : k * 2 - 1; if (k >= 0.5) q.p = put(s.to); }
    else if (s.type === 'skill' || s.type === 'shot') {
      const to = s.hit?.length ? this.show.get(s.hit[0]).p : put(s.to), f = 0.42 * sin(min(1, k * 1.15) * PI);
      q.lunge = s.far || s.type === 'shot' || !s.hit.length ? { x: 0, y: 0, k: sin(k * PI) } : { x: (to[0] - q.p[0]) * f, y: (to[1] - q.p[1]) * f, k: sin(k * PI) };
    }
  }

  /** …and is done. */
  _end(s) {
    const q = this.show.get(s.who), put = (c) => this._place(this.a, c);
    if (s.type === 'move') Object.assign(q, { p: put(s.path.at(-1)), hop: 0 });
    if (s.type === 'slide') q.p = put(s.to);
    if (s.type === 'crash') q.p = put(s.from);
    if (s.type === 'cross') for (const c of this.crossing) Object.assign(c.q, { p: c.pts.at(-1), hop: 0, area: s.to, back: true });
    if (s.type === 'leap') Object.assign(q, { p: put(s.to), fade: 1 }), this._burst(q.p, BLUE, 18);
    if (s.type === 'skill' || s.type === 'shot') {
      q.lunge = null;
      if (s.id === 'quake' || s.id === 'burst' || s.id === 'roar') this.bits.push({ kind: 'ring', at: q.p, t: 0, life: 0.5, c: s.id === 'burst' ? '235,238,240' : s.id === 'roar' ? GOLD : BLUE }), (this.shake = 0.6);
      if (s.id === 'burst') for (let n = 0; n < 16; n++) this._puff(q.p, 1.2);
      if (s.id === 'bomb') for (let n = 0; n < 10; n++) this._puff(put(s.to), 1);
    }
  }

  /** One of ours, close up: how they are, and what they can do. */
  _who(u) {
    const kit = Object.entries(skillsOf(u)).map(([id, s]) => `<div class="bt-kit"><img src="${paint(ICON[id])}" alt="" /><span><b>${s.name}</b> <em>${s.ap} ${s.ap === 1 ? 'action' : 'actions'}${s.ep ? `, ${s.ep} spark` : ''}</em><br />${s.text}</span></div>`).join('');
    const now = [u.shield && `${round(u.shield)} shield`, u.guard && 'standing firm', u.dodge && 'the next blow misses', u.watch && 'lying in wait', u.stunned && 'stunned', u.held && 'can’t walk', u.weak && 'hitting less hard'].filter(Boolean).join(', ');
    $('bt-who').innerHTML = `<div class="bt-page" role="dialog" aria-label="${u.name}"><header><button type="button" class="bt-back" data-bt="whodone" aria-label="Back"><i class="ic back"></i></button><h2>${u.name}</h2></header><div class="bt-figure"><canvas></canvas></div><div class="bt-about"><span class="bt-life"><u style="width:${(100 * max(0, u.hp)) / u.maxHp}%"></u><b>${round(max(0, u.hp))} / ${round(u.maxHp)} health</b></span>
      <div class="bt-nums"><span><b>${round(u.power)}</b>Might</span><span><b>${round(u.armour * 100)}%</b>Armour</span><span><b>${u.move}</b>Squares</span><span><b>${u.speed.toFixed(1)}</b>Speed</span></div>${now ? `<p>Just now: ${now}.</p>` : ''}${kit}</div></div>`;
    const p = this._look(u, false), c = $('bt-who').querySelector('canvas');
    if (p) (c.width = p[3] * 2), (c.height = p[4] * 2), c.getContext('2d').drawImage(...p.slice(0, 5), 0, 0, c.width, c.height);
    $('bt-who').hidden = false;
    $('bt-who').scrollTop = 0;
  }

  /** Somebody wants an answer; then what came of it. */
  _ask() {
    const q = this.b.asking, got = this.told, html = q ? `<div class="bt-plate"><small>On the way</small><h2>${q.title}</h2><p>${q.text}</p>${q.options.map((o) => `<button type="button" class="dim" data-bt="answer:${o.i}" ${o.can === false ? 'disabled' : ''}>${o.text}</button>`).join('')}</div>` : got.say ? `<div class="bt-plate"><p>${got.say}</p>${got.text && got.text !== got.say ? `<p><b>${got.text}</b></p>` : ''}<button type="button" data-bt="told">${got.foes?.length ? 'To arms!' : 'Carry on'}</button></div>` : null;
    if (!html) return void (this.told = null);
    if (this.last.ask !== html) (this.last.ask = html), ($('bt-ask').innerHTML = html);
    $('bt-ask').hidden = false;
  }

  _over(dt) {
    if ((this.ending += dt) < 0.7 || !$('bt-end').hidden) return;
    const b = this.b, won = b.over === 'won', slain = everyone(b).filter((u) => u.side === 'foe' && !u.alive).length, up = b.units.filter((u) => u.side === 'hero' && u.alive);
    $('bt-end').innerHTML = `<div class="bt-plate"><small>${b.name}</small><h2>${won ? 'Victory' : this.gaveUp ? 'Pulled back' : 'Beaten'}</h2>
      <p>${won ? `${slain} down in ${b.rounds} rounds, over ${b.areas.length} areas. ${up.length === b.units.filter((u) => u.side === 'hero').length ? 'Everybody’s still standing.' : `${up.length} still standing.`}` : 'Everyone’s been carried back to the ship.'}</p>
      ${this.trial ? '<button type="button" data-bt="done:again">Fight it again</button><button type="button" class="dim" data-bt="done:back">Back to your town</button>' : `<button type="button" data-bt="done:on">${won ? 'Carry on' : 'Back to the ship'}</button>`}</div>`;
    $('bt-end').hidden = false;
  }

  // ---- sparks, steam and words
  _word(p, text, c, big, up) { this.words.push({ p, text, c, big, up, t: 0 }); }

  _burst(at2, c, n) { for (let k = 0; k < n; k++) { const a = random() * TAU, v = 20 + random() * 60; this.bits.push({ kind: 'glow', at: at2, x: cos(a) * 16, y: -30 + sin(a) * 26, vx: cos(a) * v * 0.4, vy: -v * 0.6, t: 0, life: 0.5 + random() * 0.5, r: 3 + random() * 5, c }); } }

  _sparks(q, c, n, by) { const dir = by ? Math.sign(by.p[0] - q.p[0]) : 0; for (let k = 0; k < n; k++) { const a = random() * TAU, v = 70 + random() * 210; this.bits.push({ kind: 'spark', at: q.p, x: (random() - 0.5) * 12, y: -46 + (random() - 0.5) * 22, vx: cos(a) * v - dir * 70, vy: sin(a) * v * 0.8 - 60, g: 460, t: 0, life: 0.25 + random() * 0.35, c }); } this.bits.push({ kind: 'glow', at: q.p, x: 0, y: -46, t: 0, life: 0.22, r: 34, c }); }

  _steam(q, n) { for (let k = 0; k < n; k++) this._puff(q.p, 1); }

  _puff(at2, big) { this.bits.push({ kind: 'puff', at: at2, x: (random() - 0.5) * 44, y: -random() * 26, vx: (random() - 0.5) * 34, vy: -26 - random() * 70 * big, t: -random() * 0.15, life: 0.8 + random() * 0.8, r: (11 + random() * 15) * big, c: '222,228,232' }); }

  // ---------------------------------------------------------------- drawing
  draw() {
    const { g, w, h, d } = this, T = this.t;
    g.setTransform(d, 0, 0, d, 0, 0);
    // The storm, drifting by.
    const sky = this.pics.sky, k = max(w / sky.width, h / sky.height) * 1.22, sx = (w - sky.width * k) / 2 + sin(T * 0.05) * w * 0.05 - clamp(this.cam.x - 500, -900, 900) * 0.03, sy = (h - sky.height * k) / 2 - clamp(this.cam.y / 2600, -1, 0.3) * h * 0.1;
    g.drawImage(sky, sx, sy, sky.width * k, sky.height * k);
    this._orb(w * 0.14, this.h - this.bottom - 62, min(56, w * 0.12), '96,190,255', T * 0.5);
    this._orb(w * 0.87, this.h - this.bottom - 78, min(62, w * 0.135), '255,170,80', -T * 0.42 + 2);
    // The areas, the furthest first, each with whoever's in it; what's a long way on is in the haze. The one they're in goes over everything, so that
    // nothing they've left behind hides it (it fades away behind as they arrive).
    g.imageSmoothingQuality = 'high';
    const all = [...this.show.values()].filter((s) => s.die < 1);
    const order = this.land.map((_, n) => n).reverse().filter((n) => n !== this.a);
    order.push(this.a);
    for (const n of order) {
      const L = this.land[n], [x, y, z] = this._to([L.x, L.y]), on = x < w && y < h && x + 1024 * z > 0 && y + 1024 * z > 0, clear = n <= this.a + 1 ? 1 : 0.55;
      if (on) {
        g.globalAlpha = clear;
        const pic = this._picture(n);
        if (L.flip) { g.save(); g.translate(x + 1024 * z, y); g.scale(-1, 1); g.drawImage(pic, 0, 0, 1024 * z, 1024 * z); g.restore(); } else g.drawImage(pic, x, y, 1024 * z, 1024 * z);
        g.globalAlpha = 1;
      }
      if (n < this.land.length - 1) this._bridge(n);
      if (n === this.a && n) this._bridge(n - 1);
      if (n === this.a && !this.crossing) this._squares();
      if (!on) continue;
      const list = [...all.filter((s) => s.area === n), ...this.b.areas[n].things.filter((t) => !(t.kind === 'hero' && this.got?.[`${n}/${t.id}`])).map((t) => ({ t, p: this._place(n, t.cell) }))].sort((p, q) => p.p[1] - q.p[1]);
      for (const s of list) s.t ? this._thing(s.t, s.p, n, clear) : this._figure(s, clear);
    }
    if (this.leaving > 0 && this.a) {
      const L = this.land[this.a - 1], [x, y, z] = this._to([L.x, L.y]), pic = this._picture(this.a - 1);
      g.save(); g.globalAlpha = this.leaving; g.translate(L.flip ? x + 1024 * z : x, y); g.scale(L.flip ? -1 : 1, 1); g.drawImage(pic, 0, 0, 1024 * z, 1024 * z); g.restore();
    }
    this._flying();
    for (const p of this.bits) if (p.t > 0) this._bit(p);
    for (const s of all) if (s.alive && s.area === this.a) this._bar(s);
    for (const q of this.words) this._say(q);
    // Dark at the edges.
    if (!this.dark || this.dark.w !== w || this.dark.h !== h) { const v = g.createRadialGradient(w / 2, h * 0.46, h * 0.26, w / 2, h * 0.46, h * 0.72); v.addColorStop(0, 'rgba(8,10,14,0)'); v.addColorStop(1, 'rgba(8,10,14,.72)'); this.dark = { w, h, v }; }
    g.fillStyle = this.dark.v;
    g.fillRect(0, 0, w, h);
    if (this.banner && (this.banner.t += 1 / 60) < 1.5) {
      const a = min(1, this.banner.t * 5, (1.5 - this.banner.t) * 3), y = this.top + 62;
      g.globalAlpha = a;
      const s = g.createLinearGradient(0, 0, w, 0);
      s.addColorStop(0, 'rgba(12,12,14,0)'); s.addColorStop(0.5, 'rgba(12,12,14,.86)'); s.addColorStop(1, 'rgba(12,12,14,0)');
      g.fillStyle = s;
      g.fillRect(0, y - 24, w, 48);
      this._text(this.banner.text.toUpperCase(), w / 2, y, this.banner.text.length > 26 ? 15 : 21, '#f0cf8e', 'center', '700');
      g.globalAlpha = 1;
    }
  }

  /** An area's painting in its isle's light, and with the ship only where they landed. */
  _picture(n) {
    const id = this.b.areas[n].board, key = id === 'dock' && n ? 'pier' : id, tint = TINT[this.b.land];
    if (this.paint[key]) return this.paint[key];
    if (key === id && !tint) return (this.paint[key] = this.pics[id]);
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = c.height = 1024;
    g.drawImage(this.pics[id], 0, 0);
    if (tint) { g.globalCompositeOperation = 'multiply'; g.fillStyle = tint; g.fillRect(0, 0, 1024, 1024); g.globalCompositeOperation = 'destination-in'; g.drawImage(this.pics[id], 0, 0); }
    if (key === 'pier') { g.globalCompositeOperation = 'destination-out'; g.beginPath(); SHIP.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); }
    return (this.paint[key] = c);
  }

  /** The bridge from area `n` to the next: planks that run out one by one once the way's clear, and a lamp to say so. */
  _bridge(n) {
    const { g } = this, A = this._on(n, this.field(n).out.at), B = this._on(n + 1, this.field(n + 1).door.at), dx = B[0] - A[0], dy = B[1] - A[1], N = 9, k = ease(this.out[n]), side = dx > 0 ? [23, 11] : [23, -11], run = k * N;
    const pt = (f, s, up = 0) => this._to([A[0] + dx * f + side[0] * s, A[1] + dy * f + side[1] * s + sin(f * PI) * 13 - up]);
    const quad = (pts, fill) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = fill; g.fill(); };
    if (k > 0) {
      const end = min(1, run / N);
      quad([pt(0, -1, -9), pt(end, -1, -9), pt(end, 1, -9), pt(0, 1, -9)], '#15110d');
      for (let i = 0; i < N; i++) {
        const f0 = i / N, f1 = min((i + 0.86) / N, end);
        if (f1 <= f0) break;
        quad([pt(f0, -1), pt(f1, -1), pt(f1, 1), pt(f0, 1)], i % 2 ? '#5a4a3a' : '#66543f');
        quad([pt(f0, -0.72), pt(f1, -0.72), pt(f1, 0.72), pt(f0, 0.72)], i % 2 ? '#3b352f' : '#453d35');
        for (const s of [-0.36, 0, 0.36]) quad([pt(f0, s - 0.05), pt(f1, s - 0.05), pt(f1, s + 0.05), pt(f0, s + 0.05)], '#1f1b18');
      }
      for (const s of [-1, 1]) for (const [c, wide] of [['#1b1410', 4.2], ['#8a6a44', 2.2]]) {
        g.strokeStyle = c; g.lineWidth = wide * this.fit * this.cam.z * 1.3; g.beginPath();
        for (let i = 0; i <= N; i++) { const f = min(i / N, end), [x, y] = pt(f, s), [x2, y2] = pt(f, s, 27); g.moveTo(x, y); g.lineTo(x2, y2); if (f >= end) break; }
        for (const up of [27, 14]) { g.moveTo(...pt(0, s, up).slice(0, 2)); for (let i = 1; i <= N; i++) g.lineTo(...pt(min(i / N, end), s, up).slice(0, 2)); }
        g.stroke();
      }
    }
    const [x, y, z] = pt(0, 1.25, 34), ready = this.open === n || n < this.a, c = ready ? GREEN : RED, v = g.createRadialGradient(x, y, 0, x, y, 26 * z);
    v.addColorStop(0, `rgba(${c},.95)`); v.addColorStop(0.2, `rgba(${c},.6)`); v.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = v; g.fillRect(x - 26 * z, y - 26 * z, 52 * z, 52 * z);
    if (this.b.calm && n === this.a && this._idle() && k > 0.9) {
      const [ax, ay] = pt(0.45, 0, 46 + sin(this.t * 4) * 7);
      g.fillStyle = `rgb(${GOLD})`; g.strokeStyle = '#2a1a08'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(ax, ay - 15); g.lineTo(ax + 14, ay + 3); g.lineTo(ax + 5, ay + 3); g.lineTo(ax + 5, ay + 15); g.lineTo(ax - 5, ay + 15); g.lineTo(ax - 5, ay + 3); g.lineTo(ax - 14, ay + 3); g.closePath(); g.stroke(); g.fill();
    }
  }

  /** Something lying about: a chest, a shrine, a cage, or somebody with a question. */
  _thing(t, p, n, alpha) {
    const { g } = this, [x, y, z] = this._to(p), gone = this.got?.[`${n}/${t.id}`], who = t.kind === 'choice' && t.who, [id, tall0] = who ? [t.who, 104] : THING[t.kind], tall = tall0 * z, pic = this._look({ look: gone && id === 'chest' ? 'chest-open' : id, thing: true }, false);
    if (t.kind === 'choice' && gone) return;
    g.save();
    g.globalAlpha = alpha;
    g.fillStyle = 'rgba(6,6,8,.45)'; g.beginPath(); g.ellipse(x, y + 4 * z, tall0 * 0.36 * z, tall0 * 0.15 * z, 0, 0, TAU); g.fill();
    if (pic) { const [img, sx, sy, w, h, ax] = pic, k = tall / h; g.drawImage(img, sx, sy, w, h, x - ax * k, y + 9 * z - tall, w * k, tall); }
    if (!gone && n === this.a) {
      const v = g.createRadialGradient(x, y - tall * 0.4, 0, x, y - tall * 0.4, 48 * z), a = 0.2 + 0.12 * sin(this.t * 3 + p[0]);
      v.addColorStop(0, `rgba(${GOLD},${a})`); v.addColorStop(1, `rgba(${GOLD},0)`); g.globalCompositeOperation = 'lighter'; g.fillStyle = v; g.fillRect(x - 48 * z, y - tall * 0.4 - 48 * z, 96 * z, 96 * z); g.globalCompositeOperation = 'source-over';
      if (t.kind === 'choice') this._text('?', x, y - tall - 8 + sin(this.t * 3) * 3, 22, `rgb(${GOLD})`);
    }
    g.restore();
  }

  _text(s, x, y, big, fill, align = 'center', weight = '700') {
    const { g } = this;
    g.font = `${weight} ${big}px 'Fira Sans', sans-serif`;
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.lineWidth = max(2.5, big * 0.18);
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(14,10,8,.9)';
    g.strokeText(s, x, y);
    g.fillStyle = fill;
    g.fillText(s, x, y);
  }

  _tile([i, j], c, fill, line, inset = 0.06, grow = 0) {
    const { g } = this, m = inset - grow, q = [[i + m, j + m], [i + 1 - m, j + m], [i + 1 - m, j + 1 - m], [i + m, j + 1 - m]].map((p) => this._to(this._on(this.a, onPicture(this.field(), ...p, [i, j]))));
    g.beginPath();
    q.forEach(([x, y], n) => (n ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    if (fill) (g.fillStyle = `rgba(${c},${fill})`), g.fill();
    if (line) (g.strokeStyle = `rgba(${c},${line})`), (g.lineWidth = 1.6), g.stroke();
  }

  _squares() {
    const { b } = this, field = this.field(), u = active(b), beat = 0.5 + 0.5 * sin(this.t * 4), same = (p, q) => p && q && p[0] === q[0] && p[1] === q[1];
    if (this.a !== b.a) return;
    // Vents about to blow glow.
    if (b.vent <= 1 && !b.calm) for (const c of field.vents) this._tile(c, '255,130,50', 0.16 + 0.16 * beat, 0.6);
    if (random() < (b.vent <= 1 ? 0.35 : 0.04)) this._puff(this._place(this.a, field.vents[floor(random() * field.vents.length)]), 0.6);
    const on = this.show.get(this.turn);
    if (on?.alive && this.step?.s.type !== 'move') this._tile(on.u.cell, on.u.side === 'hero' ? GOLD : RED, 0.16 + beat * 0.1, 0.95, 0.03, beat * 0.03);
    const l = this.look && this.b.units.find((q) => q.uid === this.look && q.alive);
    if (l) {
      this._tile(l.cell, l.side === 'foe' ? RED : GREEN, 0.18, 1);
      // Where a foe could get at somebody next.
      if (l.side === 'foe') { const reach = new Set(); for (const c of [l.cell, ...walks(b, l, SKY.battle.ap - 2).map((q) => q.cell)]) for (const q of field.squares) if (gap(q, c) <= l.range) reach.add(q); for (const c of reach) this._tile(c, RED, 0.1, 0.22, 0.12); }
    }
    if (!this._mine()) return;
    if (this.skill) {
      const s = skillsOf(u)[this.skill], good = ['self', 'friend', 'friends', 'empty'].includes(s.on), c = good ? BLUE : RED, list = aims(b, u, this.skill);
      if (s.on === 'near' || s.on === 'nearest') for (const q of field.squares) if (s.on === 'near' ? max(abs(q[0] - u.cell[0]), abs(q[1] - u.cell[1])) <= s.reach : gap(q, u.cell) <= s.range) this._tile(q, RED, 0.12, 0.3, 0.1);
      for (const q of list) this._tile(q, c, 0.14 + 0.08 * beat, 0.6, 0.08);
      if (this.aim && s.area) for (const q of field.squares) if (gap(q, this.aim) <= s.area) this._tile(q, GOLD, 0.34, 1);
      for (const q of this._hit()) this._tile(q.cell, GOLD, 0.34, 1);
      return;
    }
    for (const q of walks(b, u)) this._tile(q.cell, BLUE, q.ap === 1 ? 0.2 : 0.09, q.ap === 1 ? 0.62 : 0.28, 0.08);
    if (l && l.side === 'foe') { const first = Object.keys(skillsOf(u))[0]; if (canUse(b, u, first) && aims(b, u, first).some((q) => same(q, l.cell))) this._tile(l.cell, GOLD, 0.3, 1); }
  }

  /** Who'd be hit by what's chosen, as it's aimed. */
  _hit() {
    const u = active(this.b);
    if (!this._mine()) return [];
    if (this.skill) { const s = skillsOf(u)[this.skill]; return this.aim ? struck(this.b, u, this.skill, this.aim) : s.on === 'foe' ? aims(this.b, u, this.skill).map((c) => at(this.b, c)).filter(Boolean) : []; }
    const l = this.look && this.b.units.find((q) => q.uid === this.look && q.alive && q.side === 'foe'), first = Object.keys(skillsOf(u))[0];
    return l && canUse(this.b, u, first) && aims(this.b, u, first).some((c) => c[0] === l.cell[0] && c[1] === l.cell[1]) ? [l] : [];
  }

  /** Somebody's picture: [canvas or image, x, y, w, h, where they stand across], darkened to suit if they're from the sunny side of the game. */
  _look(u, back, pose = 'idle') {
    const own = !u.thing && this.pics.spots[`${u.look}-${back && u.look !== 'core' ? 'back' : 'front'}`];
    if (own) return [this.pics.units, ...own];
    const A = this.art, name = u.look === 'shard' ? 'golem' : u.look, id = [`${name}-${back ? 'back' : 'front'}-${pose}`, `${name}-${back ? 'back' : 'front'}`, name].find((q) => A.sprites[q]);
    if (!id) return null;
    if (this.cut[id]) return this.cut[id];
    if (!A.has(id)) return null;
    const [page, x, y, w, h, ax] = A.sprites[id], c = document.createElement('canvas'), k = 1.6;
    c.width = w * k;
    c.height = h * k;
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(A.day[page], x, y, w, h, 0, 0, c.width, c.height);
    for (const [how, fill] of [['saturation', 'rgba(120,120,120,.42)'], ['multiply', 'rgb(186,176,172)']]) (g.globalCompositeOperation = how), (g.fillStyle = fill), g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(A.day[page], x, y, w, h, 0, 0, c.width, c.height);
    return (this.cut[id] = [c, 0, 0, c.width, c.height, ax * k]);
  }

  _figure(s, clear = 1) {
    const { g } = this, { u } = s, l = s.lunge, [x0, y0, z] = this._to([s.p[0] + (l?.x ?? 0), s.p[1] + (l?.y ?? 0)]), strike = l && u.side === 'hero' && l.k > 0.45;
    const p = this._look(u, s.back, strike ? 'hit1' : 'idle');
    const tall = this._tall(u) * z, foot = y0 + 9 * z, wide = tall * (u.look === 'spider' ? 0.95 : 0.5);
    g.save();
    g.globalAlpha = (1 - s.die) * (s.fade ?? 1) * clear;
    g.fillStyle = 'rgba(6,6,8,.5)';
    g.beginPath();
    g.ellipse(x0, y0 + 5 * z, wide * 0.5, wide * 0.2, 0, 0, TAU);
    g.fill();
    if (u.side === 'hero' && this.turn === u.uid) { g.strokeStyle = `rgba(${GOLD},.9)`; g.lineWidth = 2; g.beginPath(); g.ellipse(x0, y0 + 5 * z, wide * 0.56, wide * 0.24, 0, 0, TAU); g.stroke(); }
    if (p) {
      const [img, sx, sy, w, h, ax] = p, k = tall / (this.pics.spots[`${u.look}-front`]?.[3] ?? h), fly = u.fly ? 26 * z + sin(this.t * 2.6 + u.uid) * 4 * z : 0, rise = u.move ? 1 + 0.012 * sin(this.t * 2.2 + u.uid * 1.7) : 1;
      g.translate(x0, foot - fly - s.hop * 9 * z + s.pop * -30 * z + s.die * 8 * z);
      if (s.left) g.scale(-1, 1);
      g.rotate((l ? 0.1 * l.k : 0) + s.die * 0.5 + (s.flash ? sin(this.t * 60) * 0.03 * s.flash : 0));
      g.drawImage(img, sx, sy, w, h, -ax * k, -h * k * rise, w * k, h * k * rise);
      if (s.flash > 0.45) { g.globalCompositeOperation = 'lighter'; g.globalAlpha *= (s.flash - 0.45) * 1.3; g.drawImage(img, sx, sy, w, h, -ax * k, -h * k * rise, w * k, h * k * rise); }
    }
    g.restore();
    if (s.shield > 0 && s.alive) {
      const r = tall * 0.52, y = foot - tall * 0.48, v = g.createRadialGradient(x0, y, r * 0.5, x0, y, r);
      v.addColorStop(0, `rgba(${BLUE},0)`); v.addColorStop(0.86, `rgba(${BLUE},.2)`); v.addColorStop(1, `rgba(${BLUE},.6)`);
      g.fillStyle = v; g.beginPath(); g.ellipse(x0, y, r * 0.8, r, 0, 0, TAU); g.fill();
    }
    // Their own steam.
    if (['knight', 'mage', 'golem'].includes(u.look) && s.alive && random() < 0.07) this.bits.push({ kind: 'puff', at: s.p, x: (s.left === s.back ? -12 : 12), y: -tall / z * 0.92, vx: (random() - 0.5) * 8, vy: -16 - random() * 14, t: 0, life: 1, r: 5 + random() * 5, c: '214,220,226' });
  }

  _bar(s) {
    const { g } = this, { u } = s, [x, y0, z] = this._to(s.p), y = y0 - this._tall(u) * z * 0.96 - (u.fly ? 26 * z : 0) - 5, wide = u.lord || u.core || u.look === 'core' ? 62 : 46, hero = u.side === 'hero', part = clamp(s.hp / u.maxHp, 0, 1);
    g.fillStyle = 'rgba(12,10,9,.88)';
    g.fillRect(x - wide / 2 - 2, y - 5, wide + 4, 10);
    g.strokeStyle = hero ? '#a98142' : '#6d3426';
    g.lineWidth = 1;
    g.strokeRect(x - wide / 2 - 1.5, y - 4.5, wide + 3, 9);
    g.fillStyle = hero ? '#8fd35c' : '#e0492f';
    g.fillRect(x - wide / 2, y - 3, wide * part, 6);
    if (s.shield) (g.fillStyle = `rgb(${BLUE})`), g.fillRect(x - wide / 2, y - 3, min(wide, (wide * s.shield) / u.maxHp), 2.4);
    g.fillStyle = 'rgba(12,10,9,.8)';
    for (let k = 1; k < 4; k++) g.fillRect(x - wide / 2 + (wide * k) / 4 - 0.6, y - 3, 1.2, 6);
    const marks = `${u.stunned ? '✱' : ''}${u.held ? '⛓' : ''}${u.guard ? '⛨' : ''}${u.watch ? '◎' : ''}${u.weak ? '↓' : ''}`;
    if (marks) this._text(marks, x + wide / 2 + 9, y, 12, '#ffd58a', 'left');
    // What it'd come to.
    const v = active(this.b), id = this.skill ?? (v && v.side === 'hero' ? Object.keys(skillsOf(v))[0] : null);
    if (id && u.side === 'foe' && this._hit().includes(u)) {
      const n = taken(u, harm(this.b, v, id, u, this.aim ?? u.cell));
      if (n > 0) { const cut = clamp((s.hp - n) / u.maxHp, 0, 1); g.fillStyle = `rgba(255,226,150,${0.6 + 0.4 * sin(this.t * 9)})`; g.fillRect(x - wide / 2 + wide * cut, y - 3, wide * (part - cut), 6); this._text(n >= s.hp ? `−${n} ☠` : `−${n}`, x, y - 15, 15, '#ffe0a0'); }
    }
  }

  /** What's in the air: shards, arrows, lightning, chains. */
  _flying() {
    const s = this.step?.s, { g } = this;
    if (!s || (s.type !== 'skill' && s.type !== 'shot')) return;
    const k = this.step.t / this.step.long, q = this.show.get(s.who), [x0, y0, z] = this._to(q.p), chest = 50 * z, put = (c) => this._place(this.a, c);
    const look = s.type === 'shot' ? 'arrow' : { bolt: 'shard', light: 'light', shot: 'arrow', volley: 'arrow', snare: 'arrow', hook: 'chain', bomb: 'bomb', tonic: 'heal', ward: 'heal', blow: q.u.look === 'core' ? 'zap' : 'ember', mend: 'heal' }[s.id];
    if (s.id === 'storm') {
      for (const c of this.field().squares) if (gap(c, s.to) <= 1) { const [x, y] = this._spot(...c); this._lightning(x + sin(c[0] * 7 + floor(this.t * 14)) * 8, y - 330 * z, x, y, '170,200,255', k); }
      return;
    }
    if (!s.far && s.type !== 'shot') return;
    const ends = s.id === 'volley' ? s.hit.map((id) => this.show.get(id)) : [s.hit?.length ? this.show.get(s.hit[0]) : { p: put(s.to) }];
    for (const e of ends) {
      const [x1, y1] = this._to(e.p), a = clamp((k - 0.18) / 0.8, 0, 1), x = x0 + (x1 - x0) * a, y = y0 - chest + (y1 - y0) * a - sin(a * PI) * (look === 'bomb' ? 70 : look === 'arrow' ? 18 : 6) * z, dir = Math.atan2(y1 - y0, x1 - x0);
      if (look === 'zap') { if (k > 0.3) this._lightning(x0, y0 - 80 * z, x1, y1 - chest, '130,220,255', k); continue; }
      if (look === 'chain') { g.strokeStyle = '#b9a58a'; g.lineWidth = 3; g.setLineDash([5, 3]); g.beginPath(); g.moveTo(x0, y0 - chest); g.lineTo(x, y); g.stroke(); g.setLineDash([]); continue; }
      if (k < 0.18) continue;
      const c = { shard: '120,214,255', light: '255,232,150', arrow: '255,226,170', heal: GREEN, bomb: '190,190,190', ember: '255,140,60' }[look] ?? '255,200,120', v = g.createRadialGradient(x, y, 1, x, y, 20 * z);
      g.save(); g.globalCompositeOperation = 'lighter'; v.addColorStop(0, `rgba(${c},.95)`); v.addColorStop(1, `rgba(${c},0)`); g.fillStyle = v; g.fillRect(x - 24 * z, y - 24 * z, 48 * z, 48 * z); g.restore();
      g.save(); g.translate(x, y); g.rotate(dir); g.fillStyle = `rgb(${c})`;
      if (look === 'arrow') g.fillRect(-15 * z, -1.4 * z, 26 * z, 2.8 * z); else { g.beginPath(); g.moveTo(13 * z, 0); g.lineTo(0, 5 * z); g.lineTo(-11 * z, 0); g.lineTo(0, -5 * z); g.fill(); }
      g.restore();
      if (random() < 0.6) this.bits.push({ kind: 'glow', at: null, x, y, vx: 0, vy: 0, t: 0, life: 0.3, r: 6 * z, c });
    }
  }

  _lightning(x0, y0, x1, y1, c, k) {
    const { g } = this;
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.35 + 0.65 * abs(sin(k * 19));
    for (const [w, a] of [[7, 0.25], [2.4, 1]]) {
      g.strokeStyle = `rgba(${c},${a})`; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0);
      for (let n = 1; n < 8; n++) { const f = n / 8, j = sin(n * 12.9 + floor(this.t * 22) * 4.1) * 13 * (1 - f * 0.4); g.lineTo(x0 + (x1 - x0) * f + j, y0 + (y1 - y0) * f + j * 0.4); }
      g.lineTo(x1, y1); g.stroke();
    }
    g.restore();
  }

  _bit(p) {
    const { g } = this, k = p.t / p.life;
    if (p.kind === 'ring') {
      const [x, y, z] = this._to(p.at);
      g.strokeStyle = `rgba(${p.c},${(1 - k) * 0.9})`; g.lineWidth = 7 * (1 - k) + 1; g.beginPath(); g.ellipse(x, y, (20 + 125 * ease(k)) * z, (10 + 62 * ease(k)) * z, 0, 0, TAU); g.stroke();
      return;
    }
    const [bx, by, z] = p.at ? this._to(p.at) : [0, 0, 1], x = bx + p.x * z, y = by + p.y * z;
    if (p.kind === 'spark') { g.strokeStyle = `rgba(${p.c},${1 - k})`; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x - p.vx * 0.035 * z, y - p.vy * 0.035 * z); g.stroke(); return; }
    const r = (p.kind === 'puff' ? p.r * (0.6 + k * 1.3) : p.r * (1 - k * 0.6)) * z, a = p.kind === 'puff' ? 0.3 * sin(min(1, k * 1.05) * PI) : 0.8 * (1 - k), v = g.createRadialGradient(x, y, 0, x, y, max(1, r));
    v.addColorStop(0, `rgba(${p.c},${a})`); v.addColorStop(1, `rgba(${p.c},0)`);
    if (p.kind === 'glow') (g.save(), (g.globalCompositeOperation = 'lighter'));
    g.fillStyle = v; g.fillRect(x - r, y - r, r * 2, r * 2);
    if (p.kind === 'glow') g.restore();
  }

  _say(q) {
    const [x, y, z] = this._to(q.p), k = q.t / 1.1;
    this.g.globalAlpha = min(1, (1 - k) * 2.6);
    this._text(q.text, x, y - 84 * z - ease(min(1, k * 1.6)) * 30 - q.up * 17, q.big * (k < 0.12 ? 0.7 + k * 3.6 : 1), `rgb(${q.c})`);
    this.g.globalAlpha = 1;
  }

  /** A light turning in its rings. */
  _orb(x, y, r, c, a) {
    const { g } = this, v = g.createRadialGradient(x, y, 0, x, y, r * 1.5);
    v.addColorStop(0, `rgba(${c},.6)`); v.addColorStop(0.32, `rgba(${c},.2)`); v.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = v; g.fillRect(x - r * 1.6, y - r * 1.6, r * 3.2, r * 3.2);
    const ring = (rr, tilt, turn, w) => { for (const [col, lw] of [['#1c140d', w + 2.5], ['#6b4a26', w], ['rgba(232,184,110,.55)', w * 0.3]]) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.ellipse(x, y, rr, max(2, rr * abs(cos(tilt))), turn, 0, TAU); g.stroke(); } };
    ring(r, 0.2, 0, 5); ring(r * 0.86, a, 0.6, 4); ring(r * 0.72, a * 1.3 + 1, -0.9, 3.4);
    const w = g.createRadialGradient(x, y, 0, x, y, r * 0.3); w.addColorStop(0, 'rgba(255,255,255,.95)'); w.addColorStop(0.4, `rgba(${c},.9)`); w.addColorStop(1, `rgba(${c},0)`); g.fillStyle = w; g.fillRect(x - r * 0.3, y - r * 0.3, r * 0.6, r * 0.6);
  }

  // ---------------------------------------------------------------- the bars and cards
  _html(id, html) { if (this.last[id] !== html) (this.last[id] = html), ($(id).innerHTML = html); }

  /** A face for a card or the list: painted, or the top of their picture. */
  _faceOf(u) {
    if (this.faces[u.look]) return this.faces[u.look];
    if (['knight', 'mage', 'golem'].includes(u.look)) return (this.faces[u.look] = paint(`bt-face-${u.look}`));
    if (u.side === 'hero') return (this.faces[u.look] = portrait(u.look));
    const p = this._look(u, false);
    if (!p) return '';
    const [img, x, y, w, h] = p, c = document.createElement('canvas'), whole = ['spider', 'drone', 'core', 'hut', 'tower', 'dragon'].includes(u.look), s = whole ? max(w, h) : max(w * 0.72, h * 0.46);
    c.width = c.height = 96;
    const g = c.getContext('2d'), v = g.createRadialGradient(48, 42, 6, 48, 48, 60);
    v.addColorStop(0, '#7a3a26'); v.addColorStop(1, '#1d1210'); g.fillStyle = v; g.fillRect(0, 0, 96, 96);
    const k = 92 / s;
    g.drawImage(img, x, y, w, h, 48 - (w * k) / 2, whole ? 48 - (h * k) / 2 : 5, w * k, h * k);
    return (this.faces[u.look] = c.toDataURL());
  }

  _hud() {
    if (this.a !== this.b.a) return this._html('bt-tip', '<span>On they go…</span>'), void ($('bt-turn').disabled = true);
    const { b } = this, u = active(b), mine = this._mine(), heroes = b.units.filter((q) => q.side === 'hero' && this.show.has(q.uid)), hp = heroes.reduce((n, q) => n + max(0, this.show.get(q.uid).hp), 0), i = (n) => `<img src="${paint(`bt-${n}`)}" alt="" />`;
    this._html('bt-stats', `<span title="The party's health">${i('heart')}${round(hp)}</span><span title="Rounds"><small>Round</small>${b.round}</span><span title="Spark: what bigger skills use">${i('spark')}${b.spark}<small>/${SKY.battle.spark.max}</small></span><span title="Rounds till the vents blow"><small>Vents</small>${b.vent}</span>`);
    const area = b.areas[this.a], here = everyone(b).filter((q) => q.side === 'foe' && q.area === this.a), core = area.goal !== 'all' && here.find((q) => q.id === area.goal), down = here.filter((q) => !q.alive).length, won = b.over === 'won' || (b.calm && this.a === b.a);
    this._html('bt-goal', `<b>${b.name}</b>${b.areas.length > 1 ? `<u>${b.areas.map((q, n) => `<i class="${n < this.a || (n === this.a && won) ? 'done' : n === this.a ? 'now' : ''}"></i>`).join('')}<em>Area ${this.a + 1} of ${b.areas.length}</em></u>` : ''}<span class="${won ? 'on' : ''}"><i></i>${core ? `${core.look === 'core' ? 'Break the Core' : `Beat ${core.name}`} (${core.alive ? 0 : 1}/1)` : `Clear the way (${down}/${here.length})`}</span>`);
    // Whose turn, and who's after them.
    const later = b.order.slice(max(0, b.turn)).filter((q) => q.alive), first = b.units.filter((q) => q.alive && !later.includes(q)).sort((x, y) => y.speed - x.speed), list = [...later, ...first].filter((q) => this.show.has(q.uid)).slice(0, 7);
    this._html('bt-order', list.map((q, n) => { const m = q.side === 'foe' ? MEANS[means(b, q)] : null; return `<button type="button" class="${q.side}${n ? '' : ' now'}" data-bt="who:${q.uid}" aria-label="${q.name}"><img src="${this._faceOf(q)}" alt="" /><b>${n + 1}</b>${m ? `<em title="${m[1]}">${m[0]}</em>` : ''}</button>`; }).join(''));
    this._html('bt-cards', heroes.map((q, n) => { const s = this.show.get(q.uid), on = q === u; return `<button type="button" class="${on ? 'now' : ''}${s.alive ? '' : ' down'}" data-bt="who:${q.uid}"><img src="${this._faceOf(q)}" alt="" /><b>${n + 1}</b><u>${Array.from({ length: SKY.battle.ap }, (_, k) => `<i class="${on && q.ap > k ? 'on' : ''}"></i>`).reverse().join('')}</u><span>${q.name}</span><s><i style="width:${(clamp(s.hp / q.maxHp, 0, 1) * 100).toFixed(1)}%"></i><em>${round(s.hp)}</em></s></button>`; }).join(''));
    const who = u?.side === 'hero' ? u : null, kit = who ? skillsOf(who) : this.kit ?? {};
    if (who) this.kit = kit;
    this._html('bt-ap', Array.from({ length: SKY.battle.ap }, (_, k) => `<i class="${who && who.ap > k ? 'on' : ''}"></i>`).join(''));
    this._html('bt-skills', Object.entries(kit).map(([id, s], n) => { const ok = mine && canUse(b, who, id); return `<button type="button" data-bt="skill:${id}" class="${this.skill === id ? 'on' : ''}" ${ok ? '' : 'disabled'} aria-label="${s.name}"><img class="${ICON[id].startsWith('bt-') ? '' : 'sunny'}" src="${paint(ICON[id])}" alt="" /><b>${n + 1}</b>${s.ep ? `<em>${s.ep}</em>` : ''}</button>`; }).join(''));
    this._html('bt-potions', [['mend', 'A tonic'], ['spark', 'Some spark']].map(([k, n]) => `<button type="button" data-bt="drink:${k}" ${mine && b.potions[k] ? '' : 'disabled'} aria-label="${n}"><b>${b.potions[k]}</b></button>`).join(''));
    const go = b.calm && this._idle() && !this.auto;
    if ($('bt-turn').disabled === (mine || go)) $('bt-turn').disabled = !(mine || go);
    this._html('bt-turn', b.calm && this.a === b.a ? '<span>Go on</span>' : '');
    this._html('bt-menu', `<button type="button" data-bt="auto">${this.auto ? 'Take over again' : 'Let them fight by themselves'}</button><button type="button" data-bt="quick">Speed: ${this.quick === 1 ? 'normal' : 'quick'}</button><button type="button" data-bt="fly">${this.trial ? 'Leave' : 'Pull back to the ship'}</button>`);
    this._html('bt-tip', this._tip(u, mine));
    this._radar();
  }

  /** A line on what can be done now, or on whatever's been tapped. */
  _tip(u, mine) {
    const { b } = this;
    if (this.auto) return '<span>They’re fighting by themselves. Tap the cog to take over.</span>';
    if (this.skill && mine) {
      const s = skillsOf(u)[this.skill], still = ['near', 'nearest', 'self', 'friends'].includes(s.on);
      return `<b>${s.name}</b> ${s.text}. <small>${s.ap} ${s.ap === 1 ? 'action' : 'actions'}${s.ep ? `, ${s.ep} spark` : ''}</small><span>${!aims(b, u, this.skill).length ? 'Nobody’s in reach.' : still ? 'Tap it again to do it.' : s.area ? (this.aim ? 'Tap there again to do it.' : 'Tap a square.') : 'Tap a lit square.'}</span>`;
    }
    const l = this.look && b.units.find((q) => q.uid === this.look && q.alive);
    if (l) return `<b>${l.name}</b> ${round(l.hp)} of ${round(l.maxHp)} health${l.shield ? `, ${l.shield} shield` : ''}. ${l.side === 'foe' ? `It ${MEANS[means(b, l)][1]}, for about ${round(l.power)}.` : ''}${this._hit().includes(l) ? '<span>Tap again to hit it.</span>' : ''}`;
    if (this.saw && this.t - this.saw.t < 3.5) return `<span>${this.saw.text}</span>`;
    if (b.calm && !b.over && this._idle()) return `<b>The way on is open.</b><span>${b.areas[b.a].things.some((t) => !t.taken) ? 'Tap what’s lying about to fetch it, or go on.' : 'Go on when you’re ready.'}</span>`;
    if (!u || b.over) return '';
    if (u.side === 'foe') return `<span>${u.name}’s turn</span>`;
    return u.ap === SKY.battle.ap ? `<b>${u.name}’s turn</b> <span>${this.a || b.round > 1 ? 'Tap a blue square, a foe, or a skill.' : 'Tap a blue square, a foe, or a skill. Drag to look about.'}</span>` : `<b>${u.ap} ${u.ap === 1 ? 'action' : 'actions'} left</b> <span>Walk, use a skill, or end the turn.</span>`;
  }

  /** The little map, in its brass. */
  _radar() {
    if (this.t - (this.swept ?? -1) < 0.12) return;
    this.swept = this.t;
    const c = $('bt-map'), s = 176, g = c.getContext('2d'), field = this.field(), { squares } = field, flip = this.land[this.a].flip;
    if (c.width !== s) c.width = c.height = s;
    g.clearRect(0, 0, s, s);
    const xs = squares.map(([i, j]) => i - j), ys = squares.map(([i, j]) => i + j), mx = (min(...xs) + max(...xs)) / 2, my = (min(...ys) + max(...ys)) / 2, k = (s * 0.82) / max(max(...xs) - min(...xs) + 2, (max(...ys) - min(...ys) + 2) * 0.9), put = (i, j) => [s / 2 + (i - j - mx) * k * (flip ? -1 : 1), s / 2 + (i + j - my) * k * 0.8];
    const dia = ([x, y], r, fill, line) => { g.beginPath(); g.moveTo(x, y - r * 0.8); g.lineTo(x + r, y); g.lineTo(x, y + r * 0.8); g.lineTo(x - r, y); g.closePath(); if (fill) (g.fillStyle = fill), g.fill(); if (line) (g.strokeStyle = line), (g.lineWidth = 1.5), g.stroke(); };
    for (const [i, j] of squares) dia(put(i, j), k * 0.94, field.vents.some((v) => v[0] === i && v[1] === j) ? 'rgba(150,84,36,.55)' : 'rgba(112,80,44,.42)', 'rgba(190,142,78,.7)');
    for (const t of this.b.areas[this.a].things) if (!t.taken) dia(put(...t.cell), k * 0.42, '#ffd06a');
    for (const q of this.show.values()) if (q.alive && q.area === this.a && !this.crossing) { const p = put(...q.u.cell), now = q.u.uid === this.turn; dia(p, k * (now ? 0.8 : 0.6), q.u.side === 'hero' ? '#6fe0ff' : q.u.look === 'core' ? '#c79bff' : '#ff6a48', now ? '#fff' : null); }
  }
}
