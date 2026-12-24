import * as THREE from 'three';
import {
  MATERIALS,
  Parts,
  banner,
  box,
  cyl,
  rng,
  roughBlocks,
  sphere,
  std,
} from './modelKit.js';
import { cosyBarracks } from './cosyBuildings.js';
import { cosyMesh } from './cosyMesh.js';
import { cosyArcherTower, cosyHall, cosyJoint, cosySpire, cosyWall, cosyWallArm, HALL_EFFECTS } from './cosyModels.js';
import {
  archerTower,
  cannonTower,
  catapult,
  createBuildingModel,
  IN_WALL_RADIUS,
  inWallParts,
  palisadeLog,
  wall,
  wallArm,
  wallJoint,
  withCrystal,
  withLookouts,
} from './models.js';

// The upgrade stages' models (UPGRADES in sim/config.js). Stage 1 is each building as built (models.js); then:
//   2  reinforced wood: stone footings, planking, shields and banners (free-standing archer and cannon towers: squat
//      stone towers, as in the reference)
//   3  stone: a round tower, a round stone battery, a spire on pillars, a stone platform, sandstone walls with a
//      timber wall walk
//   4  stone with roofs and battlements: a red-roofed round tower, a square bombard tower, a gold-ringed spire
//   5  pale grey citadel stone, slate-blue roofs and gold: the tallest versions, turreted walls
// Towers keep their turrets (lookouts, cannon, catapult, crystal) on top, at a height that grows with the stage.
const SHIELD_COLORS = [MATERIALS.bannerRed, std({ color: 0x2e5a8a }), std({ color: 0xc9a23e })];
/** A round wooden shield hung flat on a face (normal along +z turned by `ry`). */
function shield(p, { x, y, z, ry = 0, r = 0.1, mat }) {
  p.add(cyl(r, r, 0.025, 12), mat, { x, y, z, rx: Math.PI / 2, ry, order: 'YXZ' });
  p.add(sphere(0.028, 6, 5), MATERIALS.iron, { x: x + Math.sin(ry) * 0.016, y, z: z + Math.cos(ry) * 0.016 });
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

// ------------------------------------------------------------------ cannon tower, magic spire and catapult

function stagedCannonTower(stage, inWall) {
  // (Built into a wall, stage 2 keeps the log rampart; from 3 the stone tower stands on the wall by itself.)
  if (stage === 2 && inWall) return createBuildingModel('cannonTower', inWall);
  return cannonTower(stage);
}

function stagedMagicSpire(stage, inWall) {
  if (stage >= 3 || !inWall) return withCrystal(cosySpire(stage));
  // The standing stones stand just inside the bastion.
  const g = withCrystal(cosySpire(2, { ring: 0.72 }));
  g.add(inWallParts(inWall.inWall, IN_WALL_RADIUS.magicSpire, { h: 0.72 }, inWall.stubs !== false));
  return g;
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
  return catapult(stage);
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

const STAGED = { barracks: (stage) => cosyMesh(cosyBarracks(stage)), archerTower: stagedArcherTower, cannonTower: stagedCannonTower, magicSpire: stagedMagicSpire, catapult: stagedCatapult };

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
