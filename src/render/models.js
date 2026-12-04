import * as THREE from 'three';
import {
  BOULDER,
  GREYSTONE,
  MATERIALS,
  ROOF_TILES,
  Parts,
  SANDSTONE,
  SLATE,
  banner,
  barrel,
  box,
  cached,
  capsule,
  cone,
  crate,
  cyl,
  dodeca,
  foliage,
  door,
  groundDressing,
  merlonsRect,
  octa,
  PENNANT_W,
  pennant,
  place,
  rbox,
  rng,
  shingleGable,
  timberFace,
  sphere,
  std,
  stoneBlocks,
  torus,
  wbox,
  wheel,
  windowFrame,
  SANDSTONE_WALL,
  WORN_TRIM,
  WORN_WALL,
  WORNSTONE,
  deepWindow,
  frustum,
  quoins,
  roughBlocks,
  slopedDoor,
  wedge,
} from './modelKit.js';
import { logTexture, speckleTexture, woodTexture } from './textures.js';

// The game's models, built after docs/reference/art-style.jpg: block-laid sandstone, red clay shingles, timber
// and logs, chunky crenellations, blocky olive trees, and an enemy army of men
// in blue-and-cream livery with their siege engines.
//
// These are only rendered when sprites are baked (see spriteBaker.js), so they can be as detailed as needed.
// Parts that move in game (turrets, the catapult arm, the spire crystal) are exposed on userData and baked
// separately in their poses. +z and +x are the faces the iso camera sees, so most detail goes there.

// ------------------------------------------------------------------ buildings

// Every building is drawn at its first upgrade stage ("Stage 1" in the reference's upgrade rows): a small stone
// keep in a fenced yard, a wooden watchtower, a cannon on a low plinth, a crystal-studded mound, a plain wooden
// catapult, and a log palisade. Later stages arrive with upgrades.

/** Low fence of posts and two rails along a side, from (x0, z0) to (x1, z1), skipping the gap [gapFrom, gapTo] (0..1). */
function fence(p, { x0, z0, x1, z1, rnd, gapFrom = 2, gapTo = 2, h = 0.42 }) {
  const M = MATERIALS;
  const len = Math.hypot(x1 - x0, z1 - z0);
  const ry = Math.atan2(x1 - x0, z1 - z0);
  const posts = Math.max(2, Math.round(len / 0.32) + 1);
  const at = (t) => ({ x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t });
  for (let i = 0; i < posts; i++) {
    const t = i / (posts - 1);
    if (t > gapFrom && t < gapTo) continue;
    const ph = h * rnd.range(0.95, 1.1);
    p.add(box(0.07, ph, 0.07), M.woodDark, { ...at(t), y: ph / 2, ry });
  }
  // Rails, split around the gap.
  const spans = gapFrom < 1 ? [[0, gapFrom], [gapTo, 1]] : [[0, 1]];
  for (const [t0, t1] of spans) {
    const mid = at((t0 + t1) / 2);
    const l = len * (t1 - t0);
    for (const y of [h * 0.35, h * 0.8]) p.add(box(0.04, 0.06, l), M.wood, { ...mid, y, ry });
  }
}

/** Chimney tops (smoke rises from them in game), in the model's own coordinates. */
export const CHIMNEYS = { townHall: { x: 0.3, y: 2.35, z: -0.55 }, smithy: { x: -0.35, y: 1.56, z: -0.62 } };

/**
 * Where each building's pennants fly (the waving cloth is a sprite of its own; see wavingPennant in modelKit.js):
 * the attachment point at the top of the pole, the cloth's length, and `turn` 1 if it's turned a quarter (as the
 * gatehouse is in a north–south wall). Model coordinates, matching the pennant() calls in the models.
 */
export const PENNANTS = {
  townHall: [{ x: -0.52, y: 1.81 + 0.95 - 0.02, z: -0.6, w: PENNANT_W }],
  gatehouse: [{ x: -0.95, y: 1.64 + 0.85 - 0.02, z: -0.1, w: 0.4 }],
  archerTower: [{ x: 0, y: 1.74 + 0.6 + 0.86 + 0.6 - 0.02, z: 0, w: 0.34 }],
  barracks: [{ x: 0.72, y: 1.25 + 0.55 - 0.02, z: -0.32, w: 0.32 }],
  flagFort: [{ x: 0, y: 1.05 + 1.25 - 0.02, z: 0, w: PENNANT_W }],
  warriorsHall: [{ x: -0.65, y: 0.77 + 0.3 + 0.7 - 0.02, z: -0.6, w: 0.32 }],
};

function townHall() {
  const M = MATERIALS;
  const p = new Parts();
  const rnd = rng(11);
  // Packed-earth yard inside a low wooden fence (gate gap at the front).
  p.add(box(2.86, 0.05, 2.86), M.dirt, { y: 0.025 });
  const e = 1.38;
  fence(p, { x0: -e, z0: -e, x1: e, z1: -e, rnd });
  fence(p, { x0: -e, z0: -e, x1: -e, z1: e, rnd });
  fence(p, { x0: e, z0: -e, x1: e, z1: e, rnd });
  fence(p, { x0: -e, z0: e, x1: e, z1: e, rnd, gapFrom: 0.38, gapTo: 0.62 });
  // A small square stone keep, set back in the yard (after the reference's stage-one Town Hall): a foot course,
  // two storeys of worn courses, corbels and battlements, a door and a few small windows.
  const kx = -0.12;
  const kz = -0.2;
  const W = 1.25;
  const top = 1.6;
  stoneBlocks(p, { x: kx, z: kz, y: 0.05, w: W + 0.14, d: W + 0.14, h: 0.16, rows: 1, rnd, minBlock: 0.3, maxBlock: 0.5 });
  const courses = 6;
  for (let i = 0; i < courses; i++) {
    const rowH = (top - 0.21) / courses;
    stoneBlocks(p, { x: kx, z: kz, y: 0.21 + i * rowH, w: W, d: W, h: rowH, rows: 1, along: i % 2 ? 'x' : 'z', rnd });
  }
  // A string course between the storeys.
  p.add(box(W + 0.06, 0.06, W + 0.06), M.capstone, { x: kx, y: 0.98, z: kz });
  for (let i = 0; i < 4; i++) {
    const t = -0.5 + (i + 0.5) / 4;
    for (const [x, z] of [
      [t * W, W / 2],
      [W / 2, t * W],
      [t * W, -W / 2],
      [-W / 2, t * W],
    ]) {
      p.add(rbox(0.12, 0.14, 0.12, 0.025, 1), rnd.pick(SANDSTONE), { x: kx + x * 1.04, y: top - 0.02, z: kz + z * 1.04 });
    }
  }
  stoneBlocks(p, { x: kx, z: kz, y: top + 0.05, w: W + 0.16, d: W + 0.16, h: 0.15, rows: 1, rnd, minBlock: 0.3, maxBlock: 0.5 });
  merlonsRect(p, { x: kx, z: kz, y: top + 0.2, w: W + 0.16, d: W + 0.16, size: 0.21, height: 0.27, spacing: 0.38, rnd });
  p.add(box(W, 0.04, W), M.woodLight, { x: kx, y: top + 0.21, z: kz });
  // A chimney stack on the roof (it smokes in game; see CHIMNEYS).
  const ch = CHIMNEYS.townHall;
  stoneBlocks(p, { x: ch.x, z: ch.z, y: top + 0.23, w: 0.22, d: 0.22, h: ch.y - top - 0.29, rows: 2, rnd, minBlock: 0.22, maxBlock: 0.22 });
  p.add(box(0.28, 0.06, 0.28), M.capstone, { x: ch.x, y: ch.y - 0.03, z: ch.z });
  // Door, small deep-set windows and a banner on the faces the camera sees.
  door(p, { x: kx, y: 0.21, z: kz + W / 2 + 0.01, w: 0.38, h: 0.6 });
  deepWindow(p, rnd, { x: kx + 0.3, y: 1.3, z: kz + W / 2, nx: 0, nz: 1, s: 0.14, stones: SANDSTONE });
  deepWindow(p, rnd, { x: kx - 0.3, y: 1.3, z: kz + W / 2, nx: 0, nz: 1, s: 0.14, stones: SANDSTONE });
  deepWindow(p, rnd, { x: kx + W / 2, y: 1.3, z: kz + 0.15, nx: 1, nz: 0, s: 0.14, stones: SANDSTONE });
  banner(p, { x: kx + W / 2 + 0.02, y: 0.62, z: kz - 0.25, ry: Math.PI / 2, w: 0.24, h: 0.48 });
  pennant(p, { x: kx - 0.4, y: top + 0.21, z: kz - 0.4, h: 0.95, w: PENNANT_W });
  // A lean-to shed against the fence, and yard clutter.
  p.add(box(0.6, 0.5, 0.5), M.wood, { x: 1.02, y: 0.28, z: -0.95 });
  p.add(box(0.72, 0.05, 0.64), M.woodDark, { x: 1.02, y: 0.56, z: -0.92, rx: 0.25 });
  barrel(p, { x: 0.95, y: 0.05, z: 0.55 });
  barrel(p, { x: 1.12, y: 0.05, z: 0.78, r: 0.11, h: 0.26 });
  crate(p, { x: -0.95, y: 0.05, z: 0.95, ry: 0.3 });
  crate(p, { x: -0.72, y: 0.05, z: 1.05, s: 0.2, ry: 0.9 });
  p.add(box(0.36, 0.22, 0.24), std({ color: 0xc9a54a }), { x: 0.65, y: 0.16, z: 0.95, ry: 0.4 }); // hay bale
  groundDressing(p, { w: 2.86, d: 2.86, rnd, count: 10 });
  return p.build();
}

/** Peeled logs, light brown like the reference's palisade. */
/** Peeled logs, light tan like the reference's palisade (lightest to darkest). */
const LOG_COLORS = ['#cba46e', '#c69b66', '#bb8d58', '#ad8050', '#a0754a'];
const LOGS = LOG_COLORS.map((c) => std({ map: logTexture(c) }));
/** The pale, freshly cut wood of each log shade (sharpened tips). */
const LOG_TIPS = LOG_COLORS.map((c) => std({ map: speckleTexture(new THREE.Color(c).offsetHSL(0, -0.05, 0.1).getStyle(), 0.08) }));
const tipOf = (log) => LOG_TIPS[LOGS.indexOf(log)] ?? log;
/** Each wall variant leans towards its own few shades, so neighbouring tiles differ a little in tone. */
const LOG_SETS = [
  [LOGS[1], LOGS[2], LOGS[3]],
  [LOGS[0], LOGS[1], LOGS[2]],
  [LOGS[2], LOGS[3], LOGS[4]],
  [LOGS[0], LOGS[2], LOGS[4]],
];
/** How many versions of each wall shape are baked (tiles pick one by position). */
export const WALL_VARIANTS = LOG_SETS.length;
const RAIL = std({ color: 0x9a6c3e });

/**
 * The rest of a palisade run along (dx, dz), from `a` to `b` tiles out from the origin: one rail on the far face
 * (partly hidden by the logs, as in the reference), slanted props behind the wall, and a grassy foot.
 */
function palisadeRun(p, rnd, dx, dz, a, b) {
  const M = MATERIALS;
  const mid = (a + b) / 2;
  const len = b - a;
  const at = (d, side) => ({ x: dx ? dx * d : side, z: dz ? dz * d : side });
  // The far face is the -x / -z side, away from the camera.
  p.add(box(dx ? len : 0.05, 0.08, dx ? 0.05 : len), RAIL, { ...at(mid, -0.085), y: 0.68 });
  // Props here and there (not every half tile), each set and leaning a little differently.
  for (let d = a + 0.25; d < b; d += 0.5) {
    if (rnd.next() < 0.35) continue;
    const lean = rnd.range(0.32, 0.5);
    const d2 = Math.min(b - 0.05, Math.max(a + 0.05, d + rnd.range(-0.12, 0.12)));
    p.add(box(0.055, 0.86, 0.055), RAIL, { ...at(d2, -0.2 - lean * 0.17), y: 0.39, rx: dx ? lean : 0, rz: dx ? 0 : -lean });
  }
  p.add(box(dx ? len : 0.24, 0.04, dx ? 0.24 : len), M.dirt, { ...at(mid, 0), y: 0.02 });
  // Grass at the foot: none on some stretches, a thick fringe on others.
  for (let i = 0, n = Math.round(len * rnd.pick([0, 3, 7, 12])); i < n; i++) {
    const d = a + rnd.next() * len;
    p.add(cone(0.035, rnd.range(0.12, 0.22), 4), rnd.next() < 0.5 ? M.grass : M.grassDark, {
      ...at(d, rnd.range(-0.15, 0.15)),
      y: 0.07,
      rz: rnd.range(-0.4, 0.4),
      rx: rnd.range(-0.3, 0.3),
    });
  }
}

/**
 * A wooden palisade tile that joins up with its neighbours. `connections` = { n, e, s, w } booleans: true where
 * the neighbouring tile has a wall, another building or rock. Logs sit on a 1/7-tile pitch, so runs of tiles
 * line up seamlessly. `variant` (0 to WALL_VARIANTS - 1) changes stake heights, lean and shades, props and grass,
 * so long runs don't repeat.
 */
function wall({ connections = {}, variant = 0 } = {}) {
  const M = MATERIALS;
  const p = new Parts();
  const key = ['n', 'e', 's', 'w'].map((d) => (connections[d] ? 1 : 0)).join('');
  const rnd = rng(parseInt(key, 2) * 7 + variant * 131 + 101);
  const shades = LOG_SETS[variant % LOG_SETS.length];
  const log = (x, z, opts) => palisadeLog(p, rnd, x, z, { shades, ...opts });
  const dirs = [
    ['e', 1, 0],
    ['w', -1, 0],
    ['s', 0, 1],
    ['n', 0, -1],
  ].filter(([k]) => connections[k]);
  const PITCH = 1 / 7;
  const straight = dirs.length === 2 && dirs[0][1] === -dirs[1][1] && dirs[0][2] === -dirs[1][2];
  // Centre log: a thicker post where the wall turns, ends or branches.
  if (straight) log(0, 0);
  else log(0, 0, { r: 0.095, h: rnd.range(1.25, 1.4) });
  for (const [, dx, dz] of dirs) {
    for (let i = 1; i <= 3; i++) log(dx * i * PITCH, dz * i * PITCH);
    palisadeRun(p, rnd, dx, dz, 0, 0.5);
  }
  if (dirs.length === 0) {
    // A lone stretch of logs.
    for (const i of [-2, -1, 1, 2]) log(i * PITCH, 0);
    palisadeRun(p, rnd, 1, 0, -0.36, 0.36);
  }
  p.add(box(0.26, 0.04, 0.26), M.dirt, { y: 0.02 });
  groundDressing(p, { w: 0.6, d: 0.6, rnd, count: 3 });
  const g = p.build();
  g.userData.connections = connections;
  return g;
}

/**
 * Where a wall meets a tower or the Town Hall: drawn in the building's edge tile, it carries the palisade on
 * into the building and ends it at a tall, iron-banded post on a stone footing, so the wall looks anchored to
 * the building rather than stopping short. `dir` ('n', 'e', 's' or 'w') points from the building out to the wall.
 */
function wallJoint({ dir = 'e' } = {}) {
  const M = MATERIALS;
  const p = new Parts();
  const rnd = rng('nesw'.indexOf(dir) * 13 + 211);
  const [dx, dz] = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] }[dir];
  const PITCH = 1 / 7;
  // The palisade arm, matching wall tiles (same log pitch, rail, props and grassy foot).
  for (let i = 1; i <= 3; i++) palisadeLog(p, rnd, dx * i * PITCH, dz * i * PITCH);
  palisadeRun(p, rnd, dx, dz, 0, 0.5);
  // Anchor post: stone footing and a thick log with iron bands.
  stoneBlocks(p, { w: 0.38, d: 0.38, h: 0.18, rows: 1, rnd, minBlock: 0.18, maxBlock: 0.24 });
  p.add(cyl(0.12, 0.13, 1.42, 10), rnd.pick(LOGS), { y: 0.18 + 0.71 });
  p.add(cone(0.12, 0.24, 10), rnd.pick(LOGS), { y: 0.18 + 1.42 + 0.12 });
  for (const y of [0.45, 1.25]) p.add(torus(0.125, 0.022, 12), M.iron, { y, rx: Math.PI / 2 });
  return p.build();
}

/** A small archer figure (for the archer tower's fighting platform). */
function archer(p, { x, y, z, ry = 0 }) {
  const M = MATERIALS;
  p.add(capsule(0.07, 0.14), M.teamCloth, { x, y: y + 0.15, z });
  p.add(sphere(0.06, 8, 6), std({ color: 0xe2b48a }), { x, y: y + 0.32, z });
  p.add(cone(0.075, 0.09, 8), M.leatherDark, { x, y: y + 0.39, z });
  const bow = place(x, z, ry, 0.08, 0.04);
  p.add(torus(0.12, 0.012, 10), M.woodDark, { x: bow.x, y: y + 0.2, z: bow.z, ry: ry + Math.PI / 2, sx: 0.5 });
}

