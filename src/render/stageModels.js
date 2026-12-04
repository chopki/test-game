import * as THREE from 'three';
import {
  BOULDER,
  GREYSTONE,
  MATERIALS,
  ROOF_TILES,
  Parts,
  SANDSTONE,
  SLATE,
  SANDSTONE_WALL,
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
  octa,
  pennant,
  quoins,
  rbox,
  rng,
  roughBlocks,
  shingleCone,
  shingleGable,
  sphere,
  std,
  stoneBlocks,
  stoneRing,
  timberFace,
  torus,
  windowFrame,
} from './modelKit.js';
import { roughStoneTexture } from './textures.js';
import {
  addCatapultTurret,
  archerTower,
  barracks,
  boardParapet,
  cannonTower,
  cannonTurret,
  catapult,
  createBuildingModel,
  createStoneTower,
  crystalCluster,
  lookouts,
  magicSpire,
  palisadeLog,
  wall,
  wallArm,
  wallJoint,
} from './models.js';

// The upgrade stages' models (UPGRADES in sim/config.js). Stage 1 is each building as built (models.js); then:
//   2  reinforced wood: stone footings, planking, gabions, shields and banners (free-standing archer and cannon
//      towers: squat stone towers, as in the reference)
//   3  worn stone: the stone tower, a round stone battery, a slender mage tower, a stone platform, dry-stone walls
//      with a timber wall walk
//   4  stone with roofs and battlements: a roofed keep, a square bombard tower, a crowned arcane tower, crenellations
//   5  grey citadel stone with gold: the tallest, heaviest versions, royal banners
// Towers keep their turrets (lookouts, cannon, catapult, crystal) on top, at a height that grows with the stage.

/** Smooth painted grey citadel stone (stage 5), like WORN_WALL. */
const GREY_COLORS = ['#9a9ca6', '#8d8f99', '#a6a8b0', '#82848e', '#93959f'];
const GREY_WALL = std({ map: roughStoneTexture(GREY_COLORS, '#4a4c55'), flatShading: true });
const GREY_TRIM = std({ color: 0x6e707a });
const VIOLET = std({ color: 0x5c3f86 });
/** Grass in the joints of dry-stone walls, in the painted ground's olive. */
const TURF_DARK = std({ color: 0x77742f });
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

/** Stages 3 to 5: the stone tower; a tiled roof on posts from 4; on a plinth, taller, slate and gold at 5. */
function stoneArcherTower(stage) {
  const g = new THREE.Group();
  const tower = createStoneTower({ defenders: false });
  const lift = stage >= 5 ? 0.3 : 0;
  tower.position.y = lift;
  g.add(tower);
  const p = new Parts();
  const rnd = rng(301 + stage);
  if (lift) roughBlocks(p, { y: 0, w: 1.55, d: 1.55, h: lift, rows: 2, rnd, stones: GREYSTONE, minBlock: 0.24, maxBlock: 0.4 });
  const floor = 1.85 + 0.19 + 0.28 + lift; // the parapet's walkway
  if (stage >= 4) {
    // A pyramid roof on four posts set on the corner merlons, high enough to see the lookouts under it.
    const top = floor + 0.92;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.add(box(0.07, top - floor - 0.3, 0.07), MATERIALS.woodDark, { x: sx * 0.41, y: floor + 0.3 + (top - floor - 0.3) / 2, z: sz * 0.41 });
    p.add(box(1.0, 0.06, 1.0), MATERIALS.woodDark, { y: top });
    roof(p, { y: top + 0.03, r: 0.86, h: 0.66, mat: stage >= 5 ? rnd.pick(SLATE) : rnd.pick(ROOF_TILES), finial: stage >= 5 ? MATERIALS.gold : MATERIALS.woodDark });
    banner(p, { x: 0.43, y: 1.9 + lift, z: 0.18, ry: Math.PI / 2, w: 0.24, h: 0.46 });
  }
  if (stage >= 5) {
    banner(p, { x: -0.18, y: 1.9 + lift, z: 0.43, w: 0.22, h: 0.44 });
    p.add(torus(0.58, 0.022, 4), MATERIALS.gold, { y: floor - 0.3, rx: Math.PI / 2, rz: Math.PI / 4 });
  }
  g.add(p.build());
  const turret = lookouts(floor);
  g.add(turret);
  g.userData.turret = turret;
  return g;
}

/**
 * Stage 2 standing free, after the reference's second archer tower: a squat square tower of coursed stone with a
 * timber fighting deck on top behind plank hoardings, shields hung on them, and the lookouts on the deck.
 */
