/**
 * Everything you hear in Sky Isles is made here, note by note, with Web Audio: there are no sound files. A tune for the day, a slower one by the
 * fire, another for trouble; the fire's crackle; and small noises for things that happen. Nothing plays till the first tap (browsers insist).
 */
const KEY = 'hold-the-hall:sky-sound';
const hz = (n) => 440 * 2 ** ((n - 69) / 12);

/** Each tune: beats a minute, the chords (each a bar), and a melody as [beat, note, length]. Notes are MIDI numbers. */
const TUNES = {
  day: {
    bpm: 92, soft: 1,
    chords: [[50, 57, 62, 66], [47, 54, 59, 62], [43, 50, 55, 59], [45, 52, 57, 61], [50, 57, 62, 66], [42, 49, 54, 57], [43, 50, 55, 59], [45, 52, 57, 61]],
    tune: [[0, 74, 1], [1, 78, 0.5], [1.5, 81, 1.5], [3, 79, 1], [4, 78, 1], [5, 74, 1], [6, 71, 2], [8, 71, 1], [9, 74, 0.5], [9.5, 79, 1.5], [11, 78, 1], [12, 76, 3], [16, 74, 1], [17, 78, 0.5], [17.5, 81, 1.5], [19, 83, 1], [20, 81, 1], [21, 78, 1], [22, 73, 2], [24, 74, 1], [25, 76, 0.5], [25.5, 78, 1], [26.5, 79, 1], [28, 76, 1], [29, 73, 1], [30, 74, 2]],
  },
  evening: {
    bpm: 66, soft: 0.85,
    chords: [[43, 50, 55, 59], [40, 47, 52, 55], [36, 43, 48, 52], [38, 45, 50, 54]],
    tune: [[0, 71, 2], [2, 74, 1], [3, 79, 1], [4, 76, 3], [8, 72, 1.5], [9.5, 76, 0.5], [10, 79, 2], [12, 78, 1.5], [13.5, 76, 0.5], [14, 74, 2]],
  },
  fight: {
    bpm: 138, soft: 0.9, drum: true,
    chords: [[38, 45, 50, 53], [38, 45, 50, 53], [34, 41, 46, 50], [36, 43, 48, 52]],
    tune: [[0, 74, 0.5], [0.5, 74, 0.5], [1, 77, 0.5], [2, 81, 1], [3, 79, 0.5], [3.5, 77, 0.5], [4, 74, 0.5], [4.5, 74, 0.5], [5, 77, 0.5], [6, 76, 1], [7, 74, 1], [8, 70, 0.5], [8.5, 74, 0.5], [9, 77, 1], [10, 82, 1], [11, 81, 1], [12, 79, 1], [13, 76, 1], [14, 72, 2]],
  },
};

export class Sound {
  constructor() {
    this.on = { music: true, noise: true };
    try { Object.assign(this.on, JSON.parse(localStorage.getItem(KEY)) ?? {}); } catch { /* (no storage: as it comes) */ }
    this.mood = null;
    this.last = {};
    const wake = () => this._wake();
    for (const e of ['pointerup', 'keydown']) window.addEventListener(e, wake, { passive: true });
    document.addEventListener('visibilitychange', () => this.ctx && (document.hidden ? this.ctx.suspend() : this.ctx.resume()));
  }

  _wake() {
    if (this.ctx) return void (this.ctx.state === 'suspended' && !document.hidden && this.ctx.resume());
    const AC = window.AudioContext ?? window.webkitAudioContext;
    if (!AC) return;
    const c = (this.ctx = new AC());
    this.out = c.createDynamicsCompressor();
    this.out.connect(c.destination);
    const bus = (v) => { const g = c.createGain(); g.gain.value = v; g.connect(this.out); return g; };
    this.music = bus(this.on.music ? 0.16 : 0);
    this.noise = bus(this.on.noise ? 0.5 : 0);
    this.fire = c.createGain();
    this.fire.gain.value = 0;
    this.fire.connect(this.noise);
    // A second of hiss, for wind, footsteps, crackle and thumps.
    const hiss = (this.hiss = c.createBuffer(1, c.sampleRate, c.sampleRate)), d = hiss.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.next = c.currentTime + 0.1;
    this.beat = 0;
    setInterval(() => this._play(), 120);
  }