/** Wooden watchtower: braced log legs on stone footings, a plank cabin and a pyramid shingle roof. */
function archerTower() {
  const M = MATERIALS;
  const p = new Parts();
  const rnd = rng(23);
  const foot = 0.58;
  const head = 0.46;
  const deck = 1.55;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      stoneBlocks(p, { x: sx * foot, z: sz * foot, w: 0.24, d: 0.24, h: 0.14, rows: 1, rnd });
      // Leg leaning in from the footing to the deck corner.
      const lean = Math.atan2(foot - head, deck);
      p.add(box(0.12, deck + 0.1, 0.12), M.wood, { x: sx * (foot + head) / 2, y: 0.14 + deck / 2, z: sz * (foot + head) / 2, rx: -sz * lean, rz: sx * lean });
      // Iron straps binding the leg to its footing and to the deck.
      for (const t of [0.06, 0.93]) {
        const y = 0.14 + deck * t;
        const d = foot + (head - foot) * t;
        p.add(box(0.15, 0.035, 0.15), M.iron, { x: sx * d, y, z: sz * d, rx: -sz * lean, rz: sx * lean });
      }
    }
  }
  // Cross braces on each face, and a mid rail.
  const midW = (foot + head) / 2;
  for (const [ry, fx, fz] of [
    [0, 0, 1],
    [0, 0, -1],
    [Math.PI / 2, 1, 0],
    [Math.PI / 2, -1, 0],
  ]) {
    const at = { x: fx * midW, z: fz * midW };
    for (const s of [-1, 1]) p.add(box(0.06, 1.55, 0.05), M.woodDark, { ...at, y: 0.85, ry, rz: s * 0.62, order: 'YZX' });
    p.add(box(0.06, 0.07, midW * 2), M.woodDark, { ...at, y: 0.85, ry: ry + Math.PI / 2 });
    // Rope lashing where the braces cross the rail.
    const out = { x: fx * 0.045, z: fz * 0.045 };
    p.add(sphere(0.055, 8, 6), M.rope, { x: at.x + out.x * 0.4, y: 0.85, z: at.z + out.z * 0.4, sy: 1.3 });
    for (const dy of [-0.03, 0.03]) p.add(box(0.13, 0.016, 0.1), M.rope, { x: at.x, y: 0.85 + dy, z: at.z, ry: ry + Math.PI / 4 });
  }
  // Ladder up the front.
  for (const sx of [-0.13, 0.13]) p.add(box(0.04, 1.6, 0.04), M.woodLight, { x: sx, y: 0.85, z: foot + 0.06, rx: -0.12 });
  for (let i = 0; i < 6; i++) p.add(box(0.26, 0.03, 0.03), M.woodLight, { y: 0.25 + i * 0.25, z: foot + 0.06 - (0.25 + i * 0.25 - 0.85) * 0.12 });
  // Deck, plank cabin with lookout gaps, and the roof.
  p.add(box(1.22, 0.1, 1.22), M.woodDark, { y: deck + 0.14 });
  const cab = 1.1;
  const cabH = 0.6;
  const y0 = deck + 0.19;
  for (const [ry, fx, fz] of [
    [0, 0, 1],
    [0, 0, -1],
    [Math.PI / 2, 1, 0],
    [Math.PI / 2, -1, 0],
  ]) {
    // Lower boards, two corner posts, and a lintel: leaves a wide window to shoot from.
    p.add(box(cab, 0.32, 0.06), M.wood, { x: (fx * cab) / 2, y: y0 + 0.16, z: (fz * cab) / 2, ry });
    p.add(box(cab, 0.1, 0.06), M.wood, { x: (fx * cab) / 2, y: y0 + cabH - 0.05, z: (fz * cab) / 2, ry });
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.add(box(0.09, cabH, 0.09), M.woodDark, { x: (sx * cab) / 2, y: y0 + cabH / 2, z: (sz * cab) / 2 });
  p.add(cone(0.98, 0.78, 4), rnd.pick(ROOF_TILES), { y: y0 + cabH + 0.36, ry: Math.PI / 4 });
  p.add(box(0.08, 0.2, 0.08), M.woodDark, { y: y0 + cabH + 0.82 });
  pennant(p, { y: y0 + cabH + 0.86, h: 0.6, w: 0.34 }); // the side's colours, flown from the roof (see PENNANTS)
  groundDressing(p, { w: 1.72, d: 1.72, rnd, count: 9 });
  const g = p.build();
  // The lookouts turn to face what they shoot at (and scan the horizon when idle): a turret of their own.
  const turret = lookouts(y0);
  g.add(turret);
  g.userData.turret = turret;
  return g;
}

/**
 * The watchtower's two lookouts, facing +z: only what shows above the cabin's boards (heads, hats and bows), so
 * the turret sprite drawn over the tower never shows a body through the boards.
 */
function lookouts(y) {
  const M = MATERIALS;
  const t = new Parts({ yOffset: y });
  for (const [x, z] of [
    [-0.2, 0.06],
    [0.2, -0.1],
  ]) {
    t.add(capsule(0.07, 0.06), M.teamCloth, { x, y: 0.3, z }); // shoulders
    t.add(sphere(0.06, 8, 6), std({ color: 0xe2b48a }), { x, y: 0.42, z });
    t.add(cone(0.075, 0.09, 8), M.leatherDark, { x, y: 0.49, z });
    t.add(torus(0.1, 0.012, 10), M.woodDark, { x: x + 0.08, y: 0.36, z: z + 0.06, ry: Math.PI / 2, sx: 0.5 });
  }
  const turret = t.build();
  turret.position.y = y;
  return turret;
}


// ------------------------------------------------------------------ stone tower (the archer tower's stone stages)

const DEFENDER_SKIN = std({ color: 0xe2b48a });
const DEFENDER_TUNIC = std({ color: 0x5d6b34 });
const TIMBER_BAND = std({ map: woodTexture('#7a4a2c') });
const HIDE = std({ color: 0x7e5a3a, side: THREE.DoubleSide });

/** A defender behind a parapet: green tunic, red cap, bow (`k` scales him). */
function defender(p, x, y, z, ry, k = 1) {
  const M = MATERIALS;
  p.add(capsule(0.075 * k, 0.14 * k), DEFENDER_TUNIC, { x, y: y + 0.16 * k, z });
  p.add(sphere(0.065 * k, 8, 6), DEFENDER_SKIN, { x, y: y + 0.34 * k, z });
  p.add(sphere(0.07 * k, 8, 5), M.bannerRed, { x, y: y + 0.38 * k, z, sy: 0.7 });
  p.add(cone(0.02 * k, 0.06 * k, 5), M.bannerRed, { x, y: y + 0.44 * k, z });
  p.add(torus(0.12 * k, 0.012, 10), M.woodDark, { x: x + Math.sin(ry) * 0.08 * k, y: y + 0.22 * k, z: z + Math.cos(ry) * 0.08 * k, ry: ry + Math.PI / 2, sx: 0.5 });
}

/** A ragged pennant of hide on a pole (static). */
function hidePennant(p, x, y, z, h, dir = 1, len = 0.32) {
  const M = MATERIALS;
  p.add(cyl(0.02, 0.026, h, 6), M.woodDark, { x, y: y + h / 2, z });
  p.add(sphere(0.03, 6, 5), M.woodDark, { x, y: y + h + 0.02, z });
  p.add(box(len, 0.13, 0.012), HIDE, { x: x + (dir * len) / 2, y: y + h - 0.08, z, rz: dir * -0.1 });
  p.add(box(len * 0.45, 0.06, 0.012), HIDE, { x: x + dir * (len + 0.05), y: y + h - 0.1, z, rz: dir * -0.25 });
}

/**
 * Stone archer tower, after the uploaded tower model (proportions measured from its mesh): a foot and a battered
 * base with a weathered ledge, a tall arched door and a sloping buttress on the faces the camera sees, a straight
 * shaft with deep-set windows, a heavy timber band under a jutting parapet of chunky worn merlons, four defenders
 * and hide pennants. Walls are smooth painted stonework (WORN_WALL) with rough quoins; ledges and merlons are real
 * blocks. The archer tower's stone stages (stageModels.js) build on it, without the defenders (`defenders: false`):
 * the lookouts turret stands on the parapet instead.
 */
export function createStoneTower({ defenders = true } = {}) {
  const M = MATERIALS;
  const p = new Parts();
  const rnd = rng(77);
  // Foot (1.3 across, to 0.18), then the battered base (1.22 → 0.96, to 0.95): smooth sloping walls of painted
  // stone with rough quoins up the corners.
  roughBlocks(p, { y: 0, w: 1.3, d: 1.3, h: 0.18, rows: 2, rnd, minBlock: 0.2, maxBlock: 0.36 });
  const baseTop = 0.95;
  p.add(frustum(1.22, 0.96, baseTop - 0.18), WORN_WALL, { y: 0.18 + (baseTop - 0.18) / 2 });
  quoins(p, rnd, { y0: 0.18, y1: baseTop, w0: 1.22, w1: 0.96 });
  p.add(rbox(1.02, 0.07, 1.02, 0.025), WORN_TRIM, { y: baseTop + 0.035 }); // weathered ledge
  // The shaft: 0.82 across, straight, to 1.85, a deep-set window in each face.
  const shaftTop = 1.85;
  p.add(frustum(0.84, 0.8, shaftTop - baseTop - 0.07), WORN_WALL, { y: (baseTop + 0.07 + shaftTop) / 2 });
  quoins(p, rnd, { y0: baseTop + 0.07, y1: shaftTop, w0: 0.84, w1: 0.8, size: 0.11 });
  const wy = 1.45;
  const half = 0.41;
  deepWindow(p, rnd, { x: 0, y: wy, z: half, nx: 0, nz: 1, s: 0.12 });
  deepWindow(p, rnd, { x: half, y: wy, z: 0, nx: 1, nz: 0, s: 0.12 });
  deepWindow(p, rnd, { x: 0, y: wy, z: -half, nx: 0, nz: -1, s: 0.12 });
  deepWindow(p, rnd, { x: -half, y: wy, z: 0, nx: -1, nz: 0, s: 0.12 });
  // Half-width of the battered base at height y.
  const baseHalf = (y) => (y < 0.18 ? 0.65 : (1.22 - (0.26 * (y - 0.18)) / (baseTop - 0.18)) / 2);
  // A tall arched door set into the sloping base on the +z face (cutting through the foot), with a step.
  slopedDoor(p, rnd, { faceZ: (y) => baseHalf(Math.max(0.18, y)) + 0.012, w: 0.32, jamb: 0.32 });
  p.add(rbox(0.46, 0.05, 0.14, 0.02), rnd.pick(WORNSTONE), { y: 0.025, z: 0.7 });
  // A sloping buttress against the +x face: a stone wedge from the ground to high on the base, capped.
  {
    const z = -0.06;
    const d = 0.34;
    const inner = baseHalf(0.8) - 0.06;
    p.add(wedge(inner, 0.95 - inner, 0.04 + 0.06, 0.82, d), WORN_WALL, { z });
    for (const [y, h] of [[0, 0.16], [0.16, 0.14]]) p.add(rbox(0.12, h - 0.015, 0.16, 0.025), rnd.pick(WORNSTONE), { x: 0.91 - y * 0.3, y: y + h / 2, z: z + d / 2 - 0.06 }); // corner stones
    p.add(rbox(0.16, 0.05, d + 0.04, 0.02), WORN_TRIM, { x: inner + 0.1, y: 0.82, z, rz: -0.35 });
  }
  // Heavy timber band (0.86 → 0.93), planked, with beam ends showing.
  const bandH = 0.19;
  p.add(frustum(0.86, 0.95, bandH), TIMBER_BAND, { y: shaftTop + bandH / 2 });
  p.add(box(0.97, 0.025, 0.97), M.woodDark, { y: shaftTop + bandH - 0.012 });
  for (let i = 0; i < 3; i++) {
    const t = -0.3 + i * 0.3;
    for (const [x, z] of [[t, 0.47], [0.47, t], [t, -0.47], [-0.47, t]]) p.add(box(0.07, 0.07, 0.07), M.beam, { x, y: shaftTop + bandH * 0.6, z });
  }
  // The jutting parapet (1.05 across, to 2.6): a solid course, then chunky worn merlons at the corners and mid-sides.
  const P = 1.05;
  const parapetY = shaftTop + bandH;
  p.add(box(P, 0.28, P), WORN_WALL, { y: parapetY + 0.14 });
  quoins(p, rnd, { y0: parapetY, y1: parapetY + 0.28, w0: P + 0.02, w1: P + 0.02, size: 0.12 });
  const mY = parapetY + 0.28;
  const size = 0.23;
  for (const mx of [-1, 0, 1]) for (const mz of [-1, 0, 1]) {
    if (mx === 0 && mz === 0) continue;
    p.add(rbox(size, 0.3 + rnd.range(-0.02, 0.03), size, 0.05), rnd.pick(WORNSTONE), { x: mx * (P / 2 - size / 2), y: mY + 0.15, z: mz * (P / 2 - size / 2), ry: rnd.range(-0.06, 0.06) });
  }
  p.add(box(P - 0.2, 0.04, P - 0.2), M.woodLight, { y: mY + 0.01 });
  // Four defenders, and hide pennants on the back corners and a tall centre pole.
  if (defenders) for (const [x, z, ry] of [[-0.2, 0.17, 0], [0.18, 0.2, Math.PI / 4], [0.2, -0.18, Math.PI / 2], [-0.16, -0.2, -Math.PI / 2]]) defender(p, x, mY + 0.02, z, ry, 1);
  hidePennant(p, 0, mY, 0, 0.62, 1, 0.2);
  hidePennant(p, -0.4, mY + 0.27, -0.4, 0.3, -1, 0.26);
  hidePennant(p, 0.4, mY + 0.27, -0.4, 0.3, 1, 0.26);
  return p.build();
}

/** A cannon on a low, squat stone plinth. */
function cannonTower() {
  const M = MATERIALS;
  const p = new Parts();
  const rnd = rng(37);
  stoneBlocks(p, { w: 1.62, d: 1.62, h: 0.26, rows: 1, rnd, minBlock: 0.32, maxBlock: 0.52 });
  stoneBlocks(p, { y: 0.26, w: 1.36, d: 1.36, h: 0.24, rows: 1, along: 'z', rnd, minBlock: 0.3, maxBlock: 0.48 });
  stoneBlocks(p, { y: 0.5, w: 1.14, d: 1.14, h: 0.2, rows: 1, rnd, minBlock: 0.28, maxBlock: 0.44 });
  p.add(box(1.2, 0.06, 1.2), M.capstone, { y: 0.73 });
  p.add(cyl(0.48, 0.48, 0.03, 18), M.woodDark, { y: 0.77 });
  // Cannonballs and a powder keg on the lower step.
  for (const [x, z, y] of [
    [-0.66, 0.42, 0],
    [-0.66, 0.28, 0],
    [-0.66, 0.35, 0.1],
  ]) {
    p.add(sphere(0.07, 8, 6), M.cannonball, { x, y: 0.33 + y, z });
  }
  barrel(p, { x: 0.62, y: 0.26, z: -0.6, r: 0.1, h: 0.22 });
  groundDressing(p, { w: 1.7, d: 1.7, rnd, count: 9 });
  const g = p.build();
  const turret = cannonTurret(0.78);
  g.add(turret);
  g.userData.turret = turret;
  return g;
}

/** Cast bronze for the guns (the reference's cannon is bronze, not black iron), matt so it keeps its colour. */
const GUN_BRONZE = std({ color: 0xa8824a, metalness: 0.22, roughness: 0.42 });
const GUN_BRONZE_DARK = std({ color: 0x7a5c32, metalness: 0.2, roughness: 0.5 });

/** A stubby bronze cannon on a wooden block carriage, at height `y`; rotates to aim (+z is forward). */
function cannonTurret(y) {
  const M = MATERIALS;
  const t = new Parts({ yOffset: y });
  t.add(box(0.46, 0.2, 0.62), M.wood, { y: 0.1 });
  for (const sx of [-0.2, 0.2]) t.add(box(0.06, 0.3, 0.5), M.woodDark, { x: sx, y: 0.22 });
  for (const sx of [-0.27, 0.27]) for (const sz of [-0.2, 0.2]) t.add(cyl(0.09, 0.09, 0.06, 10), M.woodDark, { x: sx, y: 0.09, z: sz, rz: Math.PI / 2 });
  t.add(cyl(0.13, 0.18, 0.82, 16), GUN_BRONZE, { y: 0.34, z: 0.14, rx: Math.PI / 2 - 0.15 });
  // Reinforcing rings and a flared muzzle with the bore showing dark.
  for (const zz of [0.0, 0.3]) t.add(torus(0.17, 0.028, 16), GUN_BRONZE_DARK, { y: 0.34 + (zz - 0.14) * Math.sin(0.15), z: zz, rx: -0.15 });
  t.add(torus(0.14, 0.04, 16), GUN_BRONZE, { y: 0.34 + (0.55 - 0.14) * Math.sin(0.15), z: 0.55, rx: -0.15 });
  t.add(cyl(0.085, 0.085, 0.02, 12), M.opening, { y: 0.34 + (0.565 - 0.14) * Math.sin(0.15), z: 0.565, rx: Math.PI / 2 - 0.15 });
  t.add(sphere(0.19, 14, 10), GUN_BRONZE, { y: 0.3, z: -0.26 });
  t.add(sphere(0.06, 8, 6), GUN_BRONZE_DARK, { y: 0.3, z: -0.46 }); // the cascabel
  const turret = t.build();
  turret.position.y = y;
  return turret;
}

function crystalCluster(p, { x, y, z, scale = 1, rnd }) {
  const M = MATERIALS;
  for (let i = 0; i < 3; i++) {
    p.add(octa(0.09 * scale * rnd.range(0.7, 1.2)), M.crystal, {
      x: x + rnd.range(-0.05, 0.05) * scale,
      y: y + 0.08 * scale,
      z: z + rnd.range(-0.05, 0.05) * scale,
      sy: rnd.range(1.6, 2.4),
      rx: rnd.range(-0.4, 0.4),
      rz: rnd.range(-0.4, 0.4),
    });
  }
}