function stoneGuardTower() {
  const M = MATERIALS;
  const p = new Parts();
  const rnd = rng(232);
  const W = 1.0;
  const H = 1.5;
  roughBlocks(p, { y: 0, w: W + 0.3, d: W + 0.3, h: 0.18, rows: 1, rnd, minBlock: 0.24, maxBlock: 0.4 });
  for (let i = 0, n = 6; i < n; i++) {
    const w = W - i * 0.016; // a slight batter
    stoneBlocks(p, { y: 0.18 + (i * (H - 0.18)) / n, w, d: w, h: (H - 0.18) / n, rows: 1, along: i % 2 ? 'x' : 'z', rnd, stones: WORNSTONE, minBlock: 0.18, maxBlock: 0.34 });
  }
  door(p, { x: -0.12, y: 0.18, z: W / 2 + 0.005, w: 0.32, h: 0.5, stones: WORNSTONE });
  deepWindow(p, rnd, { x: W / 2 - 0.04, y: 1.05, z: 0.1, nx: 1, nz: 0, s: 0.12 });
  deepWindow(p, rnd, { x: 0.22, y: 1.05, z: W / 2 - 0.04, nx: 0, nz: 1, s: 0.12 });
  // Beam ends carrying the deck, then the deck, corner posts and plank hoardings.
  for (let t = -0.36; t <= 0.37; t += 0.24) {
    p.add(box(0.07, 0.07, 0.16), M.beam, { x: t, y: H - 0.02, z: W / 2 - 0.02 });
    p.add(box(0.16, 0.07, 0.07), M.beam, { x: W / 2 - 0.02, y: H - 0.02, z: t });
  }
  const deck = W + 0.2;
  p.add(box(deck, 0.08, deck), M.woodDark, { y: H + 0.06 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.add(box(0.09, 0.5, 0.09), M.woodDark, { x: (sx * deck) / 2, y: H + 0.3, z: (sz * deck) / 2 });
  boardParapet(p, { y: H + 0.1, w: deck, d: deck, h: 0.34 });
  p.add(box(deck + 0.04, 0.05, 0.05), M.woodDark, { y: H + 0.47, z: deck / 2 });
  p.add(box(0.05, 0.05, deck + 0.04), M.woodDark, { x: deck / 2, y: H + 0.47 });
  shield(p, { x: -0.3, y: H + 0.27, z: deck / 2 + 0.04, mat: SHIELD_COLORS[0] });
  shield(p, { x: 0.3, y: H + 0.27, z: deck / 2 + 0.04, mat: SHIELD_COLORS[1] });
  shield(p, { x: deck / 2 + 0.04, y: H + 0.27, z: -0.2, ry: Math.PI / 2, mat: SHIELD_COLORS[0] });
  banner(p, { x: W / 2 + 0.02, y: H - 0.12, z: 0.3, ry: Math.PI / 2, w: 0.22, h: 0.46 });
  groundDressing(p, { w: 1.4, d: 1.4, rnd, count: 8 });
  const g = p.build();
  const turret = lookouts(H + 0.1);
  g.add(turret);
  g.userData.turret = turret;
  return g;
}

function stagedArcherTower(stage, inWall) {
  if (stage >= 3) return stoneArcherTower(stage);
  if (!inWall) return stoneGuardTower();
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

/** The floating crystal (baked separately and bobbed in game) at height `y`. */
function addCrystal(g, y) {
  const c = new Parts({ yOffset: y });
  c.add(octa(0.18), MATERIALS.crystal, { sy: 1.7 });
  for (const a of [0, 2.1, 4.2]) c.add(octa(0.06), MATERIALS.crystal, { x: Math.cos(a) * 0.15, y: -0.12, z: Math.sin(a) * 0.15, sy: 1.8, rz: Math.cos(a) * 0.4, rx: Math.sin(a) * 0.4 });
  const crystal = c.build();
  crystal.position.y = y;
  g.add(crystal);
  g.userData.crystal = crystal;
}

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

/** Stages 3 to 5: a slender stone mage tower on the stepped base, crowned with crystals; a gold ring above from 4. */
function mageTower(stage) {
  const p = new Parts();
  const rnd = rng(340 + stage);
  const stones = stage >= 5 ? GREYSTONE : [...GREYSTONE.slice(0, 2), ...SANDSTONE.slice(0, 2)];
  let y = 0;
  for (const [w, h] of [[1.6, 0.22], [1.28, 0.22]]) {
    stoneBlocks(p, { y, w, d: w, h, rows: 1, rnd, stones, mortar: MATERIALS.mortarDark, minBlock: 0.24, maxBlock: 0.4 });
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) crystalCluster(p, { x: (sx * w) / 2 - sx * 0.12, y: y + h - 0.04, z: (sz * w) / 2 - sz * 0.12, rnd });
    y += h;
  }
  const shaft = stage >= 5 ? 1.75 : 1.4;
  p.add(frustum(0.8, 0.58, shaft), stage >= 5 ? GREY_WALL : WORN_WALL, { y: y + shaft / 2 });
  quoins(p, rnd, { y0: y, y1: y + shaft, w0: 0.8, w1: 0.58, size: 0.1, stones: stonesFor(stage) });
  // Glowing rune bands round the shaft, and a window.
  for (const t of [0.3, 0.7]) {
    const w = 0.8 + (0.58 - 0.8) * t + 0.012;
    for (const [x, z, ry] of [[0, w / 2, 0], [w / 2, 0, Math.PI / 2]]) p.add(box(w * 0.7, 0.035, 0.012), MATERIALS.rune, { x, y: y + shaft * t, z, ry });
  }
  deepWindow(p, rnd, { x: 0, y: y + shaft * 0.5, z: 0.36, nx: 0, nz: 1, s: 0.1, stones: stonesFor(stage) });
  y += shaft;
  // The crown: pointed stones round the top, crystals between.
  p.add(rbox(0.72, 0.08, 0.72, 0.025), stage >= 5 ? GREY_TRIM : WORN_TRIM, { y: y + 0.04 });
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    p.add(cone(0.08, 0.34, 4), rnd.pick(stones), { x: sx * 0.3, y: y + 0.25, z: sz * 0.3, ry: Math.PI / 4 });
    crystalCluster(p, { x: sx * 0.16, y: y + 0.06, z: 0, rnd, scale: 0.7 });
  }
  let crystalY = y + 0.5;
  if (stage >= 4) {
    // Four slim pillars carry a gold ring the crystal floats in.
    const ringY = y + (stage >= 5 ? 0.85 : 0.7);
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) p.add(cyl(0.025, 0.035, ringY - y, 6), VIOLET, { x: sx * 0.24, y: y + (ringY - y) / 2, z: sz * 0.24 });
    p.add(torus(0.34, 0.03, 20), MATERIALS.gold, { y: ringY, rx: Math.PI / 2 });
    crystalY = ringY - 0.05;
    banner(p, { x: 0.41, y: y - 0.2, z: 0, ry: Math.PI / 2, w: 0.2, h: 0.42 });
  }
  if (stage >= 5) for (let i = 0; i < 4; i++) p.add(octa(0.06), MATERIALS.crystal, { x: Math.cos(i * 1.57 + 0.6) * 0.46, y: crystalY + 0.12 * (i % 2), z: Math.sin(i * 1.57 + 0.6) * 0.46, sy: 1.8 });
  groundDressing(p, { w: 1.7, d: 1.7, rnd, count: 8 });
  const g = p.build();
  addCrystal(g, crystalY);
  return g;
}

