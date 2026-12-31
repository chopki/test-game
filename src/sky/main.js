import { canSave, comeBack, fromSave, toSave } from '../sim/sky/away.js';
import { SkyWorld } from '../sim/sky/SkyWorld.js';
import { startAt } from '../sim/sky/starts.js';
import { tourWorld } from '../sim/sky/tour.js';
import { loadSprites, wear } from './art.js';
import { SkyHud } from './SkyHud.js';
import { Sound } from './sound.js';
import { SKY } from '../sim/config.js';
import { createRng } from '../sim/rng.js';
import { isleBattle, isleReady, settleBattle, trialRaid } from '../sim/sky/battle.js';
import { BattleScreen, loadBattle } from './battle.js';
import { SkyView } from './SkyView.js';

/** Sky Isles: a page of its own (sky.html), with its own rules, pictures and view; the other modes know nothing of it. */
const STEP = 1 / 30;
const SPEEDS = [1, 2, 3];
const KEY = 'hold-the-hall:sky-isles';
const PUT_BY = `${KEY}:own`; // your own game, while you're testing another
const TURNS = `${KEY}:turns`;
const SAVE_EVERY = 6; // seconds

class SkyGame {
  constructor(art) {
    this.art = art;
    this.canvas = document.getElementById('sky');
    this.view = new SkyView(this.canvas, art);
    this.sound = new Sound();
    this.hud = new SkyHud(this);
    this.speed = 1;
    this.paused = false;
    this.behind = 0;
    this.params = new URLSearchParams(location.search);
    this.keep = this.params.get('save') !== '0'; // (?save=0: neither load nor save, for the tests)
    this.sinceSave = 0;
    this.battle = null;
    // Whether the isles are fought turn by turn (?turns=0 or 1; or Menu > Testing).
    this.turns = this.params.has('turns') ? this.params.get('turns') !== '0' : (this._read(TURNS) ?? (SKY.battle.on ? '1' : '0')) === '1';
    this.newGame(this._load());
    this._pointers();
    window.addEventListener('resize', () => this.view.resize());
    window.addEventListener('keydown', (e) => {
      if (e.key === 'p' || e.key === ' ') this.togglePause();
      if (e.key === 'f') this.cycleSpeed();
      if (e.key === 'Escape' && this.world.heroes.length) !this.hud.dialog && this.hud.page ? (this.hud.page = null) : ['choice', 'game', 'game-ask'].includes(this.hud.dialog) ? 0 : this.hud.dialog ? this.hud.close() : this.hud.closeSheet();
    });
    // Back from another app: whatever built up meanwhile.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.save();
        this.hiddenAt = Date.now();
      } else if (this.hiddenAt) {
        this._welcome(this.hiddenAt);
        this.hiddenAt = 0;
      }
    });
    window.addEventListener('pagehide', () => this.save());
    this.last = performance.now();
    this.frame = this.frame.bind(this);
    requestAnimationFrame(this.frame);
  }

  /** Begin, from a save if there is one. */
  newGame(save = null) {
    this.world = new SkyWorld({ seed: Number(this.params.get('seed')) || Math.floor(Math.random() * 1e9), first: save ? 'osric' : this.params.get('first') });
    try {
      if (save && !fromSave(this.world, save)) save = null;
    } catch (err) {
      console.warn('That save could not be read', err);
      this.world = new SkyWorld({ seed: 1 });
      save = null;
    }
    this._attach();
    this.isNew = !save;
    if (save) this._welcome(save.saved);
    else this.save();
    this.view.zoom = 1;
    this.view.look('home');
    this.paused = false;
  }

  _attach() {
    this.view.attach(this.world);
    this.sound.attach(this.world);
    this.hud.attach(this.world);
  }

  /** Off round the tour (sim/sky/tour.js), to one of its stops. Your own game is put away first, and nothing here is kept. */
  tour(id) {
    this.save();
    const { world, stop } = tourWorld(id, 1 + Math.floor(Math.random() * 1e6));
    this.touring = stop;
    wear.season = stop.season ?? null;
    this.world = world;
    this._attach();
    this.view.zoom = 1;
    this.view.look(['lord', 'way'].includes(stop.kind) ? 'ship' : 'home');
    this.paused = false;
    this.behind = 0;
    this.hud.toured(stop);
  }

  /** Back to your own game, as you left it. */
  endTour() {
    this.touring = null;
    wear.season = null;
    this.newGame(this._load());
  }

  /** For testing: play from the start of a chapter (0: the very beginning). Your own game is put by first, once. */
  restart(chapter) {
    if (this.touring) (this.touring = null), (wear.season = null), this.newGame(this._load());
    this.save();
    if (!this.putBy()) this.own = this._read(KEY) ?? (canSave(this.world) ? JSON.stringify(toSave(this.world)) : null), this.own && this._write(PUT_BY, this.own);
    if (!chapter) this.params.delete('first'), this._write(KEY, null); // (from the choice at the bar)
    this.newGame(chapter ? toSave(startAt(chapter, { seed: Math.floor(Math.random() * 1e9) })) : null);
    this.save();
  }

  setTurns(on) {
    this.turns = on;
    this._write(TURNS, on ? '1' : '0');
  }

  /** Fight something out turn by turn: an isle, or (`trial`) the raid on the dock. */
  async fight(make, trial = false) {
    if (this.battle || this.readying) return;
    this.readying = true;
    let pics;
    try {
      pics = await loadBattle();
    } catch (err) {
      // (No pictures, no turns: as it was, then.)
      console.warn(err);
      this.turns = false;
    }
    this.readying = false;
    const battle = pics && make();
    if (!battle) return;
    this.hud.closeSheet();
    this.battle = new BattleScreen({ art: this.art, sound: this.sound, pics, battle, trial, done: (b, how) => {
      this.battle.close();
      this.battle = null;
      this.behind = 0;
      this.last = performance.now();
      if (!trial) settleBattle(this.world, b);
      else if (how === 'again') this.trial();
    } });
  }

  trial() {
    return this.fight(() => trialRaid(createRng(Math.floor(Math.random() * 1e9))), true);
  }

  /** For testing: straight to the Long Hunt, a little way into the story, with everybody there is. */
  tryHunt() {
    this.restart(3);
    this.hud.queue = [];
    this.hud.closeSheet();
    this.world.sendHunting(this.world.heroes.map((h) => h.id));
    this.world.watchHunt();
    this.save();
  }

  /** For testing: as if the game had been closed for so many hours. */
  skipHours(n) {
    const w = this.world;
    if (w.exp?.hunt) w.leaveHunt();
    if (!canSave(w)) return;
    const s = JSON.parse(JSON.stringify(toSave(w))), by = n * 3600000;
    s.saved -= by;
    s.hunt.since -= by;
    for (const h of s.heroes) if (h.errand) h.errand.ends -= by;
    this.newGame(s);
    this.save();
  }

  putBy() {
    return this._read(PUT_BY) ?? this.own ?? null;
  }

  /** …and back to it, as it was. */
  ownBack() {
    const own = this.putBy();
    this.own = null;
    this._write(PUT_BY, null);
    if (own) this.touring = null, wear.season = null, this.newGame(JSON.parse(own)), this.save();
  }

  _read(key) {
    try { return this.keep ? localStorage.getItem(key) : null; } catch { return null; }
  }

  _write(key, text) {
    try { if (this.keep) text === null ? localStorage.removeItem(key) : localStorage.setItem(key, text); } catch { /* (then it's only kept till the page is closed) */ }
  }

  /** The choice at the bar. */
  begin(id) {
    this.world.start(id);
    this.sound.hear('joy');
    this.save();
    if (this.params.get('intro') !== '0') this.hud.show('intro');
  }

  _welcome(since) {
    if (this.touring || !canSave(this.world)) return;
    const news = comeBack(this.world, since);
    if (news && (news.gold || news.xp || news.tales.length || news.post.length || news.hunt)) this.hud.away(news);
    this.save();
  }

  /** Storage can be missing, full or forbidden: the game goes on without it. */
  save() {
    if (this.touring || !canSave(this.world)) return;
    this.sinceSave = 0;
    if (!this.keep) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(toSave(this.world)));
      this.saved = true;
    } catch {
      this.saved = false;
    }
  }

  _load() {
    if (!this.keep) return null;
    try {
      return JSON.parse(localStorage.getItem(KEY));
    } catch {
      return null;
    }
  }

  togglePause() {
    this.paused = !this.paused;
  }

  cycleSpeed() {
    this.speed = SPEEDS[(SPEEDS.indexOf(this.speed) + 1) % SPEEDS.length];
  }

  frame(now) {
    requestAnimationFrame(this.frame);
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.tick(dt);
  }

  tick(dt) {
    if (this.battle) return this.battle.tick(dt);
    if (this.readying) return;
    const held = this.paused || this.hud.dialog || this.hud.page;
    if (!held) {
      this.behind += dt * this.speed;
      while (this.behind >= STEP) {
        this.behind -= STEP;
        this.world.update(STEP);
        const w = this.world;
        if (this.turns && isleReady(w) && !this.hud.dialog && !this.hud.queue.length) {
          this.behind = 0;
          this.fight(() => isleBattle(w));
          break;
        }
      }
    }
    this.sinceSave += dt;
    if (this.sinceSave > SAVE_EVERY) this.save();
    // The view makes room for a tray or a card as it slides in.
    const { inset, want } = this.view;
    if (want) for (const k of ['top', 'bottom']) inset[k] += (want[k] - inset[k]) * Math.min(1, dt * 9);
    this.hud.update();
    // (Behind a full page there's nothing to see.)
    if (!this.hud.page) this.view.draw(this.world, held ? dt * 0.4 : dt);
    this._pace(dt);
  }

  /** If frames keep coming slowly, draw a little less sharply (down to one pixel a pixel) rather than jerkily. */
  _pace(dt) {
    if (document.hidden || dt >= 0.1) return;
    this.pace = (this.pace ?? 0.016) * 0.98 + dt * 0.02;
    this.paced = (this.paced ?? 0) + dt;
    if (this.paced < 5 || this.pace < 0.03 || this.view.sharp <= 1) return;
    this.paced = 0;
    this.view.sharp = Math.max(1, Math.min(this.view.sharp, window.devicePixelRatio || 1) - 0.4);
    this.view.resize();
  }

  /** One finger pans, two pinch, a tap picks; the wheel zooms. */
  _pointers() {
    const c = this.canvas;
    const on = new Map();
    let moved = 0, spread = 0;
    const at = (e) => [e.clientX, e.clientY];
    c.addEventListener('pointerdown', (e) => {
      c.setPointerCapture(e.pointerId);
      on.set(e.pointerId, at(e));
      if (on.size === 1) moved = 0;
      else moved = 99;
      spread = 0;
      if (this.view.aim) this.view.aimAt = at(e);
    });
    c.addEventListener('pointermove', (e) => {
      if (!on.has(e.pointerId)) {
        if (this.view.aim) this.view.aimAt = at(e);
        return;
      }
      const [x, y] = on.get(e.pointerId), [nx, ny] = at(e);
      on.set(e.pointerId, [nx, ny]);
      if (on.size === 2) {
        const [a, b] = [...on.values()];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (spread) this.view.zoomAt(d / spread, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
        spread = d;
        this.view.pan((nx - x) / 2, (ny - y) / 2);
        return;
      }
      moved += Math.hypot(nx - x, ny - y);
      if (moved < 8) return;
      if (this.view.aim) this.view.aimAt = [nx, ny];
      else this.view.pan(nx - x, ny - y);
    });
    const up = (e) => {
      if (!on.delete(e.pointerId)) return;
      spread = 0;
      // (A spell can be dragged to where it should land.)
      if (e.type === 'pointerup' && (moved < 8 || (this.view.aim && moved < 99))) this.hud.tap(...at(e));
    };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', (e) => (e.preventDefault(), this.view.zoomAt(Math.exp(-e.deltaY * 0.0012), e.clientX, e.clientY)), { passive: false });
  }
}

const fail = (err) => {
  console.error(err);
  document.getElementById('error-text').textContent = String(err?.message ?? err);
  for (const o of document.querySelectorAll('.overlay')) o.hidden = o.id !== 'error';
};
window.addEventListener('error', (e) => fail(e.error ?? e.message));
window.addEventListener('unhandledrejection', (e) => fail(e.reason));

const bar = document.getElementById('sky-fill');
loadSprites('./sky/', (p) => (bar.style.width = `${Math.round(p * 100)}%`)).then((art) => {
  document.getElementById('sky-loading').hidden = true;
  window.sky = new SkyGame(art);
}, fail);