/** A low, rune-carved stone mound studded with glowing crystals. */
function magicSpire() {
  const M = MATERIALS;
  const p = new Parts();
  const rnd = rng(41);
  const stones = [...GREYSTONE.slice(0, 2), ...SANDSTONE.slice(0, 2)];
  let y = 0;
  for (const [w, h] of [
    [1.6, 0.22],
    [1.28, 0.22],
    [0.96, 0.2],
  ]) {
    stoneBlocks(p, { y, w, d: w, h, rows: 1, rnd, stones, mortar: M.mortarDark, minBlock: 0.24, maxBlock: 0.4 });
    for (const [rx, rz, ry] of [
      [0, w / 2 + 0.01, 0],
      [w / 2 + 0.01, 0, Math.PI / 2],
    ]) {
      for (const k of [-0.25, 0.25]) {
        const at = place(rx, rz, ry, k * w, 0);
        p.add(box(0.1, 0.05, 0.02), M.rune, { x: at.x, y: y + h / 2, z: at.z, ry });
      }
    }
    y += h;
  }
  // The mound rises in smaller rounded stones to a capstone.
  for (const [w, h] of [
    [0.7, 0.18],
    [0.46, 0.16],
  ]) {
    stoneBlocks(p, { y, w, d: w, h, rows: 1, rnd, stones, mortar: M.mortarDark, minBlock: 0.16, maxBlock: 0.26 });
    y += h;
  }
  p.add(rbox(0.32, 0.16, 0.32, 0.07), rnd.pick(GREYSTONE), { y: y + 0.08, ry: Math.PI / 4 });
  // Crystal shards breaking out of the corners of each step.
  for (const [w, yy] of [
    [1.6, 0.22],
    [1.28, 0.44],
  ]) {
    for (const [sx, sz] of [
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ]) {
      crystalCluster(p, { x: (sx * w) / 2 - sx * 0.12, y: yy - 0.04, z: (sz * w) / 2 - sz * 0.12, rnd, scale: w > 1.5 ? 1.1 : 0.9 });
    }
  }
  groundDressing(p, { w: 1.7, d: 1.7, rnd, count: 8 });
  const g = p.build();
  // Central crystal, baked separately and bobbed in game.
  const c = new Parts({ yOffset: 1.3 });
  c.add(octa(0.18), M.crystal, { sy: 1.7 });
  for (const a of [0, 2.1, 4.2]) c.add(octa(0.06), M.crystal, { x: Math.cos(a) * 0.15, y: -0.12, z: Math.sin(a) * 0.15, sy: 1.8, rz: Math.cos(a) * 0.4, rx: Math.sin(a) * 0.4 });
  const crystal = c.build();
  crystal.position.y = 1.3;
  g.add(crystal);
  g.userData.crystal = crystal;
  return g;
}

/** A plain wooden catapult on four chunky wheels. */
function catapult() {
  const M = MATERIALS;
  const p = new Parts();
  const rnd = rng(53);
  for (const [x, z, r] of [
    [-0.62, -0.5, 0.13],
    [-0.5, -0.64, 0.11],
    [-0.66, -0.66, 0.1],
    [-0.58, -0.56, 0.09],
  ]) {
    p.add(dodeca(r), M.boulder, { x, y: r * 0.8 + (r < 0.1 ? 0.1 : 0), z });
  }
  p.add(box(1.5, 0.03, 1.5), M.dirt, { y: 0.015 });
  groundDressing(p, { w: 1.7, d: 1.7, rnd, count: 8 });
  const g = p.build();
  addCatapultTurret(g, 0);
  return g;
}

/** The catapult itself (frame on wheels, rotating to aim with +z forward, carrying the throwing arm) at `y`. */
function addCatapultTurret(g, y) {
  const M = MATERIALS;
  const t = new Parts({ yOffset: y });
  for (const sx of [-0.36, 0.36]) {
    t.add(box(0.14, 0.14, 1.3), M.wood, { x: sx, y: 0.28 });
    // A-frame uprights to the axle.
    t.add(box(0.11, 0.66, 0.11), M.wood, { x: sx, y: 0.56, z: -0.16, rx: 0.4 });
    t.add(box(0.11, 0.66, 0.11), M.wood, { x: sx, y: 0.56, z: 0.16, rx: -0.4 });
    for (const sz of [-0.45, 0.45]) {
      const wx = sx + Math.sign(sx) * 0.12;
      t.add(cyl(0.2, 0.2, 0.1, 14), M.woodDark, { x: wx, y: 0.2, z: sz, rz: Math.PI / 2 });
      t.add(cyl(0.07, 0.07, 0.12, 8), M.iron, { x: wx + Math.sign(sx) * 0.01, y: 0.2, z: sz, rz: Math.PI / 2 });
    }
  }
  for (const sz of [-0.58, 0.58]) t.add(box(0.86, 0.12, 0.12), M.wood, { y: 0.3, z: sz });
  t.add(cyl(0.05, 0.05, 0.86, 8), M.iron, { y: 0.84, rz: Math.PI / 2 });
  t.add(box(0.8, 0.12, 0.12), M.woodDark, { y: 0.72, z: 0.4 }); // stop beam the arm hits
  t.add(torus(0.07, 0.025, 10), M.rope, { x: 0.18, y: 0.84, ry: Math.PI / 2 });
  t.add(torus(0.07, 0.025, 10), M.rope, { x: -0.18, y: 0.84, ry: Math.PI / 2 });
  const turret = t.build();
  turret.position.y = y;

  // Throwing arm: pivots at the axle; the spoon end points to -z when loaded.
  const a = new Parts({ yOffset: y + 0.84 });
  a.add(box(0.11, 0.11, 1.2), M.woodDark, { z: -0.42 });
  a.add(cyl(0.16, 0.1, 0.12, 12), M.wood, { y: 0.05, z: -1.0 });
  a.add(torus(0.15, 0.02, 12), M.iron, { y: 0.1, z: -1.0, rx: Math.PI / 2 });
  const arm = a.build();
  arm.position.y = 0.84;
  const ammo = new Parts({ yOffset: y + 1.0 }).add(dodeca(0.12), M.boulder).build();
  ammo.position.set(0, 0.18, -1.0);
  arm.add(ammo);
  turret.add(arm);
  g.add(turret);
  Object.assign(g.userData, { turret, arm, ammo });
}

// ------------------------------------------------------------------ towers built into walls
// A tower built into a wall is drawn on the wall line (see wallSeat.js) with a model of its own: the palisade
// widens into a square log bastion around it, and wall stubs run out to where the neighbouring wall tiles begin.
// `shape` names the arms: 'we' / 'ns' for a straight run, a corner such as 'ws' (arms west and south), or a
// T-junction such as 'wen' (a west–east run with a branch north). Straight-run arms reach 1 tile from the tower's
// centre; corner and T-junction arms 1.5 (the tower sits on the corner or junction tile).

export const IN_WALL_SHAPES = ['we', 'ns', 'wn', 'ws', 'en', 'es', 'wen', 'wes', 'nsw', 'nse'];
const ARM = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };

/** One sharpened palisade log; heights, points and lean vary so the top line is ragged, as in the reference. */
/**
 * One sharpened palisade log, leaning a touch, with its tip cut to pale fresh wood and a rope lashing binding it to
 * its neighbours at `lash` (0 for none).
 */
function palisadeLog(p, rnd, x, z, { r = 0.075, h = rnd.range(0.95, 1.28), shades = LOGS, lash = 0.62 } = {}) {
  const mat = rnd.pick(shades);
  const tilt = { rx: rnd.range(-0.06, 0.06), rz: rnd.range(-0.06, 0.06) };
  const point = rnd.range(0.15, 0.3);
  // Where a point at height y on the leaning log ends up (it leans about its middle).
  const lean = (y) => ({ x: x - (y - h / 2) * Math.sin(tilt.rz), y, z: z + (y - h / 2) * Math.sin(tilt.rx) });
  p.add(cyl(r, r * 1.05, h, 8), mat, { x, y: h / 2, z, ...tilt, ry: rnd.range(0, 3) });
  p.add(cone(r, point, 8), tipOf(mat), { ...lean(h + point / 2), ...tilt });
  if (lash > 0 && lash < h - 0.1) p.add(torus(r * 1.04 + 0.006, 0.013, 10), MATERIALS.rope, { ...lean(lash), rx: Math.PI / 2 + tilt.rx, rz: tilt.rz });
}

/**
 * A square log bastion of half-width `r`: logs on every side, thick iron-banded corner posts and rails. With
 * `deck`, it's filled with earth and planked over at that height (a rampart for a gun to stand on).
 */
function bastion(p, rnd, { r, h = 1.15, deck = 0 }) {
  const M = MATERIALS;
  const n = Math.max(2, Math.round((2 * r) / (1 / 7)));
  for (let i = 0; i < n; i++) {
    const t = -r + ((i + 0.5) * 2 * r) / n;
    for (const [x, z] of [
      [t, r],
      [t, -r],
      [r, t],
      [-r, t],
    ]) {
      palisadeLog(p, rnd, x, z, { h: h * rnd.range(0.92, 1.05) });
    }
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      p.add(cyl(0.11, 0.12, h + 0.25, 10), rnd.pick(LOGS), { x: sx * r, y: (h + 0.25) / 2, z: sz * r });
      p.add(cone(0.11, 0.22, 10), rnd.pick(LOGS), { x: sx * r, y: h + 0.36, z: sz * r });
      for (const y of [0.35, h - 0.1]) p.add(torus(0.115, 0.02, 12), M.iron, { x: sx * r, y, z: sz * r, rx: Math.PI / 2 });
    }
  }
  for (const y of [0.32, 0.82].filter((y) => y < h - 0.1)) {
    for (const s of [-1, 1]) {
      p.add(box(2 * r, 0.07, 0.05), M.woodDark, { y, z: s * (r + 0.085) });
      p.add(box(0.05, 0.07, 2 * r), M.woodDark, { x: s * (r + 0.085), y });
    }
  }
  if (deck) {
    p.add(box(2 * r - 0.1, deck - 0.02, 2 * r - 0.1), M.dirt, { y: (deck - 0.02) / 2 });
    p.add(box(2 * r + 0.06, 0.06, 2 * r + 0.06), M.woodDark, { y: deck });
    for (let i = 0; i < 6; i++) p.add(box(0.02, 0.01, 2 * r), M.wood, { x: -r + ((i + 0.5) * 2 * r) / 6, y: deck + 0.035 });
  }
  p.add(box(2 * r + 0.3, 0.05, 2 * r + 0.3), M.dirt, { y: 0.025 });
}

/**
 * One palisade arm from a bastion of half-width `from` out along `dir` ('n', 'e', 's' or 'w'), on the wall's log
 * grid. `straight`: an arm of a straight run (reaches 1 tile from the tower's drawn centre, which sits on a tile
 * edge) rather than of a corner or T-junction (1.5 tiles, the centre on a tile centre).
 */
function wallArm(p, rnd, dir, from, straight) {
  const len = straight ? 1 : 1.5;
  // Wall tiles put logs at (tile + (j + 0.5) / 7); measured from the tower's drawn centre, that grid is offset
  // by 0 for a straight run and 0.5 for a corner or T-junction.
  const shift = straight ? 0 : 0.5;
  const [dx, dz] = ARM[dir];
  for (let j = 0; j < 14; j++) {
    const d = (j + 0.5) / 7 - shift;
    if (d > from + 0.03 && d < len) palisadeLog(p, rnd, dx * d, dz * d);
  }
  palisadeRun(p, rnd, dx, dz, from, len);
}

const isStraight = (shape) => shape === 'we' || shape === 'ns';

/** Palisade stubs from the bastion (half-width `from`) out along each arm of `shape`. */
function wallStubs(p, rnd, shape, from) {
  for (const dir of shape) wallArm(p, rnd, dir, from, isStraight(shape));
}

/** Half-width of each in-wall model's bastion: where its wall arms start. */
export const IN_WALL_RADIUS = { archerTower: 0.72, cannonTower: 0.74, magicSpire: 0.88, catapult: 0.8, gatehouse: 0.8 };

/** Where an arm's middle sits, from the tower's drawn centre ([x, z] in tiles). */
export function wallArmOffset(dir, from, straight) {
  const mid = (from + (straight ? 1 : 1.5)) / 2;
  return [ARM[dir][0] * mid, ARM[dir][1] * mid];
}

/**
 * One wall arm on its own (for baking: the renderer draws a tower's bastion and its arms as separate sprites, so
 * every shape shares one bastion sprite and each arm sorts in depth by itself). Centred on the arm's middle.
 */
export function createWallArm(dir, from, straight) {
  const p = new Parts();
  wallArm(p, rng('nesw'.indexOf(dir) * 31 + Math.round(from * 100) + (straight ? 7 : 0)), dir, from, straight);
  const inner = p.build();
  const [ox, oz] = wallArmOffset(dir, from, straight);
  inner.position.set(-ox, 0, -oz);
  const g = new THREE.Group();
  g.add(inner);
  return g;
}

/** A bastion of half-width `r`, with the stubs of `shape` unless `stubs` is false. */
function inWallParts(shape, r, opts, stubs = true) {
  const p = new Parts();
  bastion(p, rng(Math.round(r * 100)), { r, ...opts });
  if (stubs) wallStubs(p, rng(IN_WALL_SHAPES.indexOf(shape) * 17 + Math.round(r * 100)), shape, r);
  return p.build();
}

const IN_WALL_MODELS = {
  // The watchtower's legs rise out of the bastion; its cabin looks out over the wall.
  archerTower: (shape, stubs) => {
    const g = archerTower();
    g.add(inWallParts(shape, IN_WALL_RADIUS.archerTower, { h: 1.15 }, stubs));
    return g;
  },
  // The cannon stands on a raised log-and-earth rampart in the wall.
  cannonTower: (shape, stubs) => {
    const g = new THREE.Group();
    g.add(inWallParts(shape, IN_WALL_RADIUS.cannonTower, { h: 1.0, deck: 0.98 }, stubs));
    const balls = new Parts({ yOffset: 1.0 });
    for (const [x, z, y] of [
      [-0.5, 0.45, 0],
      [-0.5, 0.31, 0],
      [-0.5, 0.38, 0.1],
    ]) {
      balls.add(sphere(0.07, 8, 6), MATERIALS.cannonball, { x, y: 0.07 + y, z });
    }
    const b = balls.build();
    b.position.y = 1.01;
    g.add(b);
    const turret = cannonTurret(1.02);
    g.add(turret);
    g.userData.turret = turret;
    return g;
  },
  // The crystal mound sits inside a low bastion ring.
  magicSpire: (shape, stubs) => {
    const g = magicSpire();
    g.add(inWallParts(shape, IN_WALL_RADIUS.magicSpire, { h: 0.72 }, stubs));
    return g;
  },
  // The catapult works from a rampart platform in the wall.
  catapult: (shape, stubs) => {
    const g = new THREE.Group();
    g.add(inWallParts(shape, IN_WALL_RADIUS.catapult, { h: 0.86, deck: 0.86 }, stubs));
    const pile = new Parts({ yOffset: 0.9 });
    for (const [x, z, r] of [
      [-0.55, -0.5, 0.11],
      [-0.45, -0.6, 0.09],
    ]) {
      pile.add(dodeca(r), MATERIALS.boulder, { x, y: r * 0.8, z });
    }
    const pb = pile.build();
    pb.position.y = 0.89;
    g.add(pb);
    addCatapultTurret(g, 0.89);
    return g;
  },
};

// ------------------------------------------------------------------ gatehouse
// The fort's gate, in the palisade's logs: two square log towers set wide apart, open-topped behind plank
// battlements (a guard on one, a pennant on the other), joined by a railed walkway over a wide gateway, with the
// gates swung back and a banner hung under the walkway. The way through runs along z (across a west–east wall);
// in a north–south wall the whole thing is turned so it runs along x.

/** Square log tower: sharpened logs on every side of a square of half-width `r`, iron-banded corner posts. */
function logTower(p, rnd, { x = 0, z = 0, r, h }) {
  const n = Math.max(2, Math.round((2 * r) / (1 / 7)));
  for (let i = 0; i < n; i++) {
    const t = -r + ((i + 0.5) * 2 * r) / n;
    for (const [lx, lz] of [[t, r], [t, -r], [r, t], [-r, t]]) palisadeLog(p, rnd, x + lx, z + lz, { h: h * rnd.range(0.95, 1.03) });
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      p.add(cyl(0.1, 0.11, h + 0.15, 10), rnd.pick(LOGS), { x: x + sx * r, y: (h + 0.15) / 2, z: z + sz * r });
      for (const y of [0.3, h - 0.15]) p.add(torus(0.105, 0.02, 12), MATERIALS.iron, { x: x + sx * r, y, z: z + sz * r, rx: Math.PI / 2 });
    }
  }
}

/** Plank battlements (alternately tall and short boards) round a `w` x `d` deck at height `y`. */
function boardParapet(p, { x = 0, y, z = 0, w, d, h = 0.3 }) {
  for (const [ry, fx, fz, len] of [[0, 0, 1, w], [0, 0, -1, w], [Math.PI / 2, 1, 0, d], [Math.PI / 2, -1, 0, d]]) {
    const n = Math.max(2, Math.round(len / 0.24));
    for (let i = 0; i < n; i++) {
      const at = place(x + (fx * w) / 2, z + (fz * d) / 2, ry, -len / 2 + ((i + 0.5) * len) / n, 0);
      const bh = h * (i % 2 ? 0.7 : 1);
      p.add(box(len / n - 0.06, bh, 0.06), MATERIALS.wood, { x: at.x, y: y + bh / 2, z: at.z, ry });
    }
  }
}

/** A plank gate leaf hinged at x = `hinge` (gate line at depth z), reaching towards the middle, swung `open` radians inwards (towards -z). */
function gateLeaf(p, { hinge, z, w, h, open = 0, y = 0.04 }) {
  const M = MATERIALS;
  const dir = -Math.sign(hinge);
  const ry = dir * open;
  const along = (t, out = 0) => ({ x: hinge + dir * t * Math.cos(open), z: z - t * Math.sin(open) + out });
  const n = Math.max(3, Math.round(w / 0.1));
  for (let i = 0; i < n; i++) p.add(box(w / n - 0.012, h, 0.06), i % 3 === 1 ? M.woodDark : M.wood, { ...along(((i + 0.5) * w) / n), y: y + h / 2, ry });
  for (const yy of [0.22, h * 0.55, h - 0.14]) p.add(box(w - 0.02, 0.05, 0.02), M.iron, { ...along(w / 2, 0.035), y: y + yy, ry });
}

