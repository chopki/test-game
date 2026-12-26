import { SkyWorld } from '../sim/sky/SkyWorld.js';
import { loadSprites } from './art.js';
import { SkyHud } from './SkyHud.js';
import { SkyView } from './SkyView.js';

/** Sky Isles: a page of its own (sky.html), with its own rules, pictures and view; the other modes know nothing of it. */
const STEP = 1 / 30;
const SPEEDS = [1, 2, 3];

class SkyGame {
  constructor(art) {
    this.art = art;
    this.canvas = document.getElementById('sky');
    this.view = new SkyView(this.canvas, art);
    this.hud = new SkyHud(this);
    this.speed = 1;
    this.paused = false;
    this.behind = 0;
    this.params = new URLSearchParams(location.search);
    this.newGame();
    this._pointers();
    window.addEventListener('resize', () => this.view.resize());
    window.addEventListener('keydown', (e) => {
      if (e.key === 'p' || e.key === ' ') this.togglePause();
      if (e.key === 'f') this.cycleSpeed();
      if (e.key === 'Escape') this.hud.dialog ? this.hud.close() : this.hud.selected ? this.hud.select(null) : this.hud.toggle(null);
    });
    this.last = performance.now();
    this.frame = this.frame.bind(this);
    requestAnimationFrame(this.frame);
  }

  newGame() {
    this.world = new SkyWorld({ seed: Number(this.params.get('seed')) || Math.floor(Math.random() * 1e9) });
    this.view.attach(this.world);
    this.hud.attach(this.world);
    this.view.zoom = 1;
    this.view.look('home');
    this.paused = false;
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
    const held = this.paused || this.hud.dialog;
    if (!held) {
      this.behind += dt * this.speed;
      while (this.behind >= STEP) {
        this.behind -= STEP;
        this.world.update(STEP);
      }
    }
    // The view makes room for a tray or a card as it slides in.
    const { inset, want } = this.view;
    if (want) for (const k of ['top', 'bottom']) inset[k] += (want[k] - inset[k]) * Math.min(1, dt * 9);
    this.hud.update();
    this.view.draw(this.world, held ? dt * 0.4 : dt);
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
  if (window.sky.params.get('intro') !== '0') window.sky.hud.open('intro');
}, fail);