function stagedMagicSpire(stage, inWall) {
  if (stage >= 3) return mageTower(stage);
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
// After the reference's Town Hall row. Stage 1 is the small keep in a fenced yard (models.js); then:
//   2  a timber-framed hall under a red gable roof with a bell tower, in a crenellated stone yard with square
//      corner towers
//   3  a castle of red roofs: the hall with a cross wing and a clock tower, roofed corner towers, a twin-towered gate
//   4  a stone castle: a tall keep crowned by a slate-roofed turret, round crenellated corner towers
//   5  a grey citadel: the keep with corner bartizans and a slate spire, every tower spired, gold trim
// Pennants (sprites of their own) fly from the poles listed in HALL_FX; chimney smoke rises from its chimney.

const HALL_E = 1.24; // the curtain wall's centre line, out from the middle of the yard
const HALL_GATE = 0.72; // the gateway's width, in the front (+z) wall

/**
 * Where each stage's chimney top and flagpoles are (model coordinates). Each pole stands `h` tall on `base`;
 * its pennant flies from the top (see hallEffects). The models are built to match.
 */
const HALL_FX = {
  2: {
    chimney: { x: 0.35, y: 1.85, z: -0.62 },
    poles: [
      { x: -0.32, base: 2.5, z: -0.28, h: 0.5 }, // the bell tower's
      { x: -HALL_E, base: 0.98, z: -HALL_E, h: 0.8 },
    ],
  },
  3: {
    chimney: { x: -0.62, y: 2.12, z: -0.64 },
    poles: [
      { x: 0.3, base: 3.0, z: -0.3, h: 0.5 }, // the clock tower's
      { x: -HALL_E, base: 1.96, z: -HALL_E, h: 0.55 },
      { x: HALL_E, base: 1.96, z: -HALL_E, h: 0.55 },
    ],
  },
  4: {
    chimney: { x: 0.28, y: 2.55, z: -0.62 },
    poles: [
      { x: -0.12, base: 3.34, z: -0.2, h: 0.5 },
      { x: -HALL_E, base: 1.6, z: HALL_E, h: 0.7 },
      { x: HALL_E, base: 1.6, z: -HALL_E, h: 0.7 },
    ],
  },
  5: {
    chimney: { x: 0.3, y: 2.62, z: -0.64 },
    poles: [
      { x: -0.12, base: 3.98, z: -0.2, h: 0.4 },
      { x: -HALL_E, base: 2.92, z: HALL_E, h: 0.4 },
      { x: HALL_E, base: 2.92, z: -HALL_E, h: 0.4 },
    ],
  },
};

// The hall stays the central tower as it's upgraded: every stage stands taller than the one before (the stage 1
// keep's flag tops 2.8 tiles), so stage 2 rings a bell tower on its ridge and stage 3 raises a clock tower over
// the crossing of its roofs.

/** A clock face (cream dial, gold rim and hands) on the face whose outward normal is (nx, nz). */
function clockFace(p, { x, y, z, nx, nz, r = 0.13 }) {
  const M = MATERIALS;
  const ry = Math.atan2(nx, nz);
  const at = (out) => ({ x: x + nx * out, y, z: z + nz * out });
  p.add(cyl(r, r, 0.03, 20), M.capstone, { ...at(0.01), rx: Math.PI / 2, ry, order: 'YXZ' });
  p.add(torus(r, 0.018, 20), M.gold, { ...at(0.025), ry });
  p.add(box(0.016, r * 0.75, 0.01), M.beam, { ...at(0.03), y: y + r * 0.3, ry });
  p.add(box(r * 0.55, 0.016, 0.01), M.beam, { ...at(0.03), x: x + nx * 0.03 + Math.cos(ry) * r * 0.25, z: z + nz * 0.03 - Math.sin(ry) * r * 0.25, ry });
}

/**
 * The stage 2 hall's bell tower: a timber belfry on the ridge (plaster base, an open stage on four posts with
 * the bell inside), under a red pyramid roof whose finial carries the pennant.
 */
function belfry(p, rnd, { x, z, base }) {
  const M = MATERIALS;
  const w = 0.36;
  p.add(box(w, 0.36, w), M.plaster, { x, y: base + 0.18, z });
  timberFace(p, { x, y: base + 0.18, z: z + w / 2, w, h: 0.36, spacing: w / 2, braces: false });
  timberFace(p, { x: x + w / 2, y: base + 0.18, z, w, h: 0.36, ry: Math.PI / 2, spacing: w / 2, braces: false });
  const open = base + 0.36;
  p.add(box(w + 0.04, 0.04, w + 0.04), M.beam, { x, y: open + 0.02, z });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.add(box(0.05, 0.3, 0.05), M.beam, { x: x + (sx * w) / 2, y: open + 0.17, z: z + (sz * w) / 2 });
  p.add(cyl(0.035, 0.1, 0.13, 12), M.gold, { x, y: open + 0.16, z }); // the bell
  p.add(box(w + 0.06, 0.05, w + 0.06), M.beam, { x, y: open + 0.33, z });
  roof(p, { x, z, y: open + 0.355, r: (w / 2 + 0.08) * Math.SQRT2, h: 0.42, mat: rnd.pick(ROOF_TILES) });
}

/** The stage 3 clock tower over the crossing of the hall's roofs: coursed stone, a clock on each seen face, a red roof. */
function clockTower(p, rnd, { x, z, from, top, stones, trim }) {
  const w = 0.5;
  coursed(p, rnd, { x, z, y: from, w, h: top - from, stones, course: 0.2 });
  p.add(box(w + 0.08, 0.06, w + 0.08), trim, { x, y: top + 0.03, z });
  clockFace(p, { x, y: top - 0.24, z: z + w / 2, nx: 0, nz: 1 });
  clockFace(p, { x: x + w / 2, y: top - 0.24, z, nx: 1, nz: 0 });
  roof(p, { x, z, y: top + 0.05, r: (w / 2 + 0.1) * Math.SQRT2, h: 0.62, mat: rnd.pick(ROOF_TILES) });
}

/** Stone courses for a square block, each course laid the other way (like the stage 1 keep). */
function coursed(p, rnd, { x, z, y = 0, w, d = w, h, stones, mortar, course = 0.22 }) {
  const n = Math.max(1, Math.round(h / course));
  for (let i = 0; i < n; i++) {
    stoneBlocks(p, { x, z, y: y + (i * h) / n, w, d, h: h / n, rows: 1, along: i % 2 ? 'x' : 'z', rnd, stones, ...(mortar ? { mortar } : {}), minBlock: 0.18, maxBlock: 0.34 });
  }
}

/**
 * The yard's curtain wall: rough courses, a string course and merlons on a quarter-tile pitch, with the gateway
 * in the front (+z). Stage 5 carries its parapet on corbels.
 */
function hallCurtain(p, rnd, { h, stones, thick = 0.24, trim, corbels = false }) {
  const E = HALL_E;
  const run = (x, z, len, alongX) => {
    const [w, d] = alongX ? [len, thick] : [thick, len];
    roughBlocks(p, { x, z, w, d, h, rows: Math.max(2, Math.round(h / 0.22)), rnd, stones, along: alongX ? 'x' : 'z', minBlock: 0.16, maxBlock: 0.3 });
    p.add(box(alongX ? len : thick + 0.06, 0.05, alongX ? thick + 0.06 : len), trim, { x, y: h + 0.025, z });
    if (corbels) {
      for (let t = -len / 2 + 0.07; t < len / 2; t += 0.14) {
        for (const s of [1, -1]) p.add(box(alongX ? 0.06 : 0.07, 0.09, alongX ? 0.07 : 0.06), rnd.pick(stones), { x: alongX ? x + t : x + s * (thick / 2 + 0.03), y: h - 0.06, z: alongX ? z + s * (thick / 2 + 0.03) : z + t });
      }
    }
    const n = Math.max(1, Math.round(len / 0.25));
    for (let i = 0; i < n; i++) {
      const t = -len / 2 + ((i + 0.5) * len) / n;
      p.add(rbox(alongX ? 0.13 : thick + 0.02, 0.19, alongX ? thick + 0.02 : 0.13, 0.03), rnd.pick(stones), { x: alongX ? x + t : x, y: h + 0.05 + 0.095, z: alongX ? z : z + t });
    }
  };
  run(0, -E, 2 * E, true);
  run(-E, 0, 2 * E, false);
  run(E, 0, 2 * E, false);
  const side = E - HALL_GATE / 2;
  run(-(HALL_GATE / 2 + side / 2), E, side, true);
  run(HALL_GATE / 2 + side / 2, E, side, true);
}

/** A square stone tower standing on the ground: crenellated, or under a red (or slate) pyramid roof. */
function squareTower(p, rnd, { x, z, w, h, stones, trim, roofMat = null, finial = MATERIALS.woodDark }) {
  coursed(p, rnd, { x, z, w, h, stones });
  p.add(box(w + 0.07, 0.06, w + 0.07), trim, { x, y: h + 0.03, z });
  if (roofMat) {
    roof(p, { x, z, y: h + 0.05, r: (w / 2 + 0.1) * Math.SQRT2, h: w * 1.1, mat: roofMat, finial });
  } else {
    p.add(box(w - 0.04, 0.03, w - 0.04), MATERIALS.woodLight, { x, y: h + 0.07, z });
    merlonsRect(p, { x, z, y: h + 0.06, w: w + 0.04, d: w + 0.04, size: 0.14, height: 0.2, spacing: 0.24, rnd, stones });
  }
  deepWindow(p, rnd, { x, y: h * 0.66, z: z + w / 2, nx: 0, nz: 1, s: 0.1, stones });
  deepWindow(p, rnd, { x: x + w / 2, y: h * 0.66, z, nx: 1, nz: 0, s: 0.1, stones });
}

/** A round stone tower: crenellated on a corbelled ring, or under a tall slate spire. */
function roundTower(p, rnd, { x, z, r, h, stones, mortar, trim, spire = null }) {
  stoneRing(p, { x, z, r, h, rnd, stones, ...(mortar ? { mortar } : {}), thickness: 0.2, blockLen: 0.3 });
  p.add(cyl(r + 0.07, r + 0.01, 0.1, 16), trim, { x, y: h + 0.05, z });
  if (spire) {
    shingleCone(p, { x, y: h + 0.1, z, r: r + 0.1, h: r * 3, rows: 7, rnd, tiles: spire, seg: 16 });
  } else {
    p.add(cyl(r - 0.02, r - 0.02, 0.03, 14), MATERIALS.woodLight, { x, y: h + 0.1, z });
    merlonsRing(p, { x, z, y: h + 0.1, r: r + 0.02, count: Math.max(6, Math.round(r * 24)), size: 0.13, height: 0.2, rnd, stones });
  }
  deepWindow(p, rnd, { x: x + r * 0.71, y: h * 0.62, z: z + r * 0.71, nx: 0.71, nz: 0.71, s: 0.09, stones });
}

/**
 * A two-storey hall after the reference's Town Hall: a stone ground floor, a jettied, timber-framed upper floor
 * and a steep red-tiled gable roof. `axis` 'x': it runs along x (gable ends east and west); 'z': along z (its
 * gable end faces the camera). Centred on (x, z), `L` long and `D` deep. Returns the ridge's height.
 */
function hallHouse(p, rnd, { x, z, L, D, h0, h1, roofH, axis = 'x', stones = SANDSTONE, tiles = ROOF_TILES, door: hasDoor = true }) {
  const M = MATERIALS;
  const X = axis === 'x';
  const [w, d] = X ? [L, D] : [D, L];
  const y0 = 0.05 + h0;
  coursed(p, rnd, { x, z, y: 0.05, w, d, h: h0, stones, course: 0.2 });
  // The jettied upper floor: plaster and timber, its joist ends showing under the overhang on the camera's sides.
  const jw = w + 0.1;
  const jd = d + 0.1;
  p.add(box(jw, h1, jd), M.plaster, { x, y: y0 + h1 / 2, z });
  p.add(box(jw + 0.02, 0.06, jd + 0.02), M.beam, { x, y: y0 + 0.03, z });
  for (let t = -w / 2 + 0.1; t < w / 2; t += 0.2) p.add(box(0.05, 0.05, 0.08), M.beam, { x: x + t, y: y0 - 0.02, z: z + d / 2 + 0.02 });
  for (let t = -d / 2 + 0.1; t < d / 2; t += 0.2) p.add(box(0.08, 0.05, 0.05), M.beam, { x: x + w / 2 + 0.02, y: y0 - 0.02, z: z + t });
  const frontPosts = Math.max(2, Math.round(jw / 0.42));
  const sidePosts = Math.max(2, Math.round(jd / 0.42));
  timberFace(p, { x, y: y0 + h1 / 2, z: z + jd / 2, w: jw, h: h1, spacing: jw / frontPosts });
  timberFace(p, { x: x + jw / 2, y: y0 + h1 / 2, z, w: jd, h: h1, ry: Math.PI / 2, spacing: jd / sidePosts });
  // Windows in the framed panels between the braces.
  for (let i = 1; i < frontPosts - 1; i++) windowFrame(p, { x: x - jw / 2 + ((i + 0.5) * jw) / frontPosts, y: y0 + h1 * 0.52, z: z + jd / 2 + 0.01, w: 0.15, h: 0.19 });
  for (let i = 1; i < sidePosts - 1; i++) windowFrame(p, { x: x + jw / 2 + 0.01, y: y0 + h1 * 0.52, z: z - jd / 2 + ((i + 0.5) * jd) / sidePosts, ry: Math.PI / 2, w: 0.15, h: 0.19 });
  // The roof: gable ends of plaster and timber.
  shingleGable(p, { x, y: y0 + h1, z, length: L + 0.12, width: D + 0.14, height: roofH, ry: X ? 0 : Math.PI / 2, rnd, tiles });
  // Ground floor: the door (on the front, or the gable end facing the camera) and small deep-set windows.
  if (hasDoor) door(p, { x: X ? x + 0.12 : x, y: 0.05, z: z + d / 2 + 0.01, w: 0.34, h: 0.5, stones });
  if (X) deepWindow(p, rnd, { x: x - w * 0.3, y: 0.05 + h0 * 0.6, z: z + d / 2, nx: 0, nz: 1, s: 0.11, stones });
  deepWindow(p, rnd, { x: x + w / 2, y: 0.05 + h0 * 0.6, z: z + (X ? 0 : -d * 0.2), nx: 1, nz: 0, s: 0.11, stones });
  return y0 + h1 + roofH;
}

/** A chimney stack rising through a roof to `top` (smoke comes out of it in game). */
function chimney(p, rnd, { x, z, from, top, stones }) {
  stoneBlocks(p, { x, z, y: from, w: 0.22, d: 0.22, h: top - from - 0.06, rows: Math.max(2, Math.round((top - from) / 0.2)), rnd, stones, minBlock: 0.22, maxBlock: 0.22 });
  p.add(box(0.28, 0.06, 0.28), MATERIALS.capstone, { x, y: top - 0.03, z });
}

/** Two oak gate leaves standing half open in the gateway, iron-banded. */
function gateLeaves(p, { z, w = HALL_GATE - 0.08, h }) {
  const M = MATERIALS;
  for (const s of [-1, 1]) {
    const leaf = w / 2;
    const a = s * 1.05; // swung inward
    const hx = s * (w / 2);
    const cx = hx - s * Math.cos(1.05) * (leaf / 2);
    const cz = z - Math.sin(1.05) * (leaf / 2);
    p.add(box(leaf, h, 0.05), M.wood, { x: cx, y: h / 2 + 0.05, z: cz, ry: a });
    for (const y of [h * 0.25, h * 0.75]) p.add(box(leaf * 0.95, 0.03, 0.06), M.iron, { x: cx, y: y + 0.05, z: cz, ry: a });
  }
}

/** A gatehouse over the gateway: two towers (square or round) joined by a crenellated arch, the gates within. */
function hallGate(p, rnd, { h, stones, trim, wallMat, round = false, r = 0.22, spire = null }) {
  const E = HALL_E;
  for (const s of [-1, 1]) {
    const x = s * (HALL_GATE / 2 + (round ? r : 0.19));
    if (round) roundTower(p, rnd, { x, z: E + 0.04, r, h, stones, trim, spire });
    else squareTower(p, rnd, { x, z: E + 0.02, w: 0.38, h, stones, trim });
  }
  const lintel = h * 0.62;
  p.add(box(HALL_GATE + 0.06, h - lintel, 0.3), wallMat, { y: lintel + (h - lintel) / 2, z: E + 0.02 });
  archStonesOver(p, rnd, { z: E + 0.17, y: lintel, stones });
  p.add(box(HALL_GATE + 0.1, 0.05, 0.36), trim, { y: h + 0.025, z: E + 0.02 });
  for (const t of [-0.22, 0, 0.22]) p.add(rbox(0.13, 0.19, 0.3, 0.03), rnd.pick(stones), { x: t, y: h + 0.145, z: E + 0.02 });
  gateLeaves(p, { z: E, h: lintel - 0.06 });
  banner(p, { x: 0, y: h - 0.06, z: E + 0.18, w: 0.24, h: 0.32 });
}

/** A row of voussoirs over the gateway's lintel, on the camera's side. */
function archStonesOver(p, rnd, { z, y, stones }) {
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = Math.PI - (i / (n - 1)) * Math.PI;
    const R = HALL_GATE / 2 + 0.04;
    p.add(rbox(0.09, 0.08, 0.06, 0.02), i === 3 ? WORN_TRIM : rnd.pick(stones), { x: Math.cos(a) * R, y: y - 0.12 + Math.sin(a) * 0.14, z, rz: a - Math.PI / 2 });
  }
}