function gatehouseBody() {
  const M = MATERIALS;
  const p = new Parts();
  const rnd = rng(77);
  const tx = 0.84; // tower centres either side of the gateway
  const deck = 1.6;
  for (const sx of [-1, 1]) {
    logTower(p, rnd, { x: sx * tx, r: 0.28, h: 1.55 });
    p.add(box(0.72, 0.08, 0.72), M.woodDark, { x: sx * tx, y: deck });
    boardParapet(p, { x: sx * tx, y: deck + 0.04, w: 0.7, d: 0.7 });
    gateLeaf(p, { hinge: sx * 0.56, z: 0.12, w: 0.56, h: 1.05, open: 1.25 });
  }
  archer(p, { x: tx, y: deck + 0.04, z: 0.05, ry: 0.4 });
  pennant(p, { x: -0.95, y: deck + 0.04, z: -0.1, h: 0.85, w: 0.4 });
  // The walkway over the gate, railed on both sides, with the banner hung beneath.
  p.add(box(1.36, 0.1, 0.5), M.woodDark, { y: 1.3 });
  for (const sz of [-1, 1]) {
    p.add(box(1.1, 0.05, 0.04), M.wood, { y: 1.58, z: sz * 0.22 });
    for (let i = 0; i < 5; i++) p.add(box(0.04, 0.28, 0.04), M.wood, { x: -0.44 + i * 0.22, y: 1.47, z: sz * 0.22 });
  }
  banner(p, { y: 1.26, z: 0.27, w: 0.34, h: 0.4 });
  // A packed-earth track through the gate.
  p.add(box(0.9, 0.04, 2.0), M.dirt, { y: 0.02 });
  groundDressing(p, { w: 2.2, d: 1.2, rnd, count: 8 });
  return p.build();
}

function gatehouse(opts = {}) {
  const g = new THREE.Group();
  const body = gatehouseBody();
  // In a north–south wall the way through runs along x.
  if (opts.inWall?.startsWith('ns')) body.rotation.y = Math.PI / 2;
  g.add(body);
  if (opts.inWall && opts.stubs !== false) {
    const p = new Parts();
    wallStubs(p, rng(IN_WALL_SHAPES.indexOf(opts.inWall) * 13 + 5), opts.inWall, IN_WALL_RADIUS.gatehouse);
    g.add(p.build());
  }
  return g;
}

/**
 * Barracks: a long timber-framed hall on a stone footing under a clay roof, its door to the front (+z) and a red
 * banner on the side; in the yard, a straw training dummy, a rack of spears and red shields, and a water barrel.
 */
function barracks() {
  const M = MATERIALS;
  const p = new Parts();
  const rnd = rng(23);
  p.add(box(1.94, 0.05, 1.94), M.dirt, { y: 0.025 });
  // The hall runs along x at the back of the plot.
  const hx = -0.08;
  const hz = -0.32;
  const L = 1.6;
  const D = 0.9;
  const wallH = 0.62;
  stoneBlocks(p, { x: hx, z: hz, y: 0.05, w: L + 0.08, d: D + 0.08, h: 0.16, rows: 1, rnd, minBlock: 0.26, maxBlock: 0.42 });
  const y0 = 0.21;
  p.add(box(L, wallH, D), M.plaster, { x: hx, y: y0 + wallH / 2, z: hz });
  timberFace(p, { x: hx, y: y0 + wallH / 2, z: hz + D / 2, w: L, h: wallH, spacing: 0.4 });
  timberFace(p, { x: hx + L / 2, y: y0 + wallH / 2, z: hz, w: D, h: wallH, ry: Math.PI / 2, spacing: 0.45, braces: false });
  shingleGable(p, { x: hx, y: y0 + wallH, z: hz, length: L, width: D, height: 0.5, rnd });
  // Door and windows on the front, a window on the side.
  p.add(box(0.3, 0.44, 0.04), M.woodDark, { x: hx + 0.1, y: y0 + 0.22, z: hz + D / 2 + 0.02 });
  for (const t of [0.04, 0.2]) p.add(box(0.31, 0.03, 0.05), M.iron, { x: hx + 0.1, y: y0 + t + 0.06, z: hz + D / 2 + 0.035 });
  p.add(box(0.36, 0.05, 0.06), M.beam, { x: hx + 0.1, y: y0 + 0.47, z: hz + D / 2 + 0.03 });
  for (const lx of [-0.5, 0.55]) windowFrame(p, { x: hx + lx, y: y0 + 0.38, z: hz + D / 2 + 0.01, w: 0.18, h: 0.2 });
  windowFrame(p, { x: hx + L / 2 + 0.01, y: y0 + 0.38, z: hz - 0.1, ry: Math.PI / 2, w: 0.18, h: 0.2 });
  banner(p, { x: hx + L / 2 + 0.03, y: y0 + 0.4, z: hz + 0.22, ry: Math.PI / 2, w: 0.2, h: 0.4 });
  pennant(p, { x: hx + L / 2, y: 1.25, z: hz, h: 0.55, w: 0.32 }); // see PENNANTS

  // Training dummy: a post and crossbar with a straw sack and a pot helm.
  const dx = -0.55;
  const dz = 0.55;
  p.add(cyl(0.035, 0.04, 0.7, 6), M.woodDark, { x: dx, y: 0.35, z: dz });
  p.add(box(0.46, 0.05, 0.05), M.wood, { x: dx, y: 0.55, z: dz });
  p.add(capsule(0.1, 0.16), M.gambeson, { x: dx, y: 0.48, z: dz });
  p.add(sphere(0.08, 8, 6), M.gambeson, { x: dx, y: 0.7, z: dz });
  p.add(dome(0.085), M.steel, { x: dx, y: 0.72, z: dz });
  // Weapon rack: two posts and a rail, spears leaning on it, two red shields hung on the front.
  const rx = 0.42;
  const rz = 0.62;
  for (const s of [-1, 1]) p.add(box(0.05, 0.42, 0.05), M.woodDark, { x: rx + s * 0.28, y: 0.21, z: rz });
  p.add(box(0.62, 0.04, 0.05), M.wood, { x: rx, y: 0.38, z: rz });
  for (let i = 0; i < 4; i++) {
    const x = rx - 0.21 + i * 0.14;
    p.add(cyl(0.012, 0.012, 0.72, 5), M.woodDark, { x, y: 0.34, z: rz - 0.06, rx: -0.18 });
    p.add(cone(0.025, 0.08, 5), M.steel, { x, y: 0.72, z: rz - 0.13, rx: -0.18 });
  }
  for (const s of [-1, 1]) {
    p.add(cyl(0.11, 0.11, 0.025, 14), M.bannerRed, { x: rx + s * 0.15, y: 0.25, z: rz + 0.05, rx: Math.PI / 2 });
    p.add(torus(0.11, 0.012, 14), M.steel, { x: rx + s * 0.15, y: 0.25, z: rz + 0.06 });
    p.add(sphere(0.03, 6, 5), M.gold, { x: rx + s * 0.15, y: 0.25, z: rz + 0.07 });
  }
  barrel(p, { x: 0.8, z: -0.05 });
  crate(p, { x: 0.82, z: 0.25, s: 0.2, ry: 0.4 });
  groundDressing(p, { w: 1.8, d: 1.8, rnd, count: 6 });
  return p.build();
}

/**
 * Conquest's Flag Fort, built on a captured flag: a square stockade of sharpened stakes with a gate to the front,
 * corner posts, a lookout platform on legs in the middle, and the flag on a tall pole above it (its cloth waves
 * separately, in its holder's colours; see PENNANTS).
 */
function flagFort() {
  const M = MATERIALS;
  const p = new Parts();
  const rnd = rng(41);
  p.add(box(1.94, 0.05, 1.94), M.dirt, { y: 0.025 });
  const e = 0.86;
  // Stakes round the edge, a gap for the gate in the front (+z) side.
  for (const [ax, az, along] of [
    [0, -e, 'x'],
    [0, e, 'x'],
    [-e, 0, 'z'],
    [e, 0, 'z'],
  ]) {
    for (let i = 0; i < 9; i++) {
      const t = -e + (i * 2 * e) / 8;
      const [x, z] = along === 'x' ? [t, az] : [ax, t];
      if (az > 0 && Math.abs(t) < 0.25) continue; // the gate
      const h = rnd.range(0.62, 0.72);
      p.add(cyl(0.065, 0.075, h, 7), rnd.pick(LOGS), { x, y: h / 2, z });
      p.add(cone(0.065, 0.12, 7), rnd.pick(LOGS), { x, y: h + 0.06, z });
    }
    p.add(box(along === 'x' ? 2 * e : 0.05, 0.06, along === 'x' ? 0.05 : 2 * e), M.woodDark, { x: ax, y: 0.45, z: az + (az > 0 ? 0.07 : az < 0 ? -0.07 : 0) });
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.add(cyl(0.09, 0.1, 0.95, 8), M.woodDark, { x: sx * e, y: 0.475, z: sz * e });
  // The lookout platform: four legs, a deck and a rail.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.add(box(0.07, 1.0, 0.07), M.wood, { x: sx * 0.28, y: 0.5, z: sz * 0.28 });
  p.add(box(0.74, 0.07, 0.74), M.woodDark, { y: 1.02 });
  for (const sx of [-1, 1]) {
    p.add(box(0.74, 0.04, 0.04), M.wood, { y: 1.22, z: sx * 0.35 });
    p.add(box(0.04, 0.04, 0.74), M.wood, { x: sx * 0.35, y: 1.22 });
  }
  // Shields on the stockade's front, crates in the yard.
  for (const sx of [-1, 1]) p.add(cyl(0.11, 0.11, 0.025, 14), M.bannerRed, { x: sx * 0.55, y: 0.42, z: e + 0.08, rx: Math.PI / 2 });
  crate(p, { x: -0.5, z: -0.45, s: 0.2, ry: 0.3 });
  barrel(p, { x: 0.5, z: -0.5, r: 0.1, h: 0.24 });
  pennant(p, { y: 1.05, h: 1.25, w: PENNANT_W });
  groundDressing(p, { w: 1.8, d: 1.8, rnd, count: 5 });
  return p.build();
}

// ------------------------------------------------------------------ Realm (see src/sim/realm/)
// The heroes' guilds, the smithy, and the outlaws' camp out in the wilds. Each sits on a 2 × 2 plot, its door to
// the front (+z) where its heroes come and go.

const MOSS_ROOF = ['#6f7a3c', '#66713a', '#7a8442'].map((c) => std({ map: speckleTexture(c, 0.12) }));
const THATCH = ['#c9a85a', '#bf9d50', '#d2b264'].map((c) => std({ map: speckleTexture(c, 0.16) }));
const EMBER = std({ color: 0xff8a2a, emissive: 0xc84a10, emissiveIntensity: 0.9 });
const SOOT = std({ color: 0x3a3430 });
const TENT = ['#8c7a5c', '#7d6c50', '#958463'].map((c) => std({ map: speckleTexture(c, 0.1), side: THREE.DoubleSide }));

/** A sword-and-shield sign on a bracket, over a door. */
function guildSign(p, { x, y, z, kind }) {
  const M = MATERIALS;
  p.add(box(0.04, 0.04, 0.22), M.iron, { x, y: y + 0.12, z: z + 0.1 });
  p.add(cyl(0.11, 0.11, 0.025, 14), kind === 'shield' ? M.bannerRed : M.woodLight, { x, y, z: z + 0.2, rx: Math.PI / 2 });
  p.add(torus(0.11, 0.012, 14), M.iron, { x, y, z: z + 0.2 });
  if (kind === 'shield') {
    for (const s of [-1, 1]) p.add(box(0.025, 0.26, 0.012), M.steel, { x, y, z: z + 0.22, rz: s * 0.7 });
  } else if (kind === 'bow') {
    p.add(torus(0.08, 0.012, 10), M.woodDark, { x, y, z: z + 0.22, sx: 0.6 });
    p.add(box(0.008, 0.2, 0.008), M.bannerTrim, { x: x + 0.01, y, z: z + 0.22 });
  } else {
    p.add(box(0.025, 0.18, 0.012), M.steel, { x, y: y + 0.01, z: z + 0.22, rz: 0.5 });
    p.add(box(0.07, 0.02, 0.014), M.gold, { x: x + 0.03, y: y - 0.05, z: z + 0.23, rz: 0.5 });
  }
}

/**
 * The Warriors' Hall: a sandstone hall under a steep clay roof, double doors to the front under a red sword-and-shield
 * sign, banners either side, and a practice ring of posts in the yard.
 */
function warriorsHall() {
  const M = MATERIALS;
  const p = new Parts();
  const rnd = rng(61);
  p.add(box(1.94, 0.05, 1.94), M.dirt, { y: 0.025 });
  const hz = -0.3;
  const L = 1.5;
  const D = 1.0;
  const h = 0.72;
  stoneBlocks(p, { x: 0, z: hz, y: 0.05, w: L, d: D, h, rows: 3, rnd });
  shingleGable(p, { y: 0.05 + h, z: hz, length: L + 0.04, width: D + 0.04, height: 0.62, rnd });
  // Double doors and a lintel.
  for (const s of [-1, 1]) p.add(box(0.17, 0.46, 0.04), M.woodDark, { x: s * 0.09, y: 0.28, z: hz + D / 2 + 0.02 });
  for (const t of [0.14, 0.38]) p.add(box(0.36, 0.03, 0.05), M.iron, { y: t, z: hz + D / 2 + 0.035 });
  p.add(box(0.44, 0.08, 0.08), M.capstone, { y: 0.55, z: hz + D / 2 + 0.03 });
  guildSign(p, { x: 0, y: 0.72, z: hz + D / 2, kind: 'shield' });
  for (const s of [-1, 1]) {
    banner(p, { x: s * 0.5, y: 0.7, z: hz + D / 2 + 0.01, w: 0.22, h: 0.42 });
    windowFrame(p, { x: L / 2 + 0.01, y: 0.45, z: hz + s * 0.25, ry: Math.PI / 2, w: 0.14, h: 0.2 });
  }
  pennant(p, { x: -L / 2 + 0.1, y: 0.05 + h + 0.3, z: hz - 0.3, h: 0.7, w: 0.32 }); // see PENNANTS
  // The practice ring: posts and a rope, a pell (a post with a notched top) and a shield on a stand.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    p.add(cyl(0.03, 0.035, 0.3, 6), M.woodDark, { x: 0.45 + Math.cos(a) * 0.32, y: 0.15, z: 0.55 + Math.sin(a) * 0.24 });
  }
  p.add(torus(0.3, 0.008, 18), M.rope, { x: 0.45, y: 0.25, z: 0.55, rx: Math.PI / 2, sy: 0.75 });
  p.add(cyl(0.06, 0.07, 0.5, 8), M.wood, { x: 0.45, y: 0.25, z: 0.55 });
  p.add(cyl(0.11, 0.11, 0.025, 14), M.bannerRed, { x: -0.55, y: 0.3, z: 0.6, rx: Math.PI / 2 - 0.2 });
  p.add(box(0.04, 0.3, 0.04), M.woodDark, { x: -0.55, y: 0.15, z: 0.55 });
  barrel(p, { x: -0.82, z: 0.25 });
  groundDressing(p, { w: 1.8, d: 1.8, rnd, count: 6 });
  return p.build();
}

/**
 * The Rangers' Lodge: a log cabin under a mossy roof, antlers over the door and a bow sign; in the yard, a straw
 * archery butt with arrows in it and a woodpile.
 */
function rangersLodge() {
  const M = MATERIALS;
  const p = new Parts();
  const rnd = rng(67);
  p.add(box(1.94, 0.05, 1.94), M.dirt, { y: 0.025 });
  const hx = -0.15;
  const hz = -0.35;
  const L = 1.4;
  const D = 0.9;
  // Log walls: courses along x on the long sides, along z on the short ones, ends crossing at the corners.
  for (let i = 0; i < 6; i++) {
    const y = 0.1 + i * 0.11;
    for (const s of [-1, 1]) {
      p.add(cyl(0.06, 0.06, L + 0.16, 8), rnd.pick(LOGS), { x: hx, y, z: hz + s * (D / 2), rz: Math.PI / 2 });
      p.add(cyl(0.06, 0.06, D + 0.16, 8), rnd.pick(LOGS), { x: hx + s * (L / 2), y: y + 0.055, z: hz, rx: Math.PI / 2 });
    }
  }
  p.add(box(L - 0.06, 0.66, D - 0.06), M.woodDark, { x: hx, y: 0.4, z: hz });
  shingleGable(p, { x: hx, y: 0.78, z: hz, length: L + 0.1, width: D + 0.1, height: 0.5, rnd, tiles: MOSS_ROOF, endMaterial: M.wood });
  p.add(box(0.3, 0.46, 0.04), M.wood, { x: hx + 0.15, y: 0.28, z: hz + D / 2 + 0.07 });
  p.add(box(0.04, 0.04, 0.04), M.iron, { x: hx + 0.25, y: 0.3, z: hz + D / 2 + 0.1 });
  // Antlers over the door.
  for (const s of [-1, 1]) {
    p.add(cyl(0.012, 0.016, 0.2, 5), M.bone, { x: hx + 0.15 + s * 0.06, y: 0.66, z: hz + D / 2 + 0.1, rz: s * 0.7 });
    p.add(cyl(0.01, 0.012, 0.1, 5), M.bone, { x: hx + 0.15 + s * 0.12, y: 0.72, z: hz + D / 2 + 0.1, rz: s * 0.1 });
  }
  guildSign(p, { x: hx + L / 2 + 0.08, y: 0.62, z: hz + D / 2 - 0.05, kind: 'bow' });
  windowFrame(p, { x: hx - 0.35, y: 0.45, z: hz + D / 2 + 0.07, w: 0.18, h: 0.2 });
  // Archery butt: a straw disc on a stand, painted rings, three arrows.
  const bx = 0.55;
  const bz = 0.5;
  p.add(cyl(0.2, 0.2, 0.1, 16), THATCH[0], { x: bx, y: 0.32, z: bz, rx: Math.PI / 2 - 0.2 });
  p.add(cyl(0.12, 0.12, 0.105, 14), M.bannerRed, { x: bx, y: 0.32, z: bz + 0.005, rx: Math.PI / 2 - 0.2 });
  p.add(cyl(0.05, 0.05, 0.11, 10), M.bannerTrim, { x: bx, y: 0.32, z: bz + 0.008, rx: Math.PI / 2 - 0.2 });
  for (const s of [-1, 1]) p.add(box(0.035, 0.36, 0.035), M.woodDark, { x: bx + s * 0.16, y: 0.18, z: bz - 0.08, rx: -0.2 });
  for (const [ax, ay] of [[0.03, 0.04], [-0.07, -0.02], [0.08, -0.06]]) p.add(cyl(0.006, 0.006, 0.22, 4), M.woodLight, { x: bx + ax, y: 0.32 + ay, z: bz + 0.12, rx: Math.PI / 2 - 0.2 });
  // Woodpile.
  for (let i = 0; i < 5; i++) p.add(cyl(0.05, 0.05, 0.32, 7), rnd.pick(LOGS), { x: -0.62 + (i % 3) * 0.1, y: 0.06 + Math.floor(i / 3) * 0.09, z: 0.55, rx: Math.PI / 2 });
  groundDressing(p, { w: 1.8, d: 1.8, rnd, count: 8 });
  return p.build();
}

