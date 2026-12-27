/**
 * The mini games themselves (who hosts them and what they're worth is in src/sim/sky/games.js). Each takes a `stage` (below) and calls
 * `stage.end(score, extra)` once it's over: a score from 0 to 1, and a line about how it went. None takes more than a minute.
 */
import { paint } from './art.js';

const { sin, cos, PI, min, max, abs, hypot, floor, random } = Math;
const TAU = PI * 2, INK = '#33200f';
const clamp = (v, a, b) => min(b, max(a, v));
const pick = (list) => list[floor(random() * list.length)];

/** A canvas that fills its box, a finger on it, and a clock. */
const picture = (id) => Object.assign(new Image(), { src: paint(id) });
export class Stage {
  constructor(box, { art, sound, host, end }) {
    this.box = box;
    this.art = art;
    this.sound = sound;
    this.host = host;
    this.pics = Object.fromEntries(['sky-night', 'cloud-1', 'cloud-1-night', 'wood', 'leather'].map((id) => [id, picture(id)]));
    art.want('book');
    this.canvas = document.createElement('canvas');
    box.replaceChildren(this.canvas);
    this.g = this.canvas.getContext('2d');
    this.at = { x: 0, y: 0, down: false };
    this.t = 0;
    this.finish = end;
    this.on = {};
    const move = (e) => { const r = this.canvas.getBoundingClientRect(); this.at.x = e.clientX - r.left; this.at.y = e.clientY - r.top; };
    this.canvas.addEventListener('pointerdown', (e) => (this.canvas.setPointerCapture(e.pointerId), move(e), (this.at.down = true), this.on.tap?.(this.at.x, this.at.y)));
    this.canvas.addEventListener('pointermove', move);
    for (const n of ['pointerup', 'pointercancel']) this.canvas.addEventListener(n, () => ((this.at.down = false), this.on.lift?.()));
    this.size();
    this.at.x = this.w / 2;
    this.last = performance.now();
    this.tick = this.tick.bind(this);
    this.raf = requestAnimationFrame(this.tick);
  }

  size() {
    const r = this.box.getBoundingClientRect(), d = min(2, window.devicePixelRatio || 1);
    if (this.w === r.width && this.h === r.height) return;
    this.w = r.width;
    this.h = r.height;
    this.canvas.width = r.width * d;
    this.canvas.height = r.height * d;
    this.canvas.style.width = `${r.width}px`;
    this.canvas.style.height = `${r.height}px`;
    this.d = d;
  }

  tick(now) {
    if (this.over) return;
    this.raf = requestAnimationFrame(this.tick);
    const dt = min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.step(dt);
  }

  /** One turn of the clock (the tests call this themselves). */
  step(dt) {
    this.size();
    this.t += dt;
    this.g.setTransform(this.d, 0, 0, this.d, 0, 0);
    this.frame?.(this.g, dt);
  }

  end(score, extra = {}) {
    if (this.over) return;
    this.over = true;
    cancelAnimationFrame(this.raf);
    this.finish(clamp(score, 0, 1), extra);
  }

  stop() {
    this.over = true;
    cancelAnimationFrame(this.raf);
  }

