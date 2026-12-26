import { SKY } from '../config.js';
import { layOut, step } from './expedition.js';
import { walk } from './move.js';
import { speed } from './stats.js';

/**
 * The ship: she lies at the jetty, takes a party aboard and flies off; the scene changes to the isle (an expedition: see expedition.js); she sets
 * them down, waits, and brings them home, with the isle in tow once it's won.
 *
 * States: berth → boarding → leaving → [the isle] → arriving → landed → gather → departing → [home] → homeward → unloading → berth.
 */
export const aboard = (w) => w.heroes.filter((h) => h.at === 'ship');
/** Where she lies off the landing islet. */
export const MOORING = [-2.3, SKY.spotRadius + 4.2];
/** …and off a quiet isle: further out, not to stand in front of it. */
const OFF = [-5.2, SKY.spotRadius + 6.4];
const mooring = (w) => (w.exp?.quiet ? OFF : MOORING);
const LANDING = [-0.9, SKY.spotRadius * 0.72];

/** The ship's call on a hero: walk to her and hop aboard. True while it holds them. */
export function orders(w, h, dt) {
  const s = w.ship;
  if (h.at === 'home' && s.state === 'boarding' && s.crew.includes(h.id)) {
    h.goal = 'board';
    h.target = null;
    const [px, pz] = SKY.home.pier;
    const lined = Math.abs(h.x - px) < 0.35 || h.z > SKY.home.r * 0.8; // along the path to the jetty first, then out along it
    if (walk(h, px, lined ? pz : SKY.home.r * 0.72, speed(w, h) * 1.5, dt, 0.25) && lined && h.z > pz - 0.4) h.at = 'ship';
    return true;
  }
  if (h.at === 'isle' && s.state === 'gather') {
    h.goal = 'board';
    h.target = null;
    if (step(w, h, { x: LANDING[0], z: LANDING[1], node: 0 }, speed(w, h) * 1.6, dt, true)) h.at = 'ship';
    return true;
  }
  return false;
}

const ease = (t) => t * t * (3 - 2 * t);
/** Slide the ship from `a` to `b` as `p` goes 0 → 1. */
function glide(s, a, b, p) {
  const k = ease(Math.min(1, Math.max(0, p)));
  s.x = a[0] + (b[0] - a[0]) * k;
  s.z = a[1] + (b[1] - a[1]) * k;
  if (Math.abs(b[0] - a[0]) > 0.5) s.heading = Math.sign(b[0] - a[0]);
}

export function updateShip(w, dt) {
  const s = w.ship, S = SKY.ship, berth = SKY.home.berth, [ax, az] = S.away;
  s.t += dt * (['leaving', 'arriving', 'departing', 'homeward'].includes(s.state) ? w.gain('shipyard', 'fast') || 1 : 1);
  const to = (state) => ((s.state = state), (s.t = 0));
  if (s.state === 'boarding') {
    const crew = w.crewReady();
    if (crew.length && crew.every((h) => h.at === 'ship')) {
      to('leaving');
      w.events.emit('sailed', { isle: s.isle });
    } else if (!crew.length) to('unloading');
  } else if (s.state === 'leaving') {
    glide(s, berth, [berth[0] + ax, berth[1] + az], (s.t / S.leave) ** 1.5);
    if (s.t < S.leave) return;
    // Out of the clouds, somewhere else.
    w.scene = 'isle';
    w.marks = [];
    w.foes = [];
    w.shots = [];
    w.helpers = [];
    w.visitors = [];
    w.exp = layOut(w, s.isle);
    s.landing = 0;
    w.changed();
    to('arriving');
    w.events.emit('scene', { scene: 'isle' });
  } else if (s.state === 'arriving') {
    const at = mooring(w);
    glide(s, [at[0] - ax, at[1] + az * 1.4], at, s.t / S.arrive);
    if (s.t < S.arrive) return;
    to('landed');
    s.next = 0;
    s.heading = 1;
    w.events.emit('arrived', { isle: s.isle });
  } else if (s.state === 'landed') {
    const h = aboard(w)[0];
    if (!h || s.t < s.next) return;
    s.next = s.t + S.hop;
    Object.assign(h, { at: 'isle', node: 0, crossing: null, x: LANDING[0], z: LANDING[1], goal: 'march', target: null, retarget: 0 });
  } else if (s.state === 'gather') {
    if (w.heroes.some((h) => h.alive && h.at === 'isle') && s.t < 30) return;
    for (const h of w.heroes) if (h.at === 'isle') h.at = 'ship'; // (the fallen are carried)
    to('departing');
  } else if (s.state === 'departing') {
    const at = mooring(w);
    glide(s, at, [at[0] + ax, at[1] + az], (s.t / S.leave) ** 1.5);
    if (s.t < S.leave) return;
    const e = w.exp;
    w.scene = 'home';
    w.exp = null;
    w.foes = [];
    w.shots = [];
    w.helpers = [];
    w.marks = [];
    s.tow = e.won && !e.isle.drift && !e.isle.today && !e.quiet ? e.isle.id : null;
    s.tale = e;
    to('homeward');
    w.events.emit('scene', { scene: 'home' });
  } else if (s.state === 'homeward') {
    const time = S.arrive * (s.tow ? 2 : 1.2), from = [berth[0] - ax, berth[1] + az * 1.4];
    glide(s, from, berth, s.t / time);
    const isle = s.tow && w.isle(s.tow);
    if (isle) {
      // The isle comes along behind, then drifts to its place on the chain.
      if (isle.state !== 'home') Object.assign(isle, { state: 'home', slot: SKY.home.towSlots.find((q) => !w.isles.some((i) => i.slot === q)), x: s.x - 7, z: s.z - 1 });
      if (s.t < time * 0.6) (isle.x = s.x - 6.5), (isle.z = s.z - 1.5);
    }
    if (s.t < time) return;
    s.heading = 1;
    s.next = 0;
    to('unloading');
    if (isle) w.events.emit('chained', { isle });
    s.tow = null;
    w.homecoming(s.tale);
    s.tale = null;
  } else if (s.state === 'unloading') {
    const h = aboard(w)[0];
    if (!h) return void to('berth');
    if (s.t < s.next) return;
    s.next = s.t + S.hop * 0.8;
    Object.assign(h, { at: 'home', node: null, crossing: null, x: SKY.home.pier[0] + w.rng.range(-0.2, 0.2), z: SKY.home.pier[1] - 0.3, goal: 'idle', target: null, wait: 0, tx: h.haunt[0], tz: h.haunt[1] });
  }
}

/** The isles chained to home drift to their places. */
export function settle(w, dt) {
  for (const i of w.isles) {
    if (!i.slot || w.ship.tow === i.id) continue;
    i.x += (i.slot[0] - i.x) * Math.min(1, dt * 0.9);
    i.z += (i.slot[1] - i.z) * Math.min(1, dt * 0.9);
    // (What's been built there goes with it.)
    const { plots, isle } = SKY.home, first = plots.length + w.isles.indexOf(i) * isle.plots.length;
    for (const b of w.buildings) if (b.isle === i.id) [b.x, b.z] = [i.x + isle.plots[b.plot - first][0], i.z + isle.plots[b.plot - first][1]];
  }
}
