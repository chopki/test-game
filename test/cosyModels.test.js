import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COSY_SCENERY, cosyArcherTower, cosyHall, cosyJoint, cosyScenery, cosySpire, cosyWall, cosyWallArm, HALL_EFFECTS } from '../src/render/cosyModels.js';
import * as buildings from '../src/render/cosyBuildings.js';
import * as units from '../src/render/cosyUnits.js';

const { PLOT_EFFECTS } = buildings;
const PLOTS = {
  barracks: buildings.cosyBarracks,
  flagFort: buildings.cosyFlagFort,
  warriorsHall: buildings.cosyWarriorsHall,
  rangersLodge: buildings.cosyRangersLodge,
  roguesDen: buildings.cosyRoguesDen,
  smithy: buildings.cosySmithy,
  outlawCamp: buildings.cosyOutlawCamp,
  gatehouse: buildings.cosyGatehouse,
};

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
      ...Object.values(PLOTS).map((make) => () => make()),
      ...[2, 3].map((stage) => () => buildings.cosyBarracks(stage)),
      ...STAGES.flatMap((s) => [() => buildings.cosyGunPlatform(s), () => buildings.cosyCatapultPlatform(s)]),
      ...['mid', 'start', 'end'].map((part) => () => buildings.cosyBridge(part)),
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

  it('keep the 2 x 2 buildings on their plots', () => {
    for (const [name, make] of Object.entries(PLOTS)) {
      if (name === 'gatehouse') continue; // (as wide as the walls it joins)
      const { lo, hi } = bounds(make());
      for (const a of [0, 2]) {
        expect(lo[a], name).toBeGreaterThan(-1.12);
        expect(hi[a], name).toBeLessThan(1.12);
      }
    }
  });

  it('PLOT_EFFECTS says where the plots\' flagpoles really are, at every stage', () => {
    const kits = [...Object.entries(PLOTS).map(([name, make]) => [name, make()]), ...[2, 3].map((s) => ['barracks', buildings.cosyBarracks(s)])];
    for (const [name, { flags }] of kits) {
      const pennants = PLOT_EFFECTS[name]?.pennants ?? [];
      expect(pennants, name).toHaveLength(flags.length);
      pennants.forEach((p, i) => expect(Math.hypot(p.x - flags[i][0], p.y - flags[i][1], p.z - flags[i][2]), name).toBeLessThan(0.02));
    }
  });

  it("PENNANTS.archerTower (models.js) says where the watchtower's flagpole is", () => {
    const models = readFileSync(new URL('../src/render/models.js', import.meta.url), 'utf8');
    const y = Number(models.match(/archerTower: \[\{ x: 0, y: ([\d.]+)/)[1]);
    expect(Math.abs(cosyArcherTower(1).flags[0][1] - y)).toBeLessThan(0.02);
  });

  it('soldiers wear the livery, so each side can have its own colours', () => {
    const codes = (kit) => new Set(kit.v.filter((_, i) => i % 11 === 6));
    expect(codes(units.manBody())).toContain(13);
    for (const hold of [units.roundShield, units.heaterShield]) expect(codes(units.manArm({ hold }))).toContain(13);
    expect(codes(units.pike())).toContain(13);
    expect(codes(units.ramShed())).toContain(13);
  });
});