  // ---- things to draw with
  /** The painted evening sky, in the light of `a` (above) and `b` (below). */
  sky(a, b, stars = true, tint = 0.5) {
    const { g, w, h } = this, s = g.createLinearGradient(0, 0, 0, h), img = this.pics['sky-night'];
    if (img.naturalWidth) { const k = max(w / img.naturalWidth, h / img.naturalHeight) * 1.06, x = (w - img.naturalWidth * k) * (0.5 + 0.4 * sin(this.t * 0.03)); g.drawImage(img, x, (h - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k); }
    s.addColorStop(0, a);
    s.addColorStop(1, b);
    g.globalAlpha = img.naturalWidth ? tint : 1;
    g.fillStyle = s;
    g.fillRect(0, 0, w, h);
    if (stars) {
      g.fillStyle = '#fff3d6';
      for (let i = 0; i < 40; i++) { g.globalAlpha = 0.35 + 0.35 * sin(this.t * (1 + (i % 5) * 0.3) + i); g.fillRect((((i * 7919) % 997) / 997) * w, (((i * 6151) % 991) / 991) * h * 0.7, 2, 2); }
    }
    g.globalAlpha = 1;
  }

  /** Inside the tavern, by firelight: the room with its floor at `y`, dim enough to see a game in front of. */
  room(y, dim = 0.35) {
    const { g, w, h } = this;
    g.fillStyle = '#2c1a10';
    g.fillRect(0, 0, w, h);
    this.art.want('bar');
    if (this.art.has('bar-room')) {
      const [page, sx, sy, sw, sh] = this.art.sprites['bar-room'], k = max((y * 1.12) / sh, (w * 1.15) / sw);
      g.drawImage(this.art.day[page], sx, sy, sw, sh, w / 2 - sw * k * 0.47, y - sh * k * 0.93, sw * k, sh * k);
    }
    g.fillStyle = `rgba(35,16,20,${dim + 0.03 * sin(this.t * 7) * sin(this.t * 3.1)})`;
    g.fillRect(0, 0, w, h);
  }

  /** A table top right across, `y` down and `deep` from back to front. */
  table(y, deep) {
    const { g, w } = this, img = this.pics.wood;
    if (img.naturalWidth) for (let x = 0; x < w; x += 512) g.drawImage(img, 0, 0, 512, 256, x, y, 512, deep);
    else (g.fillStyle = '#8c5a30'), g.fillRect(0, y, w, deep);
    const s = g.createLinearGradient(0, y, 0, y + deep);
    s.addColorStop(0, 'rgba(255,220,160,.42)');
    s.addColorStop(0.08, 'rgba(255,220,160,.1)');
    s.addColorStop(0.8, 'rgba(40,18,8,.1)');
    s.addColorStop(1, 'rgba(30,12,5,.65)');
    g.fillStyle = s;
    g.fillRect(0, y, w, deep);
  }

  /** A painted cloud, `s` big: `night` for a dark one. */
  cloud(x, y, s, alpha = 1, night = false) {
    const { g } = this, img = this.pics[night ? 'cloud-1-night' : 'cloud-1'];
    if (!img.naturalWidth) return;
    const w = s * 3.4, h = (w * img.naturalHeight) / img.naturalWidth;
    g.globalAlpha = alpha;
    g.drawImage(img, x - w / 2, y - h * 0.55, w, h);
    g.globalAlpha = 1;
  }

  /** A shape, rounded like clay: light along the top left of it, and shadow along the bottom right. */
  shape(path, fill, line = 2.5) {
    const { g, d } = this;
    g.beginPath();
    path(g);
    g.fillStyle = fill;
    g.fill();
    if (!line) return;
    g.save();
    g.clip();
    g.lineJoin = 'round';
    g.lineWidth = 2;
    g.strokeStyle = fill;
    for (const [c, k] of [['rgba(40,16,8,.75)', -1], ['rgba(255,248,225,.8)', 1]]) {
      Object.assign(g, { shadowColor: c, shadowBlur: line * 3.2 * d, shadowOffsetX: k * line * 1.1 * d, shadowOffsetY: k * line * 1.5 * d });
      g.beginPath();
      path(g);
      g.stroke();
    }
    g.restore();
    g.beginPath();
    path(g);
    g.lineJoin = 'round';
    g.lineWidth = 1.1;
    g.strokeStyle = 'rgba(38,18,8,.6)';
    g.stroke();
  }

  text(t, x, y, size, c = '#fff2d6', align = 'center', edge = true) {
    const { g } = this;
    g.font = `700 ${size}px "Fira Sans", sans-serif`;
    g.textAlign = align;
    g.textBaseline = 'middle';
    if (edge) (g.lineWidth = size / 5), (g.lineJoin = 'round'), (g.strokeStyle = INK), g.strokeText(t, x, y);
    g.fillStyle = c;
    g.fillText(t, x, y);
  }

  bar(x, y, w, h, part, c) {
    const { g } = this;
    this.shape((q) => q.roundRect(x, y, w, h, h / 2), '#4a3220');
    if (part > 0.01) { g.fillStyle = c; g.beginPath(); g.roundRect(x + 2, y + 2, max(h - 4, (w - 4) * clamp(part, 0, 1)), h - 4, h / 2 - 2); g.fill(); }
  }

  /** The host, or anything else that's been baked, with its foot at (x, y). */
  sprite(id, x, y, high, { flip = false, rot = 0 } = {}) {
    if (!this.art.has(id)) return;
    const [page, sx, sy, sw, sh, ax, ay] = this.art.sprites[id], k = high / sh, { g } = this;
    g.save();
    g.translate(x, y);
    if (flip) g.scale(-1, 1);
    g.rotate(rot);
    g.drawImage(this.art.day[page], sx, sy, sw, sh, -ax * k, -ay * k, sw * k, sh * k);
    g.restore();
  }
}

/** Hold to reel, let go before the line snaps. Three bites. */
function fishing(s) {
  let fish = null, caught = 0, bites = 0, wait = 1, line = 0, say = 'Hold to reel in', big = 0;
  const KINDS = [['A cloud-trout', '#6fd0ea', 1], ['A moonfish', '#f7d98a', 1.35], ['Something with LEGS', '#c58bff', 1.7, 'play-turtle']];
  s.frame = (g, dt) => {
    const { w, h } = s, top = h * 0.4, tip = [w * 0.42, h * 0.2];
    s.sky('#242050', '#8a5a78', true, 0.25);
    if (!fish && bites < 3 && (wait -= dt) <= 0) (fish = { kind: KINDS[bites], far: 0.62, pull: 0, x: w * 0.62, tug: 1 }), bites++, (line = 0.2), (say = 'A bite!'), s.sound.hear('bell');
    if (fish) {
      const f = fish, hold = s.at.down;
      f.tug -= dt;
      if (f.tug <= 0) (f.pull = f.pull ? 0 : 1), (f.tug = f.pull ? 0.7 + random() * 0.7 : 0.8 + random() * 1.1);
      line = clamp(line + dt * (hold ? (f.pull ? 0.95 * f.kind[2] : 0.28) : -0.75), 0, 1.02);
      f.far += dt * (hold ? (f.pull ? -0.05 : -0.2) : 0.07 + 0.08 * f.pull);
      f.x += (w * (0.62 + 0.2 * sin(s.t * (1 + f.pull * 2))) - f.x) * min(1, dt * 3);
      if (line >= 1) (say = 'Snap! It got away'), s.sound.hear('no'), (fish = null), (wait = 1.4);
      else if (f.far > 1.05) (say = 'Off it went'), (fish = null), (wait = 1.4);
      else if (f.far <= 0) (caught += 1), (big += f.kind[2]), (say = `${f.kind[0]}!`), s.sound.hear('splash'), s.sound.hear('coin'), (fish = null), (wait = 1.4);
    } else if (bites >= 3 && (wait -= dt) <= -0.3) return s.end(caught / 3, { line: ['Not a nibble. It’s mostly about the sitting.', 'One for the pot. A fine evening.', 'Two! He’s already sharpening the knife.', 'All three! He’s going to tell everyone it was five.'][caught] });
    // the bank of cloud, the jetty and whoever's on it
    const fy = top + (h * 0.42) * (fish?.far ?? 0.6);
    if (fish) {
      g.strokeStyle = line > 0.75 ? '#ff6a4a' : '#fff6dc';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(...tip);
      g.quadraticCurveTo((tip[0] + fish.x) / 2 + (1 - line) * 50, (tip[1] + fy) / 2 + (1 - line) * 40, fish.x, fy);
      g.stroke();
      const z = 20 * fish.kind[2], wag = sin(s.t * (9 + fish.pull * 14)) * 0.35;
      g.save();
      g.translate(fish.x, fy);
      g.rotate(-0.9 + wag * 0.4);
      if (fish.kind[3]) s.sprite(fish.kind[3], 0, 0, z * 3.4, { rot: 0.9 }); else {
      s.shape((q) => { q.moveTo(-z * 0.9, 0); q.lineTo(-z * 1.7, -z * 0.6 + wag * 12); q.lineTo(-z * 1.7, z * 0.6 + wag * 12); q.closePath(); }, fish.kind[1]);
      s.shape((q) => q.ellipse(0, 0, z * 1.15, z * 0.62, 0, 0, TAU), fish.kind[1]);
      g.fillStyle = INK;
      g.beginPath();
      g.arc(z * 0.62, -z * 0.12, z * 0.12, 0, TAU);
      g.fill();
      }
      g.restore();
    }
    for (let i = 0; i < 7; i++) s.cloud(((i * 0.19 * w + s.t * 9) % (w * 1.6)) - w * 0.3, top + 20 + (i % 3) * 16, 62, 0.8, true);
    for (let i = 0; i < 5; i++) s.cloud(((i * 0.31 * w + s.t * 14) % (w * 1.7)) - w * 0.35, h * 0.93 + (i % 2) * 18, 110, 1, true);
    s.shape((q) => q.rect(-10, h * 0.33, w * 0.36, 13), '#a9723f');
    s.shape((q) => q.rect(w * 0.25, h * 0.33, 12, h * 0.12), '#7d4e29');
    s.sprite(`big-${s.host}`, w * 0.15, h * 0.335, h * 0.22);
    g.strokeStyle = '#7d4e29';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(w * 0.22, h * 0.27);
    g.lineTo(...tip);
    g.stroke();
    s.bar(24, 20, w - 48, 18, line, line > 0.75 ? '#ff5a3c' : line > 0.5 ? '#f0b52f' : '#7fd05a');
    s.text(say, w / 2, 60, 22);
    for (let i = 0; i < 3; i++) s.shape((q) => q.arc(w / 2 + (i - 1) * 26, 88, 8, 0, TAU), i < caught ? '#7fd05a' : i < bites - (fish ? 1 : 0) ? '#c04a39' : '#6b5140');
  };
}

/** Follow the coin, then stop, or double it. */
function cups(s) {
  let round = 0, stake = 0, coin = 1, spots = [0, 1, 2], moves = [], go = 0, state = 'show', wait = 1.2, chosen = -1, say = 'Watch the coin…', buttons = [];
  const start = () => { round++; state = 'show'; wait = 1.1; coin = floor(random() * 3); spots = [0, 1, 2]; chosen = -1; say = 'Watch the coin…'; };
  start();
  const X = (i) => s.w * (0.2 + 0.3 * i), Y = () => s.h * 0.56;
  s.on.tap = (x, y) => {
    if (state === 'pick') {
      const c = [0, 1, 2].find((q) => abs(x - X(spots[q])) < s.w * 0.14 && abs(y - Y()) < 90);
      if (c === undefined) return;
      chosen = c;
      state = 'reveal';
      wait = 1.1;
      s.sound.hear('thud');
    } else if (state === 'ask') {
      const b = buttons.find((q) => x > q.x && x < q.x + q.w && y > q.y && y < q.y + q.h);
      if (b) s.sound.hear('tap'), b.go();
    }
  };
  s.frame = (g, dt) => {
    const { w, h } = s;
    s.room(h * 0.62, 0.4);
    s.sprite(`big-${s.host}`, w * 0.5, h * 0.6, h * 0.36);
    s.table(h * 0.53, h * 0.5);
    if (state === 'show' && (wait -= dt) <= 0) { state = 'mix'; say = 'Round and round…'; moves = Array.from({ length: 3 + round * 2 }, () => { const a = floor(random() * 3); return [a, (a + 1 + floor(random() * 2)) % 3]; }); go = 0; }
    const speed = 1.5 + round * 0.65;
    if (state === 'mix') {
      go += dt * speed;
      if (go >= 1) {
        go = 0;
        const [a, b] = moves.shift(), i = spots.indexOf(a), j = spots.indexOf(b);
        [spots[i], spots[j]] = [spots[j], spots[i]];
        s.sound.hear('tap');
        if (!moves.length) (state = 'pick'), (say = 'Which one?');
      }
    }
    if (state === 'reveal' && (wait -= dt) <= 0) {
      if (chosen === coin) (stake = stake ? stake * 2 : 10), (state = 'ask'), (say = round >= 5 ? 'He’s run out of coins!' : `You’re ${stake} up`), s.sound.hear('coin');
      else return s.end(0.05, { stake: 0, line: stake ? 'It was in his sleeve. “That’s the lesson,” he says. “It’s ALWAYS in the sleeve.”' : 'Not that one. He buys you a drink with your own money.' });
      if (round >= 5) return s.end(1, { stake, line: 'Five in a row. He’s checking his own sleeves.' });
    }
    for (const c of [0, 1, 2]) {
      let x = X(spots[c]), y = Y();
      if (state === 'mix') { const [a, b] = moves[0], e = go * go * (3 - 2 * go); if (spots[c] === a) (x = X(a) + (X(b) - X(a)) * e), (y -= sin(go * PI) * 24); if (spots[c] === b) (x = X(b) + (X(a) - X(b)) * e), (y += sin(go * PI) * 24); }
      const up = (state === 'show' && c === coin) || (state === 'reveal' && (c === chosen || wait < 0.5)) || state === 'ask' ? min(1, state === 'show' ? min(1, (1.1 - wait) * 3) * min(1, wait * 4) : 1) : 0;
      
      y -= up * 62;
      g.fillStyle = `rgba(30,12,5,${0.45 - 0.25 * up})`;
      g.beginPath();
      g.ellipse(x + 4, Y() + 42, 40, 11, 0, 0, TAU);
      g.fill();
      if (c === coin && up > 0.05) s.shape((q) => q.ellipse(x, Y() + 34, 18, 10, 0, 0, TAU), '#f0bf4a');
      s.sprite('play-cup', x, y - 2, 108);
    }
    s.text(say, w / 2, 40, 24);
    buttons = [];
    if (state === 'ask') {
      const by = h * 0.8, bw = w * 0.42;
      const add = (x, t, c, go2) => { buttons.push({ x, y: by, w: bw, h: 58, go: go2 }); s.shape((q) => q.roundRect(x, by, bw, 58, 12), c); s.text(t, x + bw / 2, by + 30, 19, '#fff2d6'); };
      add(w * 0.05, `Stop with ${stake}`, '#5b7f3a', () => s.end(min(1, 0.25 * round), { stake, line: 'Quit while you’re ahead. He respects that. He hates it, but he respects it.' }));
      add(w * 0.53, `Double: ${stake * 2}`, '#a8442f', start);
    }
  };
}

/** Eight arrows. Tap as the ring crosses the bull. */
function targets(s) {
  let shot = 0, points = 0, stuck = null, wait = 0, say = 'Tap as the ring crosses the middle';
  s.on.tap = () => {
    if (wait > 0 || shot >= 8) return;
    const [x, y] = aim(), d = hypot(x, y), p = d < 0.12 ? 10 : d < 0.3 ? 7 : d < 0.55 ? 4 : d < 1 ? 2 : 0;
    shot++;
    points += p;
    stuck = [x, y];
    wait = 0.85;
    say = p === 10 ? 'BULL!' : p === 7 ? 'So close' : p ? `${p}. It’ll do` : 'You’ve shot the washing';
    s.sound.hear('arrow');
    s.sound.hear(p === 10 ? 'coin' : 'thud');
  };
  const aim = () => { const v = 1.25 + shot * 0.2, a = s.t * v; return [1.15 * sin(a * 1.9), 0.85 * sin(a * 1.27 + 1)]; };
  s.frame = (g, dt) => {
    const { w, h } = s, r = min(w * 0.33, h * 0.24), swing = shot > 3 ? sin(s.t * (0.7 + shot * 0.1)) * w * 0.12 : 0, cx = w / 2 + swing, cy = h * 0.44;
    s.sky('#24305a', '#8a6a78', true, 0.3);
    s.shape((q) => q.ellipse(w / 2, h * 1.02, w * 0.9, h * 0.26, 0, 0, TAU), '#55703a', 7);
    g.lineCap = 'round';
    for (const [c, wide] of [['#5e4022', 7], ['#cfa873', 4]]) for (const q of [-1, 1]) { g.strokeStyle = c; g.lineWidth = wide; g.beginPath(); g.moveTo(w / 2 + q * r * 0.5, -10); g.lineTo(cx + q * r * 0.6, cy - r * 0.8); g.stroke(); }
    // Straw, bound with rope, and painted rings.
    s.shape((q) => q.arc(cx, cy, r * 1.13, 0, TAU), '#c79a5c', 6);
    g.strokeStyle = 'rgba(92,58,24,.55)';
    g.lineWidth = 2;
    for (let i = 0; i < 44; i++) { const a = (i / 44) * TAU; g.beginPath(); g.moveTo(cx + cos(a) * r * 1.02, cy + sin(a) * r * 1.02); g.lineTo(cx + cos(a + 0.13) * r * 1.12, cy + sin(a + 0.13) * r * 1.12); g.stroke(); }
    for (const [k, c] of [[1, '#efe3c6'], [0.78, '#3f78a4'], [0.55, '#efe3c6'], [0.3, '#c04a39'], [0.12, '#f0bf4a']]) s.shape((q) => q.arc(cx, cy, r * k, 0, TAU), c, 3);
    if (stuck && wait > 0) { const [x, y] = [cx + stuck[0] * r, cy + stuck[1] * r]; g.strokeStyle = '#6f4726'; g.lineWidth = 6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 34, y + 26); g.stroke(); s.shape((q) => { q.moveTo(x + 30, y + 14); q.lineTo(x + 48, y + 28); q.lineTo(x + 28, y + 34); q.closePath(); }, '#f0657a'); }
    s.sprite(`big-${s.host}`, w * 0.17, h * 0.96, h * 0.25);
    if ((wait -= dt) <= 0 && shot >= 8) return s.end(points / 62, { line: points > 62 ? `${points}. She had 62. She wants to go again. Now.` : points > 40 ? `${points}. “Not bad,” says Gwen, which is the most she’s ever said.` : `${points}. “It’s all in the breathing,” she says, kindly, for her.` });
    if (wait <= 0) { const [x, y] = aim(), X = cx + x * r, Y = cy + y * r; g.lineWidth = 7; g.strokeStyle = INK; g.beginPath(); g.arc(X, Y, 19, 0, TAU); g.stroke(); g.lineWidth = 3.5; g.strokeStyle = '#fff6dc'; g.stroke(); g.beginPath(); g.moveTo(X - 28, Y); g.lineTo(X - 11, Y); g.moveTo(X + 11, Y); g.lineTo(X + 28, Y); g.moveTo(X, Y - 28); g.lineTo(X, Y - 11); g.moveTo(X, Y + 11); g.lineTo(X, Y + 28); g.stroke(); }
    s.text(say, w / 2, 38, 21);
    s.text(`${points}`, w - 40, h * 0.86, 36, '#ffd97a');
    for (let i = 0; i < 8 - shot; i++) { g.fillStyle = '#fff2d6'; g.fillRect(w - 30 - i * 11, h * 0.92, 4, 22); }
  };
}

