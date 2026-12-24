import * as THREE from 'three';
import {
  GREYSTONE,
  MATERIALS,
  ROOF_TILES,
  Parts,
  WORN_TRIM,
  WORN_WALL,
  WORNSTONE,
  banner,
  barrel,
  box,
  cone,
  crate,
  cyl,
  deepWindow,
  dodeca,
  door,
  frustum,
  groundDressing,
  merlonsRect,
  merlonsRing,
  quoins,
  rbox,
  rng,
  roughBlocks,
  sphere,
  std,
  stoneBlocks,
  torus,
} from './modelKit.js';
import { cosyMesh } from './cosyMesh.js';
import { cosyArcherTower, cosyHall, cosyJoint, cosySpire, cosyWall, cosyWallArm, HALL_EFFECTS } from './cosyModels.js';
import { roughStoneTexture } from './textures.js';
import {
  addCatapultTurret,
  archerTower,
  barracks,
  cannonTower,
  cannonTurret,
  catapult,
  createBuildingModel,
  crystalCluster,
  magicSpire,
  palisadeLog,
  wall,
  wallArm,
  wallJoint,
  withCrystal,
  withLookouts,
} from './models.js';

// The upgrade stages' models (UPGRADES in sim/config.js). Stage 1 is each building as built (models.js); then:
//   2  reinforced wood: stone footings, planking, gabions, shields and banners (free-standing archer and cannon
//      towers: squat stone towers, as in the reference)
//   3  stone: a round tower, a round stone battery, a spire on pillars, a stone platform, sandstone walls with a
//      timber wall walk
//   4  stone with roofs and battlements: a red-roofed round tower, a square bombard tower, a gold-ringed spire
//   5  pale grey citadel stone, slate-blue roofs and gold: the tallest versions, turreted walls
// Towers keep their turrets (lookouts, cannon, catapult, crystal) on top, at a height that grows with the stage.

/** Smooth painted grey citadel stone (stage 5), like WORN_WALL. */
const GREY_COLORS = ['#aab0bc', '#9da4b1', '#b6bcc6', '#939aa8', '#a4aab6'];
const GREY_WALL = std({ map: roughStoneTexture(GREY_COLORS, '#4a4c55'), flatShading: true });
const GREY_TRIM = std({ color: 0xc5cad2 });
const WICKER = std({ color: 0x9a7444 });
const SHIELD_COLORS = [MATERIALS.bannerRed, std({ color: 0x2e5a8a }), std({ color: 0xc9a23e })];

/** Stone blocks and trim for a stage: worn stone up to 4, grey citadel stone at 5. */
const stonesFor = (stage) => (stage >= 5 ? GREYSTONE : WORNSTONE);
const wallFor = (stage) => (stage >= 5 ? GREY_WALL : WORN_WALL);
const trimFor = (stage) => (stage >= 5 ? GREY_TRIM : WORN_TRIM);

/** A round wooden shield hung flat on a face (normal along +z turned by `ry`). */
function shield(p, { x, y, z, ry = 0, r = 0.1, mat }) {
  p.add(cyl(r, r, 0.025, 12), mat, { x, y, z, rx: Math.PI / 2, ry, order: 'YXZ' });
  p.add(sphere(0.028, 6, 5), MATERIALS.iron, { x: x + Math.sin(ry) * 0.016, y, z: z + Math.cos(ry) * 0.016 });
}

/** A pyramid (4 sides) or cone roof of radius `r` and height `h` with its eaves at `y`, and a finial. */
function roof(p, { x = 0, z = 0, y, r, h, sides = 4, mat, finial = MATERIALS.woodDark }) {
  p.add(cone(r, h, sides), mat, { x, y: y + h / 2, z, ry: sides === 4 ? Math.PI / 4 : 0 });
  p.add(sphere(0.04, 6, 5), finial, { x, y: y + h + 0.02, z });
}