/**
 * The Rogues' Den: a narrow, leaning timber house with an overhanging upper floor, shuttered windows, a lantern on a
 * bracket and a dagger sign; crates and barrels piled by an alley door.
 */
function roguesDen() {
  const M = MATERIALS;
  const p = new Parts();
  const rnd = rng(71);
  p.add(box(1.94, 0.05, 1.94), M.dirt, { y: 0.025 });
  const hx = 0.1;
  const hz = -0.25;
  const L = 1.0;
  const D = 1.0;
  stoneBlocks(p, { x: hx, z: hz, y: 0.05, w: L + 0.04, d: D + 0.04, h: 0.14, rows: 1, rnd, stones: GREYSTONE });
  p.add(box(L, 0.46, D), M.plaster, { x: hx, y: 0.42, z: hz });
  timberFace(p, { x: hx, y: 0.42, z: hz + D / 2, w: L, h: 0.46, spacing: 0.33 });
  // The upper floor juts out over the street, a little askew.
  p.add(box(L + 0.12, 0.42, D + 0.1), M.plaster, { x: hx, y: 0.87, z: hz + 0.04, ry: 0.03 });
  timberFace(p, { x: hx, y: 0.87, z: hz + 0.04 + (D + 0.1) / 2, w: L + 0.12, h: 0.42, spacing: 0.3, ry: 0.03 });
  timberFace(p, { x: hx + (L + 0.12) / 2, y: 0.87, z: hz + 0.04, w: D + 0.1, h: 0.42, ry: Math.PI / 2 + 0.03, spacing: 0.35, braces: false });
  shingleGable(p, { x: hx, y: 1.08, z: hz + 0.04, length: L + 0.2, width: D + 0.2, height: 0.55, rnd, tiles: SLATE, ry: Math.PI / 2 });
  p.add(box(0.26, 0.4, 0.04), M.woodDark, { x: hx - 0.2, y: 0.25, z: hz + D / 2 + 0.02 });
  windowFrame(p, { x: hx + 0.22, y: 0.5, z: hz + D / 2 + 0.01, w: 0.16, h: 0.18 });
  for (const lx of [-0.25, 0.25]) windowFrame(p, { x: hx + lx, y: 0.92, z: hz + 0.04 + (D + 0.1) / 2 + 0.01, w: 0.16, h: 0.18 });
  guildSign(p, { x: hx + L / 2 + 0.05, y: 0.62, z: hz + D / 2 - 0.1, kind: 'dagger' });
  // A lantern on a bracket by the door.
  p.add(box(0.03, 0.03, 0.16), M.iron, { x: hx - 0.42, y: 0.58, z: hz + D / 2 + 0.08 });
  p.add(box(0.07, 0.1, 0.07), EMBER, { x: hx - 0.42, y: 0.5, z: hz + D / 2 + 0.15 });
  p.add(cone(0.06, 0.06, 4), M.iron, { x: hx - 0.42, y: 0.58, z: hz + D / 2 + 0.15, ry: Math.PI / 4 });
  crate(p, { x: -0.65, z: 0.35, s: 0.24, ry: 0.2 });
  crate(p, { x: -0.62, z: 0.35, y: 0.24, s: 0.18, ry: 0.6 });
  barrel(p, { x: -0.7, z: 0.7 });
  barrel(p, { x: 0.65, z: 0.6, r: 0.11, h: 0.26 });
  groundDressing(p, { w: 1.8, d: 1.8, rnd, count: 5 });
  return p.build();
}

/**
 * The Smithy: an open-fronted forge under a roof on posts, a stone hearth glowing at the back with its chimney
 * (smoke rises from it in game; see CHIMNEYS), an anvil on a stump, a quench trough, a grindstone and a rack of blades.
 */
function smithy() {
  const M = MATERIALS;
  const p = new Parts();
  const rnd = rng(73);
  p.add(box(1.94, 0.05, 1.94), M.dirt, { y: 0.025 });
  // Back wall and hearth.
  stoneBlocks(p, { x: 0, z: -0.62, y: 0.05, w: 1.5, d: 0.3, h: 0.7, rows: 3, rnd, stones: GREYSTONE });
  stoneBlocks(p, { x: -0.35, z: -0.35, y: 0.05, w: 0.5, d: 0.3, h: 0.3, rows: 1, rnd, stones: GREYSTONE });
  p.add(box(0.36, 0.05, 0.2), EMBER, { x: -0.35, y: 0.37, z: -0.33 });
  stoneBlocks(p, { x: -0.35, z: -0.62, y: 0.75, w: 0.36, d: 0.3, h: 0.75, rows: 3, rnd, stones: GREYSTONE });
  p.add(box(0.3, 0.06, 0.24), SOOT, { x: -0.35, y: 1.52, z: -0.62 });
  // Roof on four posts, open to the front.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.add(box(0.08, 0.8, 0.08), M.woodDark, { x: sx * 0.7, y: 0.45, z: sz > 0 ? 0.2 : -0.58 });
  for (const sx of [-1, 1]) p.add(box(0.08, 0.08, 0.86), M.beam, { x: sx * 0.7, y: 0.85, z: -0.19 });
  shingleGable(p, { y: 0.88, z: -0.19, length: 1.6, width: 1.0, height: 0.38, rnd, endMaterial: M.wood });
  // Anvil on a stump.
  p.add(cyl(0.12, 0.13, 0.22, 9), M.wood, { x: 0.2, y: 0.11, z: -0.05 });
  p.add(box(0.26, 0.07, 0.11), M.iron, { x: 0.2, y: 0.29, z: -0.05 });
  p.add(box(0.12, 0.06, 0.08), M.iron, { x: 0.2, y: 0.24, z: -0.05 });
  p.add(cone(0.05, 0.12, 6), M.iron, { x: 0.38, y: 0.3, z: -0.05, rz: -Math.PI / 2 });
  p.add(box(0.03, 0.03, 0.14), M.woodDark, { x: 0.12, y: 0.35, z: 0.02, ry: 0.4 }); // hammer
  p.add(box(0.06, 0.05, 0.05), M.iron, { x: 0.1, y: 0.35, z: 0.08, ry: 0.4 });
  // Quench trough and grindstone in the yard.
  p.add(box(0.46, 0.18, 0.2), M.woodDark, { x: -0.45, y: 0.09, z: 0.45 });
  p.add(box(0.4, 0.02, 0.15), M.glass, { x: -0.45, y: 0.18, z: 0.45 });
  wheel(p, { x: 0.55, y: 0.24, z: 0.5, r: 0.17, ry: Math.PI / 2 });
  for (const s of [-1, 1]) p.add(box(0.04, 0.26, 0.04), M.woodDark, { x: 0.55 + s * 0.1, y: 0.13, z: 0.5 });
  // Blades on a rack on the side wall.
  p.add(box(0.05, 0.04, 0.6), M.wood, { x: 0.74, y: 0.62, z: -0.2 });
  for (let i = 0; i < 4; i++) p.add(box(0.02, 0.34, 0.04), M.steel, { x: 0.76, y: 0.44, z: -0.42 + i * 0.14 });
  barrel(p, { x: 0.82, z: 0.8, r: 0.1, h: 0.24 });
  groundDressing(p, { w: 1.8, d: 1.8, rnd, count: 6 });
  return p.build();
}

/**
 * An outlaws' camp: two patched hide tents and a lean-to round a fire ring, a stake fence part way round, a rack of
 * stolen goods and a grey rag on a pole.
 */
function outlawCamp() {
  const M = MATERIALS;
  const p = new Parts();
  const rnd = rng(79);
  p.add(box(1.94, 0.04, 1.94), M.dirt, { y: 0.02 });
  // Tents: four-sided cones of hide, a pole poking out of the top.
  for (const [x, z, r, h] of [[-0.45, -0.4, 0.42, 0.75], [0.5, -0.45, 0.36, 0.65]]) {
    p.add(cone(r, h, 4), rnd.pick(TENT), { x, y: h / 2 + 0.04, z, ry: Math.PI / 4 + rnd.range(-0.2, 0.2) });
    p.add(cyl(0.015, 0.015, h * 0.3, 5), M.woodDark, { x, y: h + 0.1, z });
    p.add(box(r * 0.5, h * 0.5, 0.02), M.opening, { x, y: h * 0.25 + 0.04, z: z + r * 0.62, rx: -0.5 });
  }
  // Lean-to: a sloped hide roof on two posts.
  for (const s of [-1, 1]) p.add(box(0.05, 0.42, 0.05), M.woodDark, { x: -0.55 + s * 0.25, y: 0.21, z: 0.45 });
  p.add(box(0.62, 0.03, 0.5), TENT[1], { x: -0.55, y: 0.3, z: 0.3, rx: 0.5 });
  // The fire: a ring of stones, logs and embers.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    p.add(dodeca(0.05), rnd.pick(GREYSTONE), { x: 0.1 + Math.cos(a) * 0.16, y: 0.05, z: 0.15 + Math.sin(a) * 0.16, sy: 0.7 });
  }
  for (const a of [0, 1.1, 2.2]) p.add(cyl(0.025, 0.025, 0.24, 6), M.woodDark, { x: 0.1, y: 0.08, z: 0.15, rz: Math.PI / 2, ry: a });
  p.add(sphere(0.07, 8, 6), EMBER, { x: 0.1, y: 0.08, z: 0.15, sy: 0.6 });
  // Stakes along the back and one side.
  for (let i = 0; i < 9; i++) {
    const h = rnd.range(0.38, 0.5);
    p.add(cyl(0.035, 0.04, h, 6), rnd.pick(LOGS), { x: -0.85 + i * 0.21, y: h / 2, z: -0.88, rx: -0.15 });
    if (i > 3) p.add(cyl(0.035, 0.04, h, 6), rnd.pick(LOGS), { x: 0.88, y: h / 2, z: -0.85 + (i - 3) * 0.24, rz: -0.15 });
  }
  // Loot: a chest, sacks and a barrel.
  p.add(box(0.26, 0.16, 0.18), M.wood, { x: 0.55, y: 0.1, z: 0.45 });
  p.add(box(0.27, 0.03, 0.19), M.iron, { x: 0.55, y: 0.16, z: 0.45 });
  p.add(box(0.05, 0.05, 0.02), M.gold, { x: 0.55, y: 0.12, z: 0.55 });
  for (const [x, z] of [[0.75, 0.25], [0.3, 0.65]]) p.add(sphere(0.1, 8, 6), M.gambeson, { x, y: 0.08, z, sy: 0.8 });
  barrel(p, { x: 0.82, z: 0.7, r: 0.1, h: 0.24 });
  // The camp's rag on a pole.
  p.add(cyl(0.02, 0.025, 1.1, 6), M.woodDark, { x: -0.85, y: 0.55, z: 0.75 });
  p.add(box(0.3, 0.2, 0.01), M.bannerPale, { x: -0.7, y: 0.95, z: 0.75, rz: -0.08 });
  groundDressing(p, { w: 1.8, d: 1.8, rnd, count: 10 });
  return p.build();
}

const BUILDING_MODELS = { townHall, wall, wallJoint, archerTower, cannonTower, magicSpire, catapult, barracks, flagFort, gatehouse, warriorsHall, rangersLodge, roguesDen, smithy, outlawCamp };
/** Building types with a version built into a wall (see IN_WALL_SHAPES). */
export const IN_WALL_TYPES = [...Object.keys(IN_WALL_MODELS), 'gatehouse'];

/**
 * `opts` is model-specific: walls take `{ connections }`, wall joints `{ dir }`, and towers `{ inWall: shape }`
 * for the version built into a wall (see IN_WALL_SHAPES), with `stubs: false` for just the bastion (the baked
 * sprites draw the wall arms separately; see createWallArm).
 */
export function createBuildingModel(type, opts) {
  if (type === 'gatehouse') return gatehouse(opts);
  if (opts?.inWall) return IN_WALL_MODELS[type](opts.inWall, opts.stubs !== false);
  return BUILDING_MODELS[type](opts);
}

// ------------------------------------------------------------------ enemies
// The enemy army: men in blue-and-cream livery, and the siege engines they bring (the player's troops are the
// same men in red; see createEnemyModel). Men are rigs, so the baker can
// pose them for walk, attack and death frames (see poseEnemy):
//
//   root          (feet on the ground, faces +z; the catalogue turns it to each heading)
//   └ figure      (tips over when dying)
//     ├ legs[0..1] pivot at the hips
//     └ body       pivot at the hips: torso and head
//       ├ arms[0..1] pivot at the shoulders; arms[1] (right) holds the weapon, arms[0] the shield or bow
//       └ weapon     (pikemen only) pivots at the right hand, so the pike can be lowered to thrust
//
// Each part is built in its own Parts, in coordinates relative to its pivot. Siege engines are machines with a
// pose function of their own (userData.pose) and crews that are men rigs.

/** Frames baked per animation. */
export const ENEMY_ANIMS = { walk: 6, attack: 4, death: 4 };

function rig({ hipY, legX, buildLeg, buildBody, shoulder, buildArm, crown, attack = 'swing', scale = 1 }) {
  const root = new THREE.Group();
  const figure = new THREE.Group();
  figure.scale.setScalar(scale);
  root.add(figure);
  const legs = [-1, 1].map((s) => {
    const p = new Parts({ yOffset: hipY });
    buildLeg(p, s);
    const leg = p.build();
    leg.position.set(s * legX, hipY, 0);
    figure.add(leg);
    return leg;
  });
  const bp = new Parts({ yOffset: hipY });
  buildBody(bp);
  const body = bp.build();
  body.position.y = hipY;
  figure.add(body);
  const arms = [-1, 1].map((s) => {
    const p = new Parts({ yOffset: hipY + shoulder.y });
    buildArm(p, s);
    const arm = p.build();
    arm.position.set(s * shoulder.x, shoulder.y, shoulder.z);
    body.add(arm);
    return arm;
  });
  root.userData.rig = { figure, legs, body, arms, hipY, crown, attack, weapon: null };
  root.userData.body = body;
  return root;
}

// A man's proportions: hips, shoulders (relative to the hips) and the hand (relative to the shoulder).
const HIP = 0.34;
const SHOULDER = { x: 0.19, y: 0.33, z: 0 };
const HAND_Y = -0.25;
const HEAD_Y = 0.55;
const HEAD_R = 0.125;

// Men are seen 45 to 60 pixels tall, so they're built like the reference's soldiers: big heads under big
// helmets, broad shields and weapons, bold colour blocks, and few small parts (each one costs an ink line and
// muddies the figure). Their metal is matt: the bake has no surroundings for shiny steel to reflect, so it came
// out nearly black.
const KIT = {
  steel: std({ color: 0xc7ccd5, metalness: 0.18, roughness: 0.42 }),
  steelDark: std({ color: 0x8f96a2, metalness: 0.15, roughness: 0.5 }),
  mail: std({ color: 0xa4aab4, metalness: 0.12, roughness: 0.72 }),
  brass: std({ color: 0xe0b552, metalness: 0.15, roughness: 0.45 }),
  boots: std({ color: 0x5b3a22 }),
  belt: std({ color: 0x4a2f1c }),
  hood: std({ color: 0x7a5a38 }),
  wood: std({ color: 0x8a5a34 }),
};

/** The top half of a sphere (helmets and hoods). */
const dome = (r) => cached(`dome:${r}`, () => new THREE.SphereGeometry(r, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2));

function manLeg(p, { trousers = MATERIALS.leatherDark, boots = KIT.boots, greave = null } = {}) {
  p.add(capsule(0.056, 0.19), trousers, { y: -0.15 });
  p.add(rbox(0.11, 0.08, 0.17, 0.025), boots, { y: -0.3, z: 0.025 });
  if (greave) p.add(cyl(0.064, 0.058, 0.16, 10), greave, { y: -0.19 });
}

/** Torso, belt and bare head (pivot at the hips). `coat`: the tabard or padded jacket over `under`. */
function manBody(p, { coat, under = KIT.mail, stripe = MATERIALS.liveryTrim, skirt = coat }) {
  const M = MATERIALS;
  p.add(capsule(0.125, 0.15), under, { y: 0.21 });
  p.add(rbox(0.32, 0.31, 0.26, 0.06), coat, { y: 0.2 });
  p.add(cyl(0.15, 0.19, 0.16, 12), skirt, { y: 0 });
  p.add(box(0.33, 0.05, 0.27), KIT.belt, { y: 0.07 }); // belt
  p.add(box(0.06, 0.05, 0.02), KIT.brass, { y: 0.07, z: 0.135 }); // buckle
  if (stripe) p.add(box(0.09, 0.28, 0.01), stripe, { y: 0.2, z: 0.132 });
  for (const s of [-1, 1]) p.add(sphere(0.08, 10, 7), under, { x: s * 0.165, y: 0.33 });
  p.add(cyl(0.055, 0.055, 0.07, 8), M.skin, { y: 0.41 }); // neck
  p.add(sphere(HEAD_R, 14, 10), M.skin, { y: HEAD_Y });
}

function manArm(p, { sleeve = KIT.mail, hand = MATERIALS.skin } = {}) {
  p.add(capsule(0.048, 0.16), sleeve, { y: -0.12 });
  p.add(sphere(0.05, 8, 6), hand, { y: HAND_Y });
}