/** What falls: painted things, each this many times the size of the rest. */
const THINGS = { cheese: 1, bread: 1.1, apples: 1, honey: 0.9, boots: 1.05, helmet: 1.05 };
/** Catch what goes in a stew. Not the boots. */
function pot(s) {
  const falling = [], pops = [];
  let left = 28, next = 0.4, good = 0, bad = 0, x = s.w / 2;
  s.frame = (g, dt) => {
    const { w, h } = s;
    s.room(h * 0.97, 0.42);
    left -= dt;
    x += (clamp(s.at.x, 50, w - 50) - x) * min(1, dt * 14);
    if ((next -= dt) <= 0 && left > 1) { next = max(0.3, 0.75 - (28 - left) * 0.018); const nasty = random() < 0.3; falling.push({ kind: nasty ? pick(['boots', 'helmet']) : pick(['cheese', 'bread', 'apples', 'honey']), nasty, x: 40 + random() * (w - 80), y: -30, v: h * (0.3 + random() * 0.18 + (28 - left) * 0.006), r: random() * 6, vr: random() * 4 - 2 }); }
    s.sprite(`big-${s.host}`, w * 0.14, h * 0.34, h * 0.22);
    for (const f of falling) {
      f.y += f.v * dt;
      f.r += f.vr * dt;
      g.save();
      g.translate(f.x, f.y);
      g.rotate(f.r);
      s.sprite(`play-${f.kind}`, 0, 0, 52 * THINGS[f.kind]);
      g.restore();
      if (f.y > h * 0.8 && f.y < h * 0.87 && abs(f.x - x) < 52) { f.gone = true; f.nasty ? bad++ : good++; pops.push({ t: 0, x, text: f.nasty ? 'Eugh!' : pick(['Yum', 'Plop', 'In it goes', 'Lovely']), c: f.nasty ? '#ff8a6a' : '#d8ffb8' }); s.sound.hear(f.nasty ? 'no' : 'splash'); }
      if (f.y > h + 40) f.gone = true;
    }
    for (let i = falling.length; i--; ) if (falling[i].gone) falling.splice(i, 1);
    const py = h * 0.87;
    s.sprite('play-pot', x, py - 2, 178);
    for (const p of pops) (p.t += dt), (g.globalAlpha = clamp(1 - p.t, 0, 1)), s.text(p.text, p.x, py - 60 - p.t * 40, 19, p.c);
    g.globalAlpha = 1;
    s.bar(24, 18, w - 48, 16, left / 28, '#f0b52f');
    s.text(`${good} in the pot`, w / 2, 56, 23);
    if (left <= 0) s.end((good - bad * 1.4) / 17, { line: bad > good ? 'It’s mostly boots. He says it wants salt.' : good > 15 ? 'It smells like Sundays. Everyone’s hanging about by the door.' : 'A respectable stew. There’s one sock in it, for body.' });
  };
}

