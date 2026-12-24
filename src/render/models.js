import * as THREE from 'three';
import {
  BOULDER,
  MATERIALS,
  Parts,
  box,
  capsule,
  cone,
  cyl,
  dodeca,
  groundDressing,
  PENNANT_W,
  pennant,
  place,
  rbox,
  rng,
  sphere,
  std,
  stoneBlocks,
  torus,
  wbox,
} from './modelKit.js';
import { cosyBarracks, cosyBridge, cosyCatapultPlatform, cosyFlagFort, cosyGatehouse, cosyGunPlatform, cosyOutlawCamp, cosyRangersLodge, cosyRoguesDen, cosySmithy, cosyWarriorsHall, PLOT_EFFECTS } from './cosyBuildings.js';
import { cosyMesh } from './cosyMesh.js';
import { cosyArcherTower, cosyCrystal, cosyHall, cosyScenery, cosySpire, COSY_SCENERY, HALL_EFFECTS } from './cosyModels.js';
import * as U from './cosyUnits.js';
import { speckleTexture } from './textures.js';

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

/** Chimney tops (smoke rises from them in game), in the model's own coordinates. */
export const CHIMNEYS = { townHall: HALL_EFFECTS[1].chimney, smithy: PLOT_EFFECTS.smithy.chimney };

/**
 * Where each building's pennants fly (the waving cloth is a sprite of its own; see wavingPennant in modelKit.js):
 * the attachment point at the top of the pole, the cloth's length, and `turn` 1 if it's turned a quarter (as the
 * gatehouse is in a north–south wall). Model coordinates, matching the pennant() calls in the models.
 */
export const PENNANTS = {
  townHall: HALL_EFFECTS[1].pennants,
  gatehouse: PLOT_EFFECTS.gatehouse.pennants,
  archerTower: [{ x: 0, y: 3.96, z: 0, w: 0.34 }],
  barracks: PLOT_EFFECTS.barracks.pennants,
  flagFort: PLOT_EFFECTS.flagFort.pennants,
  warriorsHall: PLOT_EFFECTS.warriorsHall.pennants,
};

function townHall() {
  return cosyMesh(cosyHall(1));
}

/** Peeled logs, light tan like the reference's palisade (lightest to darkest). */
const LOG_COLORS = ['#d09a62', '#c68e56', '#ba824b', '#ac7541', '#9e6938'];
const LOGS = LOG_COLORS.map((c) => std({ color: c }));
/** The pale, freshly cut wood of each log shade (sharpened tips). */
const LOG_TIPS = LOG_COLORS.map((c) => std({ color: new THREE.Color(c).offsetHSL(0.01, 0, 0.18) }));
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
const RAIL = std({ color: 0x8c5a32 });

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

/** Wooden watchtower: braced legs on stone feet, a boarded lookout and a tiled roof. */
function archerTower() {
  return withLookouts(cosyArcherTower(1));
}

/** An archer tower's meshes, with the lookouts (a turret of their own: they turn to what they shoot at) on its floor. */
export function withLookouts(kit) {
  const g = cosyMesh(kit);
  const turret = lookouts(kit.floor);
  g.add(turret);
  g.userData.turret = turret;
  return g;
}

/** An archer tower's two lookouts, facing +z: what shows above the boards of its floor at `y`. */
function lookouts(y) {
  const turret = cosyMesh(U.lookouts(), { shade: false });
  turret.position.y = y;
  return turret;
}

/** A cannon tower at `stage`: its platform, and the gun on top (a turret of its own: it turns to aim). */
export function cannonTower(stage = 1) {
  const kit = cosyGunPlatform(stage);
  const g = cosyMesh(kit);
  const turret = cannonTurret(kit.top);
  g.add(turret);
  g.userData.turret = turret;
  return g;
}

/** The cannon at height `y`; rotates to aim (+z is forward). */
function cannonTurret(y) {
  const turret = cosyMesh(U.cannon(), { shade: false });
  turret.position.y = y;
  return turret;
}

/** A low, rune-carved stone mound studded with glowing crystals. */
function magicSpire(stage = 1, opts) {
  return withCrystal(cosySpire(stage, opts));
}

/** A magic spire's meshes, with its floating crystal (baked separately, and bobbed in game) above it. */
export function withCrystal(kit) {
  const g = cosyMesh(kit);
  const crystal = cosyMesh(cosyCrystal(), { shade: false });
  crystal.position.y = kit.crystalY;
  g.add(crystal);
  g.userData.crystal = crystal;
  return g;
}