/** A rounded steel cap with a broad rim and a nose guard. */
function nasalHelm(p) {
  p.add(dome(HEAD_R + 0.022), KIT.steel, { y: HEAD_Y + 0.015 });
  p.add(torus(HEAD_R + 0.02, 0.02, 16), KIT.steelDark, { y: HEAD_Y + 0.015, rx: Math.PI / 2 });
  p.add(box(0.034, 0.1, 0.024), KIT.steel, { y: HEAD_Y - 0.03, z: HEAD_R + 0.012 });
  p.add(box(0.03, 0.05, 0.03), KIT.steelDark, { y: HEAD_Y + HEAD_R + 0.03 }); // the crest knob
}

/** A wide-brimmed kettle hat over a padded coif. */
function kettleHat(p) {
  p.add(dome(HEAD_R + 0.02), KIT.steel, { y: HEAD_Y + 0.02 });
  p.add(cyl(0.23, 0.21, 0.025, 16), KIT.steel, { y: HEAD_Y + 0.025 });
  p.add(torus(0.22, 0.014, 18), KIT.steelDark, { y: HEAD_Y + 0.025, rx: Math.PI / 2 });
}

/** A sword in the hand, pointing up and forward so a swing (see poseMan) brings it down in front. */
function sword(p, len = 0.38) {
  const M = MATERIALS;
  const tilt = 0.6;
  const at = (d) => ({ y: HAND_Y + Math.cos(tilt) * d, z: Math.sin(tilt) * d, rx: tilt });
  p.add(box(0.064, len, 0.022), KIT.steel, at(0.06 + len / 2));
  p.add(cone(0.032, 0.08, 4), KIT.steel, { ...at(0.06 + len + 0.04), sz: 0.35 }); // the point
  p.add(box(0.18, 0.032, 0.042), KIT.brass, at(0.05));
  p.add(cyl(0.022, 0.022, 0.09, 6), M.leatherDark, at(0));
  p.add(sphere(0.032, 8, 6), KIT.brass, at(-0.06));
}

/** A big round shield in the side's colours, quartered by a cream cross, with a steel rim and boss. */
function roundShield(p) {
  const M = MATERIALS;
  const at = { x: -0.075, y: -0.15, z: 0.075 };
  const r = 0.2;
  p.add(cyl(r, r, 0.034, 20), M.livery, { ...at, rx: Math.PI / 2 });
  p.add(torus(r, 0.02, 20), KIT.steelDark, at);
  p.add(box(0.07, r * 1.9, 0.01), M.liveryTrim, { ...at, z: at.z + 0.02 });
  p.add(box(r * 1.9, 0.07, 0.01), M.liveryTrim, { ...at, z: at.z + 0.02 });
  p.add(sphere(0.055, 10, 7), KIT.steel, { ...at, z: at.z + 0.024, sz: 0.7 });
}

function swordsman() {
  return rig({
    hipY: HIP,
    legX: 0.08,
    buildLeg: (p) => manLeg(p),
    buildBody: (p) => {
      manBody(p, { coat: MATERIALS.livery, skirt: KIT.mail });
      nasalHelm(p);
    },
    shoulder: SHOULDER,
    buildArm: (p, s) => {
      manArm(p);
      if (s < 0) roundShield(p);
      else sword(p);
    },
    crown: { y: HEAD_Y + 0.17, z: 0 },
  });
}

function pikeman() {
  const M = MATERIALS;
  const g = rig({
    hipY: HIP,
    legX: 0.08,
    buildLeg: (p) => manLeg(p, { trousers: M.livery }),
    buildBody: (p) => {
      manBody(p, { coat: M.gambeson, under: M.leather, stripe: M.livery });
      kettleHat(p);
    },
    shoulder: SHOULDER,
    buildArm: (p) => manArm(p, { sleeve: M.gambeson }),
    attack: 'thrust',
    crown: { y: HEAD_Y + 0.16, z: 0 },
  });
  // The pike pivots at the right hand, so it can be carried upright and lowered to thrust.
  const hand = { x: SHOULDER.x, y: SHOULDER.y + HAND_Y, z: 0.03 };
  const p = new Parts({ yOffset: HIP + hand.y });
  p.add(cyl(0.024, 0.026, 1.6, 6), KIT.wood, { y: 0.45 });
  p.add(cone(0.05, 0.22, 4), KIT.steel, { y: 1.36, ry: Math.PI / 4 });
  p.add(box(0.02, 0.16, 0.06), KIT.steelDark, { y: 1.2 }); // langets
  p.add(box(0.01, 0.12, 0.1), M.livery, { y: 1.1, z: -0.06 }); // a pennon below the head
  const pike = p.build();
  pike.position.set(hand.x, hand.y, hand.z);
  pike.userData.rest = pike.position.clone();
  g.userData.rig.body.add(pike);
  g.userData.rig.weapon = pike;
  return g;
}

const bowArc = cached('bowArc', () => new THREE.TorusGeometry(0.23, 0.02, 6, 14, Math.PI));

function bowman() {
  const M = MATERIALS;
  return rig({
    hipY: HIP,
    legX: 0.075,
    buildLeg: (p) => manLeg(p, { trousers: M.leather }),
    buildBody: (p) => {
      manBody(p, { coat: M.gambeson, under: M.leather, stripe: M.livery });
      // Hood with a peak, and a short cape in the livery.
      p.add(dome(HEAD_R + 0.02), KIT.hood, { y: HEAD_Y + 0.005 });
      p.add(cone(0.06, 0.2, 6), KIT.hood, { y: HEAD_Y + 0.05, z: -0.13, rx: -1.15 });
      p.add(cyl(0.13, 0.22, 0.11, 14), M.livery, { y: 0.38 });
      // Quiver on the back, fletchings showing.
      p.add(cyl(0.05, 0.045, 0.28, 8), M.leather, { x: 0.07, y: 0.26, z: -0.16, rx: -0.25, rz: 0.3 });
      for (const dx of [-0.025, 0.025]) p.add(box(0.04, 0.07, 0.01), M.liveryTrim, { x: 0.12 + dx, y: 0.43, z: -0.2, rz: 0.3 });
    },
    shoulder: SHOULDER,
    buildArm: (p, s) => {
      manArm(p, { sleeve: M.gambeson });
      // The bow lies along the arm's z, so it stands upright when the arm is raised to shoot: a half-ring
      // bulging away from the body, gripped at its middle, with the string across its ends.
      if (s > 0) return;
      const bulge = 0.11;
      p.add(bowArc, KIT.wood, { y: HAND_Y + bulge, sy: bulge / 0.23, rx: Math.PI, ry: Math.PI / 2 });
      p.add(box(0.008, 0.008, 0.46), M.liveryTrim, { y: HAND_Y + bulge });
    },
    attack: 'shoot',
    crown: { y: HEAD_Y + 0.16, z: 0 },
  });
}

function knight() {
  const M = MATERIALS;
  return rig({
    hipY: HIP,
    legX: 0.085,
    buildLeg: (p) => manLeg(p, { trousers: KIT.mail, boots: KIT.steelDark, greave: KIT.steel }),
    buildBody: (p) => {
      manBody(p, { coat: M.livery, under: KIT.steel });
      for (const s of [-1, 1]) p.add(sphere(0.1, 12, 8), KIT.steel, { x: s * 0.175, y: 0.34, sy: 0.75 }); // pauldrons
      // Great helm with a visor slit, a brass band and a tall plume.
      const r = HEAD_R + 0.015;
      p.add(cyl(r, r, 0.22, 14), KIT.steel, { y: HEAD_Y + 0.01 });
      p.add(cyl(r * 0.72, r, 0.05, 14), KIT.steel, { y: HEAD_Y + 0.145 });
      p.add(box(0.2, 0.026, 0.02), M.opening, { y: HEAD_Y + 0.035, z: r - 0.004 });
      p.add(box(0.024, 0.11, 0.022), KIT.steelDark, { y: HEAD_Y - 0.03, z: r });
      p.add(cyl(r + 0.006, r + 0.006, 0.03, 14), KIT.brass, { y: HEAD_Y + 0.09 });
      p.add(cone(0.07, 0.28, 8), M.liveryTrim, { y: HEAD_Y + 0.3, z: -0.03, rx: -0.25 });
    },
    shoulder: { ...SHOULDER, x: 0.21 },
    buildArm: (p, s) => {
      manArm(p, { sleeve: KIT.steel, hand: KIT.steelDark });
      if (s > 0) {
        sword(p, 0.48);
        return;
      }
      // Kite shield in the livery with a cream cross and a brass rim.
      const at = { x: -0.075, y: -0.17, z: 0.085 };
      p.add(rbox(0.28, 0.4, 0.04, 0.02), M.livery, at);
      p.add(box(0.065, 0.34, 0.01), M.liveryTrim, { ...at, z: at.z + 0.022 });
      p.add(box(0.22, 0.065, 0.01), M.liveryTrim, { ...at, y: at.y + 0.06, z: at.z + 0.022 });
      for (const sx of [-1, 1]) p.add(box(0.016, 0.4, 0.012), KIT.brass, { ...at, x: at.x + sx * 0.135, z: at.z + 0.016 });
    },
    scale: 1.12,
    crown: { y: HEAD_Y + 0.19, z: 0 },
  });
}

/** A siege engine's crewman (a men rig in a padded jacket). Placed by the machine, which poses him. */
function crewman() {
  const M = MATERIALS;
  return rig({
    hipY: HIP,
    legX: 0.08,
    buildLeg: (p) => manLeg(p, { trousers: M.livery }),
    buildBody: (p) => {
      manBody(p, { coat: M.gambeson, under: M.leather, stripe: M.livery });
      kettleHat(p);
    },
    shoulder: SHOULDER,
    buildArm: (p) => manArm(p, { sleeve: M.gambeson }),
  });
}

/** The crew walk (pushing, arms forward) or brace while the engine works. */
function poseCrew(crew, anim, frame) {
  for (const [i, c] of crew.entries()) {
    const rig = c.userData.rig;
    if (anim === 'walk') {
      poseMan(rig, 'walk', (frame + i * 3) % ENEMY_ANIMS.walk);
      rig.body.rotation.x = 0.3;
    } else {
      poseMan(rig, 'walk', 0);
      rig.legs[0].rotation.x = -0.35;
      rig.legs[1].rotation.x = 0.3;
      rig.body.rotation.x = anim === 'attack' ? [0.1, 0.25, 0.3, -0.1][frame] : 0.2;
    }
    for (const arm of rig.arms) arm.rotation.x = -1.25;
  }
}

/** A small blue flag on a pole, flown from a siege engine. */
function engineFlag(p, { x, y, z }) {
  const M = MATERIALS;
  p.add(cyl(0.015, 0.015, 0.7, 6), M.woodDark, { x, y: y + 0.35, z });
  p.add(box(0.01, 0.16, 0.24), M.livery, { x, y: y + 0.6, z: z - 0.12 });
  p.add(box(0.012, 0.035, 0.24), M.liveryTrim, { x, y: y + 0.6, z: z - 0.12 });
}

/** Battering ram: a hide-roofed shed on wheels with an iron-headed log slung inside, pushed by its crew. */
function ram() {
  const M = MATERIALS;
  const root = new THREE.Group();
  const figure = new THREE.Group();
  root.add(figure);
  const p = new Parts();
  const L = 1.3;
  const W = 0.74;
  for (const sx of [-1, 1]) {
    p.add(box(0.1, 0.1, L), M.wood, { x: (sx * W) / 2, y: 0.28 });
    for (const sz of [-0.42, 0.42]) wheel(p, { x: sx * (W / 2 + 0.08), y: 0.17, z: sz, r: 0.16 });
    for (const sz of [-0.58, 0, 0.58]) p.add(box(0.08, 0.62, 0.08), M.woodDark, { x: (sx * W) / 2, y: 0.6, z: sz });
    p.add(box(0.09, 0.09, L), M.wood, { x: (sx * W) / 2, y: 0.92 });
    // Hides over the roof, lashed down.
    p.add(box(0.5, 0.05, L + 0.14), M.hide, { x: sx * 0.2, y: 1.07, rz: -sx * 0.62 });
    for (const sz of [-0.35, 0.35]) p.add(box(0.5, 0.012, 0.03), M.rope, { x: sx * 0.2, y: 1.1, z: sz, rz: -sx * 0.62 });
  }
  for (const sz of [-0.58, 0.58]) p.add(box(W, 0.08, 0.08), M.wood, { y: 0.28, z: sz });
  p.add(box(0.08, 0.08, L + 0.16), M.woodDark, { y: 1.22 });
  engineFlag(p, { x: -W / 2, y: 0.95, z: -0.58 });
  figure.add(p.build());

  // The log hangs from the roof beams on ropes and swings along z.
  const lp = new Parts({ yOffset: 0.6 });
  lp.add(cyl(0.11, 0.11, 1.5, 10), LOGS[2], { z: 0.02, rx: Math.PI / 2 });
  lp.add(cyl(0.13, 0.08, 0.22, 10), M.iron, { z: 0.85, rx: Math.PI / 2 });
  for (const z of [-0.35, 0.35]) {
    lp.add(torus(0.114, 0.02, 12), M.iron, { z });
    lp.add(box(0.02, 0.3, 0.02), M.rope, { y: 0.2, z });
  }
  const log = lp.build();
  log.position.y = 0.6;
  figure.add(log);

  const crew = [
    [-0.25, -0.3],
    [0.25, 0.12],
  ].map(([x, z]) => {
    const c = crewman();
    c.scale.setScalar(0.85);
    c.position.set(x, 0, z);
    figure.add(c);
    return c;
  });

  root.userData.pose = (anim, frame) => {
    const n = ENEMY_ANIMS[anim];
    figure.rotation.set(0, 0, 0);
    figure.position.set(0, 0, 0);
    log.position.set(0, 0.6, 0);
    poseCrew(crew, anim, frame);
    if (anim === 'attack') {
      // Drawn back, further, then swung into the wall (the blow lands on the last frame).
      log.position.z = [-0.08, -0.24, -0.32, 0.3][frame];
    } else if (anim === 'death') {
      // The shed lurches over onto one side.
      const t = ease((frame + 1) / n);
      figure.rotation.set(-0.2 * t, 0, -0.95 * t);
      figure.position.x = 0.25 * t;
      log.position.y = 0.6 - 0.25 * t;
    }
  };
  return root;
}

/** Siege catapult: the catapult on its wheeled frame (as the player's), a flag, and two men pushing. */
function mangonel() {
  const root = new THREE.Group();
  const figure = new THREE.Group();
  root.add(figure);
  addCatapultTurret(figure, 0);
  const { arm, ammo } = figure.userData;
  const p = new Parts();
  engineFlag(p, { x: -0.36, y: 0.34, z: -0.62 });
  figure.add(p.build());
  const crew = [-0.66, 0.66].map((x, i) => {
    const c = crewman();
    c.scale.setScalar(0.9);
    c.position.set(x, 0, -0.2 + i * 0.1);
    figure.add(c);
    return c;
  });
  root.userData.pose = (anim, frame) => {
    const n = ENEMY_ANIMS[anim];
    figure.rotation.set(0, 0, 0);
    figure.position.set(0, 0, 0);
    poseCrew(crew, anim, frame);
    // Arm: 1.9 thrown, -0.35 wound down and loaded (see poseArm in spriteCatalog.js).
    arm.rotation.x = -0.35;
    ammo.visible = true;
    if (anim === 'attack') {
      // Just thrown → winding down → loaded → straining (the stone flies after the last frame).
      arm.rotation.x = [1.9, 0.8, -0.32, -0.4][frame];
      ammo.visible = frame >= 2;
    } else if (anim === 'death') {
      const t = ease((frame + 1) / n);
      figure.rotation.set(0.15 * t, 0, 0.8 * t);
      figure.position.x = -0.2 * t;
      arm.rotation.x = 0.4 + t;
      ammo.visible = false;
    }
  };
  return root;
}

/** Realm's rogue: a hooded cutpurse in dark leather and a short cape, a long knife in each hand. */
function rogue() {
  const M = MATERIALS;
  const knife = (p) => {
    const tilt = 0.6;
    const at = (d) => ({ y: HAND_Y + Math.cos(tilt) * d, z: Math.sin(tilt) * d, rx: tilt });
    p.add(box(0.045, 0.24, 0.016), KIT.steel, at(0.15));
    p.add(box(0.1, 0.024, 0.032), KIT.brass, at(0.04));
  };
  return rig({
    hipY: HIP,
    legX: 0.075,
    buildLeg: (p) => manLeg(p, { trousers: M.leatherDark, boots: KIT.boots }),
    buildBody: (p) => {
      manBody(p, { coat: M.leatherDark, under: M.leather, stripe: M.livery });
      p.add(dome(HEAD_R + 0.02), M.hood, { y: HEAD_Y + 0.005 });
      p.add(cone(0.065, 0.22, 6), M.hood, { y: HEAD_Y + 0.04, z: -0.13, rx: -1.2 });
      p.add(box(0.22, 0.06, 0.02), M.hood, { y: HEAD_Y - 0.06, z: HEAD_R - 0.01 }); // a scarf over the mouth
      p.add(cyl(0.13, 0.21, 0.22, 14), M.livery, { y: 0.3, z: -0.03 }); // cape
      p.add(sphere(0.055, 8, 6), M.leather, { x: 0.17, y: 0.05, z: 0.08 }); // purse
    },
    shoulder: SHOULDER,
    buildArm: (p) => {
      manArm(p, { sleeve: M.leather });
      knife(p);
    },
    crown: { y: HEAD_Y + 0.17, z: 0 },
  });
}

const ENEMY_MODELS = { swordsman, pikeman, archer: bowman, knight, ram, mangonel, rogue };

/**
 * Each side's colours, worn as hints rather than head to toe: the coat or cape, the shield's face, a stripe, a
 * plume, an engine's flag. The enemy army wears blue and cream; the player's troops (see TROOPS) red and straw gold.
 */
export const TEAMS = ['blue', 'red', 'neutral'];
const LIVERIES = {
  blue: { livery: MATERIALS.livery, liveryTrim: MATERIALS.liveryTrim },
  red: { livery: std({ color: 0x9a382a }), liveryTrim: std({ color: 0xe0c58a }) },
  // Conquest's bandits: dun and bone, no one's colours.
  neutral: { livery: std({ color: 0x5c5346 }), liveryTrim: std({ color: 0xcdbf9c }) },
};