/** A round stone turret with a cone roof: a corner tower for the hall and the bastion. */
function roundTurret(p, rnd, { x, z, r = 0.24, h, stage, roofMat }) {
  p.add(cyl(r, r + 0.03, h, 14), wallFor(stage), { x, y: h / 2, z });
  p.add(cyl(r + 0.05, r + 0.05, 0.08, 14), trimFor(stage), { x, y: h + 0.04, z });
  roof(p, { x, z, y: h + 0.08, r: r + 0.08, h: r * 2.2, sides: 12, mat: roofMat, finial: stage >= 5 ? MATERIALS.gold : MATERIALS.woodDark });
  deepWindow(p, rnd, { x, y: h * 0.7, z: z + r + 0.01, nx: 0, nz: 1, s: 0.08, stones: stonesFor(stage) });
}

// ------------------------------------------------------------------ archer tower

/** Stage 2, Guard Tower: the watchtower on a stone plinth, with shields on the cabin and a banner. */
function guardTower(base = archerTower()) {
  const p = new Parts();
  const rnd = rng(231);
  roughBlocks(p, { y: 0, w: 1.5, d: 1.5, h: 0.22, rows: 1, rnd, minBlock: 0.24, maxBlock: 0.4 });
  const y = 1.9;
  shield(p, { x: -0.27, y, z: 0.59, mat: SHIELD_COLORS[0] });
  shield(p, { x: 0.27, y, z: 0.59, mat: SHIELD_COLORS[1] });
  shield(p, { x: 0.59, y, z: -0.25, ry: Math.PI / 2, mat: SHIELD_COLORS[0] });
  banner(p, { x: 0.62, y: 1.66, z: 0.22, ry: Math.PI / 2, w: 0.24, h: 0.5 });
  base.add(p.build());
  return base;
}

function stagedArcherTower(stage, inWall) {
  if (stage >= 3 || !inWall) return withLookouts(cosyArcherTower(stage));
  return guardTower(createBuildingModel('archerTower', inWall));
}

// ------------------------------------------------------------------ cannon tower

/** Stage 2, Gun Platform: wicker gabions round the back of the plinth, more shot and powder. */
function gunPlatform(base = cannonTower(), y0 = 0, k = 1) {
  const p = new Parts();
  const rnd = rng(233);
  for (const [x, z] of [[-0.62, -0.92], [-0.2, -0.95], [0.22, -0.95], [0.64, -0.9], [-0.95, -0.5], [-0.97, -0.06]]) {
    p.add(cyl(0.15, 0.15, 0.4, 10), WICKER, { x: x * k, y: y0 + 0.2, z: z * k });
    p.add(cyl(0.13, 0.13, 0.03, 10), MATERIALS.dirt, { x: x * k, y: y0 + 0.41, z: z * k });
    for (const yy of [0.1, 0.3]) p.add(torus(0.152, 0.012, 12), MATERIALS.woodDark, { x: x * k, y: y0 + yy, z: z * k, rx: Math.PI / 2 });
  }
  for (const [x, z, y] of [[0.7, 0.62, 0], [0.56, 0.62, 0], [0.63, 0.5, 0], [0.63, 0.58, 0.1]]) p.add(sphere(0.07, 8, 6), MATERIALS.cannonball, { x: x * k, y: y0 + 0.07 + y, z: z * k });
  barrel(p, { x: 0.86 * k, y: y0, z: 0.1 * k, r: 0.1, h: 0.22 });
  base.add(p.build());
  return base;
}

/** Stage 3, Stone Battery: a round stone drum with a ring of merlons. */
function stoneBattery(p, rnd) {
  roughBlocks(p, { y: 0, w: 1.72, d: 1.72, h: 0.14, rows: 1, rnd, minBlock: 0.26, maxBlock: 0.42 });
  p.add(cyl(0.8, 0.86, 0.76, 18), WORN_WALL, { y: 0.14 + 0.38 });
  p.add(cyl(0.86, 0.86, 0.07, 18), WORN_TRIM, { y: 0.93 });
  merlonsRing(p, { y: 0.96, r: 0.76, count: 10, size: 0.2, height: 0.2, rnd, stones: WORNSTONE });
  p.add(cyl(0.68, 0.68, 0.03, 18), MATERIALS.woodDark, { y: 0.97 });
  door(p, { x: 0.18, y: 0.14, z: 0.86, w: 0.3, h: 0.46, stones: WORNSTONE });
  return 0.98;
}

