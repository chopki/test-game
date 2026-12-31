import { SKY } from '../sim/config.js';
import { BOARD, standing } from '../sim/sky/decor.js';
import { newLand } from '../sim/sky/engine.js';
import { bridgeTo, frontage, landBridge, lookOf } from '../sim/sky/paths.js';
import { FIND } from './bits.js';
import { bridgeEnd, choices } from '../sim/sky/expedition.js';
import { aboard } from '../sim/sky/ship.js';
import { CHOICES } from '../sim/sky/tales.js';
import { upgradable, tillReady, door } from '../sim/sky/town.js';
import { icon, paint, season } from './art.js';

const { sin, cos, PI, min, max, abs, hypot, floor } = Math;
const ST = sin(SKY.view.tilt), CT = cos(SKY.view.tilt);
const clamp = (v, a, b) => min(b, max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const SHIP = 0.68; // her size beside the picture she was baked at
/** What a sign over an islet promises. */
const SIGNS = { camp: 'blade', chest: 'chest', hero: 'lead', shrine: 'heart', lord: 'crown', choice: 'die', book: 'book' };
/** How high up a building's small mark sits. */
const HIGH = { clock: 4.3, bakery: 3.4, mill: 3.4, potter: 2.8, herbalist: 2.6, hall: 4.1, inn: 2.7, forge: 2.4, market: 1.4, wizards: 3.9, watch: 2.9, bandstand: 2.5, nursery: 1.7, library: 2.7 };
/** Where people stand on our ship, along and up from where she's held (scripts/sky-art/painted/folk.py): the wheel, then the deck. */
const HELM = [0.97, 0.26], DECK = [[-0.1, -0.02], [0.42, 0.0], [-0.62, -0.02], [0.16, 0.2], [-0.36, 0.2], [-1.1, 0.02], [0.6, 0.22]];
/** The Wilds, where heroes hunt: how the painting's laid down (scripts/sky-art/painted/wilds.py). */
const WILDS = { ppu: 50, x: 1085, y: 551.4 };
const picture = (url) => Object.assign(new Image(), { src: url });

/**
 * Draws Sky Isles on a 2D canvas from pictures baked by day and by night (scripts/sky-art/). It only reads the world.
 * (x, z) is a spot on the ground and `y` a height over it; the camera looks at (cx, cz), `scale` screen pixels a unit.
 */
export class SkyView {
  constructor(canvas, art) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d', { alpha: false });
    this.faded = new Map(); // how see-through each building is just now
    this.art = art;
    this.cx = 0;
    this.cz = 0;
    this.zoom = 1;
    this.sharp = 2; // pixels drawn to a CSS pixel, at most (main.js lowers it on a slow machine)
    this.follow = null; // 'home' or 'ship': where the camera is gliding to
    this.inset = { top: 60, bottom: 130 }; // what the bands cover
    this.night = 0;
    this.t = 0;
    this.fx = [];
    this.placing = null; // a building being placed: its type
    this.aim = null; // a spell being cast
    this.selected = null;
    this.wood = picture(paint('wood'));
    this.wilds = null; // (fetched the first time somebody goes hunting)
    this.skies = { day: picture(paint('sky-day')), night: picture(paint('sky-night')) };
    this.puffs = ['cloud-1', 'cloud-2', 'cloud-1-night', 'cloud-2-night'].map((id) => picture(paint(id)));
    this.icons = { ...Object.fromEntries(['coin', 'warn', 'die', 'pin', 'pin-lord', 'mark'].map((id) => [`so-${id}`, picture(icon(id))])), flee: picture(icon('boot')), protect: picture(icon('heroes')), ...Object.fromEntries(Object.entries(SIGNS).map(([k, id]) => [k, picture(icon(id))])) };
    this.finds = Object.fromEntries(Object.entries(FIND).map(([k, [id]]) => [k, picture(paint(`badge-${id}`))]));
    this.wipe = 0; // how far the clouds have closed: 0 open, 1 shut
    this.scene = 'home';
    this.clouds = Array.from({ length: 26 }, (_, i) => ({ x: ((i * 7919) % 97) / 97, y: ((i * 104729) % 89) / 89, s: 0.7 + ((i * 31) % 10) / 9, d: i % 3, id: `cloud-${1 + (i % 2)}` }));
    this.stars = Array.from({ length: 90 }, (_, i) => [((i * 7919) % 997) / 997, ((i * 6151) % 991) / 991, 0.5 + ((i * 17) % 10) / 9]);
    this.resize();
  }

  resize() {
    // (Sharper than 2 costs a phone a lot and shows little.)
    this.dpr = min(window.devicePixelRatio || 1, this.sharp);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.canvas.style.width = `${this.w}px`;
    this.canvas.style.height = `${this.h}px`;
    this.sky = null;
  }

  /** CSS pixels a unit at zoom 1: the home isle just fits the screen's width, or the free height on a wide one. */
  get base() {
    return min(this.w / (this.hunting ? 11.4 : this.scene === 'isle' ? 13.3 : 16.6), (this.h - this.inset.top - this.inset.bottom) / 12);
  }

  get scale() {
    return this.base * this.zoom * (this.hunting ? 1 + 0.35 * (this.lean ?? 0) * (2 - (this.lean ?? 0)) : 1);
  }

  get midY() {
    return (this.inset.top + this.h - this.inset.bottom) / 2;
  }

  toScreen(x, z, y = 0) {
    const s = this.scale;
    return [this.w / 2 + (x - this.cx) * s, this.midY + (z - this.cz) * ST * s - y * CT * s];
  }

  toGround(px, py) {
    const s = this.scale;
    return [this.cx + (px - this.w / 2) / s, this.cz + (py - this.midY) / (ST * s)];
  }

  pan(dx, dy) {
    this.follow = null;
    const isle = this.scene === 'isle' && !this.hunting;
    this.cx = clamp(this.cx - dx / this.scale, -24, 24);
    this.cz = clamp(this.cz - dy / (ST * this.scale), isle ? -70 : -23, this.hunting ? 24 : 18);
  }

  zoomAt(k, px, py) {
    const [x, z] = this.toGround(px, py);
    this.zoom = clamp(this.zoom * k, 0.34, 2.4);
    const [x2, z2] = this.toGround(px, py);
    this.cx += x - x2;
    this.cz += z - z2;
  }

  look(where) {
    this.follow = where;
  }

  // ---------------------------------------------------------------- pictures

  /** Draw a sprite with its foot at screen point (px, py). */
  sprite(id, px, py, { flip = false, alpha = 1, size = 1, rot = 0, sy = 1, tint = 0 } = {}) {
    if (!this.art.has(id)) return;
    const [page, x, y, w, h, ax, ay, ppu] = this.art.sprites[id];
    const k = (this.scale / ppu) * size;
    const reach = max(w, h) * k;
    if (px + reach < 0 || px - reach > this.w || py - reach > this.h || py + reach < 0) return;
    const { g } = this;
    const d = this.dpr;
    const c = cos(rot) * k * d, s = sin(rot) * k * d;
    g.setTransform(flip ? -c : c, flip ? -s : s, -s * sy, c * sy, px * d, py * d);
    const n = this.art.night[page] ? this.night : 0;
    if (n < 0.99) {
      g.globalAlpha = alpha;
      g.drawImage(this.art.day[page], x, y, w, h, -ax, -ay, w, h);
    }
    if (n > 0.01) {
      g.globalAlpha = alpha * (n < 0.99 ? n : 1);
      g.drawImage(this.art.night[page], x, y, w, h, -ax, -ay, w, h);
    }
    if (tint) {
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = tint * alpha;
      g.drawImage(this.art.day[page], x, y, w, h, -ax, -ay, w, h);
      g.globalCompositeOperation = 'source-over';
    }
    g.globalAlpha = 1;
    g.setTransform(d, 0, 0, d, 0, 0);
  }

  shadow(px, py, r, a = 0.26) {
    const { g } = this;
    const s = this.scale;
    g.fillStyle = `rgba(38,24,20,${a})`;
    g.beginPath();
    g.ellipse(px + r * s * 0.12, py, r * s, r * s * ST * 1.05, 0, 0, PI * 2);
    g.fill();
  }

  /** How far everything on an isle is bobbing just now. */
  bob(x) {
    return sin(this.t * 0.55 + x * 0.3) * 0.07;
  }

  // ---------------------------------------------------------------- the frame

  draw(w, dt) {
    const { g } = this;
    this.t += dt;
    if (this.rising < 1) this.rising = min(1, this.rising + dt / 2.6);
    const dusk = w.scene === 'home' && w.phase === 'evening' ? 1 : 0;
    this.night += clamp(dusk - this.night, -dt * 0.5, dt * 0.5);
    if (this.scene !== w.scene) {
      this.scene = w.scene;
      this.hunting = Boolean(w.exp?.hunt);
      if (this.hunting) this.wilds ??= picture(paint('wilds'));
      // (Nobody sails to the hunt: the clouds part, and there you are.)
      if (w.ship.state === 'berth') this.wipe = 1;
      this.follow = w.ship.state === 'berth' ? 'party' : 'ship';
      this.snap = true;
      this.fx = [];
      this.zoom = 1;
    }
    if (this.follow) {
      const to = this._followed(w);
      const k = this.snap ? 1 : 1 - Math.exp(-dt * 3.2);
      this.snap = false;
      this.cx = mix(this.cx, to[0], k);
      this.cz = mix(this.cz, to[1], k);
      if (Array.isArray(this.follow) && hypot(this.cx - to[0], this.cz - to[1]) < 0.05) this.follow = null;
    }
    // (Closer, for an entrance.)
    if (this.hunting) this.lean = clamp((this.lean ?? 0) + (w.exp?.entrance ? dt : -dt) * 1.6, 0, 1);
    // Clouds close over the change from one place to another, and part again.
    const st = w.ship.state;
    const shut = ['leaving', 'departing'].includes(st) && w.ship.t > SKY.ship.leave - SKY.ship.wipe;
    this.wipe = clamp(this.wipe + (shut ? dt : -dt) / SKY.ship.wipe, 0, 1);
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this._sky();
    this._clouds(0);
    if (w.scene === 'isle') this._islets(w);
    else this._homeIsles(w);
    if (this.placing || this.moving) this._plots(w);
    const things = [];
    const put = (z, draw) => things.push({ z, draw });
    if (w.scene === 'home') for (const b of w.buildings) put(b.z, () => this._building(w, b));
    else for (const n of w.exp.nodes) if (n.seen) this._props(w, n, put);
    for (const h of w.heroes) if (h.at === w.scene) put(this._order(w, h), () => this._hero(w, h));
    if (w.scene === 'home') this._town(w, put), this._decor(w, put);
    else if (w.exp.quiet) this._quiet(w, put);
    for (const h of w.heroes) if (h.pet && h.alive && h.at === w.scene) this._pet(h, put, dt);
    for (const b of w.helpers) put(b.z, () => this._bear(b));
    for (const f of w.foes) if (w.scene === 'home' || w.exp.nodes[f.node]?.seen) put(this._order(w, f), () => this._foe(w, f));
    for (const r of w.rafts) put(r.z, () => this._raft(r));
    if (this.hunting) this._scenery(w, put);
    else put(w.ship.z + 0.4, () => this._ship(w));
    for (const s of w.shots) put(s.z, () => this._shot(s));
    things.sort((a, b) => a.z - b.z);
    for (const t of things) t.draw();
    if (w.ship.tow) this._towLines(w);
    if (w.scene === 'isle') this._unknown(w), this._signs(w);
    this._overheads(w);
    if (w.scene === 'home') this._marks(w);
    this._effects(dt);
    if (w.scene === 'isle') this._weather(w, dt);
    this._speech(w);
    this._clouds(1);
    if (this.aim) this._aimHint();
    if (this.wipe > 0) this._wipe();
  }

  /** Where the camera wants to be. */
  _followed(w) {
    if (Array.isArray(this.follow)) return this.follow;
    if (this.follow === 'ship' && ['boarding', 'leaving', 'arriving', 'departing', 'homeward', 'unloading'].includes(w.ship.state)) return [w.ship.x * 0.8, w.ship.z - 4.5];
    if (w.scene === 'home') return [0, 1.8];
    if (w.exp.hunt) return this._stalk(w);
    // Out on an isle: the party, leaning towards where it's bound.
    const p = w.party(), n = w.exp.nodes[w.exp.goal];
    if (w.exp.quiet) return [p.length ? p.reduce((t, h) => t + h.x, 0) / p.length * 0.45 - 0.4 : -0.9, 1.6];
    if (!p.length) return [n.x, n.z + 1];
    const x = p.reduce((t, h) => t + h.x, 0) / p.length, z = p.reduce((t, h) => t + h.z, 0) / p.length;
    return [mix(x, n.x, 0.35), mix(z, n.z, 0.35)];
  }

  /** On the hunt: with the party, looking a little ahead; or at whatever's just woken up. */
  _stalk(w) {
    const e = w.exp, p = w.party();
    if (e.entrance) return [e.entrance.foe.x, e.entrance.foe.z - 1];
    if (!p.length) return [0, 0];
    const x = p.reduce((t, h) => t + h.x, 0) / p.length, z = p.reduce((t, h) => t + h.z, 0) / p.length, to = e.boss ?? (e.resting ? null : e.packs[e.quarry]);
    const d = to ? hypot(to.x - x, to.z - z) : 0, k = d ? min(d * 0.4, 2.6) / d : 0;
    return [x + (to ? (to.x - x) * k : 0), z + (to ? (to.z - z) * k : 0)];
  }

  /** Trees, rocks and flowers about the Wilds, the camp, and where they've been sent. */
  _scenery(w, put) {
    for (const s of w.exp.scenery) put(s.z, () => {
      const [px, py] = this.toScreen(s.x, s.z);
      if (s.solid) this.shadow(px, py, 0.3 + s.solid * 0.5, 0.2);
      // (One that somebody's behind lets them show through.)
      const hides = s.id === 'pine' && [...w.heroes, ...w.foes].some((u) => u.alive && u.at === 'isle' && u.z < s.z && s.z - u.z < 3.4 && abs(u.x - s.x) < 0.8);
      this.sprite(s.id, px, py, { size: s.size ?? 1, flip: s.flip, alpha: hides ? 0.5 : 1, sy: s.id === 'campfire' ? 1 + 0.05 * sin(this.t * 11) : 1 });
    });
    // Little chests to tap: they drop in, hop about to be noticed, and flicker before they go.
    for (const f of w.exp.finds) put(f.z, () => {
      const [px, py] = this.toScreen(f.x, f.z), grand = f.kind === 'grand', left = SKY.hunt.finds.life - f.t, size = (grand ? 1.5 : 1.05) * clamp(f.t * 5, 0.2, 1), hop = abs(sin(this.t * 3.4 + f.id)) * 0.16;
      this._ring(px, py, (grand ? 1.05 : 0.75) + 0.07 * sin(this.t * 6), grand ? '#ffd34d' : '#fff0b8');
      this.shadow(px, py, grand ? 0.65 : 0.45, 0.25);
      this.sprite('chest', px, py - hop * this.scale, { size, alpha: left < 3 ? 0.55 + 0.45 * sin(this.t * 14) : 1, rot: 0.05 * sin(this.t * 9 + f.id) });
    });
  }

  _homeIsles(w) {
    const isles = [{ id: `isle-home${season()}`, x: 0, z: 0 }];
    for (const i of w.isles) if (i.state === 'home') isles.push({ id: `tow-${i.id}`, x: i.x, z: i.z, towed: w.ship.tow === i.id, isle: i });
    // The land that comes up with the engine's second piece: a small copy of home for now.
    const land = newLand(w), up = land ? 1 - (1 - (this.rising ?? 1)) ** 3 : 0;
    if (land) isles.push({ id: isles[0].id, x: land.at[0], z: land.at[1], size: land.r / SKY.home.r, low: (1 - up) * 16 });
    isles.sort((a, b) => a.z - b.z);
    for (const i of isles) {
      const [px, py] = this.toScreen(i.x, i.z, this.bob(i.x) - (i.low ?? 0));
      this.sprite(i.id, px, py, { size: i.size ?? 1, alpha: i.low ? clamp(up * 2.5, 0, 1) : 1 });
    }
    if (land && up > 0.97) { const [x0, z0, x1, z1] = landBridge(land); this._bridge([x0, z0], [x1, z1]); }
    // A bridge to each, once it's moored.
    for (const { isle: i, x, z, towed } of isles) {
      if (!i || towed || hypot(i.slot[0] - x, i.slot[1] - z) > 0.4) continue;
      const [x0, z0, x1, z1] = bridgeTo(i), d = hypot(x1 - x0, z1 - z0) || 1, ux = ((x1 - x0) / d) * 0.25, uz = ((z1 - z0) / d) * 0.25;
      this._bridge([x0 + ux, z0 + uz], [x1 - ux, z1 - uz]);
    }
  }

  /** Everything about the town that isn't a building or a hero: landmarks, the fire, who's come to call, traps. */
  _town(w, put) {
    const { mark } = SKY.home.isle;
    for (const i of w.isles) if (i.state === 'home') put(i.z + mark[1], () => { const [px, py] = this.toScreen(i.x + mark[0], i.z + mark[1], this.bob(i.x)); this.shadow(px, py, 1.1, 0.2); if (this.selected === `isle:${i.id}`) this._ring(px, py, 1.35, '#fff2b8'); this.sprite(`mark-${i.id}-${i.level}`, px, py); });
    const [fx, fz] = SKY.home.fire;
    if (w.phase === 'evening') put(fz, () => this._fire(fx, fz));
    for (const v of w.visitors) put(this._order(w, v), () => this._visitor(v));
    for (const t of w.traps) put(t.z - 0.8, () => { const [px, py] = this.toScreen(t.x, t.z, this.bob(0)); this.sprite(`trap-${t.kind}`, px, py, { alpha: t.used ? clamp(1 - t.t / 1.4, 0, 1) : 1 }); });
    // Boats moored off the west side: more of them the better known you are.
    if (w.phase === 'day' || w.phase === 'evening') {
      if (w.merchant) put(5, () => { const [px, py] = this.toScreen(-6.6, 17.2, 0.9 + 0.12 * sin(this.t * 0.9)); this.merchantAt = [px, py]; this.sprite('merchant', px, py, { size: 0.86 }); });
      else this.merchantAt = null;
      const n = w.visitors.length ? w.famed ?? 0 : 0;
      if (n > 1) put(-9, () => { const [px, py] = this.toScreen(9.2 + 0.4 * sin(this.t * 0.2), 17.4, 0.1 * sin(this.t * 0.8)); this.sprite(n > 3 ? 'barge' : 'guest', px, py, { size: 0.5 }); });
    }
    if (w.phase === 'prep') for (const h of w.heroes) if (h.at === 'home' && h.post) put(-99, () => { const [px, py] = this.toScreen(h.post[0], h.post[1], this.bob(0)); this._ring(px, py, 0.45, this.posting === h.id ? '#fff2b8' : '#7fe05a'); });
  }

  _fire(x, z) {
    const [px, py] = this.toScreen(x, z, this.bob(0)), { g } = this, s = this.scale;
    g.globalCompositeOperation = 'lighter';
    const r = (2.6 + 0.12 * sin(this.t * 9) + 0.1 * sin(this.t * 13.7)) * s, glow = g.createRadialGradient(px, py - 0.3 * s, 0, px, py - 0.3 * s, r);
    glow.addColorStop(0, `rgba(255,170,70,${0.42 * this.night})`);
    glow.addColorStop(1, 'rgba(255,120,40,0)');
    g.fillStyle = glow;
    g.fillRect(px - r, py - r, r * 2, r * 2);
    g.globalCompositeOperation = 'source-over';
    this.sprite('campfire', px, py, { sy: 1 + 0.05 * sin(this.t * 11) });
    if (Math.random() < 0.25) this.fx.push({ kind: 'spark', x: x + (Math.random() - 0.5) * 0.3, z, y: 0.5, c: '#ffb545', t: 0, life: 1.1, vx: (Math.random() - 0.5) * 0.5, vy: 2.4 });
  }

  _visitor(v) {
    const [px, py] = this.toScreen(v.x, v.z, this.bob(0)), step = this.t * 9 + (v.id % 7), hop = v.moving ? abs(sin(step)) * 0.07 * this.scale : 0;
    this.shadow(px, py, 0.26);
    this.sprite(`${v.looks}-${v.away ? 'back' : 'front'}`, px, py - hop, { flip: v.face < 0, rot: v.moving ? sin(step) * 0.05 : 0 });
    if (v.bag) { const { g } = this, r = 0.13 * this.scale; g.fillStyle = '#c04a39'; g.strokeStyle = '#33200f'; g.lineWidth = 2; g.beginPath(); g.roundRect(px + 0.16 * this.scale, py - 0.42 * this.scale - hop, r * 2, r * 2.1, 3); g.fill(); g.stroke(); }
  }

  /** A creature trots along a little way behind its hero. */
  _pet(h, put, dt) {
    const p = ((this.pets ??= {})[h.id] ??= { x: h.x, z: h.z, face: 1 });
    if (hypot(p.x - h.x, p.z - h.z) > 4) Object.assign(p, { x: h.x - 0.5, z: h.z + 0.2 });
    const tx = h.x - h.face * 0.62, tz = h.z + 0.22, d = hypot(tx - p.x, tz - p.z), k = d > 0.12 ? min(1, (dt * 2.6) / d) : 0;
    p.x += (tx - p.x) * k;
    p.z += (tz - p.z) * k;
    if (k && abs(tx - p.x) > 0.05) p.face = Math.sign(tx - p.x);
    put(p.z, () => { const [px, py] = this.toScreen(p.x, p.z, this.scene === 'home' ? this.bob(0) : 0); this.shadow(px, py, 0.16); this.sprite(`pet-${h.pet}`, px, py - (k ? abs(sin(this.t * 9 + h.id.length)) * 0.09 * this.scale : 0), { flip: p.face < 0, sy: 1 + 0.03 * sin(this.t * 3 + h.id.length) }); });
  }

  _bear(b) {
    const [px, py] = this.toScreen(b.x, b.z, this.scene === 'home' ? this.bob(0) : 0), lunge = b.swing < 0.3 ? sin((b.swing / 0.3) * PI) : 0;
    this.shadow(px, py, 0.6);
    this.sprite(`bear-${b.away ? 'back' : 'front'}`, px + b.face * lunge * 0.25 * this.scale, py - (b.moving ? abs(sin(this.t * 8)) * 0.08 * this.scale : 0), { flip: b.face < 0, rot: b.face * lunge * 0.2, alpha: min(1, b.t * 2) });
  }

  /** The small marks over the town: ! for something that could be made better, a coin for a till worth emptying, a dice for a game. */
  _marks(w) {
    if (w.phase !== 'day' && w.phase !== 'evening') return;
    const r = clamp(0.32 * this.scale, 9, 12);
    const dot = (px, py, id) => this._icon(this.icons[id], px, py, r * 2.5);
    if (w.time !== this.markedAt) {
      // (Worked out a few times a second, not each frame.)
      if (!this.markWait || (this.markWait -= 1) <= 0) (this.markWait = 12), (this.marked = w.buildings.map((b) => [b, upgradable(w, b), Boolean(tillReady(w, b))])), (this.markedIsles = w.isles.filter((i) => { const c = w.markCost(i); return c && c.need <= w.hall.level && w.canPay(c); }));
      this.markedAt = w.time;
    }
    for (const [b, up, till] of this.marked ?? []) {
      if ((!up || w.phase !== 'day') && !till) continue;
      const [px, py] = this.toScreen(b.x, b.z, (HIGH[b.type] ?? 2.6) + this.bob(0));
      if (up && w.phase === 'day') dot(px - (till ? r * 1.1 : 0), py, 'so-warn');
      if (till) dot(px + (up ? r * 1.1 : 0), py, 'so-coin');
    }
    if (w.phase === 'day') for (const i of this.markedIsles ?? []) { const [px, py] = this.toScreen(i.x, i.z + SKY.home.isle.mark[1], 2.6); dot(px, py, 'so-warn'); }
    // Who's up for a game?
    if (w.evening) for (const q of w.evening.games) {
      const h = w.hero(q.host);
      if (!h || w.evening.played.includes(q.id)) continue;
      const [px, py] = this.toScreen(h.x, h.z, 1.75);
      this._icon(this.icons['so-die'], px, py - 3 * abs(sin(this.t * 2.4)), r * 3.2);
    }
  }

  /** What the weather looks like out there. */
  _weather(w, dt) {
    const { g } = this, kind = w.exp.weather;
    if (kind === 'clear' || !kind) return;
    const drops = (this.drops ??= Array.from({ length: 70 }, (_, i) => [((i * 7919) % 997) / 997, ((i * 6151) % 991) / 991, 0.5 + ((i * 31) % 10) / 12]));
    if (kind === 'snow') {
      g.fillStyle = '#ffffff';
      for (const d of drops) { d[1] = (d[1] + dt * 0.06 * d[2]) % 1; g.globalAlpha = 0.75; g.beginPath(); g.arc(((d[0] + 0.03 * sin(this.t * d[2] + d[0] * 30)) % 1) * this.w, d[1] * this.h, 1.6 + d[2] * 1.6, 0, PI * 2); g.fill(); }
    } else if (kind === 'wind') {
      g.strokeStyle = '#ffffff';
      g.lineCap = 'round';
      for (const d of drops.slice(0, 26)) { d[0] = (d[0] + dt * 0.55 * d[2]) % 1.3; g.globalAlpha = 0.32; g.lineWidth = 1.4 + d[2]; const x = d[0] * this.w - 60, y = d[1] * this.h; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 40, y - 7 * d[2], x + 80 * d[2], y); g.stroke(); }
    } else if (kind === 'fog') {
      for (let i = 0; i < 7; i++) this._cloud(i % 2, (((i * 0.19 + this.t * 0.008 * (1 + (i % 3))) % 1.3) - 0.15) * this.w, ((i * 0.37) % 1) * this.h, 1.5 * 3.9 * this.scale, 0.8);
    } else if (kind === 'sun') {
      const s = g.createLinearGradient(0, 0, this.w * 0.7, this.h * 0.8);
      s.addColorStop(0, 'rgba(255,240,170,.38)');
      s.addColorStop(0.6, 'rgba(255,230,150,0)');
      g.fillStyle = s;
      g.fillRect(0, 0, this.w, this.h);
    }
    g.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- out on an isle

  _islets(w) {
    const e = w.exp;
    if (e.hunt) {
      const { g, wilds } = this, [px, py] = this.toScreen(0, 0), k = this.scale / WILDS.ppu;
      if (wilds.complete && wilds.naturalWidth) g.drawImage(wilds, px - WILDS.x * k, py - WILDS.y * k, wilds.naturalWidth * k, wilds.naturalHeight * k);
      return;
    }
    if (e.quiet) { const [px, py] = this.toScreen(0, 0, this.bob(0)); return void this.sprite(`way-${e.way}`, px, py); }
    for (const n of e.nodes.filter((q) => q.seen).sort((a, b) => a.z - b.z)) {
      const [px, py] = this.toScreen(n.x, n.z);
      this.sprite(n.kind === 'lord' ? `isle-${e.land}` : `bit-${e.land}-${n.art}`, px, py);
    }
    for (const [a, b] of e.edges) if (e.nodes[a].seen && e.nodes[b].seen) this._bridge(bridgeEnd(e, a, b, 0.97), bridgeEnd(e, b, a, 0.97));
  }

  /** One plank, of painted wood: corners a, b across it, and d along from a. */
  _plank(a, b, d, i) {
    const { g } = this, q = this.dpr, wood = this.wood;
    g.setTransform((b[0] - a[0]) * q, (b[1] - a[1]) * q, (d[0] - a[0]) * q, (d[1] - a[1]) * q, a[0] * q, a[1] * q);
    if (wood.complete && wood.naturalWidth) g.drawImage(wood, ((i * 97) % 250), ((i * 53) % 220), 200, 32, 0, 0, 1, 1);
    else (g.fillStyle = '#8d5a3a'), g.fillRect(0, 0, 1, 1);
    // (lit along its far edge, dark along the near one, and no two quite alike)
    g.fillStyle = 'rgba(255,226,180,.3)';
    g.fillRect(0, 0, 1, 0.16);
    g.fillStyle = `rgba(45,22,8,${0.1 + 0.05 * (i % 3)})`;
    g.fillRect(0, 0, 1, 1);
    g.fillStyle = 'rgba(38,18,8,.55)';
    g.fillRect(0, 0.84, 1, 0.16);
    if (this.night > 0.02) (g.fillStyle = `rgba(48,36,92,${0.52 * this.night})`), g.fillRect(0, 0, 1, 1);
    g.setTransform(q, 0, 0, q, 0, 0);
  }

  _rope(points, wide = 0.075) {
    const { g } = this, u = this.scale, n = this.night > 0.5;
    g.lineJoin = g.lineCap = 'round';
    for (const [c, w] of [[n ? '#2c1d2e' : '#5e4022', wide], [n ? '#8b7088' : '#cfa873', wide * 0.55]]) {
      g.strokeStyle = c;
      g.lineWidth = w * u;
      g.beginPath();
      points.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...q));
      g.stroke();
    }
  }

  /** A rope bridge, sagging a little, from (x, z) to (x, z). */
  _bridge(a, b) {
    const dx = b[0] - a[0], dz = b[1] - a[1], d = hypot(dx, dz) || 1, n = max(6, Math.round(d / 0.27));
    const at = (t, side = 0, up = 0) => this.toScreen(mix(a[0], b[0], t) - (dz / d) * side, mix(a[1], b[1], t) + (dx / d) * side, up - sin(t * PI) * 0.28);
    // The far rail first, then the planks from the far end to the near, then the near rail.
    const rail = (side) => {
      this._rope(Array.from({ length: 11 }, (_, i) => at(i / 10, side, 0.56 - 0.12 * sin((i / 10) * PI))));
      for (let i = 1; i < 6; i++) this._rope([at(i / 6, side, 0.55 - 0.12 * sin((i / 6) * PI)), at(i / 6, side)], 0.05);
      for (const t of [0.01, 0.99]) { const [px, py] = at(t, side); this.sprite('post', px, py + 0.05 * this.scale); }
    };
    const far = at(0.5, -0.5)[1] < at(0.5, 0.5)[1] || (abs(dx) < 0.01) ? -0.52 : 0.52;
    rail(far);
    const down = at(1)[1] >= at(0)[1];
    for (let j = 0; j < n; j++) {
      const i = down ? j : n - 1 - j, [t0, t1] = down ? [(i + 0.05) / n, (i + 0.97) / n] : [(i + 0.95) / n, (i + 0.03) / n], wob = 0.03 * sin(i * 2.7 + a[0]);
      this._plank(at(t0, -0.5 + wob), at(t0, 0.5 + wob), at(t1, -0.5 + wob), i + 3);
    }
    rail(-far);
  }

  /** What's to be found on an islet. */
  _props(w, n, put) {
    const stand = (id, x, z, r, o) => put(z, () => { const [px, py] = this.toScreen(x, z); this.shadow(px, py, r); this.sprite(id, px, py, o); });
    // A fair: a stall, and a few people about it.
    if (w.exp.isle.def.fair && n.i) {
      const lord = n.kind === 'lord', folk = ['pedlar', 'trader', 'villager', 'noble', 'porter', 'scholar'];
      if (n.kind !== 'choice') stand(lord ? 'market-3' : 'market', n.x + (lord ? 0 : 1.1), n.z - (lord ? 1.8 : 1.5), 1);
      for (let i = 0; i < (lord ? 5 : 2); i++) stand(`${folk[(n.i + i * 2) % 6]}-${i % 2 ? 'back' : 'front'}`, n.x + (lord ? (i - 2) * 1.4 : i ? 1.9 : -1.7), n.z + (lord ? 0.4 + (i % 2) * 1.3 : i ? 0.9 : -0.7), 0.3, { flip: i % 3 === 1 });
    }
    if (n.kind === 'chest') stand(n.done ? 'chest-open' : 'chest', n.x, n.z - 0.4, 0.5);
    if (n.kind === 'book') stand(n.done ? 'chest-open' : 'chest', n.x, n.z - 0.4, 0.5);
    if (n.kind === 'choice' && !n.done) stand(CHOICES.find((c) => c.id === n.choice).who, n.x, n.z - 1.2, 0.5);
    if (n.kind === 'shrine') stand('shrine', n.x, n.z - 1.2, 0.8, { alpha: 1, tint: n.done ? 0 : 0.12 + 0.1 * sin(this.t * 3) });
    if (n.kind !== 'hero' || n.done) return;
    const who = w.exp.whose, z = n.z - 0.9;
    if (!who || w.hero(who)) return;
    if (who === 'pip') {
      stand(`${who}-front-${sin(this.t * 0.8) > 0.5 ? 'cheer' : 'idle'}`, n.x, z - 0.1, 0.3);
      stand('cage', n.x, z, 0.8);
    } else {
      stand('ice', n.x, z - 0.1, 0.8);
      stand(`${who}-front-cheer`, n.x, z, 0.1, { alpha: 0.85, tint: 0.25 });
    }
  }

  /** A quiet isle: what there is to gather, and whoever lives there. */
  _quiet(w, put) {
    const e = w.exp;
    for (const s of e.spots) {
      const at = ((this.taken ??= new WeakMap()).get(s) ?? 0) + (s.done ? 0.04 : 0);
      if (s.done) this.taken.set(s, at);
      if (at >= 1) continue;
      put(s.z - 0.25, () => {
        const [px, py] = this.toScreen(s.x, s.z - 0.25, this.bob(0)), busy = e.spot === s.i && s.t > 0 && !s.done;
        this.shadow(px, py, 0.5, 0.2 * (1 - at));
        this.sprite(`node-${s.kind}`, px + (busy ? sin(this.t * 34) * 0.018 * this.scale : 0), py, { alpha: 1 - at, size: 1 - at * 0.35, tint: busy ? 0.08 + 0.08 * sin(this.t * 9) : 0 });
      });
    }
    const h = e.host;
    if (!h) return;
    put(h.z, () => {
      const [px, py] = this.toScreen(h.x, h.z, this.bob(0)), hop = h.pet ? abs(sin(this.t * 2.6)) * 0.12 * this.scale : 0;
      this.shadow(px, py, h.pet ? 0.2 : 0.28);
      this.sprite(h.pet ? `pet-${h.pet}` : `${h.looks}-front`, px, py - hop, { size: h.pet ? 1.15 : 1, flip: Boolean(h.pet) && sin(this.t * 0.5) > 0.4, sy: 1 + 0.02 * sin(this.t * 2.2) });
    });
  }

  /** What's standing about in town (decor.js). */
  _decor(w, put) {
    const stand = (d, x, z) => put(z, () => {
      if (!this.art.has(d.id)) return;
      const [px, py] = this.toScreen(x, z, this.bob(0)), k = d.size ?? 1;
      if (d.glow && this.night > 0.05) this._lamplight(px + (d.dx ?? 0) * this.scale, py - d.glow * k * CT * this.scale, 0.95 * k, x);
      this.shadow(px, py, 0.26 * k, 0.18);
      this.sprite(d.id, px, py, { size: k });
    });
    this.boardAt = null;
    for (const d of standing(w)) { if (d.id === BOARD.id) this.boardAt = this.toScreen(d.x, d.z, 0.8); stand(d, d.x, d.z); }
  }

  _lamplight(px, py, r, seed) {
    const { g } = this, q = r * this.scale * (1 + 0.04 * sin(this.t * 6 + seed * 9)), glow = g.createRadialGradient(px, py, 0, px, py, q);
    glow.addColorStop(0, `rgba(255,190,95,${0.5 * this.night})`);
    glow.addColorStop(1, 'rgba(255,150,60,0)');
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = glow;
    g.fillRect(px - q, py - q, q * 2, q * 2);
    g.globalCompositeOperation = 'source-over';
  }

  /** Islets nobody's seen yet are only shapes in the cloud. */
  _unknown(w) {
    const e = w.exp;
    for (const n of e.nodes) {
      if (n.seen || !e.edges.some((q) => q.includes(n.i) && q.some((m) => e.nodes[m].seen))) continue;
      const [px, py] = this.toScreen(n.x, n.z);
      for (const [x, y, s, id] of [[-1.6, 0.5, 1.0, 1], [1.5, 0.3, 1.1, 2], [0, -0.5, 1.2, 1], [0.2, 1.2, 1.15, 2]]) this._cloud(id - 1, px + x * this.scale + 5 * sin(this.t * 0.5 + x), py + (y - 0.35) * this.scale, s * 4.2 * this.scale, 0.97);
    }
  }

  /** Signs over the islets the party could go to next. */
  _signs(w) {
    const e = w.exp, { g } = this;
    this.signs = [];
    if (e.quiet) return this._quietSigns(w);
    if (w.ship.state !== 'landed' || e.won || e.asking !== undefined || e.hunt) return;
    for (const n of choices(e)) {
      if (n.i === e.goal) continue;
      // (One that's out of sight waits at the edge of the screen.)
      const [x0, y0] = this.toScreen(n.x, n.z, 1.9);
      const r = clamp(0.62 * this.scale, 21, 30), px = clamp(x0, x0 < this.w / 2 ? 78 : 30, this.w - r - 8), py = clamp(y0 - 5 * abs(sin(this.t * 2.6)), this.inset.top + 62, this.h - this.inset.bottom - r * 1.7);
      this.signs.push([n.i, px, py, r]);
      this._icon(this.icons[n.kind === 'lord' ? 'so-pin-lord' : 'so-pin'], px, py + r * 0.28, r * 2.9);
      const fog = e.weather === 'fog' && n.kind !== 'lord', img = this.icons[e.isle.def.fair && n.kind === 'lord' ? 'chest' : n.kind];
      if (fog) (g.fillStyle = '#5a3a1c'), (g.font = `700 ${r * 1.3}px "Fira Sans", sans-serif`), (g.textAlign = 'center'), (g.textBaseline = 'middle'), g.fillText('?', px, py + 1);
      else if (img?.complete && img.naturalWidth) this._icon(img, px, py, r * 1.55);
    }
  }

  /** On a quiet isle: a sign over each thing left to gather, and how far along they are with the one in hand. */
  _quietSigns(w) {
    const e = w.exp, { g } = this;
    if (w.ship.state !== 'landed' || e.won) return;
    for (const s of e.spots) {
      if (s.done) continue;
      const [px, y0] = this.toScreen(s.x, s.z, 1.75), r = clamp(0.4 * this.scale, 14, 21), on = e.spot === s.i, py = y0 - (on ? 0 : 4 * abs(sin(this.t * 2.4 + s.i)));
      this._icon(this.finds[s.kind], px, py, r * 2);
      if (!on) { this.signs.push([s.i, px, py - 4, r]); continue; }
      g.lineCap = 'round';
      for (const [c, wide, to] of [['rgba(51,32,15,.75)', 6, 1], ['#ffe08a', 3.5, s.t / SKY.wayside.gather]]) { if (!to) continue; g.strokeStyle = c; g.lineWidth = wide; g.beginPath(); g.arc(px, py, r + 3, -PI / 2, -PI / 2 + PI * 2 * min(1, to)); g.stroke(); }
    }
  }

  _wipe() {
    const n = 7, k = this.wipe * this.wipe * (3 - 2 * this.wipe);
    if (k > 0.7) (this.g.globalAlpha = (k - 0.7) / 0.3), (this.g.fillStyle = this.night > 0.5 ? '#a48bb0' : '#f3efe6'), this.g.fillRect(0, 0, this.w, this.h), (this.g.globalAlpha = 1);
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
      const y = (i + 0.4) * (this.h / (n - 0.6)), x = this.w / 2 + s * (this.w * 0.28 + (1 - k) * (this.w * 0.85 + 260)) + 26 * sin(i * 2.3);
      this._cloud(i % 2, x, y, max(this.w * 1.25, 460));
    }
    this.g.globalAlpha = clamp((k - 0.6) / 0.4, 0, 1);
    this.g.fillStyle = this.night > 0.5 ? '#c9b3cf' : '#fdf8ee';
    this.g.fillRect(0, 0, this.w, this.h);
    this.g.globalAlpha = 1;
  }

  _sky() {
    const { g } = this, n = this.night;
    // The painted sky, as large as the screen needs, sliding a little as you look about.
    const lay = (img, alpha) => {
      if (!img.complete || !img.naturalWidth) return;
      const k = max((this.w * 1.12) / img.naturalWidth, (this.h * 1.1) / img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k;
      const slide = (room, by) => clamp(-room / 2 - by, -room, 0);
      g.globalAlpha = alpha;
      g.drawImage(img, slide(w - this.w, this.cx * this.scale * 0.06), slide(h - this.h, this.cz * ST * this.scale * 0.06), w, h);
    };
    g.fillStyle = n > 0.5 ? '#6d5486' : '#dfe3dc';
    g.fillRect(0, 0, this.w, this.h);
    if (n < 0.99) lay(this.skies.day, 1);
    if (n > 0.01) lay(this.skies.night, n);
    if (n > 0.3) {
      g.fillStyle = '#fff3d6';
      for (const [x, y, s] of this.stars) {
        g.globalAlpha = (n - 0.3) * (0.5 + 0.5 * sin(this.t * s + x * 40));
        g.fillRect(x * this.w, y * this.h * 0.4, s * 1.4, s * 1.4);
      }
    }
    g.globalAlpha = 1;
  }

  /** A painted cloud, `wide` across, by day or by night. */
  _cloud(i, x, y, wide, alpha = 1) {
    const { g } = this, n = this.night;
    for (const [img, a] of [[this.puffs[i], 1 - n], [this.puffs[i + 2], n]]) {
      if (a < 0.01 || !img.complete || !img.naturalWidth) continue;
      const high = (wide * img.naturalHeight) / img.naturalWidth;
      g.globalAlpha = a * alpha;
      g.drawImage(img, x - wide / 2, y - high / 2, wide, high);
    }
    g.globalAlpha = 1;
  }

  /** Clouds drifting by: some behind the isles, and a few low ones in front. */
  _clouds(front) {
    for (const c of this.clouds) {
      if ((c.d === 2) !== Boolean(front)) continue;
      const depth = front ? 1.25 : 0.35 + c.d * 0.25;
      const span = this.w + 420, high = this.h + 260;
      const x = ((((c.x * span + this.t * (3 + c.d * 2) - this.cx * this.scale * depth) % span) + span) % span) - 210;
      const y = ((((c.y * high - this.cz * ST * this.scale * depth) % high) + high) % high) - 80;
      if (front ? y < this.h * 0.8 || c.s > 1.2 : y < this.h * 0.2) continue;
      this._cloud(c.x > 0.5 ? 0 : 1, x, y, c.s * (front ? 190 : 120 + depth * 90), front ? 0.82 : 0.6 + c.d * 0.25);
    }
  }

  _towLines(w) {
    const i = w.isle(w.ship.tow);
    const { g } = this;
    g.strokeStyle = '#4a3320';
    g.lineWidth = 0.05 * this.scale;
    for (const s of [-0.6, 0.6]) {
      const a = this.toScreen(w.ship.x - w.ship.heading * 2.2, w.ship.z, 1.6), b = this.toScreen(i.x + s * 3, i.z + 1.5, 0);
      g.beginPath();
      g.moveTo(...a);
      g.quadraticCurveTo((a[0] + b[0]) / 2, max(a[1], b[1]) + 0.4 * this.scale, ...b);
      g.stroke();
    }
  }

  _plots(w) {
    const { g } = this, type = this.moving?.type ?? this.placing;
    for (const { i, x, z } of w.plots()) {
      if (!w.plotOpen(i)) continue;
      const [px, py] = this.toScreen(x, z, this.bob(0));
      const r = (0.98 + 0.05 * sin(this.t * 4)) * this.scale;
      g.fillStyle = 'rgba(126,230,110,.34)';
      g.strokeStyle = '#e9ffd8';
      g.lineWidth = 2.5;
      g.setLineDash([7, 5]);
      g.beginPath();
      g.ellipse(px, py, r, r * ST * 1.1, 0, 0, PI * 2);
      g.fill();
      g.stroke();
      g.setLineDash([]);
      this.sprite(type, px, py, { alpha: 0.45 });
    }
  }

  /** In a raid nobody should be lost behind a house: one with people behind it fades, and comes back when they've gone. */
  _seeThrough(w, b, look) {
    const [, , , , , , tall, ppu] = this.art.sprites[look] ?? [0, 0, 0, 0, 0, 0, 0, 1];
    const behind = (u) => {
      if (u.at !== 'home' || !u.alive || u.z > b.z || (b.z - u.z) * ST > (tall / ppu) * 0.8) return false;
      return Boolean(frontage(b, u.x - b.x, 0.1));
    };
    const want = (w.phase === 'raid' || w.phase === 'prep') && (w.heroes.some(behind) || w.foes.some(behind)) ? 0.42 : 1;
    const was = this.faded.get(b.id) ?? 1, now = was + clamp(want - was, -0.05, 0.05);
    this.faded.set(b.id, now);
    return now;
  }
  _building(w, b) {
    const [px, py] = this.toScreen(b.x, b.z, this.bob(0));
    const pop = b.age < 0.5 && b.type !== 'hall' ? 1 + 0.25 * sin((b.age / 0.5) * PI) * (1 - b.age) : 1;
    if (this.selected === b.id) this._ring(px, py, b.type === 'hall' ? 1.9 : 1.25, '#fff2b8');
    const shake = b.hurt < 0.15 ? sin(this.t * 90) * 0.02 : 0;
    const look = lookOf(b);
    this.sprite(look, px + shake * this.scale, py, { sy: pop, tint: b.hurt < 0.1 ? 0.35 : 0, alpha: this.moving === b ? 0.4 : (b.shut ? 0.55 : 1) * this._seeThrough(w, b, look) });
    if (!b.shut && this.moving !== b) this._smoke(b, look, px, py);
  }

  /** Smoke from the chimney of a painted building (art.smoke has where it is, in parts of the building's width). */
  _smoke(b, look, px, py) {
    const at = this.art.smoke[look], pic = this.art.sprites[look];
    if (!at || !this.art.has(look)) return;
    const wide = (this.art.widths[look] ??= pic[3] / pic[7]) * this.scale, { g } = this, n = this.night;
    for (let i = 0; i < 5; i++) {
      const q = (this.t * 0.13 + i / 5 + b.x) % 1, up = ((q + 1) % 1) * 1.15;
      const x = px + at[0] * wide + (0.05 * sin(this.t * 0.8 + i * 2.1) + 0.2 * up) * this.scale, y = py - at[1] * wide - up * this.scale, r = (0.13 + 0.24 * up) * this.scale;
      const soft = g.createRadialGradient(x, y, 0, x, y, r), c = n > 0.5 ? '186,170,198' : '255,252,246';
      soft.addColorStop(0, `rgba(${c},.95)`);
      soft.addColorStop(0.45, `rgba(${c},.75)`);
      soft.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = soft;
      g.globalAlpha = 0.85 * min(1, up * 6) * (1 - up / 1.15);
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.globalAlpha = 1;
  }

  /** How far forward somebody is drawn: at home, in front of a building whose front they're before, and behind one they're behind. */
  _order(w, u) {
    if (u.at !== 'home') return u.z;
    let z = u.z;
    for (const b of w.buildings) {
      const f = abs(u.z - b.z) < 2.5 && frontage(b, u.x - b.x, 0.3);
      if (!f) continue;
      const before = u.z - b.z > (f[0] + f[1]) / 2;
      if (before && z <= b.z) z = b.z + 0.01;
      else if (!before && z >= b.z) z = b.z - 0.01;
    }
    return z;
  }

  _hero(w, h) {
    const [px, py0] = this.toScreen(h.x, h.z, w.scene === 'home' ? this.bob(0) : h.crossing !== null ? -0.18 : 0);
    if (!h.alive) {
      // Down, but not out: they'll be carried home.
      this.shadow(px, py0, 0.4);
      this.sprite(`${h.id}-front-idle`, px - 0.45 * this.scale, py0, { rot: 1.45, alpha: 0.85 });
      return;
    }
    if (this.selected === h.id) this._ring(px, py0, 0.5, '#fff2b8');
    if (h.guard > 0) this._ring(px, py0, 0.62 + 0.04 * sin(this.t * 9), '#ffd36a');
    this.shadow(px, py0, 0.34);
    const strike = h.swing < 0.42;
    const step = floor(this.t * 5.2 * (h.moving ? 1 : 0) + h.id.length) % 2;
    const pose = h.cheer > 0 && !h.moving ? 'cheer' : strike ? (h.swing < 0.13 ? 'hit1' : 'hit2') : h.moving ? (step ? 'walk1' : 'walk2') : 'idle';
    const side = h.away && pose !== 'cheer' ? 'back' : 'front';
    const s = this.scale;
    const hop = h.moving ? abs(sin(this.t * 5.2 * PI)) * 0.05 * s : pose === 'cheer' ? abs(sin(this.t * 7)) * 0.16 * s : 0;
    const lunge = strike && h.def.range < 2 ? sin((h.swing / 0.42) * PI) * 0.2 * s * h.face : 0;
    const flip = h.spin > 0 ? sin(this.t * 34) > 0 : h.face < 0;
    const look = `${h.id}-${side}-${h.spin > 0 ? 'hit2' : pose}`;
    this.sprite(look, px + lunge, py0 - hop, { flip, sy: h.moving || strike ? 1 : 1 + 0.012 * sin(this.t * 2.4 + h.id.length * 2), tint: h.hurt < 0.12 ? 0.5 : 0 });
  }

  /** Little wooden folk hop as they walk, and lunge as they strike. */
  _gait(u, py) {
    const s = this.scale;
    const step = this.t * (u.def.kind === 'beast' ? 7 : 11) + (u.id % 7);
    const hop = u.moving ? abs(sin(step)) * 0.09 * s : 0;
    const lunge = u.swing < 0.28 ? sin((u.swing / 0.28) * PI) : 0;
    return { dx: u.face * lunge * (u.def.range > 2 ? -0.07 : 0.2) * s, py: py - hop, rot: (u.moving ? sin(step) * 0.07 : 0) + u.face * lunge * (u.def.range > 2 ? -0.1 : 0.28) };
  }

  _foe(w, f) {
    const g0 = w.ground(f);
    const fly = f.def.fly ? f.def.fly * 0.72 + 0.18 * sin(this.t * 5 + f.id) : 0;
    const [px, ground] = this.toScreen(f.x, f.z, w.scene === 'home' ? this.bob(g0.x) : 0);
    const mark = w.marks.indexOf(f.id);
    const size = f.def.size ?? 1;
    const dying = f.alive ? 0 : clamp(f.gone / 0.6, 0, 1);
    if (dying >= 1) return;
    if (mark >= 0) this._ring(px, ground, 0.34 * size + 0.12, '#ff5a3c');
    this.shadow(px, ground, 0.27 * size + (f.def.kind === 'building' ? 0.45 : 0), fly ? 0.16 : 0.26);
    const { dx, py, rot } = this._gait(f, ground - fly * CT * this.scale);
    if (f.sheep > 0) return void this.sprite('sheep', px, ground - abs(sin(this.t * 6 + f.id)) * 0.12 * this.scale, { flip: sin(this.t * 1.3 + f.id) > 0 });
    const o = { flip: f.face < 0, rot: rot + dying * 1.3 * -f.face, size: f.def.grow ?? 1, alpha: (1 - dying) * (f.def.grow && w.heroes.some((h) => h.alive && h.at === f.at && h.z < f.z && f.z - h.z < 2.4 && abs(h.x - f.x) < 1) ? 0.62 : 1), tint: f.hurt < 0.12 ? 0.5 : 0 };
    if (['hut', 'tower', 'dragon'].includes(f.type)) this.sprite(f.type, px + dx, py, { ...o, flip: f.type === 'dragon' && o.flip, rot: f.type !== 'dragon' ? 0 : rot * 0.3, sy: f.type === 'dragon' ? 1 + 0.02 * sin(this.t * 2) : 1 });
    else if (f.type === 'corsair') this.sprite(`vexa-${f.away ? 'back' : 'front'}-${f.swing < 0.13 ? 'hit1' : f.swing < 0.42 ? 'hit2' : f.moving ? (floor(this.t * 5) % 2 ? 'walk1' : 'walk2') : 'idle'}`, px + dx, py, { ...o, rot: dying * 1.3 * -f.face });
    else this.sprite(`${f.def.looks ?? f.type}-${f.away ? 'back' : 'front'}`, px + dx, py, { ...o, sy: fly ? 1 + 0.08 * sin(this.t * 16 + f.id) : 1 });
    if (f.held > 0 && f.alive) this._roots(px, ground, 0.42 * size);
    if (f.dazed > 0 && f.alive) this._dizzy(px, py - (size * 0.75 + 0.55) * this.scale);
  }

  /** Seeing stars. */
  _dizzy(px, py) {
    const { g } = this;
    g.fillStyle = '#ffe27a';
    g.strokeStyle = '#33200f';
    g.lineWidth = 1.2;
    for (let i = 0; i < 3; i++) { const a = this.t * 5 + i * 2.1; g.beginPath(); g.arc(px + cos(a) * 0.32 * this.scale, py + sin(a) * 0.1 * this.scale, 0.07 * this.scale, 0, PI * 2); g.fill(); g.stroke(); }
  }

  _roots(px, py, r) {
    const { g } = this;
    const u = this.scale;
    g.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * PI * 2, x = px + cos(a) * r * u, y = py + sin(a) * r * u * ST;
      for (const [wd, c] of [[0.13, '#2c4a1c'], [0.07, '#74ad4e']]) {
        g.strokeStyle = c;
        g.lineWidth = wd * u;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + cos(a) * 0.12 * u, y - 0.42 * u, px + cos(a + 0.7) * r * 0.45 * u, y - 0.5 * u);
        g.stroke();
      }
    }
  }

  _raft(r) {
    const [px, py] = this.toScreen(r.x, r.z, 0.05 * sin(this.t * 1.7 + r.id));
    this.sprite('raft', px, py, { flip: r.heading < 0 });
    r.load.forEach((type, i) => this.sprite(type === 'corsair' ? 'vexa-front-idle' : `${SKY.foes[type].looks ?? type}-front`, px + (-0.75 + i * 0.5) * this.scale, py + ((i % 2) * 0.18 - 0.1) * this.scale, { flip: r.heading < 0, size: type === 'ogre' ? 0.75 : 0.9 }));
  }

  _ship(w) {
    const s = w.ship;
    const [px, py] = this.toScreen(s.x, s.z, 0.09 * sin(this.t * 1.1));
    const flip = s.heading < 0, k = SHIP;
    const plank = { berth: 'home', boarding: 'home', unloading: 'home', landed: 'isle', gather: 'isle' }[s.state];
    if (plank) this._gangplank(w, plank, px, py - 0.15 * this.scale);
    const tilt = (s.v ?? 0) > 0.5 ? 0.02 * sin(this.t * 0.9) - 0.025 * s.heading : 0;
    this.shipAt = [px, py];
    this.sprite('ship', px, py, { flip, size: k, rot: tilt });
    // The captain at the wheel, then the crew about her deck, furthest first: her near side hides their feet.
    const on = ([x, y]) => [px + s.heading * x * k * this.scale, py - y * k * this.scale];
    this.sprite('captain', ...on(HELM), { flip, size: k * 0.92 });
    const crew = aboard(w).map((h, i) => [h, i, DECK[i % DECK.length]]).sort((a, b) => b[2][1] - a[2][1]);
    for (const [h, i, at] of crew) this.sprite(`${h.id}-front-idle`, ...on(at), { flip: i % 3 === 1 ? !flip : flip, size: k * 0.9 });
    this.sprite('ship-side', px, py, { flip, size: k, rot: tilt });
  }

  /** From the edge of an isle down to her deck. */
  _gangplank(w, where, sx, sy) {
    const isle = where === 'isle', u = this.scale;
    const [x, z] = isle ? [-0.9, w.exp?.quiet ? 2.5 : SKY.spotRadius * 0.96] : [SKY.home.pier[0], SKY.home.pier[1] + 0.1];
    const [ax, ay] = this.toScreen(x, z, isle && !w.exp?.quiet ? 0 : this.bob(0));
    const d = hypot(sx - ax, sy - ay) || 1, n = max(4, Math.round(d / (0.3 * u))), nx = (-(sy - ay) / d) * 0.27 * u, ny = ((sx - ax) / d) * 0.27 * u, s = nx > 0 ? 1 : -1;
    const at = (t, side) => [mix(ax, sx, t) + nx * side * s, mix(ay, sy, t) + ny * side * s];
    for (let i = 0; i < n; i++) this._plank(at((i + 0.03) / n, -1), at((i + 0.03) / n, 1), at((i + 0.97) / n, -1), i + 11);
    for (const side of [-0.96, 0.96]) this._rope([at(0, side), at(1, side)], 0.05);
  }

  _shot(s) {
    const { g } = this;
    const [px, py] = this.toScreen(s.x, s.z, s.y);
    const u = this.scale;
    if (s.t < 0) return;
    if (s.kind === 'arrow' || s.kind === 'thorn' || s.kind === 'great') {
      const big = s.kind === 'great' ? 2.2 : 1;
      const [dx, dy, dz] = s.dir ?? [1, 0, 0];
      const vx = dx * u * 0.42 * big, vy = (dz * ST - dy * CT) * u * 0.42 * big;
      g.lineCap = 'round';
      for (const [wd, c] of [[0.09, '#33200f'], [0.04, s.kind === 'thorn' ? '#8fd05a' : '#f0dcae']]) {
        g.strokeStyle = c;
        g.lineWidth = wd * u * (big > 1 ? 1.7 : 1);
        g.beginPath();
        g.moveTo(px - vx, py - vy);
        g.lineTo(px, py);
        g.stroke();
      }
      return;
    }
    const [c, r] = { bolt: ['#c58bff', 0.15], curse: ['#8dff7a', 0.13], fire: ['#ff9a35', 0.3], light: ['#ffe27a', 0.13], stone: ['#b9a88c', 0.1], ball: ['#ffcf6b', 0.22] }[s.kind];
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = c;
    for (const [k, a] of [[2.2, 0.22], [1.4, 0.4], [0.8, 1]]) {
      g.globalAlpha = a;
      g.beginPath();
      g.arc(px, py, r * k * u, 0, PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    if (Math.random() < 0.6) this.fx.push({ kind: 'spark', x: s.x, z: s.z, y: s.y, c, t: 0, life: 0.35, vx: 0, vy: 0.2 });
  }

  _ring(px, py, r, c) {
    const { g } = this;
    g.strokeStyle = 'rgba(40,20,10,.55)';
    g.lineWidth = 4.5;
    g.beginPath();
    g.ellipse(px, py, r * this.scale, r * this.scale * ST * 1.1, 0, 0, PI * 2);
    g.stroke();
    g.strokeStyle = c;
    g.lineWidth = 2.4;
    g.stroke();
  }

  /** Health, marks and signs over heads: drawn last, so nothing hides them. */
  _overheads(w) {
    const { g } = this;
    const s = this.scale;
    const bar = (px, py, wide, part, c) => {
      const h = max(4, 0.11 * s);
      g.fillStyle = '#2b1a10';
      g.fillRect(px - wide / 2 - 1.5, py - 1.5, wide + 3, h + 3);
      g.fillStyle = '#6b5140';
      g.fillRect(px - wide / 2, py, wide, h);
      g.fillStyle = c;
      g.fillRect(px - wide / 2, py, wide * part, h);
    };
    if (w.scene === 'home') for (const b of w.buildings) {
      const [px, py] = this.toScreen(b.x, b.z, b.type === 'hall' ? 4.6 + b.level * 0.4 : 3);
      if (b.hp < b.maxHp - 1) bar(px, py, s * (b.type === 'hall' ? 2 : 1.2), b.hp / b.maxHp, '#e0a83a');
      if (w.protectId === b.id) this._badge(this.icons.protect, px, py - 0.35 * s);
    }
    for (const h of w.heroes) {
      if (!h.alive || h.at !== w.scene) continue;
      const [px, py] = this.toScreen(h.x, h.z, h.id === 'rowan' || h.id === 'merrick' ? 1.62 : 1.42);
      if (h.hp < h.maxHp - 1 || h.goal === 'fight') bar(px, py, 0.62 * s, h.hp / h.maxHp, h.hp / h.maxHp < 0.35 ? '#ffb13a' : '#7fd05a');
      if (h.haste > 0) this._ring(...this.toScreen(h.x, h.z, w.scene === 'home' ? this.bob(0) : 0), 0.42, '#9fe8ff');
      if (h.goal === 'flee') this._badge(this.icons.flee, px, py - 0.3 * s);
      else if (w.protectId === h.id) this._badge(this.icons.protect, px, py - 0.3 * s);
    }
    for (const f of w.foes) {
      if (!f.alive || (w.exp && !w.exp.nodes[f.node].seen)) continue;
      const size = f.def.size ?? 1;
      const top = (f.def.fly ? f.def.fly * 0.72 : 0) + (f.type === 'dragon' ? 2.5 : f.type === 'hut' ? 2.2 : f.def.lord || f.type === 'grub' ? 2.9 : 0.55 + size * 0.75);
      const [px, py] = this.toScreen(f.x, f.z, top);
      if (f.hp < f.maxHp - 1) f.def.lord || f.def.captain || bar(px, py, (0.5 + size * 0.25) * s, f.hp / f.maxHp, '#e0503a');
      const m = w.marks.indexOf(f.id);
      if (m >= 0) this._mark(px, py - 4, m + 1);
    }
  }

  /** One of the clay icons, `size` across, with its middle at (px, py). */
  _icon(img, px, py, size) {
    if (img?.complete && img.naturalWidth) this.g.drawImage(img, px - size / 2, py - size / 2, size, size);
  }

  _badge(img, px, py) {
    const z = clamp(0.6 * this.scale, 20, 38);
    this._icon(img, px, py - z / 2, z);
  }

  /** A red seal with the mark's number, pointing down at its foe. */
  _mark(px, py, n) {
    const { g } = this;
    const r = clamp(0.36 * this.scale, 12, 19), y = py - r * 1.7 - 2 * abs(sin(this.t * 4));
    this._icon(this.icons['so-mark'], px, y + r * 0.28, r * 2.9);
    g.fillStyle = '#fff3d0';
    g.font = `700 ${r * 1.15}px "Fira Sans", sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(n, px, y + r * 0.06);
  }

  _aimHint() {
    const { g } = this;
    const r = SKY.spells[this.aim].radius * this.scale;
    const [x, y] = this.aimAt ?? [this.w / 2, this.midY];
    g.strokeStyle = this.aim === 'storm' ? '#bfe4ff' : '#c8ffb0';
    g.lineWidth = 3;
    g.setLineDash([9, 6]);
    g.beginPath();
    g.ellipse(x, y, r, r * ST * 1.1, 0, 0, PI * 2);
    g.stroke();
    g.setLineDash([]);
  }

  /** What people are saying, in little parchment balloons. */
  _speech(w) {
    const { g } = this;
    const size = clamp(0.42 * this.scale, 13, 16);
    g.font = `700 ${size}px "Fira Sans", sans-serif`;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    const said = [];
    for (const u of [...w.heroes, ...w.foes, ...w.visitors, ...(w.exp?.host ? [w.exp.host] : [])]) {
      if (!u.speech || !u.alive || u.at !== w.scene) continue;
      const [px, py] = this.toScreen(u.x, u.z, u.foe ? (u.type === 'corsair' ? 1.8 : 3.1) : 1.75);
      if (px < -60 || px > this.w + 60) continue;
      const wide = min(190, this.w * 0.5), lines = [''];
      for (const word of u.speech.text.split(' ')) {
        const next = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
        if (g.measureText(next).width > wide) lines.push(word);
        else lines[lines.length - 1] = next;
      }
      const bw = max(...lines.map((l) => g.measureText(l).width)) + 18, bh = lines.length * size * 1.15 + 12;
      const x = clamp(px - bw / 2, 6, this.w - bw - 6), y = clamp(py - bh - 10, this.inset.top + 44, this.h);
      // One at a time: whoever spoke first is heard out.
      if (said.some((q) => x < q[0] + q[2] && x + bw > q[0] && y < q[1] + q[3] && y + bh > q[1])) continue;
      said.push([x, y, bw, bh + 8]);
      g.globalAlpha = min(1, u.speech.t * 3);
      g.lineJoin = 'round';
      g.beginPath();
      g.roundRect(x, y, bw, bh, 14);
      g.moveTo(clamp(px - 6, x + 8, x + bw - 20), y + bh);
      g.lineTo(clamp(px, x + 8, x + bw - 8), y + bh + 9);
      g.lineTo(clamp(px + 6, x + 20, x + bw - 8), y + bh);
      g.shadowColor = 'rgba(58,30,12,.5)';
      g.shadowBlur = 7 * this.dpr;
      g.shadowOffsetY = 2 * this.dpr;
      g.fillStyle = u.foe ? '#f6d2ba' : '#fdf1d3';
      g.fill();
      g.shadowColor = 'transparent';
      g.fillStyle = '#33200f';
      lines.forEach((l, i) => g.fillText(l, x + 9, y + 7 + size * (0.55 + i * 1.15)));
      g.globalAlpha = 1;
    }
  }

  // ---------------------------------------------------------------- effects

  /** Listen to a world for things worth a flourish. */
  attach(world) {
    this.fx = [];
    const burst = (x, z, y, c, n, v = 1.6, life = 0.45) => {
      for (let i = 0; i < n; i++) this.fx.push({ kind: 'spark', x, z, y, c, t: 0, life: life * (0.6 + Math.random() * 0.6), vx: (Math.random() - 0.5) * v * 2, vy: Math.random() * v * 1.4 });
    };
    const ev = world.events;
    ev.on('hit', ({ kind, x, z, y }) => burst(x, z, y, { light: '#ffe89a', thorn: '#a5e07a', stone: '#d9cdb4', bolt: '#d7a8ff', curse: '#9dff8a', fire: '#ffb040', blade: '#fff0c0', club: '#ffd9a0' }[kind] ?? '#fff0c0', kind === 'fire' ? 12 : 4));
    ev.on('slain', ({ foe }) => burst(foe.x, foe.z, 0.5, '#efe3cf', 9, 1.1, 0.7));
    ev.on('earned', ({ gold, x, z }) => this.fx.push({ kind: 'text', x, z, y: 1.4, text: `+${gold}`, c: '#ffe08a', t: 0, life: 1.4 }));
    ev.on('levelled', ({ hero }) => ['home', 'isle'].includes(hero.at) && this.fx.push({ kind: 'text', x: hero.x, z: hero.z, y: 1.7, text: `Level ${hero.level}!`, c: '#d8ffb8', t: 0, life: 1.8 }));
    ev.on('mended', ({ who, hp }) => this.fx.push({ kind: 'text', x: who.x, z: who.z, y: 1.3, text: hp ? `+${hp}` : '+', c: '#8dff7a', t: 0, life: 0.9, small: true }));
    ev.on('packDown', ({ pack: p, scrap }) => scrap && this.fx.push({ kind: 'text', x: p.x, z: p.z, y: 0.9, text: `+${scrap} scrap`, c: '#dfe6ee', t: 0, life: 1.6 }));
    ev.on('entrance', ({ foe: f }) => ((this.follow = 'party'), burst(f.x, f.z, 0.3, '#e9d9b0', 40, 2.6, 1.1)));
    ev.on('bossDown', ({ foe: f }) => burst(f.x, f.z, 0.8, '#ffe08a', 60, 3, 1.3));
    ev.on('knock', ({ find: f }) => burst(f.x, f.z, 0.5, '#ffe08a', 10, 1.6, 0.6));
    ev.on('opened', ({ find: f, got }) => {
      burst(f.x, f.z, 0.4, '#ffe08a', f.kind === 'grand' ? 50 : 22, 2.2, 1);
      const words = [['scrap', 'scrap'], ['xp', 'xp each'], ['timber', 'timber'], ['crystal', 'crystal']].filter(([k]) => got[k]).map(([k, n]) => `+${got[k]} ${n}`);
      words.forEach((text, i) => this.fx.push({ kind: 'text', x: f.x, z: f.z, y: 1.3 + i * 0.45, text, c: '#fff0c0', t: 0, life: 1.7 }));
    });
    ev.on('puff', ({ x, z }) => burst(x, z, 0.4, '#efe7d6', 12, 1.3, 0.5));
    ev.on('boom', ({ x, z, radius, sheep }) => (this.fx.push({ kind: 'boom', x, z, y: 0, radius, c: sheep ? '#fff6d8' : '#ffb46a', t: 0, life: 0.55 }), burst(x, z, 0.5, sheep ? '#ffffff' : '#d7a8ff', 34, 2.8, 0.9)));
    ev.on('roots', ({ x, z, radius }) => (this.fx.push({ kind: 'heal', x, z, radius, t: 0, life: 0.8 }), burst(x, z, 0.2, '#74ad4e', 22, 1.8, 0.8)));
    ev.on('trick', ({ hero, kind, radius }) => {
      if (['taunt', 'prayer', 'whirl', 'squire'].includes(kind)) this.fx.push({ kind: 'boom', x: hero.x, z: hero.z, y: 0, radius, c: { taunt: '#ffd36a', prayer: '#fff0a0', whirl: '#ffffff', squire: '#9fe8ff' }[kind], t: 0, life: 0.6 });
    });
    ev.on('chest', ({ node: n }) => burst(n.x, n.z - 0.4, 0.4, '#ffe08a', 30, 2.2, 1));
    ev.on('shrine', ({ node: n }) => (this.fx.push({ kind: 'heal', x: n.x, z: n.z, radius: 3, t: 0, life: 1.2 }), burst(n.x, n.z, 0.4, '#9ff0e8', 40, 2.2, 1.2)));
    ev.on('risen', ({ hero: h }) => burst(h.x, h.z, 0.4, '#ffb040', 40, 2.4, 1));
    ev.on('chip', ({ spot: s }) => burst(s.x, s.z, 0.35, { ore: '#cfc8bd', gold: '#ffe08a', timber: '#e0b07a', crystal: '#b7ecff', herbs: '#a5e07a', mushrooms: '#ff9a7a' }[s.kind], 4, 1.2, 0.5));
    ev.on('gathered', ({ spot: s, tonic, stock }) => { burst(s.x, s.z, 0.5, '#ffe9a8', 24, 2, 0.9); if (tonic || stock) this.fx.push({ kind: 'text', x: s.x, z: s.z, y: 1.7, text: tonic ? '+1 tonic' : 'For the pot', c: '#c8ffb0', t: 0, life: 1.7, small: true }); });
    ev.on('reached', () => 0);
    ev.on('pointed', () => (this.follow = 'party'));
    ev.on('arrived', () => (this.follow = 'party'));
    ev.on('built', ({ building: b }) => burst(b.x, b.z, 0.3, '#e9d9b0', 22, 2, 0.8));
    ev.on('grown', ({ building: b }) => burst(b.x, b.z, 0.5, '#ffe08a', 34, 2.4, 1));
    ev.on('markGrown', ({ isle: i }) => burst(i.x, i.z - 1, 0.6, '#ffe08a', 34, 2.4, 1));
    ev.on('sale', ({ building: b, gold }) => { const [x, z] = door(b); this.fx.push({ kind: 'text', x, z, y: 1.5, text: `+${gold}`, c: '#ffe9a8', t: 0, life: 1.3, small: true }); });
    ev.on('hauled', ({ kind, n, x, z }) => this.fx.push({ kind: 'text', x: x + 0.5, z, y: 1.9, text: `+${n} ${kind}`, c: kind === 'timber' ? '#f0c890' : '#a8ecff', t: 0, life: 1.7, small: true }));
    ev.on('bought', ({ hero: h }) => burst(h.x, h.z, 0.9, '#ffe08a', 18, 1.6, 0.9));
    ev.on('crit', ({ x, z }) => this.fx.push({ kind: 'text', x, z, y: 1.5, text: '!', c: '#ff9a5a', t: 0, life: 0.7 }));
    ev.on('trap', ({ trap: t }) => burst(t.x, t.z, 0.2, t.kind === 'itch' ? '#c58bff' : t.kind === 'butter' ? '#fbe48a' : '#d9b978', 30, 2.2, 0.8));
    ev.on('duet', ({ x, z, name }) => (this.fx.push({ kind: 'boom', x, z, y: 0, radius: 5, c: '#ffd9f0', t: 0, life: 0.9 }), this.fx.push({ kind: 'text', x, z, y: 2.4, text: name, c: '#ffd9f0', t: 0, life: 2.2 }), burst(x, z, 0.8, '#ff9ac0', 40, 2.6, 1.1)));
    ev.on('drunk', ({ potion, foes, here }) => { const c = { mend: '#8dff7a', sneeze: '#c58bff', bang: '#ffb040', zest: '#ffe85a' }[potion]; for (const u of ['mend', 'zest'].includes(potion) ? here : foes) burst(u.x, u.z, 0.6, c, 16, 1.8, 0.8); });
    ev.on('razed', ({ building: b }) => burst(b.x, b.z, 0.8, '#c9b9a0', 34, 2.4, 1.1));
    ev.on('cast', ({ spell, x, z, radius }) => {
      this.fx.push({ kind: spell, x, z, y: 0, radius, t: 0, life: spell === 'storm' ? 0.7 : 1.1, seed: Math.random() * 99 });
      if (spell === 'heal') burst(x, z, 0.3, '#b8ff9a', 26, 1.6, 1);
    });
  }

  _effects(dt) {
    const { g } = this;
    const u = this.scale;
    for (const f of this.fx) {
      f.t += dt;
      const p = f.t / f.life;
      if (p >= 1) continue;
      if (f.kind === 'spark') {
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.vy -= 3.2 * dt;
        const [px, py] = this.toScreen(f.x, f.z, max(0.03, f.y));
        g.globalAlpha = 1 - p;
        g.fillStyle = f.c;
        g.beginPath();
        g.arc(px, py, 0.075 * u * (1.2 - p * 0.6), 0, PI * 2);
        g.fill();
      } else if (f.kind === 'text') {
        const [px, py] = this.toScreen(f.x, f.z, f.y + p * 0.8);
        g.globalAlpha = min(1, 2.2 * (1 - p));
        g.font = `700 ${clamp((f.small ? 0.38 : 0.5) * u, f.small ? 12 : 14, 24)}px "Fira Sans", sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'alphabetic';
        g.lineWidth = 4;
        g.lineJoin = 'round';
        g.strokeStyle = '#33200f';
        g.strokeText(f.text, px, py);
        g.fillStyle = f.c;
        g.fillText(f.text, px, py);
      } else if (f.kind === 'boom') {
        const [px, py] = this.toScreen(f.x, f.z);
        const q = f.radius * (0.35 + 0.65 * Math.sqrt(p)) * u;
        g.globalAlpha = (1 - p) * 0.55;
        g.fillStyle = f.c;
        g.beginPath();
        g.ellipse(px, py, q, q * ST * 1.1, 0, 0, PI * 2);
        g.fill();
        g.globalAlpha = 1 - p;
        g.strokeStyle = f.c;
        g.lineWidth = 0.09 * u;
        g.stroke();
      } else if (f.kind === 'heal') {
        const [px, py] = this.toScreen(f.x, f.z);
        g.globalAlpha = 1 - p;
        this._ring(px, py, f.radius * (0.4 + p * 0.6), '#b8ff9a');
      } else if (f.kind === 'storm') {
        const [px, py] = this.toScreen(f.x, f.z);
        const r = (i) => (sin(f.seed * 13.7 + i * 91.3 + floor(f.t * 14) * 7) * 43758.5) % 1;
        g.globalAlpha = (1 - p) * 0.35;
        g.fillStyle = '#cfe6ff';
        g.fillRect(0, 0, this.w, this.h);
        g.globalAlpha = 1 - p;
        g.lineJoin = 'round';
        for (let b = 0; b < 3; b++) {
          const ex = px + (b - 1) * f.radius * 0.6 * u, ey = py + (b % 2 ? 0 : 0.35) * u;
          const pts = Array.from({ length: 7 }, (_, i) => [ex + (i === 6 ? 0 : r(i + b * 9) * 0.55 * u), mix(-20, ey, i / 6)]);
          for (const [wd, c] of [[0.34, '#7fb8ff'], [0.13, '#ffffff']]) {
            g.strokeStyle = c;
            g.lineWidth = wd * u;
            g.beginPath();
            pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
            g.stroke();
          }
        }
      }
      g.globalAlpha = 1;
    }
    this.fx = this.fx.filter((f) => f.t < f.life);
  }

  // ---------------------------------------------------------------- picking

  /** What a tap at (px, py) means: a foe, hero, building, plot, isle or the ship. */
  pick(w, px, py) {
    let gap = 0;
    const near = (list, y, r) => {
      let best = null, d = r;
      for (const u of list) {
        const [ux, uy] = this.toScreen(u.x, u.z, typeof y === 'function' ? y(u) : y);
        const q = hypot(ux - px, uy - py);
        if (q < d) (d = q), (best = u);
      }
      gap = d;
      return best;
    };
    if (w.exp?.hunt) { const find = near(w.exp.finds, 0.4, max(34, 0.95 * this.scale)); if (find) return { kind: 'find', find }; }
    // A dice over somebody's head is a game; the rest of them is them.
    const dice = near((w.evening?.games ?? []).filter((q) => !w.evening.played.includes(q.id) && w.hero(q.host)).map((q) => ({ id: q.id, x: w.hero(q.host).x, z: w.hero(q.host).z })), 1.75, max(20, 0.45 * this.scale));
    if (dice) return { kind: 'dice', game: dice.id };
    const hero = near(w.heroes.filter((h) => h.at === w.scene), 0.6, max(24, 0.6 * this.scale)), mine = hero ? gap : Infinity;
    const foe = !w.exp?.hunt && near(w.foes.filter((f) => f.alive && (!w.exp || w.exp.nodes[f.node].seen)), (f) => (f.def.fly ? f.def.fly * 0.72 : 0) + 0.5 * (f.def.size ?? 1), max(24, 0.7 * this.scale));
    if (foe && gap <= mine) return { kind: 'foe', foe }; // (in a scrum, whoever's nearer the finger)
    if (hero) return { kind: 'hero', hero };
    if (w.exp?.hunt) return null;
    if (w.scene === 'isle') {
      const sign = this.signs?.find(([, x, y, r]) => hypot(x - px, y + 4 - py) < r + 8);
      if (w.exp.quiet) {
        const spot = sign ? sign[0] : near(w.exp.spots.filter((s) => !s.done), 0.5, max(26, 0.9 * this.scale))?.i;
        return spot === undefined ? null : { kind: 'spot', spot };
      }
      if (sign) return { kind: 'node', node: sign[0] };
      let best = null, d = Infinity;
      for (const n of w.exp.nodes) {
        if (!n.seen) continue;
        const [ux, uy] = this.toScreen(n.x, n.z), q = hypot(ux - px, (uy - py) / ST) / (n.r * this.scale);
        if (q < 1.15 && q < d) (d = q), (best = n.i);
      }
      return best === null ? null : { kind: 'node', node: best };
    }
    if (this.boardAt && hypot(this.boardAt[0] - px, this.boardAt[1] - py) < max(20, 0.55 * this.scale)) return { kind: 'board' };
    if (this.merchantAt && hypot(this.merchantAt[0] - px, this.merchantAt[1] - 1.6 * this.scale - py) < 1.5 * this.scale) return { kind: 'merchant' };
    const spots = [...w.buildings, ...w.isles.filter((i) => i.state === 'home' && i.slot).map((i) => ({ isle: i, x: i.x, z: i.z + SKY.home.isle.mark[1], type: 'mark' }))];
    const building = near(spots, (b) => (b.type === 'hall' ? 1.6 : 0.9), max(34, 1.35 * this.scale));
    if (building) return building.type === 'mark' ? { kind: 'mark', isle: building.isle } : { kind: 'building', building };
    if (hypot(this.shipAt?.[0] - px, this.shipAt?.[1] - 1.2 * this.scale - py) < 2.3 * this.scale) return { kind: 'ship' };
    return null;
  }

  /** Which plot is meant, if any: its number. */
  pickPlot(w, px, py) {
    let best = -1, d = max(40, 1.5 * this.scale);
    for (const { i, x, z } of w.plots()) {
      if (!w.plotOpen(i)) continue;
      const [ux, uy] = this.toScreen(x, z, 0.35);
      const q = hypot(ux - px, uy - py);
      if (q < d) (d = q), (best = i);
    }
    return best;
  }
}