/** A man or siege engine of `type`, in `team`'s livery (the models read MATERIALS.livery while they're built). */
export function createEnemyModel(type, elite = false, team = 'blue') {
  const saved = { livery: MATERIALS.livery, liveryTrim: MATERIALS.liveryTrim };
  Object.assign(MATERIALS, LIVERIES[team]);
  try {
    return dressEnemy(ENEMY_MODELS[type](), elite);
  } finally {
    Object.assign(MATERIALS, saved);
  }
}

function dressEnemy(g, elite) {
  if (elite) {
    // A warlord: 1.3× size and a gold crown on the helm.
    g.scale.setScalar(1.3);
    const crown = new Parts({ shade: false });
    crown.add(cyl(0.12, 0.13, 0.07, 10), MATERIALS.gold);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      crown.add(cone(0.028, 0.08, 4), MATERIALS.gold, { x: Math.cos(a) * 0.115, y: 0.07, z: Math.sin(a) * 0.115 });
    }
    const c = crown.build();
    const { y, z } = g.userData.rig.crown;
    c.position.set(0, y, z);
    g.userData.body.add(c);
  }
  return g;
}

const ease = (t) => t * t * (3 - 2 * t);

/**
 * Pose an enemy for frame `frame` of `anim` ('walk', 'attack' or 'death'; see ENEMY_ANIMS). Siege engines pose
 * themselves (userData.pose); men are posed by poseMan.
 */
export function poseEnemy(model, anim, frame) {
  if (model.userData.pose) model.userData.pose(anim, frame);
  else poseMan(model.userData.rig, anim, frame);
  return model;
}

/**
 *  - walk: a full stride over the frames (legs and arms swing, the body bobs);
 *  - attack, by the rig's `attack` style (the blow or shot lands on the last frame, as it does in the sim):
 *      swing:  ready → wind up → raised → strike;
 *      thrust: the pike lowered → drawn back → braced → thrust;
 *      shoot:  nock → raise the bow → draw → full draw, turned side-on;
 *  - death: topples over (backwards and sideways), arms flung up.
 */
function poseMan(rig, anim, frame) {
  const { figure, legs, body, arms, hipY, weapon, attack } = rig;
  const n = ENEMY_ANIMS[anim];
  figure.rotation.set(0, 0, 0);
  body.rotation.set(0, 0, 0);
  body.position.y = hipY;
  for (const part of [...legs, ...arms]) part.rotation.set(0, 0, 0);
  if (weapon) {
    weapon.rotation.set(0.15, 0, 0);
    weapon.position.copy(weapon.userData.rest);
  }
  if (anim === 'walk') {
    const a = (frame / n) * Math.PI * 2;
    const swing = Math.sin(a);
    legs[0].rotation.x = swing * 0.6;
    legs[1].rotation.x = -swing * 0.6;
    arms[0].rotation.x = -swing * (attack === 'swing' ? 0.3 : 0.5);
    arms[1].rotation.x = weapon ? -0.35 : swing * 0.3;
    body.position.y = hipY + Math.abs(Math.cos(a)) * hipY * 0.1;
    body.rotation.x = 0.06;
    return;
  }
  if (anim === 'death') {
    // Topple diagonally (backwards and to one side), so the fall reads from any heading in the iso view.
    const t = ease((frame + 1) / n);
    figure.rotation.set(-1.05 * t, 0, 1.05 * t);
    arms[0].rotation.x = -1.6 * t;
    arms[1].rotation.x = -1.2 * t;
    legs[0].rotation.x = 0.35 * t;
    legs[1].rotation.x = -0.15 * t;
    if (weapon) weapon.rotation.x = 0.15 + 1.2 * t;
    return;
  }
  legs[0].rotation.x = -0.25;
  legs[1].rotation.x = 0.2;
  if (attack === 'thrust') {
    weapon.rotation.x = [0.9, 1.45, 1.45, 1.52][frame];
    weapon.position.z = weapon.userData.rest.z + [0, -0.12, -0.16, 0.24][frame];
    arms[1].rotation.x = [-0.6, -0.8, -0.75, -1.3][frame];
    arms[0].rotation.x = [-0.7, -1.0, -0.95, -1.4][frame];
    body.rotation.x = [0.05, -0.06, -0.1, 0.25][frame];
  } else if (attack === 'shoot') {
    arms[0].rotation.x = [-0.9, -1.45, -1.55, -1.57][frame];
    arms[1].rotation.x = [-0.6, -1.35, -1.6, -1.65][frame];
    arms[1].rotation.z = [0, 0.2, 0.45, 0.55][frame];
    body.rotation.y = [0, 0.2, 0.35, 0.4][frame];
  } else {
    arms[1].rotation.x = [-0.5, -1.6, -2.4, 0.55][frame];
    arms[0].rotation.x = frame === 3 ? -0.2 : -0.6;
    body.rotation.x = [0.05, -0.08, -0.15, 0.3][frame];
  }
}

// ------------------------------------------------------------------ projectiles (drawn live)

export function createProjectileModel(kind) {
  const p = new Parts({ shade: false });
  if (kind === 'cannonball') return p.add(sphere(0.15), MATERIALS.cannonball).build();
  if (kind === 'boulder') return p.add(dodeca(0.22), MATERIALS.boulder).build();
  // Arrow points along +z so Object3D.lookAt() aims it at its destination.
  return p
    .add(box(0.035, 0.035, 0.5), MATERIALS.woodDark)
    .add(cone(0.05, 0.1, 4), MATERIALS.iron, { z: 0.29, rx: Math.PI / 2 })
    .add(box(0.1, 0.02, 0.1), MATERIALS.bannerRed, { z: -0.22 })
    .build();
}

// ------------------------------------------------------------------ bridges
// A narrow plank footbridge over a ford, in tile-long pieces: 'mid' over the water (log piers, stringers, a
// planked deck and post-and-rail sides) and the two ends, 'start' (on the bank at the -x end) and 'end' (+x),
// which ramp down onto the ground. Built along x; the catalogue turns it for bridges along z.

const DECK = 0.3;

function bridgePiece(part) {
  const M = MATERIALS;
  const p = new Parts();
  const rnd = rng(['mid', 'start', 'end'].indexOf(part) * 19 + 3);
  const half = 0.36; // half the deck's width
  if (part === 'mid') {
    for (const sz of [-1, 1]) {
      p.add(cyl(0.06, 0.07, DECK + 0.25, 8), rnd.pick(LOGS), { x: 0, y: (DECK + 0.25) / 2 - 0.2, z: sz * (half - 0.04) }); // pier
      p.add(box(1.0, 0.07, 0.07), M.woodDark, { y: DECK - 0.07, z: sz * (half - 0.08) }); // stringer
    }
    for (let i = 0; i < 7; i++) {
      const x = -0.5 + (i + 0.5) / 7;
      p.add(box(1 / 7 - 0.018, 0.04, 2 * half + rnd.range(-0.03, 0.03)), rnd.pick([M.wood, M.woodLight, M.wood]), { x, y: DECK, z: rnd.range(-0.015, 0.015), ry: rnd.range(-0.03, 0.03) });
    }
    for (const sz of [-1, 1]) {
      for (const x of [-0.45, 0.05]) p.add(box(0.05, 0.36, 0.05), M.woodDark, { x, y: DECK + 0.18, z: sz * half });
      p.add(box(1.0, 0.045, 0.04), M.wood, { y: DECK + 0.33, z: sz * half, rz: rnd.range(-0.03, 0.03) });
    }
  } else {
    // A ramp from the deck down to the ground, over the bank tile; the high side faces the water.
    const dir = part === 'start' ? 1 : -1; // where the water is
    const n = 6;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n; // 0 at the outer (low) end, 1 at the water
      const x = dir * (-0.5 + t);
      p.add(box(1 / n - 0.02, 0.04, 2 * half + rnd.range(-0.03, 0.03)), rnd.pick([M.wood, M.woodLight]), { x, y: 0.05 + t * (DECK - 0.05), z: rnd.range(-0.015, 0.015), rz: dir * 0.28 });
    }
    for (const sz of [-1, 1]) {
      p.add(box(0.06, 0.5, 0.06), M.woodDark, { x: -dir * 0.45, y: 0.25, z: sz * half }); // end post, on the bank
      p.add(box(0.95, 0.045, 0.04), M.wood, { x: 0, y: (0.45 + DECK + 0.33) / 2, z: sz * half, rz: dir * Math.atan2(DECK + 0.33 - 0.45, 0.95) });
      p.add(box(0.06, 0.06, 0.12), M.woodDark, { x: -dir * 0.45, y: 0.03, z: sz * (half - 0.04) }); // sill
    }
    for (let i = 0; i < 3; i++) p.add(cone(0.035, rnd.range(0.12, 0.2), 4), M.grass, { x: -dir * rnd.range(0.1, 0.4), y: 0.07, z: (rnd.next() < 0.5 ? -1 : 1) * rnd.range(0.38, 0.48), rz: rnd.range(-0.4, 0.4) });
  }
  return p.build();
}

export const BRIDGE_PARTS = ['mid', 'start', 'end'];

/** One piece of a footbridge running along `axis` ('x' or 'z'). */
export function createBridgePiece(part, axis) {
  const g = new THREE.Group();
  const piece = bridgePiece(part);
  if (axis === 'z') piece.rotation.y = -Math.PI / 2; // +x turns to +z, so 'start' stays at the low end
  g.add(piece);
  return g;
}

// ------------------------------------------------------------------ scenery

// Scenery after the reference's "Environmental" sheet: chunky, blocky olive trees and big pale sandstone
// boulders with flat faces.
const LEAF_COLORS = {
  oak: [
    ['#76882e', '#8c9c3a', '#5e6e24'],
    ['#6c8230', '#82963c', '#566a26'],
    ['#808c30', '#96a03e', '#666e26'],
  ],
  pine: [
    ['#6e8632', '#86a03e'],
    ['#627a2e', '#7a9439'],
    ['#78903a', '#90a848'],
  ],
  birch: [
    ['#8a9c3c', '#a0ae48', '#70822e'],
    ['#94a03c', '#aab24a', '#788630'],
    ['#82983a', '#98ac46', '#6a7e2e'],
  ],
  spruce: [
    ['#4e6a2c', '#62803a'],
    ['#48622e', '#5c783a'],
    ['#56702e', '#6a883c'],
  ],
  beech: [
    ['#5e7a2a', '#74903a', '#4a6222'],
    ['#66802c', '#7c963c', '#506624'],
    ['#587428', '#6e8a36', '#465e20'],
  ],
};
const TRUNK = std({ map: speckleTexture('#7a4529', 0.12) });
const TRUNK_DARK = std({ color: 0x5a321c });
const BIRCH_BARK = std({ color: 0xfaf4e6, roughness: 0.8 });
const BIRCH_MARK = std({ color: 0x2e2a26 });
const DEADWOOD = std({ color: 0xa09280 });
const MUSHROOM = std({ color: 0xc8502e });