/** Stage 4, Bombard Tower: a square stone tower with battlements, the gun on its roof. */
function bombardTower(p, rnd) {
  roughBlocks(p, { y: 0, w: 1.56, d: 1.56, h: 0.16, rows: 1, rnd, minBlock: 0.26, maxBlock: 0.42 });
  p.add(frustum(1.44, 1.26, 1.14), WORN_WALL, { y: 0.16 + 0.57 });
  quoins(p, rnd, { y0: 0.16, y1: 1.3, w0: 1.44, w1: 1.26 });
  p.add(rbox(1.36, 0.08, 1.36, 0.025), WORN_TRIM, { y: 1.34 });
  merlonsRect(p, { y: 1.38, w: 1.34, d: 1.34, size: 0.22, height: 0.24, spacing: 0.4, rnd, stones: WORNSTONE });
  p.add(box(1.2, 0.04, 1.2), MATERIALS.woodLight, { y: 1.39 });
  door(p, { x: -0.2, y: 0.16, z: 0.71, w: 0.34, h: 0.5, stones: WORNSTONE });
  deepWindow(p, rnd, { x: 0.25, y: 0.95, z: 0.66, nx: 0, nz: 1, s: 0.12 });
  deepWindow(p, rnd, { x: 0.66, y: 0.95, z: -0.1, nx: 1, nz: 0, s: 0.12 });
  banner(p, { x: 0.69, y: 1.26, z: 0.32, ry: Math.PI / 2, w: 0.22, h: 0.44 });
  return 1.41;
}

/** Stage 5, Great Bastion: a broad grey stone bastion with corner turrets and royal banners. */
function greatBastion(p, rnd) {
  stoneBlocks(p, { y: 0, w: 1.86, d: 1.86, h: 0.36, rows: 2, rnd, stones: GREYSTONE, mortar: MATERIALS.mortarDark, minBlock: 0.3, maxBlock: 0.5 });
  p.add(frustum(1.74, 1.56, 0.66), GREY_WALL, { y: 0.36 + 0.33 });
  quoins(p, rnd, { y0: 0.36, y1: 1.02, w0: 1.74, w1: 1.56, stones: GREYSTONE });
  p.add(rbox(1.62, 0.08, 1.62, 0.025), GREY_TRIM, { y: 1.06 });
  merlonsRect(p, { y: 1.1, w: 1.6, d: 1.6, size: 0.24, height: 0.26, spacing: 0.42, rnd, stones: GREYSTONE });
  p.add(box(1.44, 0.04, 1.44), MATERIALS.woodLight, { y: 1.11 });
  for (const [x, z] of [[-0.86, -0.86], [0.86, -0.86]]) roundTurret(p, rnd, { x, z, r: 0.22, h: 1.55, stage: 5, roofMat: rnd.pick(ROOF_TILES) });
  banner(p, { x: -0.3, y: 0.98, z: 0.79, w: 0.24, h: 0.48 });
  banner(p, { x: 0.3, y: 0.98, z: 0.79, w: 0.24, h: 0.48 });
  p.add(box(0.5, 0.05, 0.01), MATERIALS.gold, { y: 0.98, z: 0.8 });
  return 1.13;
}

/**
 * Stage 2 standing free, after the reference's second cannon tower: a squat square gun tower of coursed stone, its
 * parapet low at the front, wicker gabions round the back of the gun deck.
 */
