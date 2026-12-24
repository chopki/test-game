import { describe, expect, it } from 'vitest';
import { COSY_SCENERY, cosyArcherTower, cosyHall, cosyJoint, cosyScenery, cosySpire, cosyWall, cosyWallArm, HALL_EFFECTS } from '../src/render/cosyModels.js';

const bounds = (kit) => {
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < kit.v.length; i += 11) {
    for (let a = 0; a < 3; a++) {
      lo[a] = Math.min(lo[a], kit.v[i + a]);
      hi[a] = Math.max(hi[a], kit.v[i + a]);
    }
  }
  return { lo, hi };
};
const STAGES = [1, 2, 3, 4, 5];

describe('storybook models', () => {
  it('build with finite coordinates, the same every time, standing on the ground', () => {
    const makes = [
      ...STAGES.flatMap((s) => [() => cosyHall(s), () => cosyArcherTower(s), () => cosySpire(s)]),
      ...[3, 4, 5].flatMap((stage) => [() => cosyWall({ connections: { e: true, s: true }, stage }), () => cosyJoint({ dir: 'n', stage }), () => cosyWallArm('w', 0.72, 1.5, stage)]),
      ...COSY_SCENERY.flatMap((kind) => [0, 1, 2].map((v) => () => cosyScenery(kind, v))),
    ];
    for (const make of makes) {
      const kit = make();
      expect(kit.v.every(Number.isFinite)).toBe(true);
      expect(kit.i.length).toBeGreaterThan(0);
      expect(bounds(kit).lo[1]).toBeGreaterThanOrEqual(0);
      expect(make().v).toEqual(kit.v);
    }
  }, 60_000);

  it('keep the Town Hall on its 3 x 3 tiles, taller at each stage', () => {
    let top = 0;
    for (const stage of STAGES) {
      const { lo, hi } = bounds(cosyHall(stage));
      for (const a of [0, 2]) {
        expect(lo[a]).toBeGreaterThan(-1.6);
        expect(hi[a]).toBeLessThan(1.6);
      }
      expect(hi[1]).toBeGreaterThan(top);
      top = hi[1];
    }
  });

  it("HALL_EFFECTS says where the halls' chimneys and flagpoles really are", () => {
    for (const stage of STAGES) {
      const { smoke, flags } = cosyHall(stage);
      const { chimney, pennants } = HALL_EFFECTS[stage];
      const near = (p, q) => expect(Math.hypot(p.x - q[0], p.y - q[1], p.z - q[2])).toBeLessThan(0.02);
      near(chimney, smoke[0]);
      expect(pennants).toHaveLength(flags.length);
      pennants.forEach((p, i) => near(p, flags[i]));
    }
  });

  it('run stone walls right to the tile edges, so neighbouring tiles join', () => {
    for (const stage of [3, 4, 5]) {
      const { lo, hi } = bounds(cosyWall({ connections: { e: true, w: true }, stage }));
      expect(lo[0]).toBeCloseTo(-0.5, 1);
      expect(hi[0]).toBeCloseTo(0.5, 1);
    }
  });
});