  set(kind, on) {
    this.on[kind] = on;
    try { localStorage.setItem(KEY, JSON.stringify(this.on)); } catch { /* (fine) */ }
    if (this.ctx) this[kind === 'music' ? 'music' : 'noise'].gain.setTargetAtTime(on ? (kind === 'music' ? 0.16 : 0.5) : 0, this.ctx.currentTime, 0.1);
  }

  /** What's going on: 'day', 'evening' or 'fight'. The tune changes at the next bar. */
  feel(mood) {
    this.want = mood;
    if (this.ctx) this.fire.gain.setTargetAtTime(mood === 'evening' ? 0.5 : 0, this.ctx.currentTime, 0.8);
  }

  /** Look a little way ahead, and set the notes going. */
  _play() {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    if (this.want === 'evening' && Math.random() < 0.5) this._hiss(c.currentTime + Math.random() * 0.1, 0.02 + Math.random() * 0.03, 1400 + Math.random() * 3000, 0.25 + Math.random() * 0.5, this.fire);
    if (this.next < c.currentTime - 1) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.35) {
      if (this.beat % 4 === 0 && this.want !== this.mood) (this.mood = this.want), (this.beat = 0);
      const T = TUNES[this.mood];
      if (!T) { this.next += 0.5; continue; }
      const len = 60 / T.bpm, bars = T.chords.length * 4, b = this.beat % bars, ch = T.chords[Math.floor(b / 4)], at = this.next;
      // (Every other time round, the tune rests and only the harp goes on.)
      const sing = Math.floor(this.beat / bars) % 3 !== 2;
      this._pluck(hz(ch[0]), at, 1.8, 0.5 * T.soft);
      for (const k of [0, 1]) this._pluck(hz(ch[1 + ((b + k * 2) % 3)] + 12 * (k && b % 2)), at + (k * len) / 2, 0.9, 0.2 * T.soft);
      if (sing) for (const [q, n, l] of T.tune) if (q >= b && q < b + 1) this._flute(hz(n), at + (q - b) * len, l * len, 0.3 * T.soft);
      if (T.drum) { this._thump(at, b % 2 ? 0.25 : 0.5); if (b % 2) this._hiss(at + len / 2, 0.04, 6000, 0.12, this.music); }
      this.next += len;
      this.beat++;
    }
  }

  _env(at, long, loud, out, up = 0.006) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(loud, at + up);
    g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    g.connect(out);
    return g;
  }

  _tone(type, f, at, long, loud, out, { to = f, up } = {}) {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, at);
    if (to !== f) o.frequency.exponentialRampToValueAtTime(to, at + long);
    o.connect(this._env(at, long, loud, out, up));
    o.start(at);
    o.stop(at + long + 0.05);
    return o;
  }

  _pluck(f, at, long, loud) {
    this._tone('triangle', f, at, long, loud, this.music);
    this._tone('sine', f * 2, at, long * 0.5, loud * 0.3, this.music);
  }

  _flute(f, at, long, loud) {
    const o = this._tone('sine', f, at, long * 1.05, loud, this.music, { up: 0.05 });
    const v = this.ctx.createOscillator(), g = this.ctx.createGain();
    v.frequency.value = 5;
    g.gain.value = f * 0.006;
    v.connect(g).connect(o.frequency);
    v.start(at + 0.12);
    v.stop(at + long + 0.1);
    this._tone('triangle', f * 2, at, long * 0.7, loud * 0.12, this.music, { up: 0.04 });
  }

  _thump(at, loud, out = this.music) {
    this._tone('sine', 120, at, 0.16, loud, out, { to: 45 });
  }

  _hiss(at, long, f, loud, out) {
    const s = this.ctx.createBufferSource(), q = this.ctx.createBiquadFilter();
    s.buffer = this.hiss;
    q.type = 'bandpass';
    q.frequency.value = f;
    q.Q.value = 1.2;
    s.connect(q).connect(this._env(at, long, loud, out, 0.003));
    s.start(at, Math.random() * 0.8, long + 0.05);
  }

  /** A small noise for something that's happened. The same one never comes twice at once. */
  hear(what) {
    const c = this.ctx;
    if (!c || c.state !== 'running' || !this.on.noise) return;
    const t = c.currentTime + 0.005, N = this.noise;
    if (t - (this.last[what] ?? 0) < 0.07) return;
    this.last[what] = t;
    const run = (notes, gap, type = 'triangle', loud = 0.28, long = 0.35) => notes.forEach((n, i) => this._tone(type, hz(n), t + i * gap, long, loud, N));
    ({
      tap: () => this._hiss(t, 0.03, 2200, 0.3, N),
      coin: () => run([88, 93], 0.06, 'square', 0.06, 0.18),
      buy: () => run([81, 85, 88], 0.05, 'triangle', 0.22, 0.25),
      build: () => { for (let i = 0; i < 3; i++) this._thump(t + i * 0.13, 0.7, N), this._hiss(t + i * 0.13, 0.05, 1500, 0.4, N); },
      up: () => run([74, 78, 81, 86], 0.08),
      joy: () => run([74, 78, 81, 86, 90, 93], 0.09, 'triangle', 0.3, 0.6),
      sad: () => run([69, 65, 62, 57], 0.16, 'triangle', 0.3, 0.6),
      blade: () => { this._hiss(t, 0.06, 4200, 0.3, N); this._tone('square', 900, t, 0.05, 0.03, N, { to: 500 }); },
      thud: () => { this._thump(t, 0.45, N); this._hiss(t, 0.06, 700, 0.25, N); },
      arrow: () => this._hiss(t, 0.09, 3000, 0.22, N),
      boom: () => { this._thump(t, 1, N); this._hiss(t, 0.5, 300, 0.9, N); },
      magic: () => run([79, 86, 91], 0.05, 'sine', 0.25, 0.4),
      bell: () => { run([83], 0, 'sine', 0.35, 1.2); run([95], 0, 'sine', 0.12, 0.7); },
      page: () => this._hiss(t, 0.12, 2600, 0.25, N),
      wind: () => this._hiss(t, 1.1, 500, 0.4, N),
      no: () => run([57, 54], 0.09, 'square', 0.06, 0.14),
      splash: () => { this._hiss(t, 0.25, 1100, 0.45, N); this._tone('sine', 500, t, 0.14, 0.2, N, { to: 900 }); },
      note: () => 0,
    })[what]?.();
  }

  /** One of the colours in Merrick's cauldron, or a step in a tune. */
  note(n) {
    if (this.ctx?.state === 'running' && this.on.noise) this._tone('sine', hz(n), this.ctx.currentTime, 0.45, 0.35, this.noise);
  }

  /** Put noises to what happens in a world. */
  attach(world) {
    const on = (e, what) => world.events.on(e, (x) => { const k = typeof what === 'function' ? what(x) : what; if (k) this.hear(k); });
    on('hit', ({ kind }) => ({ arrow: 'arrow', thorn: 'arrow', blade: 'blade', club: 'thud', fire: 'boom', ball: 'boom', great: 'thud' })[kind] ?? null);
    for (const e of ['sale', 'collected', 'orderFilled']) on(e, 'coin');
    for (const e of ['built', 'razed']) on(e, 'build');
    for (const e of ['improved', 'grown', 'markGrown', 'skill', 'levelled', 'read']) on(e, 'up');
    for (const e of ['isleWon', 'raidWon', 'hallRaised', 'treasure', 'joined', 'deed']) on(e, 'joy');
    for (const e of ['beaten', 'raidLost', 'fell']) on(e, 'sad');
    for (const e of ['bought', 'found', 'cooked']) on(e, 'buy');
    for (const e of ['trick', 'cast', 'drunk', 'risen', 'shrine']) on(e, 'magic');
    for (const e of ['boom', 'duet', 'trap']) on(e, 'boom');
    for (const e of ['evening', 'raidHere', 'choice', 'spotted']) on(e, 'bell');
    on('chest', 'coin');
    on('knock', 'thud');
    on('fitted', 'coin');
    on('opened', 'coin');
    on('poor', 'no');
    on('sailed', 'wind');
  }
}