function gunTower(p, rnd) {
  const M = MATERIALS;
  const W = 1.36;
  const H = 0.74;
  roughBlocks(p, { y: 0, w: W + 0.24, d: W + 0.24, h: 0.16, rows: 1, rnd, minBlock: 0.26, maxBlock: 0.42 });
  for (let i = 0, n = 3; i < n; i++) stoneBlocks(p, { y: 0.16 + (i * (H - 0.16)) / n, w: W - i * 0.02, d: W - i * 0.02, h: (H - 0.16) / n, rows: 1, along: i % 2 ? 'x' : 'z', rnd, stones: WORNSTONE, minBlock: 0.22, maxBlock: 0.38 });
  p.add(rbox(W + 0.04, 0.07, W + 0.04, 0.025), WORN_TRIM, { y: H + 0.035 });
  p.add(box(W - 0.1, 0.03, W - 0.1), M.woodDark, { y: H + 0.075 });
  // Merlons on the front corners only, gabions round the back, so the gun shows from the camera's side.
  for (const [x, z] of [[0.56, 0.56], [-0.56, 0.56], [0.56, -0.1]]) p.add(rbox(0.22, 0.24, 0.22, 0.04), rnd.pick(WORNSTONE), { x, y: H + 0.19, z });
  for (const [x, z] of [[-0.5, -0.55], [-0.12, -0.58], [0.26, -0.56], [-0.58, -0.15]]) {
    p.add(cyl(0.14, 0.14, 0.34, 10), WICKER, { x, y: H + 0.24, z });
    p.add(cyl(0.12, 0.12, 0.03, 10), M.dirt, { x, y: H + 0.42, z });
    p.add(torus(0.142, 0.012, 12), M.woodDark, { x, y: H + 0.16, z, rx: Math.PI / 2 });
  }
  door(p, { x: -0.25, y: 0.16, z: W / 2 + 0.005, w: 0.3, h: 0.44, stones: WORNSTONE });
  deepWindow(p, rnd, { x: W / 2, y: 0.5, z: 0.1, nx: 1, nz: 0, s: 0.11 });
  for (const [x, z, y] of [[0.52, 0.2, 0], [0.38, 0.2, 0], [0.45, 0.08, 0], [0.45, 0.16, 0.1]]) p.add(sphere(0.07, 8, 6), M.cannonball, { x, y: H + 0.16 + y, z });
  barrel(p, { x: 0.75, y: 0.0, z: 0.55, r: 0.1, h: 0.22 });
  return H + 0.09;
}

function stagedCannonTower(stage, inWall) {
  if (stage === 2 && inWall) return gunPlatform(createBuildingModel('cannonTower', inWall), 1.0, 0.6);
  const p = new Parts();
  const rnd = rng(330 + stage);
  const top = [gunTower, stoneBattery, bombardTower, greatBastion][stage - 2](p, rnd);
  groundDressing(p, { w: 1.8, d: 1.8, rnd, count: 8 });
  const g = p.build();
  const turret = cannonTurret(top);
  g.add(turret);
  g.userData.turret = turret;
  return g;
}

// ------------------------------------------------------------------ magic spire

/** Stage 2, Rune Circle: the mound ringed by four rune-cut standing stones. */
function runeCircle(base = magicSpire(), r = 0.86) {
  const p = new Parts();
  const rnd = rng(237);
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const x = sx * r;
    const z = sz * r;
    const h = rnd.range(0.55, 0.7);
    p.add(rbox(0.17, h, 0.13, 0.04), rnd.pick(GREYSTONE), { x, y: h / 2, z, ry: Math.atan2(sx, sz), rz: rnd.range(-0.08, 0.08) });
    p.add(box(0.03, h * 0.5, 0.02), MATERIALS.rune, { x: x + sx * 0.02, y: h * 0.5, z: z + sz * 0.07, ry: Math.atan2(sx, sz) });
    crystalCluster(p, { x: x - sx * 0.14, y: 0, z: z - sz * 0.14, rnd, scale: 0.7 });
  }
  base.add(p.build());
  return base;
}

function stagedMagicSpire(stage, inWall) {
  if (stage >= 3) return withCrystal(cosySpire(stage));
  return runeCircle(inWall ? createBuildingModel('magicSpire', inWall) : magicSpire(), inWall ? 0.7 : 0.86);
}

// ------------------------------------------------------------------ catapult