/**
 * The keep of stages 4 and 5: smooth painted stone with rough quoins, string courses, a crenellated parapet and a
 * square turret on top under a slate pyramid (4) or spire (5); corner bartizans at 5.
 */
function hallKeep(p, rnd, { stage, x, z, W, h, turretH, roofH }) {
  const M = MATERIALS;
  const grey = stage >= 5;
  const stones = grey ? GREYSTONE : WORNSTONE;
  const trim = trimFor(stage);
  roughBlocks(p, { x, z, y: 0.05, w: W + 0.16, d: W + 0.16, h: 0.18, rows: 1, rnd, stones, minBlock: 0.24, maxBlock: 0.4 });
  p.add(box(W, h - 0.23, W), wallFor(stage), { x, y: 0.23 + (h - 0.23) / 2, z });
  quoins(p, rnd, { x, z, y0: 0.23, y1: h, w0: W, w1: W, size: 0.14, stones });
  for (const y of [1.05, h - 0.62]) p.add(box(W + 0.06, 0.06, W + 0.06), trim, { x, y, z });
  // Corbels under an overhanging parapet.
  for (let t = -W / 2 + 0.08; t < W / 2; t += 0.16) {
    p.add(box(0.07, 0.1, 0.08), rnd.pick(stones), { x: x + t, y: h - 0.05, z: z + W / 2 + 0.03 });
    p.add(box(0.08, 0.1, 0.07), rnd.pick(stones), { x: x + W / 2 + 0.03, y: h - 0.05, z: z + t });
  }
  roughBlocks(p, { x, z, y: h, w: W + 0.14, d: W + 0.14, h: 0.16, rows: 1, rnd, stones, minBlock: 0.22, maxBlock: 0.36 });
  p.add(box(W, 0.03, W), M.woodLight, { x, y: h + 0.15, z });
  merlonsRect(p, { x, z, y: h + 0.16, w: W + 0.14, d: W + 0.14, size: 0.17, height: 0.24, spacing: 0.3, rnd, stones });
  door(p, { x, y: 0.23, z: z + W / 2 + 0.01, w: 0.42, h: 0.64, stones });
  for (const y of [1.45, h - 0.38]) {
    for (const t of [-0.3, 0.3]) deepWindow(p, rnd, { x: x + t, y, z: z + W / 2, nx: 0, nz: 1, s: 0.14, stones });
    deepWindow(p, rnd, { x: x + W / 2, y, z: z + 0.1, nx: 1, nz: 0, s: 0.14, stones });
  }
  banner(p, { x: x + W / 2 + 0.02, y: 0.95, z: z - 0.3, ry: Math.PI / 2, w: 0.26, h: 0.52 });
  banner(p, { x: x - 0.32, y: h - 0.7, z: z + W / 2 + 0.02, w: 0.24, h: 0.48 });
  if (grey) {
    banner(p, { x: x + 0.32, y: h - 0.7, z: z + W / 2 + 0.02, w: 0.24, h: 0.48 });
    p.add(box(W + 0.16, 0.035, 0.01), M.gold, { x, y: h + 0.08, z: z + W / 2 + 0.085 });
    // Bartizans: little round turrets corbelled out of the corners, under slate cones.
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1]]) {
      const bx = x + sx * (W / 2 + 0.02);
      const bz = z + sz * (W / 2 + 0.02);
      p.add(cone(0.17, 0.22, 12), rnd.pick(stones), { x: bx, y: h - 0.2, z: bz, rx: Math.PI });
      p.add(cyl(0.16, 0.16, 0.42, 12), GREY_WALL, { x: bx, y: h + 0.12, z: bz });
      p.add(cyl(0.19, 0.19, 0.05, 12), trim, { x: bx, y: h + 0.35, z: bz });
      shingleCone(p, { x: bx, y: h + 0.37, z: bz, r: 0.2, h: 0.5, rows: 4, rnd, tiles: SLATE, seg: 12 });
    }
  }
  // The crowning turret.
  const tw = 0.64;
  const ty = h + 0.15;
  coursed(p, rnd, { x, z, y: ty, w: tw, h: turretH, stones, mortar: grey ? M.mortarDark : null, course: 0.2 });
  p.add(box(tw + 0.08, 0.06, tw + 0.08), trim, { x, y: ty + turretH + 0.03, z });
  deepWindow(p, rnd, { x, y: ty + turretH * 0.55, z: z + tw / 2, nx: 0, nz: 1, s: 0.1, stones });
  deepWindow(p, rnd, { x: x + tw / 2, y: ty + turretH * 0.55, z, nx: 1, nz: 0, s: 0.1, stones });
  if (grey) shingleCone(p, { x, y: ty + turretH + 0.06, z, r: 0.5, h: roofH, rows: 8, rnd, tiles: SLATE, seg: 16, finial: false });
  else roof(p, { x, z, y: ty + turretH + 0.06, r: (tw / 2 + 0.12) * Math.SQRT2, h: roofH, mat: rnd.pick(SLATE), finial: M.gold });
  if (grey) p.add(sphere(0.06, 8, 6), M.gold, { x, y: ty + turretH + 0.06 + roofH + 0.03, z });
  return ty + turretH + 0.06 + roofH; // the roof's apex
}