/** Watch, then do the same. One more each time. */
function bubbles(s) {
  const C = ['#ff7a5a', '#ffd45e', '#7fd05a', '#6fd0ea', '#c58bff'], N = [62, 66, 69, 73, 76];
  let list = [], show = 0, at = 0, lit = -1, litT = 0, state = 'show', wait = 1, say = 'Watch…', best = 0;
  const more = () => { list.push(floor(random() * 5)); if (list.length < 3) return more(); show = 0; state = 'show'; wait = 0.8; say = 'Watch…'; };
  more();
  const spot = (i) => { const a = -PI / 2 + (i / 5) * TAU, r = min(s.w, s.h * 0.62) * 0.3; return [s.w / 2 + cos(a) * r, s.h * 0.48 + sin(a) * r]; };
  s.on.tap = (x, y) => {
    if (state !== 'do') return;
    const i = [0, 1, 2, 3, 4].find((q) => { const [a, b] = spot(q); return hypot(a - x, b - y) < 50; });
    if (i === undefined) return;
    lit = i;
    litT = 0.3;
    s.sound.note(N[i]);
    if (i !== list[at]) return void ((state = 'over'), (wait = 1), (say = 'FWOOMP'), s.sound.hear('boom'));
    if (++at === list.length) (best = list.length), (state = 'well'), (wait = 0.7), (say = pick(['Precisely!', 'I think so!', 'Did it do that before?']));
  };
  s.frame = (g, dt) => {
    const { w, h } = s;
    s.sky('#2a2148', '#4f6a4a');
    litT -= dt;
    wait -= dt;
    if (state === 'show' && wait <= 0) {
      if (show < list.length) (lit = list[show++]), (litT = max(0.24, 0.5 - list.length * 0.025)), (wait = litT + 0.14), s.sound.note(N[lit]);
      else (state = 'do'), (at = 0), (say = 'Now you');
    }
    if (state === 'well' && wait <= 0) { if (list.length >= 8) return s.end(1, { line: 'Eight! He’s written it down, and lost the paper.' }); more(); }
    if (state === 'over' && wait <= 0) return s.end((best - 2) / 6, { line: best > 5 ? 'It exploded beautifully.' : best > 3 ? 'It exploded a bit. He says that’s how you know it’s ready.' : 'It exploded early. So did his hat.' });
    s.sprite('play-pot', w / 2, h * 0.86, 330);
    g.fillStyle = `rgba(120,255,110,${0.4 + 0.12 * sin(s.t * 3)})`;
    g.beginPath();
    g.ellipse(w / 2 - 2, h * 0.86 - 70, 82, 15, 0, 0, TAU);
    g.fill();
    s.sprite(`big-${s.host}`, w * 0.14, h * 0.99, h * 0.23);
    for (let i = 0; i < 5; i++) {
      const [x, y0] = spot(i), y = y0 + 5 * sin(s.t * 2 + i), on = lit === i && litT > 0;
      g.globalAlpha = on ? 1 : 0.55;
      s.shape((q) => q.arc(x, y, on ? 50 : 42, 0, TAU), C[i], on ? 4 : 3);
      g.fillStyle = 'rgba(255,255,255,.7)';
      g.beginPath();
      g.arc(x - 13, y - 14, 8, 0, TAU);
      g.fill();
      g.globalAlpha = 1;
    }
    s.text(say, w / 2, 42, 26);
    s.text(`${list.length} colours`, w / 2, 74, 17, '#e8dcc0');
  };
}