/** The platform the catapult works from at each stage; returns its height. */
function catapultPlatform(p, rnd, stage) {
  if (stage === 2) {
    // A timber deck with stakes at the corners.
    p.add(box(1.72, 0.18, 1.72), MATERIALS.woodDark, { y: 0.09 });
    for (let i = 0; i < 7; i++) p.add(box(0.02, 0.01, 1.7), MATERIALS.wood, { x: -0.75 + i * 0.25, y: 0.185 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) palisadeLog(p, rnd, sx * 0.86, sz * 0.86, { h: 0.55, lash: 0 });
    return 0.19;
  }
  const stones = stage >= 5 ? GREYSTONE : WORNSTONE;
  let top;
  if (stage >= 5) {
    stoneBlocks(p, { y: 0, w: 1.86, d: 1.86, h: 0.4, rows: 2, rnd, stones, mortar: MATERIALS.mortarDark, minBlock: 0.3, maxBlock: 0.5 });
    stoneBlocks(p, { y: 0.4, w: 1.7, d: 1.7, h: 0.38, rows: 2, along: 'z', rnd, stones, mortar: MATERIALS.mortarDark, minBlock: 0.3, maxBlock: 0.5 });
    top = 0.78;
  } else {
    roughBlocks(p, { y: 0, w: 1.76, d: 1.76, h: 0.44, rows: 2, rnd, stones, minBlock: 0.26, maxBlock: 0.42 });
    top = 0.44;
  }
  p.add(box(1.64, 0.03, 1.64), MATERIALS.woodDark, { y: top + 0.015 });
  if (stage >= 4) {
    // Merlons round the back and sides (the front stays open for the arm), a counterweight pile and a banner.
    for (const [x, z] of [[-0.74, -0.74], [0, -0.74], [0.74, -0.74], [-0.74, 0], [0.74, 0], [-0.74, 0.74], [0.74, 0.74]]) p.add(rbox(0.22, 0.26, 0.22, 0.04), rnd.pick(stones), { x, y: top + 0.13, z });
    crate(p, { x: -0.55, y: top, z: -0.3, s: 0.22 });
    crate(p, { x: -0.55, y: top + 0.22, z: -0.32, s: 0.18, ry: 0.4 });
    banner(p, { x: 0.89, y: top - 0.05, z: 0.3, ry: Math.PI / 2, w: 0.24, h: 0.4 });
    if (stage >= 5) banner(p, { x: 0.3, y: top - 0.05, z: 0.89, w: 0.24, h: 0.4 });
  }
  for (const [x, z, r] of [[-0.62, -0.5, 0.12], [-0.5, -0.62, 0.1], [-0.64, -0.64, 0.09]]) p.add(dodeca(r), MATERIALS.boulder, { x, y: top + r * 0.8, z });
  return top + 0.03;
}

function stagedCatapult(stage, inWall) {
  if (stage === 2 && inWall) {
    const g = createBuildingModel('catapult', inWall);
    const p = new Parts();
    const rnd = rng(239);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) palisadeLog(p, rnd, sx * 0.62, sz * 0.62, { h: 1.2, lash: 0 });
    g.add(p.build());
    return g;
  }
  const p = new Parts();
  const rnd = rng(350 + stage);
  const top = catapultPlatform(p, rnd, stage);
  groundDressing(p, { w: 1.8, d: 1.8, rnd, count: 8 });
  const g = p.build();
  addCatapultTurret(g, top);
  return g;
}

// ------------------------------------------------------------------ town hall
// The storybook halls (cosyModels.js): a small keep in a fenced yard (1), a timber-framed hall (2), a red-roofed
// castle with a clock tower (3), a keep with corner turrets behind a gatehouse (4), a slate-spired citadel (5).

/**
 * The Town Hall's chimney top and pennant pole tops at `stage` (model coordinates, as CHIMNEYS and PENNANTS in
 * models.js are for stage 1).
 */
export function hallEffects(stage) {
  return HALL_EFFECTS[stage];
}

// ------------------------------------------------------------------ walls

/** How many versions of each wall shape are baked at each stage (stone stages need fewer). */
export const STAGE_WALL_VARIANTS = [4, 4, 2, 2, 2];

