import { SKY } from '../sim/config.js';
import { aboard } from '../sim/sky/ship.js';
import { hud, icon } from './art.js';

const { sin, cos, PI, min, max, abs, hypot, floor } = Math;
const ST = sin(SKY.view.tilt), CT = cos(SKY.view.tilt);
const clamp = (v, a, b) => min(b, max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const SHIP = 0.68; // her size beside the picture she was baked at
const GUILD = { warrior: '#c8472f', ranger: '#5f9440', wizard: '#8a5fd0' };
const picture = (url) => Object.assign(new Image(), { src: url });

/**
 * Draws Sky Isles on a 2D canvas from pictures baked by day and by night (scripts/sky-art/). It only reads the world.
 * (x, z) is a spot on the ground and `y` a height over it; the camera looks at (cx, cz), `scale` screen pixels a unit.
 */
export class SkyView {
  constructor(canvas, art) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d', { alpha: false });
    this.art = art;
    this.cx = 0;
    this.cz = 0;
    this.zoom = 1;
    this.follow = null; // 'home' or 'ship': where the camera is gliding to
    this.inset = { top: 60, bottom: 130 }; // what the bands cover
    this.night = 0;
    this.t = 0;
    this.fx = [];
    this.placing = null; // a building being placed: its type
    this.aim = null; // a spell being cast
    this.selected = null;
    this.icons = { flee: picture(icon('in-flee')), protect: picture(icon('bk-defend')), rest: picture(icon('in-home')) };
    this.clouds = Array.from({ length: 26 }, (_, i) => ({ x: ((i * 7919) % 97) / 97, y: ((i * 104729) % 89) / 89, s: 0.7 + ((i * 31) % 10) / 9, d: i % 3, id: `cloud-${1 + (i % 2)}` }));
    this.stars = Array.from({ length: 90 }, (_, i) => [((i * 7919) % 997) / 997, ((i * 6151) % 991) / 991, 0.5 + ((i * 17) % 10) / 9]);
    this.resize();
  }

  resize() {
    // (Sharper than 2 costs a phone a lot and shows little.)
    this.dpr = min(window.devicePixelRatio || 1, 2);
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
    return min(this.w / 13.3, (this.h - this.inset.top - this.inset.bottom) / 10.5);
  }

  get scale() {
    return this.base * this.zoom;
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
    this.cx = clamp(this.cx - dx / this.scale, -36, 36);
    this.cz = clamp(this.cz - dy / (ST * this.scale), -46, 18);
  }

  zoomAt(k, px, py) {
    const [x, z] = this.toGround(px, py);
    this.zoom = clamp(this.zoom * k, 0.42, 2.4);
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
    const [page, x, y, w, h, ax, ay, ppu] = this.art.sprites[id];
    const k = (this.scale / ppu) * size;
    const reach = max(w, h) * k;
    if (px + reach < 0 || px - reach > this.w || py - reach > this.h || py + reach < 0) return;
    const { g } = this;
    const d = this.dpr;
    const c = cos(rot) * k * d, s = sin(rot) * k * d;
    g.setTransform(flip ? -c : c, flip ? -s : s, -s * sy, c * sy, px * d, py * d);
    const n = this.night;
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
    const dusk = w.phase === 'night' || w.phase === 'over' ? 1 : w.day > 1 || w.phaseTimer < 90 ? clamp(1 - w.phaseTimer / SKY.dusk, 0, 1) * 0.55 : 0;
    this.night += clamp(dusk - this.night, -dt * 0.4, dt * 0.4);
    if (this.follow) {
      const to = this.follow === 'ship' ? (['landed', 'gather'].includes(w.ship.state) ? [w.isle(w.ship.dest).x, w.isle(w.ship.dest).z + 1.4] : [w.ship.x, w.ship.z - 3]) : this.follow === 'home' ? [0, 1.3] : this.follow;
      const k = 1 - Math.exp(-dt * 3.2);
      this.cx = mix(this.cx, to[0], k);
      this.cz = mix(this.cz, to[1], k);
      if (this.follow !== 'ship' && hypot(this.cx - to[0], this.cz - to[1]) < 0.05) this.follow = null;
    }
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this._sky();
    this._clouds(0);
    // Everything that stands somewhere, far to near: isles first (their ground lies under what's on them).
    const isles = [{ id: 'isle-home', x: 0, z: 0 }];
    for (const i of w.isles) isles.push({ id: `${i.state === 'home' ? 'tow' : 'isle'}-${i.id}`, x: i.x, z: i.z, size: i.state === 'towing' ? 0.55 : 1, isle: i });
    isles.sort((a, b) => a.z - b.z);
    for (const i of isles) {
      if (i.isle?.state === 'home') this._chain(i);
      const [px, py] = this.toScreen(i.x, i.z, this.bob(i.x));
      this.sprite(i.id, px, py, { size: i.size });
    }
    if (this.placing) this._plots(w);
    const things = [];
    const put = (z, draw) => things.push({ z, draw });
    for (const b of w.buildings) put(b.z, () => this._building(w, b));
    for (const h of w.heroes) if (h.alive && h.at !== 'ship') put(h.z, () => this._hero(w, h));
    for (const f of w.foes) put(f.z, () => this._foe(w, f));
    for (const r of w.rafts) put(r.z, () => this._raft(r));
    put(w.ship.z + 0.4, () => this._ship(w));
    for (const s of w.shots) put(s.z, () => this._shot(s));
    things.sort((a, b) => a.z - b.z);
    for (const t of things) t.draw();
    this._overheads(w);
    this._effects(dt);
    if (w.ship.towing) this._towLines(w);
    this._clouds(1);
    if (this.aim) this._aimHint();
  }

  _sky() {
    const { g } = this;
    const key = floor(this.night * 24);
    if (!this.sky || this.skyKey !== key) {
      const n = this.night, c = (a, b) => `rgb(${a.map((v, i) => Math.round(mix(v, b[i], n))).join()})`;
      this.sky = g.createLinearGradient(0, 0, 0, this.h);
      this.sky.addColorStop(0, c([92, 164, 186], [36, 32, 78]));
      this.sky.addColorStop(0.55, c([160, 205, 203], [84, 58, 112]));
      this.sky.addColorStop(1, c([241, 228, 188], [150, 88, 112]));
      this.skyKey = key;
    }
    g.fillStyle = this.sky;
    g.fillRect(0, 0, this.w, this.h);
    if (this.night > 0.3) {
      g.fillStyle = '#fff3d6';
      for (const [x, y, s] of this.stars) {
        g.globalAlpha = (this.night - 0.3) * (0.5 + 0.5 * sin(this.t * s + x * 40));
        g.fillRect(x * this.w, y * this.h * 0.75, s * 1.4, s * 1.4);
      }
      g.globalAlpha = 1;
    }
  }

  /** Clouds drift past at their own depth: two layers behind the isles, and a few wisps before them, low down. */
  _clouds(front) {
    for (const c of this.clouds) {
      if ((c.d === 2) !== Boolean(front)) continue;
      const depth = front ? 1.25 : 0.35 + c.d * 0.25;
      const span = this.w + 420, high = this.h + 260;
      const x = ((((c.x * span + this.t * (3 + c.d * 2) - this.cx * this.scale * depth) % span) + span) % span) - 210;
      const y = ((((c.y * high - this.cz * ST * this.scale * depth) % high) + high) % high) - 80;
      if (front && (y < this.h * 0.8 || c.s > 1.2)) continue;
      this.sprite(c.id, x, y, { size: c.s * (front ? 1 : 0.5 + depth * 0.5), alpha: front ? 0.7 : 0.55 + c.d * 0.25 });
    }
  }

  /** The chain from home to an isle that's been towed in. */
  _chain({ x, z }) {
    const { g } = this;
    const a = this.toScreen((x / hypot(x, z)) * SKY.home.r * 0.96, (z / hypot(x, z)) * SKY.home.r * 0.96, -0.3);
    const b = this.toScreen(x - (x / hypot(x, z)) * 2, z - (z / hypot(x, z)) * 2, -0.35 + this.bob(x));
    const line = (w, c, dash) => {
      g.strokeStyle = c;
      g.lineWidth = w * this.scale;
      g.setLineDash(dash.map((v) => v * this.scale));
      g.beginPath();
      g.moveTo(...a);
      g.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.7 * this.scale, ...b);
      g.stroke();
      g.setLineDash([]);
    };
    g.lineCap = 'round';
    line(0.17, '#2b1d14', [0.13, 0.2]);
    line(0.08, '#9aa3ad', [0.13, 0.2]);
  }

  _towLines(w) {
    const i = w.isle(w.ship.towing);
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
    const { g } = this;
    SKY.home.plots.forEach(([x, z], i) => {
      if (!w.plotOpen(i)) return;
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
      this.sprite(this.placing, px, py, { alpha: 0.45 });
    });
  }

  _building(w, b) {
    const [px, py] = this.toScreen(b.x, b.z, this.bob(0));
    const pop = b.age < 0.5 && b.type !== 'hall' ? 1 + 0.25 * sin((b.age / 0.5) * PI) * (1 - b.age) : 1;
    this.shadow(px, py, b.type === 'hall' ? 1.7 : 1.15, 0.24);
    if (this.selected === b.id) this._ring(px, py, b.type === 'hall' ? 1.9 : 1.25, '#fff2b8');
    const shake = b.hurt < 0.15 ? sin(this.t * 90) * 0.02 : 0;
    this.sprite(b.type === 'hall' ? `hall-${b.level}` : b.type, px + shake * this.scale, py, { sy: pop, tint: b.hurt < 0.1 ? 0.35 : 0 });
  }

  _hero(w, h) {
    const [px, py0] = this.toScreen(h.x, h.z, this.bob(w.ground(h.at).x));
    if (this.selected === h.id) this._ring(px, py0, 0.42, '#fff2b8');
    this.shadow(px, py0, 0.27);
    const { dx, py, rot } = this._gait(h, py0);
    this.sprite(`${h.cls}-${h.away ? 'back' : 'front'}`, px + dx, py, { flip: h.face < 0, rot, tint: h.hurt < 0.12 ? 0.5 : 0 });
  }

  /** Little wooden folk hop as they walk, and lunge as they strike. */
  _gait(u, py) {
    const s = this.scale;
    const step = this.t * (u.def.kind === 'beast' ? 7 : 11) + u.id;
    const hop = u.moving ? abs(sin(step)) * 0.09 * s : 0;
    const lunge = u.swing < 0.28 ? sin((u.swing / 0.28) * PI) : 0;
    return { dx: u.face * lunge * (u.def.range > 2 ? -0.07 : 0.2) * s, py: py - hop, rot: (u.moving ? sin(step) * 0.07 : 0) + u.face * lunge * (u.def.range > 2 ? -0.1 : 0.28) };
  }

  _foe(w, f) {
    const g0 = w.ground(f.at);
    const fly = f.def.fly ? f.def.fly * 0.72 + 0.18 * sin(this.t * 5 + f.id) : 0;
    const [px, ground] = this.toScreen(f.x, f.z, this.bob(g0.x));
    const mark = w.marks.indexOf(f.id);
    const size = f.def.size ?? 1;
    const dying = f.alive ? 0 : clamp(f.gone / 0.6, 0, 1);
    if (dying >= 1) return;
    if (mark >= 0) this._ring(px, ground, 0.34 * size + 0.12, '#ff5a3c');
    this.shadow(px, ground, 0.27 * size + (f.type === 'hut' ? 0.45 : 0), fly ? 0.16 : 0.26);
    const { dx, py, rot } = this._gait(f, ground - fly * CT * this.scale);
    const o = { flip: f.face < 0, rot: rot + dying * 1.3 * -f.face, alpha: 1 - dying, tint: f.hurt < 0.12 ? 0.5 : 0 };
    if (f.type === 'hut' || f.type === 'dragon') this.sprite(f.type, px + dx, py, { ...o, rot: f.type === 'hut' ? 0 : rot * 0.3, sy: f.type === 'dragon' ? 1 + 0.02 * sin(this.t * 2) : 1 });
    else this.sprite(`${f.type}-${f.away ? 'back' : 'front'}`, px + dx, py, { ...o, sy: fly ? 1 + 0.08 * sin(this.t * 16 + f.id) : 1 });
  }

  _raft(r) {
    const [px, py] = this.toScreen(r.x, r.z, 0.05 * sin(this.t * 1.7 + r.id));
    this.sprite('raft', px, py, { flip: r.heading < 0 });
    r.load.forEach((type, i) => this.sprite(`${type}-front`, px + (-0.75 + i * 0.5) * this.scale, py + ((i % 2) * 0.18 - 0.1) * this.scale, { flip: r.heading < 0, size: type === 'ogre' ? 0.75 : 0.9 }));
  }

  _ship(w) {
    const s = w.ship;
    const [px, py] = this.toScreen(s.x, s.z, 0.09 * sin(this.t * 1.1));
    const flip = s.heading < 0, k = SHIP;
    const plank = { berth: 'home', boarding: 'home', 'landing-home': 'home', landed: 'isle', gather: 'isle' }[s.state];
    if (plank) this._gangplank(w, plank, px, py - 0.15 * this.scale);
    const tilt = (s.v ?? 0) > 0.5 ? 0.02 * sin(this.t * 0.9) - 0.025 * s.heading : 0;
    this.shipAt = [px, py];
    this.sprite('ship', px, py, { flip, size: k, rot: tilt });
    // The captain at her stern, then the crew in a row, standing on her deck: her near side hides their feet.
    const deck = py + 0.27 * k * CT * this.scale;
    const place = (i) => px + s.heading * (-1.35 + i * 0.42) * k * this.scale;
    this.sprite('captain', px - s.heading * 1.85 * k * this.scale, deck - 0.1 * this.scale, { flip, size: k });
    aboard(w).forEach((h, i) => this.sprite(`${h.cls}-front`, place(i), deck + ((i % 2) * 0.12 - 0.06) * this.scale, { flip: i % 3 === 1 ? !flip : flip, size: k }));
    this.sprite('ship-side', px, py, { flip, size: k, rot: tilt });
  }

  /** From the edge of an isle down to her deck. */
  _gangplank(w, where, sx, sy) {
    const { g } = this;
    const isle = where === 'isle' && w.isle(w.ship.dest);
    const [x, z] = isle ? [isle.x + SKY.ship.landing[0], isle.z + SKY.raidRadius * 0.95] : [SKY.home.pier[0], SKY.home.pier[1] + 0.1];
    const [ax, ay] = this.toScreen(x, z, this.bob(isle ? isle.x : 0));
    const u = this.scale, n = 9;
    g.lineCap = 'butt';
    for (const [wd, c] of [[0.62, '#33200f'], [0.54, '#a9723f']]) {
      g.strokeStyle = c;
      g.lineWidth = wd * u;
      g.beginPath();
      g.moveTo(ax, ay);
      g.lineTo(sx, sy);
      g.stroke();
    }
    g.strokeStyle = 'rgba(51,32,15,.65)';
    g.lineWidth = 0.05 * u;
    const d = hypot(sx - ax, sy - ay), nx = (-(sy - ay) / d) * 0.27 * u, ny = ((sx - ax) / d) * 0.27 * u;
    for (let i = 1; i < n; i++) {
      const mx = mix(ax, sx, i / n), my = mix(ay, sy, i / n);
      g.beginPath();
      g.moveTo(mx - nx, my - ny);
      g.lineTo(mx + nx, my + ny);
      g.stroke();
    }
  }

  _shot(s) {
    const { g } = this;
    const [px, py] = this.toScreen(s.x, s.z, s.y);
    const u = this.scale;
    if (s.kind === 'arrow') {
      const [dx, dy, dz] = s.dir ?? [1, 0, 0];
      const vx = dx * u * 0.42, vy = (dz * ST - dy * CT) * u * 0.42;
      g.lineCap = 'round';
      for (const [wd, c] of [[0.09, '#33200f'], [0.04, '#f0dcae']]) {
        g.strokeStyle = c;
        g.lineWidth = wd * u;
        g.beginPath();
        g.moveTo(px - vx, py - vy);
        g.lineTo(px, py);
        g.stroke();
      }
      return;
    }
    const [c, r] = { bolt: ['#c58bff', 0.15], curse: ['#8dff7a', 0.13], fire: ['#ff9a35', 0.3] }[s.kind];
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
    for (const b of w.buildings) {
      const [px, py] = this.toScreen(b.x, b.z, b.type === 'hall' ? 4.6 + b.level * 0.4 : 3);
      if (b.hp < b.maxHp - 1) bar(px, py, s * (b.type === 'hall' ? 2 : 1.2), b.hp / b.maxHp, '#e0a83a');
      if (w.protectId === b.id) this._badge(this.icons.protect, px, py - 0.35 * s);
    }
    for (const h of w.heroes) {
      if (!h.alive || h.at === 'ship') continue;
      const [px, py] = this.toScreen(h.x, h.z, 1.28);
      if (h.hp < h.maxHp - 1 || h.goal === 'fight') bar(px, py, 0.62 * s, h.hp / h.maxHp, h.hp / h.maxHp < 0.35 ? '#ffb13a' : '#7fd05a');
      if (h.goal === 'flee') this._badge(this.icons.flee, px, py - 0.3 * s);
      else if (w.protectId === h.id) this._badge(this.icons.protect, px, py - 0.3 * s);
    }
    for (const f of w.foes) {
      if (!f.alive) continue;
      const size = f.def.size ?? 1;
      const top = (f.def.fly ? f.def.fly * 0.72 : 0) + (f.type === 'dragon' ? 2.5 : f.type === 'hut' ? 2.2 : 0.55 + size * 0.75);
      const [px, py] = this.toScreen(f.x, f.z, top);
      if (f.hp < f.maxHp - 1) bar(px, py, (0.5 + size * 0.25) * s, f.hp / f.maxHp, '#e0503a');
      const m = w.marks.indexOf(f.id);
      if (m >= 0) this._mark(px, py - 4, m + 1);
    }
  }

  _badge(img, px, py) {
    if (!img.complete || !img.naturalWidth) return;
    const z = clamp(0.55 * this.scale, 18, 34);
    this.g.drawImage(img, px - z / 2, py - z, z, z);
  }

  /** A red seal with the mark's number, pointing down at its foe. */
  _mark(px, py, n) {
    const { g } = this;
    const r = clamp(0.36 * this.scale, 12, 19), y = py - r * 1.7 - 2 * abs(sin(this.t * 4));
    g.lineJoin = 'round';
    g.strokeStyle = '#33200f';
    g.lineWidth = 2.6;
    g.fillStyle = '#f7cf6a';
    g.beginPath();
    g.moveTo(px, y + r * 1.75);
    g.lineTo(px - r * 0.62, y + r * 0.7);
    g.lineTo(px + r * 0.62, y + r * 0.7);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = '#c93a26';
    g.beginPath();
    g.arc(px, y, r, 0, PI * 2);
    g.fill();
    g.stroke();
    g.strokeStyle = '#f7cf6a';
    g.lineWidth = 1.7;
    g.beginPath();
    g.arc(px, y, r * 0.78, 0, PI * 2);
    g.stroke();
    g.fillStyle = '#fff3d0';
    g.font = `800 ${r * 1.15}px Alegreya, Georgia, serif`;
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

  // ---------------------------------------------------------------- effects

  /** Listen to a world for things worth a flourish. */
  attach(world) {
    this.fx = [];
    const burst = (x, z, y, c, n, v = 1.6, life = 0.45) => {
      for (let i = 0; i < n; i++) this.fx.push({ kind: 'spark', x, z, y, c, t: 0, life: life * (0.6 + Math.random() * 0.6), vx: (Math.random() - 0.5) * v * 2, vy: Math.random() * v * 1.4 });
    };
    const ev = world.events;
    ev.on('hit', ({ kind, x, z, y }) => burst(x, z, y, { bolt: '#d7a8ff', curse: '#9dff8a', fire: '#ffb040', blade: '#fff0c0', club: '#ffd9a0' }[kind] ?? '#fff0c0', kind === 'fire' ? 12 : 4));
    ev.on('slain', ({ foe }) => burst(foe.x, foe.z, 0.5, '#efe3cf', 9, 1.1, 0.7));
    ev.on('earned', ({ gold, x, z }) => this.fx.push({ kind: 'text', x, z, y: 1.4, text: `+${gold}`, c: '#ffe08a', t: 0, life: 1.4 }));
    ev.on('levelled', ({ hero }) => hero.at !== 'ship' && this.fx.push({ kind: 'text', x: hero.x, z: hero.z, y: 1.7, text: `Level ${hero.level}!`, c: '#d8ffb8', t: 0, life: 1.8 }));
    ev.on('mended', ({ who }) => this.fx.push({ kind: 'text', x: who.x, z: who.z, y: 1.1, text: '+', c: '#8dff7a', t: 0, life: 0.8 }));
    ev.on('built', ({ building: b }) => burst(b.x, b.z, 0.3, '#e9d9b0', 22, 2, 0.8));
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
        g.font = `800 ${clamp(0.5 * u, 14, 24)}px Alegreya, Georgia, serif`;
        g.textAlign = 'center';
        g.textBaseline = 'alphabetic';
        g.lineWidth = 4;
        g.lineJoin = 'round';
        g.strokeStyle = '#33200f';
        g.strokeText(f.text, px, py);
        g.fillStyle = f.c;
        g.fillText(f.text, px, py);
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

  /** What a tap at (px, py) means: a foe, hero, building, plot, isle or the ship; the nearest, foes first. */
  pick(w, px, py) {
    const near = (list, y, r) => {
      let best = null, d = r;
      for (const u of list) {
        const [ux, uy] = this.toScreen(u.x, u.z, typeof y === 'function' ? y(u) : y);
        const q = hypot(ux - px, uy - py);
        if (q < d) (d = q), (best = u);
      }
      return best;
    };
    const foe = near(w.foes.filter((f) => f.alive), (f) => (f.def.fly ? f.def.fly * 0.72 : 0) + 0.45 * (f.def.size ?? 1), max(24, 0.7 * this.scale));
    if (foe) return { kind: 'foe', foe };
    const hero = near(w.heroes.filter((h) => h.alive && h.at !== 'ship'), 0.5, max(20, 0.5 * this.scale));
    if (hero) return { kind: 'hero', hero };
    const building = near(w.buildings, (b) => (b.type === 'hall' ? 1.6 : 0.9), max(34, 1.35 * this.scale));
    if (building) return { kind: 'building', building };
    if (hypot(this.shipAt?.[0] - px, this.shipAt?.[1] - 1.2 * this.scale - py) < 2.3 * this.scale) return { kind: 'ship' };
    const isle = near(w.isles, 0, 5 * this.scale);
    return isle ? { kind: 'isle', isle } : null;
  }

  pickPlot(w, px, py) {
    let best = -1, d = max(40, 1.5 * this.scale);
    SKY.home.plots.forEach(([x, z], i) => {
      if (!w.plotOpen(i)) return;
      const [ux, uy] = this.toScreen(x, z, 0.35);
      const q = hypot(ux - px, uy - py);
      if (q < d) (d = q), (best = i);
    });
    return best;
  }
}

export { GUILD };