/** Tap when the marker's in the gold. He's very strong, and very encouraging. */
function wrestle(s) {
  let arm = 0.5, left = 32, flash = 0, say = 'Wait for the gold…', mid = 0.5, nice = 0;
  const wide = () => 0.13 - 0.03 * (1 - left / 32), mark = () => 0.5 + 0.48 * sin(s.t * (2.4 + (32 - left) * 0.05));
  s.on.tap = () => {
    const d = abs(mark() - mid);
    if (d < wide()) (arm += 0.13), nice++, (flash = 0.3), (say = pick(['HA! YES!', 'STRONG!', 'Again! AGAIN!', 'My MOTHER would like you!'])), (mid = 0.2 + random() * 0.6), s.sound.hear('coin');
    else (arm -= 0.06), (flash = -0.3), (say = pick(['Too soon, friend', 'Breathe!', 'Do not MASH'])), s.sound.hear('thud');
  };
  s.frame = (g, dt) => {
    const { w, h } = s;
    s.room(h * 0.66, 0.38);
    left -= dt;
    arm -= dt * 0.03;
    flash -= Math.sign(flash) * min(abs(flash), dt);
    if (arm >= 1) return s.end(1, { line: 'You WON! He’s lifted you up. He’s crying. He’s introduced you to everybody as his cousin.' });
    if (arm <= 0 || left <= 0) return s.end(clamp(arm, 0, 0.85), { line: arm > 0.6 ? 'A draw! He says that a draw’s what he got with the winter.' : 'He won, and then he hugged you. The hug was worse.' });
    s.sprite('big-bjorn', w * 0.72, h * 0.62, h * 0.42, { flip: true, rot: 0.05 * sin(s.t * 9) });
    s.table(h * 0.6, h * 0.42);
    s.sprite('play-mug', w * 0.12, h * 0.63, h * 0.11);
    // two arms over the table
    const a = (0.5 - arm) * 2.1, [bx, by] = [w * 0.46, h * 0.6], [hx, hy] = [bx + sin(a) * 120, by - cos(a) * 120];
    for (const [x0, c, cuff] of [[bx - 70, '#eab88f', '#5b7f3a'], [bx + 78, '#e7b48c', '#7a4a2c']]) {
      const n = hypot(hx - x0, hy - by) || 1, ux = (hx - x0) / n, uy = (hy - by) / n, limb = (from, to, a2, b2) => (q) => { const p = (t, k) => [x0 + ux * t - uy * k, by + uy * t + ux * k]; q.moveTo(...p(from, -a2)); q.lineTo(...p(to, -b2)); q.lineTo(...p(to, b2)); q.lineTo(...p(from, a2)); q.closePath(); };
      s.shape(limb(-6, n, 23, 16), c, 4);
      s.shape(limb(-14, n * 0.36, 28, 25), cuff, 4);
    }
    s.shape((q) => q.roundRect(hx - 29, hy - 27, 58, 52, 22), flash > 0 ? '#ffe08a' : flash < 0 ? '#e0745a' : '#eebf97', 5);
    for (let k = -1; k < 2; k++) s.shape((q) => q.roundRect(hx - 8 + k * 15 - 5, hy - 29, 13, 28, 6), flash > 0 ? '#ffe08a' : flash < 0 ? '#e0745a' : '#f4cba6', 2.5);
    const X = 30, W2 = w - 60, Y = h * 0.8;
    s.shape((q) => q.roundRect(X, Y, W2, 34, 12), '#4a3220', 3);
    s.shape((q) => q.roundRect(X + (mid - wide()) * W2, Y + 3, wide() * 2 * W2, 28, 8), '#f0b52f', 1.5);
    const mx = X + mark() * W2;
    s.shape((q) => { q.moveTo(mx, Y - 3); q.lineTo(mx - 12, Y - 22); q.lineTo(mx + 12, Y - 22); q.closePath(); }, '#fff2d6');
    g.fillStyle = '#fff2d6';
    g.fillRect(mx - 2, Y, 4, 34);
    s.bar(24, 18, w - 48, 14, left / 32, '#f0b52f');
    s.text(say, w / 2, 58, 25);
  };
}