/** Stage 2: planks and iron straps across the near face of a palisade run, on a stone footing. */
function reinforceRun(p, rnd, dx, dz, a, b) {
  const len = b - a;
  const mid = (a + b) / 2;
  const at = (d, side) => ({ x: dx ? dx * d : side, z: dz ? dz * d : side });
  for (const y of [0.3, 0.64]) p.add(box(dx ? len : 0.035, 0.15, dx ? 0.035 : len), MATERIALS.wood, { ...at(mid, 0.1), y });
  for (let d = a + 0.12; d < b; d += 0.24) p.add(box(dx ? 0.03 : 0.04, 0.5, dx ? 0.04 : 0.03), MATERIALS.iron, { ...at(d, 0.12), y: 0.46 });
  roughBlocks(p, { ...at(mid, 0), w: dx ? len : 0.3, d: dx ? 0.3 : len, h: 0.13, rows: 1, rnd, along: dx ? 'x' : 'z', minBlock: 0.14, maxBlock: 0.24 });
}

const DIRS = [['e', 1, 0], ['w', -1, 0], ['s', 0, 1], ['n', 0, -1]];

/** A wall tile at `stage` (2 to 5) joining up with its neighbours, like wall() in models.js. */
function stagedWall({ connections = {}, variant = 0, stage }) {
  if (stage === 2) {
    const g = wall({ connections, variant });
    const p = new Parts();
    const rnd = rng(variant * 17 + 401);
    const dirs = DIRS.filter(([k]) => connections[k]);
    for (const [, dx, dz] of dirs) reinforceRun(p, rnd, dx, dz, 0, 0.5);
    if (!dirs.length) reinforceRun(p, rnd, 1, 0, -0.36, 0.36);
    g.add(p.build());
    return g;
  }
  const g = cosyMesh(cosyWall({ connections, variant, stage }));
  g.userData.connections = connections;
  return g;
}

/** Where a wall at `stage` meets a building (see wallJoint in models.js). */
function stagedJoint({ dir = 'e', stage }) {
  if (stage === 2) {
    const g = wallJoint({ dir });
    const p = new Parts();
    const [dx, dz] = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] }[dir];
    reinforceRun(p, rng(403), dx, dz, 0.1, 0.5);
    g.add(p.build());
    return g;
  }
  return cosyMesh(cosyJoint({ dir, stage }));
}

/** One wall arm of a tower built into a wall, at the stage of the wall it joins (see createWallArm in models.js). */
export function createStagedWallArm(dir, from, straight, stage) {
  const len = straight ? 1 : 1.5;
  const [dx, dz] = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] }[dir];
  let inner;
  if (stage <= 2) {
    const p = new Parts();
    const rnd = rng('nesw'.indexOf(dir) * 31 + Math.round(from * 100) + (straight ? 7 : 0) + stage * 53);
    wallArm(p, rnd, dir, from, straight);
    if (stage === 2) reinforceRun(p, rnd, dx, dz, from, len);
    inner = p.build();
  } else {
    inner = cosyMesh(cosyWallArm(dir, from, len, stage));
  }
  const mid = (from + len) / 2;
  inner.position.set(-dx * mid, 0, -dz * mid);
  const g = new THREE.Group();
  g.add(inner);
  return g;
}

// ------------------------------------------------------------------ the entry point

// ------------------------------------------------------------------ barracks
// The hall keeps its place and its pennant (PENNANTS.barracks) at every stage; the yard fills up round it.

/**
 * Stage 2, Drill Yard: shields along the hall's front, banners on poles at the yard's front corners, and an archery
 * butt. Stage 3, Garrison Hall: as well, a square stone tower with battlements and a roof at the hall's back corner,
 * a stone kerb round the yard and more shields.
 */