/** A catapult at `stage`: its platform, and the machine on top. */
export function catapult(stage = 1) {
  const kit = cosyCatapultPlatform(stage);
  const g = cosyMesh(kit);
  addCatapultTurret(g, kit.top);
  return g;
}

/** The catapult itself (frame on wheels, rotating to aim with +z forward, carrying the throwing arm) at `y`. */
function addCatapultTurret(g, y) {
  const turret = cosyMesh(U.catapultFrame(), { shade: false });
  turret.position.y = y;
  // Throwing arm: pivots at the axle; the cup end points to -z when loaded.
  const arm = cosyMesh(U.catapultArm(), { shade: false });
  arm.position.y = 0.84;
  const ammo = cosyMesh(U.catapultStone(), { shade: false });
  ammo.position.set(0, 0.19, -1.0);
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
// The fort's gate: two roofed log towers joined by a walkway, a guard on one. The way through runs along z (across a
// west–east wall); in a north–south wall the whole thing is turned so it runs along x.

function gatehouse(opts = {}) {
  const g = new THREE.Group();
  const body = cosyMesh(cosyGatehouse());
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

const BUILDING_MODELS = {
  townHall,
  wall,
  wallJoint,
  archerTower,
  cannonTower: () => cannonTower(1),
  magicSpire: () => magicSpire(1),
  catapult: () => catapult(1),
  barracks: () => cosyMesh(cosyBarracks(1)),
  flagFort: () => cosyMesh(cosyFlagFort()),
  gatehouse,
  warriorsHall: () => cosyMesh(cosyWarriorsHall()),
  rangersLodge: () => cosyMesh(cosyRangersLodge()),
  roguesDen: () => cosyMesh(cosyRoguesDen()),
  smithy: () => cosyMesh(cosySmithy()),
  outlawCamp: () => cosyMesh(cosyOutlawCamp()),
};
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

/**
 * A man: `leg`, `body`, `left` and `right` (arms) are the options of cosyUnits.js's parts; `weapon` is a part held in
 * the right hand that turns by itself (the pike). `crown`: where an elite's crown sits, above the hips.
 */
function rig({ leg = {}, body: torso = {}, left = {}, right = {}, weapon: held = null, crown = 0.69, attack = 'swing', scale = 1 }) {
  const mesh = (kit) => cosyMesh(kit, { shade: false });
  const root = new THREE.Group();
  const figure = new THREE.Group();
  figure.scale.setScalar(scale);
  root.add(figure);
  const legs = [-1, 1].map((s) => {
    const m = mesh(U.manLeg(leg));
    m.position.set(s * 0.085, HIP, 0);
    figure.add(m);
    return m;
  });
  const body = mesh(U.manBody(torso));
  body.position.y = HIP;
  figure.add(body);
  const arms = [left, right].map((opts, i) => {
    const m = mesh(U.manArm(opts));
    m.position.set((i ? 1 : -1) * SHOULDER.x, SHOULDER.y, 0);
    body.add(m);
    return m;
  });
  let weapon = null;
  if (held) {
    // It pivots at the right hand, so it can be carried upright and lowered to thrust.
    weapon = mesh(held);
    weapon.position.set(SHOULDER.x, SHOULDER.y - 0.25, 0.03);
    weapon.userData.rest = weapon.position.clone();
    body.add(weapon);
  }
  root.userData.rig = { figure, legs, body, arms, hipY: HIP, crown: { y: crown, z: 0 }, attack, weapon };
  root.userData.body = body;
  return root;
}

// A man's proportions: hips, and shoulders relative to them.
const HIP = 0.34;
const SHOULDER = { x: 0.2, y: 0.33 };

/** Several bits of kit worn on the body at once. */
const wearing = (...bits) => (k) => bits.forEach((bit) => bit(k));
/** A padded jacket over leather, with a stripe in the livery: archers, pikemen and crews. */
const JACKET = { coat: '#cdb282', coatMat: 0, under: '#7d5230', stripe: 13 };
const PADDED = { sleeve: '#cdb282' };

const swordsman = () => rig({ body: { dress: U.nasalHelm }, left: { hold: U.roundShield }, right: { hold: U.sword } });
const pikeman = () => rig({ body: { ...JACKET, dress: U.kettleHat }, left: PADDED, right: PADDED, weapon: U.pike(), attack: 'thrust' });
const bowman = () =>
  rig({ body: { ...JACKET, dress: wearing(U.hood('#7a5a38'), U.cape, U.quiver) }, left: { ...PADDED, hold: U.bow }, right: PADDED, attack: 'shoot' });
const knight = () =>
  rig({
    leg: { trousers: '#a4aab4', boots: '#8d95a3', greave: '#cdd3dc' },
    body: { bare: false, dress: wearing(U.greatHelm, U.pauldrons) },
    left: { hold: U.heaterShield, hand: '#8d95a3' },
    right: { hold: U.longSword, hand: '#8d95a3' },
    scale: 1.12,
    crown: 0.72,
  });
/** A siege engine's crewman. Placed by the machine, which poses him. */
const crewman = () => rig({ body: { ...JACKET, dress: U.kettleHat }, left: PADDED, right: PADDED });
/** Realm's rogue: a hooded cutpurse in dark leather and a short cape, a knife in each hand. */
const rogue = () =>
  rig({
    body: { coat: '#54402f', coatMat: 0, under: '#7d5230', stripe: 13, dress: wearing(U.hood('#54496e'), U.scarf, U.cape) },
    left: { sleeve: '#7d5230', hold: U.knife },
    right: { sleeve: '#7d5230', hold: U.knife },
  });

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

/** Battering ram: a hide-roofed shed on wheels with an iron-headed log slung inside, pushed by its crew. */
function ram() {
  const root = new THREE.Group();
  const figure = new THREE.Group();
  root.add(figure);
  figure.add(cosyMesh(U.ramShed(), { shade: false }));
  // The log hangs from the roof beams on ropes and swings along z.
  const log = cosyMesh(U.ramLog(), { shade: false });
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
  figure.add(cosyMesh(U.engineFlag(-0.36, 0.34, -0.62), { shade: false }));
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

const ENEMY_MODELS = { swordsman, pikeman, archer: bowman, knight, ram, mangonel, rogue };

/**
 * Each side's colours, worn as hints rather than head to toe: the coat or cape, the shield's face, a stripe, a
 * plume, an engine's flag. The enemy army wears blue and cream; the player's troops (see TROOPS) red and straw gold.
 */
export const TEAMS = ['blue', 'red', 'neutral'];
const LIVERIES = {
  blue: { livery: MATERIALS.livery, liveryTrim: MATERIALS.liveryTrim },
  red: { livery: std({ color: 0xbd3a2b }), liveryTrim: std({ color: 0xf0d590 }) },
  // Conquest's bandits: dun and bone, no one's colours.
  neutral: { livery: std({ color: 0x6b6152 }), liveryTrim: std({ color: 0xcdbf9c }) },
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
    const c = cosyMesh(U.crown(), { shade: false });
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

export const BRIDGE_PARTS = ['mid', 'start', 'end'];

/** One piece of a footbridge running along `axis` ('x' or 'z'). */
export function createBridgePiece(part, axis) {
  const g = new THREE.Group();
  const piece = cosyMesh(cosyBridge(part));
  if (axis === 'z') piece.rotation.y = -Math.PI / 2; // +x turns to +z, so 'start' stays at the low end
  g.add(piece);
  return g;
}

// ------------------------------------------------------------------ scenery

/**
 * A chiselled sandstone block (the reference's boulders): crisp, slightly worn edges; often split into two
 * pieces of different heights, so a crack runs down it and its top is stepped.
 */
function boulder(p, rnd, { x = 0, y = 0, z = 0, w, h, d, ry = 0 }) {
  const at = (lx, lz) => place(x, z, ry, lx, lz);
  const bev = (a, b, c) => Math.min(0.045, Math.min(a, b, c) * 0.12);
  const tilt = { rx: rnd.range(-0.05, 0.05), rz: rnd.range(-0.05, 0.05) };
  const piece = (lx, lz, bw, bh, bd) => p.add(wbox(bw, bh, bd, bev(bw, bh, bd)), rnd.pick(BOULDER), { ...at(lx, lz), y: y + bh / 2, ry, ...tilt });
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

export const SCENERY_TYPES = COSY_SCENERY;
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
  return cosyMesh(cosyScenery(kind, variant));
}

// The pieces the upgrade stages (stageModels.js) build on.
export { archerTower, inWallParts, palisadeLog, wall, wallArm, wallJoint };