const VERSES = [
  ['He strode to the door with a glint in his eye,', ['and ordered a pie.', 0.4], ['and the goblins said “Why?”', 1], ['and then he strode by.', 0.1]],
  ['His armour was bright as the sun on the sea,', ['and he was home for his tea.', 0.8], ['and it smelled of brie.', 1], ['and it hurt at the knee.', 0.5]],
  ['The dragon looked up with a terrible roar,', ['and asked him to shut the door.', 1], ['and then there were four.', 0.3], ['and he fell on the floor.', 0.6]],
  ['Alone on the bridge, with his banner held high,', ['he waved to a fly.', 0.8], ['he started to cry.', 1], ['he was also quite dry.', 0.3]],
  ['The maiden cried “Save me!” The knight answered “How?”', ['She’d saved herself. “Wow.”', 1], ['and “Are you a cow?”', 0.7], ['and “When? Is it now?”', 0.4]],
  ['Three hundred brave men had set out on the trail,', ['and one was a snail.', 1], ['and it started to hail.', 0.4], ['and they all came by mail.', 0.7]],
  ['He raised up his sword, and he let out a cry,', ['for he’d poked his own eye.', 1], ['and nobody knew why.', 0.6], ['and the sword was in rye.', 0.2]],
  ['And so they all cheered, and they called out his name,', ['which was sadly the same.', 0.5], ['and he said “I’m so glad that you came.”', 1], ['and it wasn’t to blame.', 0.1]],
];
/** Finish his rhyme. There are three bad choices, and one of them's the best. */
function rhyme(s) {
  const list = [...VERSES].sort(() => random() - 0.5).slice(0, 4).map(([l, ...o]) => [l, o.sort(() => random() - 0.5)]);
  let i = 0, total = 0, wait = 0, boxes = [], said = null;
  const wrap = (t, wide, size) => { const { g } = s; g.font = `700 ${size}px "Fira Sans", sans-serif`; const out = ['']; for (const word of t.split(' ')) { const n = out.at(-1) ? `${out.at(-1)} ${word}` : word; if (g.measureText(n).width > wide) out.push(word); else out[out.length - 1] = n; } return out; };
  s.on.tap = (x, y) => {
    if (wait > 0) return;
    const b = boxes.find((q) => x > q.x && x < q.x + q.w && y > q.y && y < q.y + q.h);
    if (!b) return;
    total += b.v;
    said = b.v > 0.9 ? pick(['Genius!', 'I’m framing it.', 'I was about to say that.']) : b.v > 0.45 ? pick(['Hm. Bold.', 'It scans. Nearly.']) : pick(['Are you quite well?', 'We’ll… come back to that one.']);
    wait = 1.3;
    s.sound.hear(b.v > 0.9 ? 'coin' : 'page');
  };
  s.frame = (g, dt) => {
    const { w, h } = s;
    s.sky('#2b2c5a', '#8a5a78');
    if (wait > 0 && (wait -= dt) <= 0) { said = null; if (++i >= list.length) return s.end(total / list.length, { line: total / list.length > 0.8 ? 'He read it at supper. He had to stop twice, because of his feelings.' : 'It’s now verse forty-one. Nobody can prove that it isn’t a verse.' }); }
    s.sprite('big-caspian', w * 0.5, h * 0.47, h * 0.33, { rot: said ? 0.05 * sin(s.t * 12) : 0 });
    s.shape((q) => q.roundRect(16, h * 0.49, w - 32, h * 0.13, 12), '#fbf0d2', 3);
    wrap(`“${list[min(i, list.length - 1)][0]}`, w - 64, 20).forEach((l, n, a) => s.text(l, w / 2, h * 0.555 + (n - (a.length - 1) / 2) * 24, 20, INK, 'center', false));
    boxes = [];
    list[min(i, list.length - 1)][1].forEach(([t, v], n) => { const b = { x: 24, y: h * (0.65 + n * 0.105), w: w - 48, h: h * 0.09, v }; boxes.push(b); s.shape((q) => q.roundRect(b.x, b.y, b.w, b.h, 11), wait > 0 ? '#6b5a78' : '#a8442f', 3); wrap(`…${t}”`, b.w - 24, 18).forEach((l, k, a) => s.text(l, w / 2, b.y + b.h / 2 + (k - (a.length - 1) / 2) * 20, 18)); });
    s.text(said ?? `Verse forty-one, line ${i * 2 + 1}`, w / 2, 40, 23);
  };
}