function stagedBarracks(stage) {
  const base = barracks();
  const M = MATERIALS;
  const p = new Parts();
  const rnd = rng(251 + stage);
  // The hall's front wall (see barracks() in models.js): shields between the door and windows.
  const front = -0.32 + 0.45 + 0.03;
  shield(p, { x: -0.3, y: 0.52, z: front, mat: SHIELD_COLORS[0] });
  shield(p, { x: 0.25, y: 0.52, z: front, mat: stage >= 3 ? SHIELD_COLORS[2] : SHIELD_COLORS[1] });
  for (const x of [-0.86, 0.86]) {
    p.add(cyl(0.025, 0.03, 1.05, 6), M.woodDark, { x, y: 0.525, z: 0.86 });
    p.add(box(0.2, 0.02, 0.02), M.wood, { x: x - Math.sign(x) * 0.09, y: 1.0, z: 0.86 });
    banner(p, { x: x - Math.sign(x) * 0.09, y: 0.8, z: 0.87, w: 0.16, h: 0.34 });
  }
  // The archery butt: a straw boss on a stand, with a red ring round the gold.
  const [bx, bz] = [-0.12, 0.76];
  for (const s of [-1, 1]) p.add(box(0.035, 0.42, 0.035), M.woodDark, { x: bx + s * 0.12, y: 0.21, z: bz - 0.04, rx: -0.15 });
  p.add(cyl(0.16, 0.16, 0.06, 14), M.gambeson, { x: bx, y: 0.36, z: bz, rx: Math.PI / 2 - 0.15 });
  p.add(torus(0.1, 0.018, 12), M.bannerRed, { x: bx, y: 0.365, z: bz + 0.035, rx: -0.15 });
  p.add(cyl(0.04, 0.04, 0.02, 10), M.gold, { x: bx, y: 0.37, z: bz + 0.04, rx: Math.PI / 2 - 0.15 });
  if (stage >= 3) {
    // The tower at the hall's back-left corner.
    const [tx, tz, w, h] = [-0.74, -0.62, 0.5, 1.42];
    roughBlocks(p, { x: tx, z: tz, y: 0.05, w: w + 0.06, d: w + 0.06, h: 0.16, rows: 1, rnd, minBlock: 0.18, maxBlock: 0.28 });
    p.add(box(w, h - 0.21, w), WORN_WALL, { x: tx, y: 0.21 + (h - 0.21) / 2, z: tz });
    quoins(p, rnd, { x: tx, z: tz, y0: 0.21, y1: h, w0: w, w1: w });
    p.add(rbox(w + 0.08, 0.06, w + 0.08, 0.02), WORN_TRIM, { x: tx, y: h + 0.03, z: tz });
    merlonsRect(p, { x: tx, z: tz, y: h + 0.06, w: w + 0.04, d: w + 0.04, size: 0.12, height: 0.14, spacing: 0.22, rnd, stones: WORNSTONE });
    roof(p, { x: tx, z: tz, y: h + 0.2, r: 0.36, h: 0.42, mat: rnd.pick(ROOF_TILES) });
    deepWindow(p, rnd, { x: tx, y: h * 0.72, z: tz + w / 2 + 0.01, nx: 0, nz: 1, s: 0.08, stones: WORNSTONE });
    banner(p, { x: tx + w / 2 + 0.02, y: h * 0.62, z: tz + 0.06, ry: Math.PI / 2, w: 0.18, h: 0.36 });
    // A low stone kerb along the yard's left side and the back of the plot behind the hall.
    roughBlocks(p, { x: -0.9, z: 0.3, y: 0.05, w: 0.12, d: 1.0, h: 0.14, rows: 1, rnd, along: 'z', minBlock: 0.16, maxBlock: 0.26 });
    shield(p, { x: -0.62, y: 0.52, z: front, mat: SHIELD_COLORS[2] });
  }
  base.add(p.build());
  return base;
}

const STAGED = { barracks: stagedBarracks, archerTower: stagedArcherTower, cannonTower: stagedCannonTower, magicSpire: stagedMagicSpire, catapult: stagedCatapult };

/**
 * A building model at `stage`: like createBuildingModel (same `opts`), which it is at stage 1. A tower built into a
 * wall keeps its log bastion at stage 2; from 3 its stone model stands on the wall line by itself.
 */
export function createStagedModel(type, stage = 1, opts) {
  if (stage <= 1) return createBuildingModel(type, opts);
  if (type === 'wall') return stagedWall({ ...opts, stage });
  if (type === 'wallJoint') return stagedJoint({ ...opts, stage });
  if (type === 'townHall') return cosyMesh(cosyHall(stage));
  const make = STAGED[type];
  if (!make) return createBuildingModel(type, opts);
  const inWall = opts?.inWall ? { inWall: opts.inWall, stubs: opts.stubs } : null;
  return make(stage, inWall);
}