/** Fisher–Yates with the model's own randomness (so every bake is identical). */
function shuffled(rnd, arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd.next() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * A clump of leaves after the reference's blocky trees: a crisp main block with smaller blocks stepped out of its
 * sides and stacked on its top on a coarse grid (as if built of a few big voxels), lit from above: the top blocks
 * lighter, a darker band underneath. Small bevels, so every step catches an ink line.
 */
function leafClump(p, rnd, { x = 0, y, z = 0, w, h, d, ry = 0, colors, sides = 3, tops = 2 }) {
  const [mid, light, dark] = colors;
  const at = (lx, lz) => place(x, z, ry, lx, lz);
  const bev = (a, b, c) => Math.min(0.055, Math.min(a, b, c) * 0.13);
  const block = (lx, ly, lz, bw, bh, bd, color) => p.add(wbox(bw, bh, bd, bev(bw, bh, bd)), foliage(color), { ...at(lx, lz), y: y + ly, ry });
  block(0, 0, 0, w, h, d, mid);
  // The shaded underside: a slightly smaller block hanging out of the bottom.
  block(rnd.range(-0.04, 0.04), -h * 0.46, rnd.range(-0.04, 0.04), w * 0.84, h * 0.28, d * 0.84, dark);
  // Side steps, pushed half out of the faces, at a few grid heights and offsets.
  for (const [fx, fz] of shuffled(rnd, [[1, 0], [-1, 0], [0, 1], [0, -1]]).slice(0, sides)) {
    const sw = w * rnd.range(0.42, 0.56);
    const sh = h * rnd.range(0.46, 0.62);
    const sd = d * rnd.range(0.42, 0.56);
    const lift = rnd.pick([-0.2, -0.08, 0.06]) * h;
    const across = rnd.pick([-0.22, 0, 0.22]);
    const lx = fx ? fx * (w / 2 + sw * 0.08) : across * w;
    const lz = fz ? fz * (d / 2 + sd * 0.08) : across * d;
    block(lx, lift, lz, sw, sh, sd, lift > 0 ? mid : rnd.pick([mid, dark]));
  }
  // Stepped top: blocks sitting half sunk into the top face, sometimes one more on top of the first.
  for (let i = 0; i < tops; i++) {
    const tw = w * rnd.range(0.46, 0.62);
    const th = h * rnd.range(0.34, 0.46);
    const td = d * rnd.range(0.46, 0.62);
    const lx = rnd.pick([-0.2, 0, 0.2]) * w;
    const lz = rnd.pick([-0.2, 0, 0.2]) * d;
    const ly = h / 2 + th * (0.22 + i * 0.12);
    block(lx, ly, lz, tw, th, td, light);
    if (i === 0 && rnd.next() < 0.6) block(lx + rnd.range(-0.05, 0.05), ly + th * 0.72, lz + rnd.range(-0.05, 0.05), tw * 0.56, th * 0.62, td * 0.56, light);
  }
}

/** A trunk that thickens at the foot, with roots splayed into the ground, a few in shadow. */
function trunk(p, rnd, { h, r = 0.11, ry = 0, roots = 3 }) {
  p.add(frustum(r * 2.2, r * 1.6, h), TRUNK, { y: h / 2, ry });
  p.add(frustum(r * 3, r * 2.2, 0.16), TRUNK, { y: 0.08, ry });
  for (let i = 0; i < roots; i++) {
    const a = ry + (i / roots) * Math.PI * 2 + rnd.range(-0.4, 0.4);
    const len = rnd.range(0.2, 0.3);
    p.add(box(len, 0.08, 0.09), i % 2 ? TRUNK : TRUNK_DARK, { x: Math.cos(a) * (r + len * 0.3), y: 0.04, z: -Math.sin(a) * (r + len * 0.3), ry: a, rz: -0.25 });
  }
}

function oak(p, rnd, v) {
  const colors = LEAF_COLORS.oak[v];
  const ry = rnd.range(0, Math.PI / 2);
  trunk(p, rnd, { h: 1.05, ry });
  p.add(box(0.09, 0.34, 0.09), TRUNK, { x: 0.12, y: 0.86, rz: -0.6 }); // a bough into the crown
  leafClump(p, rnd, { y: 1.42, w: 1.0, h: 0.74, d: 0.94, ry, colors, sides: 3, tops: 2 });
}

/** Square tiers (the reference's stacked pyramids), turned so two faces show: one lit, one in shade. */
function conifer(p, rnd, { tiers, r0, dr, h, step, y0, colors, tip = false }) {
  const [dark, light] = colors;
  const ry = Math.PI / 4 + rnd.range(-0.12, 0.12);
  const shades = [dark, light].map((c) => new THREE.Color(c));
  for (let i = 0; i < tiers; i++) {
    const t = tiers > 1 ? i / (tiers - 1) : 1;
    const color = `#${shades[0].clone().lerp(shades[1], t * 0.9).getHexString()}`;
    p.add(cone(r0 - i * dr, h, 4), foliage(color), { x: rnd.range(-0.02, 0.02), y: y0 + i * step, z: rnd.range(-0.02, 0.02), ry: ry + rnd.range(-0.06, 0.06) });
  }
  if (tip) p.add(cone(0.11, 0.32, 4), foliage(light), { y: y0 + tiers * step + 0.02, ry });
}

function pine(p, rnd, v) {
  p.add(frustum(0.2, 0.14, 0.62), TRUNK, { y: 0.31, ry: Math.PI / 4 });
  conifer(p, rnd, { tiers: 4, r0: 0.66, dr: 0.13, h: 0.7, step: 0.38, y0: 0.66, colors: LEAF_COLORS.pine[v] });
}

/** A slim, pale-barked birch with a light, narrow canopy. */
function birch(p, rnd, v) {
  const colors = LEAF_COLORS.birch[v];
  const lean = rnd.range(-0.1, 0.1);
  const shift = (y) => -Math.sin(lean) * (y - 0.75); // x offset of the leaning trunk at height y
  p.add(cyl(0.065, 0.09, 1.5, 7), BIRCH_BARK, { y: 0.75, rz: lean });
  for (let i = 0; i < 5; i++) {
    const y = 0.18 + i * 0.24 + rnd.range(-0.05, 0.05);
    p.add(box(0.09, 0.025, 0.05), BIRCH_MARK, { x: shift(y) + rnd.range(-0.02, 0.02), y, z: 0.06, rz: rnd.range(-0.3, 0.3) });
  }
  const cx = shift(1.6);
  const ry = rnd.range(0, Math.PI / 2);
  leafClump(p, rnd, { x: cx, y: 1.52, w: 0.74, h: 0.6, d: 0.7, ry, colors, sides: 2, tops: 1 });
  leafClump(p, rnd, { x: cx + rnd.range(-0.05, 0.05), y: 2.02, w: 0.48, h: 0.4, d: 0.46, ry: ry + 0.2, colors: [colors[1], colors[1], colors[0]], sides: 1, tops: 1 });
}

/** A tall, narrow, dark spruce: more, tighter tiers than the pine. */
function spruce(p, rnd, v) {
  p.add(frustum(0.16, 0.12, 0.5), TRUNK, { y: 0.25, ry: Math.PI / 4 });
  conifer(p, rnd, { tiers: 6, r0: 0.52, dr: 0.068, h: 0.58, step: 0.3, y0: 0.52, colors: LEAF_COLORS.spruce[v], tip: true });
}

/** A broad old beech: a thick forked trunk and a wide, deep-green crown. */
function beech(p, rnd, v) {
  const colors = LEAF_COLORS.beech[v];
  const ry = rnd.range(0, Math.PI / 2);
  trunk(p, rnd, { h: 0.9, r: 0.14, ry, roots: 4 });
  p.add(box(0.13, 0.5, 0.13), TRUNK, { x: -0.14, y: 0.96, rz: 0.5 });
  p.add(box(0.12, 0.46, 0.12), TRUNK, { x: 0.15, y: 0.94, rz: -0.55 });
  leafClump(p, rnd, { y: 1.4, w: 1.26, h: 0.62, d: 1.14, ry, colors, sides: 4, tops: 2 });
}

/** A dead, bare tree: grey wood, a snapped top and a few crooked branches. */
function snag(p, rnd, v) {
  const lean = rnd.range(-0.12, 0.12);
  const shift = (y) => -Math.sin(lean) * (y - 0.7);
  p.add(cyl(0.07, 0.12, 1.4, 6), DEADWOOD, { y: 0.7, rz: lean });
  p.add(cone(0.075, 0.18, 5), DEADWOOD, { x: shift(1.48), y: 1.48, rz: lean + 0.3 }); // the jagged break
  const branches = 3 + v;
  for (let i = 0; i < branches; i++) {
    const y = 0.7 + i * (0.6 / branches) + rnd.range(0, 0.1);
    const a = rnd.range(0, Math.PI * 2);
    const len = rnd.range(0.4, 0.65);
    const tilt = rnd.range(0.7, 1.1);
    p.add(cyl(0.02, 0.04, len, 5), DEADWOOD, { x: shift(y) + Math.cos(a) * len * 0.4, y: y + len * 0.3, z: Math.sin(a) * len * 0.4, ry: -a, rz: -tilt, order: 'YZX' });
  }
  for (let i = 0; i < 3; i++) {
    const a = rnd.range(0, Math.PI * 2);
    p.add(box(0.08, 0.1, 0.3), DEADWOOD, { x: Math.cos(a) * 0.14, y: 0.04, z: Math.sin(a) * 0.14, ry: -a + Math.PI / 2 });
  }
  p.add(wbox(0.3, 0.2, 0.26, 0.04), foliage(LEAF_COLORS.oak[v][2]), { x: 0.16, y: 0.1, z: 0.12, ry: 0.5 }); // undergrowth
}

/** An old stump with a mushroom or two (decoration outside the map). */
function stump(p, rnd, v) {
  p.add(cyl(0.19, 0.24, 0.26, 9), TRUNK, { y: 0.13 });
  p.add(cyl(0.18, 0.18, 0.02, 9), MATERIALS.woodLight, { y: 0.265 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + rnd.range(0, 1);
    p.add(box(0.08, 0.08, 0.22), TRUNK, { x: Math.cos(a) * 0.22, y: 0.04, z: Math.sin(a) * 0.22, ry: -a + Math.PI / 2 });
  }
  for (let i = 0; i < 1 + v; i++) {
    const x = rnd.range(-0.25, 0.3);
    p.add(cyl(0.015, 0.02, 0.07, 5), MATERIALS.bone, { x, y: 0.035, z: 0.24 });
    p.add(sphere(0.045, 8, 5), MUSHROOM, { x, y: 0.075, z: 0.24, sy: 0.55 });
  }
  p.add(wbox(0.26, 0.18, 0.22, 0.04), foliage(LEAF_COLORS.oak[v][0]), { x: -0.24, y: 0.09, z: 0.1, ry: 0.4 });
}

function bush(p, rnd, v) {
  const colors = LEAF_COLORS.oak[v];
  leafClump(p, rnd, { y: 0.2, w: 0.56, h: 0.36, d: 0.5, ry: rnd.range(0, 1), colors, sides: 2, tops: 1 });
  if (v === 1) for (let i = 0; i < 6; i++) p.add(sphere(0.035, 6, 4), MATERIALS.bannerRed, { x: rnd.range(-0.25, 0.25), y: rnd.range(0.34, 0.44), z: rnd.range(0, 0.3) });
}

/**
 * A chiselled sandstone block (the reference's boulders): crisp, slightly worn edges; often split into two
 * pieces of different heights, so a crack runs down it and its top is stepped; now and then a moss cap.
 */
function boulder(p, rnd, { x = 0, y = 0, z = 0, w, h, d, ry = 0, moss = 0 }) {
  const at = (lx, lz) => place(x, z, ry, lx, lz);
  const bev = (a, b, c) => Math.min(0.045, Math.min(a, b, c) * 0.12);
  const tilt = { rx: rnd.range(-0.05, 0.05), rz: rnd.range(-0.05, 0.05) };
  const piece = (lx, lz, bw, bh, bd) => {
    p.add(wbox(bw, bh, bd, bev(bw, bh, bd)), rnd.pick(BOULDER), { ...at(lx, lz), y: y + bh / 2, ry, ...tilt });
    if (rnd.next() < moss) {
      // Moss over the top, spilling a little down the sides.
      p.add(wbox(bw * 0.7, 0.05, bd * 0.66, 0.02), foliage(LEAF_COLORS.oak[0][2]), { ...at(lx + rnd.range(-0.04, 0.04), lz + rnd.range(-0.04, 0.04)), y: y + bh + 0.012, ry });
    }
  };
  if (Math.max(w, d) > 0.3 && rnd.next() < 0.6) {
    const alongX = w >= d;
    const L = alongX ? w : d;
    const t = rnd.range(0.38, 0.62);
    const [a, b] = [L * t - 0.014, L * (1 - t) - 0.014];
    const hb = h * rnd.range(0.74, 0.92);
    const [ca, cb] = [-L / 2 + a / 2, L / 2 - b / 2];
    if (alongX) {
      piece(ca, 0, a, h, d);
      piece(cb, rnd.range(-0.02, 0.02), b, hb, d * 0.94);
    } else {
      piece(0, ca, w, h, a);
      piece(rnd.range(-0.02, 0.02), cb, w * 0.94, hb, b);
    }
  } else {
    piece(0, 0, w, h, d);
  }
}

/** A loose boulder or two (decoration). */
function rock(p, rnd) {
  const s = rnd.range(0.9, 1.15);
  const ry = rnd.range(0, 3);
  boulder(p, rnd, { w: 0.6 * s, h: 0.42 * s, d: 0.5 * s, ry });
  boulder(p, rnd, { x: rnd.range(0.32, 0.4), z: rnd.range(0.08, 0.2), w: 0.34, h: 0.26, d: 0.3, ry: ry + rnd.range(-0.4, 0.4) });
  if (rnd.next() < 0.6) boulder(p, rnd, { x: rnd.range(-0.08, 0.08), y: 0.42 * s - 0.02, z: rnd.range(-0.05, 0.05), w: 0.34, h: 0.26, d: 0.3, ry: ry + rnd.range(-0.3, 0.3), moss: 0.4 });
  for (let i = 0; i < 2; i++) p.add(dodeca(rnd.range(0.04, 0.06)), rnd.pick(BOULDER), { x: rnd.range(-0.4, 0.45), y: 0.03, z: rnd.range(0.25, 0.4), sy: 0.6 });
  for (let i = 0; i < 4; i++) p.add(cone(0.04, rnd.range(0.12, 0.18), 4), i % 2 ? MATERIALS.grass : MATERIALS.grassDark, { x: rnd.range(-0.4, 0.4), y: 0.07, z: rnd.range(0.2, 0.4), rz: rnd.range(-0.4, 0.4) });
}

/** A rock outcrop that fills a whole tile (terrain that blocks movement): big chiselled blocks, stacked. */
function outcrop(p, rnd, v) {
  const ry = rnd.range(0, Math.PI / 2);
  const at = (lx, lz) => place(0, 0, ry, lx, lz);
  // Base blocks covering the tile.
  const base = [
    [-0.2, -0.16, 0.62, 0.6, 0.56],
    [0.24, 0.12, 0.54, 0.5, 0.6],
    [-0.14, 0.28, 0.48, 0.42, 0.42],
  ];
  if (v !== 0) base.push([0.26, -0.28, 0.42, 0.38, 0.38]);
  for (const [lx, lz, w, h, d] of base) {
    const k = rnd.range(0.9, 1.1);
    boulder(p, rnd, { ...at(lx, lz), w: w * k, h: h * k, d: d * k, ry: ry + rnd.range(-0.25, 0.25), moss: 0.25 });
  }
  // Stacked blocks on top, so it stands taller than a wall.
  const top = rnd.range(0.5, 0.6);
  boulder(p, rnd, { ...at(-0.06, -0.02), y: 0.53, w: top, h: top * 0.85, d: top * 0.9, ry: ry + rnd.range(-0.3, 0.3), moss: 0.35 });
  if (v === 2) boulder(p, rnd, { ...at(-0.05, 0), y: 0.53 + top * 0.85 - 0.02, w: 0.34, h: 0.3, d: 0.32, ry: ry + 0.6 });
  // Pebbles and grass round the foot.
  for (let i = 0; i < 5; i++) {
    const a = rnd.range(0, Math.PI * 2);
    p.add(wbox(0.14, 0.1, 0.13, 0.03), rnd.pick(BOULDER), { x: Math.cos(a) * 0.5, y: 0.05, z: Math.sin(a) * 0.5, ry: a });
  }
  for (let i = 0; i < 6; i++) p.add(cone(0.04, 0.18, 4), i % 2 ? MATERIALS.grass : MATERIALS.grassDark, { x: rnd.range(-0.5, 0.5), y: 0.08, z: rnd.range(0.2, 0.5), rz: rnd.range(-0.4, 0.4) });
}

// ------------------------------------------------------------------ cliffs

/** A level's height (TERRAIN.hills.levelHeight: a unit test checks they match; re-bake after changing it). */
export const CLIFF_HEIGHT = 0.85;
/**
 * A cliff face's shape along its edge: 'full' (a level high all along), 'up' (rising from nothing at local -x to a
 * level at +x: beside a ramp) or 'down' (the other way).
 */
export const CLIFF_PROFILES = ['full', 'up', 'down'];
/** Variants per profile. */
export const CLIFF_VARIANTS = { full: 3, up: 2, down: 2 };
/** The cliffs' rocky earth, and the grass over them (the painted ground's colour). */
const CLIFF_EARTH = std({ map: speckleTexture('#806a50', 0.16), flatShading: true });
const CLIFF_SOD = ['#9e9a4a', '#8e8a42', '#a8a050'].map((c) => std({ color: c, flatShading: true }));
/** Grey-brown rock, a little darker than the loose boulders. */
const CLIFF_ROCK = ['#a89a84', '#988a74', '#b4a68e', '#8c806c'].map((c) => std({ map: speckleTexture(c, 0.14), flatShading: true }));

/**
 * One tile's length of cliff face (for baking into a sprite), facing +z: big pale flat-faced boulders bedded in
 * earth, under a lip of grass hanging over the top, with stones and grass round the foot. Its origin is the middle
 * of the cliff's foot; the face stands at z = 0 and the earth behind runs back into the plateau. A little longer
 * than a tile, so neighbouring pieces overlap and corners close.
 */
export function createCliffPiece(profile = 'full', variant = 0) {
  const p = new Parts();
  const rnd = rng(CLIFF_PROFILES.indexOf(profile) * 41 + variant * 17 + 5);
  const H = CLIFF_HEIGHT;
  const end = 0.56;
  // Height of the face at x.
  const heightAt = (x) => (profile === 'full' ? H : H * Math.min(1, Math.max(0, profile === 'up' ? x + 0.5 : 0.5 - x)));
  // The bank of rocky earth, leaning back a little, its top following the profile; the grass lip over it.
  p.add(bankGeometry(heightAt, 2 * end, 0.4, 0, 0), CLIFF_EARTH, { z: -0.2, rx: -0.06 });
  p.add(bankGeometry(heightAt, 2 * end + 0.02, 0.2, -0.07, 0.02), CLIFF_SOD[0], { z: -0.09 });
  // Angular slabs of rock standing in the bank, of all sizes, overlapping (never in neat courses).
  const count = profile === 'full' ? 7 + variant : 5;
  for (let i = 0; i < count; i++) {
    const x = -0.5 + (i + rnd.range(0.1, 0.9)) / count;
    const top = heightAt(x) - 0.05;
    if (top < 0.1) continue;
    const h = top * rnd.range(0.55, 1);
    const y = rnd.next() < 0.6 ? 0 : top - h;
    p.add(rbox(rnd.range(0.16, 0.3), h, rnd.range(0.16, 0.24), 0.025), rnd.pick(CLIFF_ROCK), {
      x,
      y: y + h / 2,
      z: rnd.range(-0.07, 0),
      ry: rnd.range(-0.45, 0.45),
      rz: rnd.range(-0.08, 0.08),
    });
  }
  // A few big pale boulders standing out of the face, as in the outcrops.
  for (let i = 0; i < (profile === 'full' ? 2 : 1); i++) {
    const x = rnd.range(-0.38, 0.38);
    const top = heightAt(x);
    if (top < 0.35) continue;
    const h = top * rnd.range(0.35, 0.6);
    p.add(rbox(rnd.range(0.22, 0.32), h, rnd.range(0.2, 0.26), 0.06), rnd.pick(BOULDER), { x, y: rnd.next() < 0.6 ? h / 2 : top - h / 2 - 0.08, z: rnd.range(0, 0.05), ry: rnd.range(-0.5, 0.5) });
  }
  // Clods of turf along the edge, so it's ragged.
  for (let x = -0.5; x < 0.5; x += rnd.range(0.14, 0.26)) {
    const h = heightAt(x);
    if (h < 0.1) continue;
    p.add(rbox(rnd.range(0.1, 0.18), rnd.range(0.05, 0.09), rnd.range(0.08, 0.14), 0.03), rnd.pick(CLIFF_SOD), { x, y: h - rnd.range(0.02, 0.05), z: rnd.range(-0.04, 0.02), ry: rnd.range(-0.4, 0.4) });
  }
  // Tufts hanging over the edge.
  for (let x = -0.5; x < 0.5; x += rnd.range(0.12, 0.24)) {
    const h = heightAt(x);
    if (h < 0.08) continue;
    p.add(cone(0.03, rnd.range(0.08, 0.15), 4), rnd.pick(CLIFF_SOD), { x, y: h - 0.06, z: 0.01, rx: 2.7 + rnd.range(-0.3, 0.3) });
  }
  // Fallen stones and grass round the foot.
  for (let i = 0; i < 2 + variant; i++) {
    const x = rnd.range(-0.45, 0.45);
    if (heightAt(x) < 0.25) continue;
    p.add(rbox(rnd.range(0.1, 0.16), rnd.range(0.06, 0.1), rnd.range(0.09, 0.13), 0.03), rnd.pick(CLIFF_ROCK), { x, y: 0.04, z: rnd.range(0.05, 0.13), ry: rnd.range(0, 3) });
  }
  for (let i = 0; i < 4; i++) {
    const x = rnd.range(-0.48, 0.48);
    if (heightAt(x) < 0.12) continue;
    p.add(cone(0.035, 0.13, 4), rnd.pick(CLIFF_SOD), { x, y: 0.055, z: rnd.range(0.02, 0.15), rz: rnd.range(-0.4, 0.4) });
  }
  return p.build();
}

/**
 * A bank `w` long (along x, centred) and `d` deep: a box whose top follows `heightAt(x)` (+ `top`) and whose bottom
 * is the ground, or `bottom` below the top if that's not 0 (a layer along the top, like the grass lip).
 */
function bankGeometry(heightAt, w, d, bottom, top) {
  const g = new THREE.BoxGeometry(w, 1, d, 12, 1, 1).toNonIndexed();
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const h = Math.max(0.01, heightAt(Math.max(-0.5, Math.min(0.5, pos.getX(i)))));
    pos.setY(i, pos.getY(i) > 0 ? h + top : bottom ? Math.max(0, h + bottom) : 0);
  }
  g.computeVertexNormals();
  return g;
}

const SCENERY_BUILDERS = { oak, pine, birch, spruce, beech, snag, stump, bush, rock, outcrop };
export const SCENERY_TYPES = Object.keys(SCENERY_BUILDERS);
export const SCENERY_VARIANTS = 3;

/** How much each kind sways in the wind (1 = a typical tree; slim birches more, stiff dead wood barely). */
export const SCENERY_SWAY = { oak: 1, pine: 0.8, birch: 1.35, spruce: 0.7, beech: 0.85, snag: 0.2, bush: 0.35 };

/** One tree, bush or rock (for baking into a sprite). `variant` picks its shape and colour. */
/** Conquest's capturable flag: a tall pole on a cairn of stones. Its cloth (the holder's colours) waves separately. */
const FLAGPOLE_BASE = 0.22;
export const FLAGPOLE = { x: 0, y: FLAGPOLE_BASE + 1.7 - 0.02, z: 0, w: PENNANT_W };
export function createFlagpole() {
  const p = new Parts();
  const rnd = rng(31);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const r = 0.22 + rnd.range(-0.04, 0.04);
    p.add(dodeca(rnd.range(0.1, 0.14)), rnd.pick(BOULDER), { x: Math.cos(a) * r, y: 0.08, z: Math.sin(a) * r, sy: 0.75, ry: rnd.range(0, 3) });
  }
  p.add(dodeca(0.16), rnd.pick(BOULDER), { y: 0.14, sy: 0.7 });
  pennant(p, { y: FLAGPOLE_BASE, h: 1.7, w: PENNANT_W });
  return p.build();
}

export function createSceneryObject(kind, variant = 0) {
  const p = new Parts();
  SCENERY_BUILDERS[kind](p, rng(kind.length * 31 + variant * 7 + 3), variant);
  return p.build();
}

// The pieces the upgrade stages (stageModels.js) build on.
export { LOGS, LOG_SETS, RAIL, addCatapultTurret, archerTower, barracks, bastion, boardParapet, cannonTower, cannonTurret, catapult, crystalCluster, defender, fence, hidePennant, inWallParts, lookouts, magicSpire, palisadeLog, palisadeRun, townHall, wall, wallArm, wallJoint };