function stagedTownHall(stage) {
  const M = MATERIALS;
  const p = new Parts();
  const rnd = rng(360 + stage);
  const fx = HALL_FX[stage];
  const E = HALL_E;
  const grey = stage >= 5;
  // Warm sandstone like the stage 1 keep for the timber-and-tile stages, worn stone at 4, grey citadel stone at 5.
  const stones = stage <= 3 ? SANDSTONE : stonesFor(stage);
  const trim = stage <= 3 ? M.capstone : trimFor(stage);
  const wallMat = stage <= 3 ? SANDSTONE_WALL : wallFor(stage);
  p.add(box(2.86, 0.05, 2.86), M.dirt, { y: 0.025 });
  const wallH = [0, 0, 0.5, 0.62, 0.75, 0.9][stage];
  hallCurtain(p, rnd, { h: wallH, stones, trim, thick: stage >= 4 ? 0.28 : 0.24, corbels: grey });
  const ch = fx.chimney;
  if (stage === 2) {
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) squareTower(p, rnd, { x: sx * E, z: sz * E, w: 0.46, h: 0.92, stones, trim });
    gateLeaves(p, { z: E, h: 0.44 });
    const ridge = hallHouse(p, rnd, { x: -0.1, z: -0.28, L: 1.55, D: 0.95, h0: 0.5, h1: 0.45, roofH: 0.62 });
    chimney(p, rnd, { x: ch.x, z: ch.z, from: ridge - 0.62, top: ch.y, stones });
    belfry(p, rnd, { x: fx.poles[0].x, z: fx.poles[0].z, base: ridge - 0.22 });
    barrel(p, { x: 0.75, y: 0.05, z: 0.62 });
    barrel(p, { x: 0.92, y: 0.05, z: 0.8, r: 0.11, h: 0.26 });
    crate(p, { x: -0.8, y: 0.05, z: 0.72, ry: 0.3 });
    p.add(box(0.36, 0.22, 0.24), std({ color: 0xc9a54a }), { x: -0.55, y: 0.16, z: 0.85, ry: 0.4 }); // hay bale
  } else if (stage === 3) {
    for (const [sx, sz] of [[-1, -1], [1, -1]]) squareTower(p, rnd, { x: sx * E, z: sz * E, w: 0.54, h: 1.3, stones, trim, roofMat: rnd.pick(ROOF_TILES) });
    for (const [sx, sz] of [[-1, 1], [1, 1]]) squareTower(p, rnd, { x: sx * E, z: sz * E, w: 0.48, h: 1.05, stones, trim, roofMat: rnd.pick(ROOF_TILES) });
    hallGate(p, rnd, { h: 0.95, stones, trim, wallMat });
    const ridge = hallHouse(p, rnd, { x: -0.25, z: -0.32, L: 1.4, D: 0.95, h0: 0.6, h1: 0.5, roofH: 0.72, door: false });
    hallHouse(p, rnd, { x: 0.5, z: -0.05, L: 1.0, D: 0.72, h0: 0.6, h1: 0.5, roofH: 0.6, axis: 'z' });
    clockTower(p, rnd, { x: fx.poles[0].x, z: fx.poles[0].z, from: 0.9, top: 2.31, stones, trim });
    chimney(p, rnd, { x: ch.x, z: ch.z, from: ridge - 0.7, top: ch.y, stones });
    banner(p, { x: -0.52, y: 1.12, z: 0.17, w: 0.24, h: 0.42 });
    barrel(p, { x: -0.8, y: 0.05, z: 0.75 });
    crate(p, { x: -0.6, y: 0.05, z: 0.9, ry: 0.5 });
  } else {
    const towerH = grey ? 1.75 : 1.45;
    const spire = grey ? SLATE : null;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      roundTower(p, rnd, { x: sx * E, z: sz * E, r: grey ? 0.34 : 0.32, h: towerH, stones, mortar: grey ? M.mortarDark : null, trim, spire });
    }
    hallGate(p, rnd, { h: grey ? 1.35 : 1.2, stones, trim, wallMat, round: true, r: 0.22, spire });
    const W = grey ? 1.36 : 1.3;
    const h = grey ? 2.22 : 2.0;
    hallKeep(p, rnd, { stage, x: -0.12, z: -0.2, W, h, turretH: grey ? 0.55 : 0.5, roofH: grey ? 0.95 : 0.62 });
    chimney(p, rnd, { x: ch.x, z: ch.z, from: h + 0.15, top: ch.y, stones });
    barrel(p, { x: 0.82, y: 0.05, z: 0.72 });
    crate(p, { x: -0.86, y: 0.05, z: 0.74, ry: 0.3 });
  }
  for (const pole of fx.poles) pennant(p, { x: pole.x, y: pole.base, z: pole.z, h: pole.h, w: 0.38 });
  groundDressing(p, { w: 2.86, d: 2.86, rnd, count: 12 });
  return p.build();
}