/** Slide the ship between the thunderclouds, and catch a star or two. */
function storm(s) {
  const clouds = [], stars = [];
  let left = 26, next = 0.6, x = s.w / 2, hits = 0, got = 0, hurt = 0, star = 2;
  s.frame = (g, dt) => {
    const { w, h } = s, sy = h * 0.8;
    s.sky(hurt > 0 ? '#c8c4e8' : '#1f2a4a', '#4a5470', false, 0.62);
    left -= dt;
    hurt -= dt;
    const was = x;
    x += (clamp(s.at.x, 40, w - 40) - x) * min(1, dt * 6);
    if ((next -= dt) <= 0) (next = max(0.42, 0.95 - (26 - left) * 0.022)), clouds.push({ x: 30 + random() * (w - 60), y: -70, z: 38 + random() * 26, v: h * (0.32 + (26 - left) * 0.009), sway: random() * 6 });
    if ((star -= dt) <= 0) (star = 2.6), stars.push({ x: 40 + random() * (w - 80), y: -20, v: h * 0.3 });
    g.strokeStyle = 'rgba(210,225,255,.35)';
    g.lineWidth = 2;
    for (let i = 0; i < 34; i++) { const rx = ((i * 97 + s.t * 60) % (w + 60)) - 30, ry = ((i * 151 + s.t * 700) % (h + 60)) - 30; g.beginPath(); g.moveTo(rx, ry); g.lineTo(rx - 5, ry + 18); g.stroke(); }
    for (const q of stars) { q.y += q.v * dt; s.shape((p) => { for (let i = 0; i < 10; i++) { const a = -PI / 2 + (i * PI) / 5 + s.t, r = i % 2 ? 7 : 15; p[i ? 'lineTo' : 'moveTo'](q.x + cos(a) * r, q.y + sin(a) * r); } p.closePath(); }, '#ffe27a'); if (hypot(q.x - x, q.y - sy) < 44) (q.gone = true), got++, s.sound.hear('coin'); }
    for (const c of clouds) {
      c.y += c.v * dt;
      s.cloud(c.x + 16 * sin(s.t * 1.4 + c.sway), c.y, c.z * 1.25, 1, true);
      if (!c.hit && abs(c.y - sy) < c.z * 0.55 && abs(c.x + 16 * sin(s.t * 1.4 + c.sway) - x) < c.z * 0.85 + 16) (c.hit = true), hits++, (hurt = 0.35), s.sound.hear('boom');
    }
    for (const a of [clouds, stars]) for (let i = a.length; i--; ) if (a[i].gone || a[i].y > h + 90) a.splice(i, 1);
    s.sprite('ship', x, sy + 40, 128, { flip: x < was - 0.4, rot: clamp((x - was) * 0.02, -0.25, 0.25) + (hurt > 0 ? 0.1 * sin(s.t * 60) : 0) });
    s.bar(24, 18, w - 48, 16, 1 - left / 26, '#7fd05a');
    s.text(hits ? `${hits} bumps` : 'Smooth sailing', w / 2, 56, 23);
    if (left <= 0) s.end(1 - hits * 0.2 + got * 0.05, { line: hits === 0 ? 'Not a scratch. The captain’s taken his hat off to you.' : hits < 4 ? 'A bit bumpy. Everyone’s lunch stayed where it was, mostly.' : 'You found every cloud in the sky, and one or two twice.' });
  };
}

export const PLAY = { fishing, cups, targets, pot, bubbles, wrestle, rhyme, storm };