/**
 * The Town Hall's chimney top and pennant pole tops at `stage` (model coordinates, as CHIMNEYS and PENNANTS in
 * models.js are for stage 1).
 */
export function hallEffects(stage) {
  const fx = HALL_FX[stage];
  return {
    chimney: fx.chimney,
    pennants: fx.poles.map((pole) => ({ x: pole.x, y: pole.base + pole.h - 0.02, z: pole.z, w: 0.38 })),
  };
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

/**
 * Stages 3 to 5: one stretch of stone wall along (dx, dz) from `a` to `b` tiles from the origin. Merlons (stages
 * 4 and 5) sit on a quarter-tile pitch, so they line up from tile to tile: those whose centre falls in
 * [`merlonFrom`, `b`) are this run's (stagedWall gives each merlon to exactly one run).
 */
function stoneRun(p, rnd, dx, dz, a, b, stage, merlonFrom = a) {
  const M = MATERIALS;
  const len = b - a;
  const mid = (a + b) / 2;
  const at = (d, side = 0) => ({ x: dx ? dx * d : side, z: dz ? dz * d : side });
  const along = dx ? 'x' : 'z';
  const size = (l, w) => (dx ? { w: l, d: w } : { w, d: l });
  // The faces the camera sees are +x and +z: a run along x shows its +z face, one along z its +x face.
  const face = (d, out, y, w, h, depth, mat, extra = {}) =>
    p.add(box(dx ? w : depth, h, dx ? depth : w), mat, { x: dx ? dx * d : out, y, z: dz ? dz * d : out, ...extra });
  if (stage === 3) {
    // Dry stone (the reference's stage 3): rough battered courses, a timber wall walk of planks laid across the
    // top on two bearers, and a tuft or two of grass in the joints.
    roughBlocks(p, { ...at(mid), ...size(len, 0.4), h: 0.24, rows: 1, rnd, along, minBlock: 0.16, maxBlock: 0.3 });
    roughBlocks(p, { ...at(mid), ...size(len, 0.34), y: 0.24, h: 0.5, rows: 2, rnd, along, minBlock: 0.14, maxBlock: 0.28 });
    for (const side of [-0.13, 0.13]) p.add(box(dx ? len : 0.06, 0.06, dx ? 0.06 : len), M.woodDark, { ...at(mid, side), y: 0.77 });
    for (let d = a + 0.06; d < b - 0.02; d += 0.12) {
      const w = 0.1 + rnd.range(-0.01, 0.01);
      p.add(box(dx ? w : 0.44, 0.035, dx ? 0.44 : w), rnd.pick([M.wood, M.woodDark, M.wood]), { ...at(d + rnd.range(-0.006, 0.006), rnd.range(-0.015, 0.015)), y: 0.815, ry: rnd.range(-0.03, 0.03) });
    }
    for (let i = 0; i < 2; i++) p.add(cone(0.035, 0.12, 4), TURF_DARK, { ...at(a + rnd.next() * len, 0.17), y: 0.3 + rnd.next() * 0.3, rz: 0.5 });
    return;
  }
  const blocks = stonesFor(stage);
  const H = stage === 4 ? 1.02 : 1.3; // the wall walk
  const foot = stage === 4 ? 0.42 : 0.52;
  const thick = stage === 4 ? 0.34 : 0.42;
  roughBlocks(p, { ...at(mid), ...size(len, foot), h: 0.18, rows: 1, rnd, stones: blocks, along, minBlock: 0.16, maxBlock: 0.28 });
  if (stage === 4) p.add(box(dx ? len : thick, H - 0.18, dx ? thick : len), WORN_WALL, { ...at(mid), y: 0.18 + (H - 0.18) / 2 });
  else stoneBlocks(p, { ...at(mid), ...size(len, thick), y: 0.18, h: H - 0.18, rows: 4, rnd, stones: GREYSTONE, mortar: M.mortarDark, along, minBlock: 0.18, maxBlock: 0.32 });
  // An arrow slit in the face the camera sees, in the longer runs.
  if (len > 0.3) {
    const d = mid + rnd.range(-0.04, 0.04);
    face(d, thick / 2 + 0.004, H * 0.55, 0.035, 0.22, 0.02, M.opening);
    face(d, thick / 2 + 0.01, H * 0.55 + 0.13, 0.09, 0.04, 0.03, trimFor(stage));
    face(d, thick / 2 + 0.01, H * 0.55 - 0.13, 0.09, 0.035, 0.03, trimFor(stage));
  }
  // The parapet's string course; at stage 5 carried on corbels (machicolations), with a dark gap between them.
  p.add(box(dx ? len : thick + 0.04, 0.05, dx ? thick + 0.04 : len), trimFor(stage), { ...at(mid), y: H + 0.025 });
  if (stage >= 5) {
    p.add(box(dx ? len : thick + 0.12, 0.09, dx ? thick + 0.12 : len), GREY_TRIM, { ...at(mid), y: H - 0.02 });
    for (let d = Math.ceil(a / 0.125) * 0.125 + 0.0625; d < b; d += 0.125) {
      face(d, thick / 2 + 0.03, H - 0.11, 0.06, 0.1, 0.07, rnd.pick(GREYSTONE));
      face(d, -thick / 2 - 0.03, H - 0.11, 0.06, 0.1, 0.07, rnd.pick(GREYSTONE));
    }
  }
  const mh = stage === 4 ? 0.2 : 0.28;
  const mw = stage === 4 ? 0.13 : 0.15;
  for (let d = Math.ceil((merlonFrom - 0.125) / 0.25 - 1e-6) * 0.25 + 0.125; d < b - 1e-6; d += 0.25) {
    p.add(rbox(dx ? mw : thick + (stage >= 5 ? 0.08 : 0), mh, dx ? thick + (stage >= 5 ? 0.08 : 0) : mw, 0.03), rnd.pick(blocks), { ...at(d), y: H + 0.05 + mh / 2 });
  }
}

/** The square pier at a wall's centre (stone stages): where runs meet, turn or end; a small tower at stage 5. */
function stonePier(p, rnd, stage, tower) {
  if (stage === 3) {
    roughBlocks(p, { w: 0.46, d: 0.46, h: 0.24, rows: 1, rnd, minBlock: 0.16, maxBlock: 0.3 });
    roughBlocks(p, { w: 0.4, d: 0.4, y: 0.24, h: 0.6, rows: 2, rnd, minBlock: 0.16, maxBlock: 0.3 });
    p.add(rbox(0.46, 0.07, 0.46, 0.025), WORN_TRIM, { y: 0.875 });
    return;
  }
  const H = stage === 4 ? 1.02 : 1.3;
  if (stage >= 5 && tower) {
    stoneBlocks(p, { w: 0.62, d: 0.62, h: 1.62, rows: 6, rnd, stones: GREYSTONE, mortar: MATERIALS.mortarDark, minBlock: 0.18, maxBlock: 0.3 });
    p.add(box(0.68, 0.05, 0.68), GREY_TRIM, { y: 1.645 });
    merlonsRect(p, { y: 1.67, w: 0.64, d: 0.64, size: 0.16, height: 0.24, spacing: 0.3, rnd, stones: GREYSTONE });
    return;
  }
  const w = stage === 4 ? 0.4 : 0.48;
  stoneBlocks(p, { w, d: w, h: H + 0.04, rows: 4, rnd, stones: stonesFor(stage), mortar: stage >= 5 ? MATERIALS.mortarDark : MATERIALS.mortar, minBlock: 0.14, maxBlock: 0.24 });
  p.add(box(w + 0.04, 0.05, w + 0.04), trimFor(stage), { y: H + 0.065 });
  // Merlons on its corners, so the crenellation runs on round the turn.
  merlonsRect(p, { y: H + 0.09, w: w + 0.04, d: w + 0.04, size: stage === 4 ? 0.13 : 0.15, height: stage === 4 ? 0.2 : 0.26, spacing: w, rnd, stones: stonesFor(stage) });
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
  const p = new Parts();
  const key = ['n', 'e', 's', 'w'].map((d) => (connections[d] ? 1 : 0)).join('');
  const rnd = rng(parseInt(key, 2) * 11 + variant * 137 + stage * 1009);
  const dirs = DIRS.filter(([k]) => connections[k]);
  const straight = dirs.length === 2 && dirs[0][1] === -dirs[1][1] && dirs[0][2] === -dirs[1][2];
  // A straight tile's merlons run right across it (the centre run takes the two in the middle); elsewhere the pier
  // stands in the middle and each run starts its merlons beyond it.
  for (const [, dx, dz] of dirs) stoneRun(p, rnd, dx, dz, 0.12, 0.5, stage, straight ? 0.13 : 0.26);
  if (!dirs.length) stoneRun(p, rnd, 1, 0, -0.36, 0.36, stage);
  else if (straight) stoneRun(p, rnd, dirs[0][1], dirs[0][2], -0.13, 0.13, stage, -0.13);
  if (!straight) stonePier(p, rnd, stage, true);
  groundDressing(p, { w: 0.6, d: 0.6, rnd, count: 3 });
  const g = p.build();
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
  const p = new Parts();
  const rnd = rng('nesw'.indexOf(dir) * 13 + 411 + stage);
  const [dx, dz] = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] }[dir];
  stoneRun(p, rnd, dx, dz, 0.12, 0.5, stage, 0.26);
  stonePier(p, rnd, stage, false);
  return p.build();
}

/** One wall arm of a tower built into a wall, at the stage of the wall it joins (see createWallArm in models.js). */
export function createStagedWallArm(dir, from, straight, stage) {
  const p = new Parts();
  const rnd = rng('nesw'.indexOf(dir) * 31 + Math.round(from * 100) + (straight ? 7 : 0) + stage * 53);
  const len = straight ? 1 : 1.5;
  const [dx, dz] = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] }[dir];
  if (stage <= 2) {
    wallArm(p, rnd, dir, from, straight);
    if (stage === 2) reinforceRun(p, rnd, dx, dz, from, len);
  } else {
    stoneRun(p, rnd, dx, dz, from - 0.04, len, stage);
  }
  const inner = p.build();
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
  if (type === 'townHall') return stagedTownHall(stage);
  const make = STAGED[type];
  if (!make) return createBuildingModel(type, opts);
  const inWall = opts?.inWall ? { inWall: opts.inWall, stubs: opts.stubs } : null;
  return make(stage, inWall);
}
