import { Kit, PI, RR, R, TAU, abs, atan2, cos, floor, hypot, jit, max, min, mix, pick, round, shade, sin, srand, sqrt } from './cosyKit.js';
// The storybook models: the Town Hall's five stages, the archer towers, the magic spire, stone walls, trees and rocks.
// Each builder returns a Kit (plain geometry; cosyMesh.js makes meshes of it) in tiles, standing on y = 0. +z and +x
// are the faces the iso camera sees. models.js and stageModels.js put them in the game.
export const PAL = {
  sand: ['#dcc08e', '#cfae7a', '#e8d2a4', '#c3a06d', '#d6b689'],
  worn: ['#c4a584', '#b39272', '#d2b794', '#a58466', '#bd9c7c'],
  grey: ['#aab0bc', '#969dab', '#bcc2cb', '#868d9d', '#a2a8b4'],
  red: ['#cf573d', '#bb4632', '#dc6d4b', '#ab3c2b', '#c64c36'],
  slate: ['#6685b0', '#5674a0', '#7797bf', '#4c678f', '#5f80aa'],
  thatch: ['#d9b45c', '#c89f48', '#e4c474'],
  wood: ['#a06b3c', '#8c5a30', '#b27c48', '#7d4e29'],
  green: ['#5d9b46', '#4e8a3e', '#74ad4e', '#86b553'],
};
export const PALE = ['#d5d8dd', '#c5cad2', '#e2e4e8'];

export function roundTower(k, x, z, y, h, r, pal, { top = 'roof', roof = PAL.red, rh = 1.7, flag = 0, gold = false, wins = true } = {}) {
  k.ring(x, z, y, h, r * 1.14, r * .94, pal);
  k.ring(x, z, y, .34, r * 1.3, r * 1.24, pal);
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * TAU;
    k.box(x + cos(a) * r * 1.0, y + h - .2, z + sin(a) * r * 1.0, .14, .24, .26, jit(pal, .1), { ry: PI / 2 - a, mat: 6 });
  }
  k.cyl(x, y + h, z, r * 1.17, r * 1.17, .16, shade(pal[0], 1.1), { seg: 18, mat: 6 });
  if (top === 'roof') {
    k.ring(x, z, y + h + .14, .5, r * 1.08, r * 1.08, pal, { row: .25 });
    for (let i = 0; i < 4; i++) {
      const a = (i + .5) * PI / 2;
      k.win(x + cos(a) * r * 1.12, y + h + .24, z + sin(a) * r * 1.12, PI / 2 - a, { w: .16, h: .3 });
    }
    k.spire(x, y + h + .68, z, r * 1.42, rh, roof, { flag, gold });
  }
  else {
    k.cyl(x, y + h + .1, z, r * 1.0, r * 1.0, .1, '#b27c48', { seg: 16, mat: 7 });
    k.merlonsRing(x, z, y + h + .15, r * 1.08, pal, 8, r * .42);
    if (flag)
      k.flag(x, y + h + .15, z, flag, .6);
  }
  if (wins)
    for (let q = 1; q < h - .8; q += 1.15)
      for (const a of [PI / 2, 0])
        k.win(x + cos(a + q * .25) * r * 1.05, y + q, z + sin(a + q * .25) * r * 1.05, PI / 2 - a - q * .25, { w: .13, h: .34 });
}

/** A fence round the first keep's yard, with the yard's clutter. */
function yard(k) {
  const e = 2.72, c = '#8c5a30', side = (x0, z0, x1, z1, gap) => {
    const L = hypot(x1 - x0, z1 - z0), n = round(L / .62);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      if (gap && abs(t - .5) < .13)
        continue;
      k.box(mix(x0, x1, t), 0, mix(z0, z1, t), .15, .82 * RR(.94, 1.08), .15, jit(PAL.wood), { mat: 7 });
    }
    for (const [a, b] of gap ? [[0, .36], [.64, 1]] : [[0, 1]])
      for (const y of [.3, .62])
        k.beam([mix(x0, x1, a), y, mix(z0, z1, a)], [mix(x0, x1, b), y, mix(z0, z1, b)], .1, c);
  };
  side(-e, -e, e, -e);
  side(-e, -e, -e, e);
  side(e, -e, e, e);
  side(-e, e, e, e, true);
  k.ball(-2.05, .15, 1.95, .5, '#dcb553', { d: 2, rough: .22, sy: .85, mat: 7, var: .1 });
  k.barrel(2.2, 0, 1.6, 1.2);
  k.barrel(1.8, 0, 2.05, 1.1);
  k.crate(-2.2, 0, .7, .5, .3);
  k.crate(-2.15, .5, .72, .36, .7);
  for (let r = 0; r < 3; r++)
    for (let i = 0; i < 4 - r; i++)
      k.at(-2.3 + i * .24 + r * .12, .12 + r * .2, -1.9, 0, () => k.cyl(0, -.5, 0, .12, .12, 1, jit(PAL.wood), { seg: 7, mat: 7 }), { rx: PI / 2 });
}
// Worked at a comfortable size; HALL_SCALE brings each onto the hall's 3 x 3 tiles.
const HALLS = [
  k => {
    const P = PAL.sand; // 1 keep
    k.square(0, 0, 0, 3.3, 3.3, .42, P, { row: .21 });
    k.box(0, .36, 0, 3.2, .08, 3.2, '#d9c39a', { mat: 6 });
    k.square(0, -.15, .42, 2.5, 2.4, .6, P, { batter: .12 });
    k.square(0, -.15, 1.02, 2.3, 2.2, 1.9, P);
    k.corbelsSq(0, -.15, 2.72, 2.45, 2.35, P);
    k.square(0, -.15, 2.94, 2.72, 2.62, .32, P, { row: .3 });
    for (let i = 0; i < 8; i++)
      k.box(-1.05 + i * .3, 3.22, -.15, .28, .07, 2.2, jit(PAL.wood), { mat: 7 });
    k.merlonsSq(0, -.15, 3.24, 2.72, 2.62, P, .56, .32);
    k.flag(-.6, 3.25, -.75, 1, .85);
    k.door(0, .42, 1.05, 0, .66, 1.05, { steps: 3 });
    for (const s of [-1, 1])
      k.win(s * .72, 1.85, .96, 0, { shut: '#4e7f96', box: true });
    k.win(0, 2.05, .96, 0);
    for (const z of [-.6, .35])
      k.win(1.16, 1.85, z, PI / 2, { shut: '#4e7f96', box: true });
    k.at(1.62, .0, -.5, PI / 2, () => { k.frameBox(0, .42, 0, 1.5, .85, .9, { n: 2 }); k.win(0, .68, .47, 0, { arch: false, box: true }); const S = (u, v) => [(u - .5) * 1.9, 1.12 + v * .75, .72 - v * 1.2]; k.tiles(S, 6, () => 8, PAL.thatch); k.poly([[-.93, 1.1, .7], [.93, 1.1, .7], [.93, 1.84, -.48], [-.93, 1.84, -.48]], '#7a5a2c'); });
    k.chimney(-.95, 3.2, -1.0, .75, P);
    k.barrel(-1.35, .44, 1.3);
    k.crate(1.3, .44, 1.3, .3, .3);
    yard(k);
  },
  k => {
    const P = PAL.sand; // 2 timber hall
    k.ball(2.3, .15, 2.45, .42, '#dcb553', { d: 2, rough: .22, sy: .85, mat: 7, var: .1 });
    k.barrel(1.6, 0, 2.5, 1.2);
    k.crate(-1.9, 0, 2.5, .5, .3);
    k.crate(-2.45, 0, 2.35, .42, -.2);
    k.square(0, 0, 0, 4.6, 3.7, .4, P, { row: .2 });
    k.box(0, .34, 0, 4.5, .08, 3.6, '#d9c39a', { mat: 6 });
    k.square(0, -.1, .42, 3.7, 2.5, 1.25, P);
    k.frameBox(0, 1.72, -.1, 4.0, 1.15, 2.8);
    for (let i = 0; i < 9; i++)
      for (const s of [-1, 1])
        k.box(-1.9 + i * .475, 1.58, -.1 + s * 1.33, .12, .16, .3, '#5b3721', { mat: 7 });
    k.gable(0, 2.87, -.1, 4.0, 2.8, 1.75, PAL.red, 0, { over: .32 });
    k.door(0, .42, 1.15, 0, .8, 1.12, { steps: 3 });
    for (const s of [-1, 1]) {
      k.win(s * 1.2, .85, 1.15, 0);
      k.win(s * 1.25, 2.0, 1.33, 0, { arch: false, w: .34, h: .42, shut: '#4f8a5b', box: true });
    }
    k.win(0, 2.0, 1.33, 0, { arch: false, w: .5, h: .45 });
    for (const z of [-.7, .5])
      k.win(2.0, 2.0, z, PI / 2, { arch: false, shut: '#4f8a5b', box: true });
    k.win(1.85, .85, -.1, PI / 2);
    k.win(2.03, 3.2, -.1, PI / 2, { w: .3, h: .45 });
    // dormers
    for (const s of [-1, 1])
      k.at(s * 1.1, 3.1, .78, PI / 2, () => { k.box(0, 0, 0, .8, .55, .62, '#f0dfba', { b: 0 }); k.gable(0, .52, 0, .8, .62, .42, PAL.red, 0, { over: .1, sag: 0 }); }), k.win(s * 1.1, 3.18, 1.18, 0, { arch: false, w: .26, h: .3 });
    // bell turret
    k.box(0, 4.2, -.1, .95, .5, .95, '#7d4e29', { mat: 7 });
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        k.box(a * .36, 4.65, -.1 + b * .36, .11, .75, .11, '#8c5a30', { mat: 7 });
    k.cyl(0, 4.82, -.1, .24, .1, .34, '#e3aa3a', { mat: 10 });
    k.ball(0, 4.82, -.1, .07, '#8a5a1e');
    k.pyramid(0, 5.4, -.1, 1.15, 1.15, .95, PAL.red, { flag: 1 });
    k.chimney(-1.35, 3.3, -.85, 1.5, P);
    // round stair tower
    k.ring(-2.15, .95, .0, 3.2, .68, .58, P);
    k.win(-2.15, 1.9, 1.57, 0, { w: .15 });
    k.win(-2.0, .9, 1.6, .2, { w: .15 });
    k.spire(-2.15, 3.2, .95, .88, 1.5, PAL.red, {});
    k.banner(-.62, 1.72, 1.16, 0, .36, .75);
    k.banner(.62, 1.72, 1.16, 0, .36, .75);
  },
  k => {
    const P = PAL.sand; // 3 castle
    k.barrel(-2.9, 0, 2.75, 1.2);
    k.barrel(-2.5, 0, 2.95, 1.1);
    k.crate(2.8, 0, 2.8, .5, .3);
    k.crate(2.3, 0, 2.95, .4, -.2);
    k.square(0, 0, 0, 5.6, 4.8, .5, P, { row: .25 });
    k.box(0, .44, 0, 5.5, .08, 4.7, '#d9c39a', { mat: 6 });
    k.square(-.2, -.5, .5, 4.2, 2.7, 1.7, P);
    k.frameBox(-.2, 2.2, -.5, 4.45, 1.2, 2.95);
    k.gable(-.2, 3.4, -.5, 4.45, 2.95, 1.9, PAL.red, 0, { over: .3 });
    k.square(1.05, .75, .5, 2.0, 2.1, 1.7, P);
    k.frameBox(1.05, 2.2, .8, 2.2, 1.05, 2.2);
    k.gable(1.05, 3.25, .7, 2.6, 2.2, 1.6, PAL.red, PI / 2, { over: .28 });
    k.door(1.05, .5, 1.8, 0, .85, 1.3, { steps: 3 });
    k.win(1.05, 2.45, 1.9, 0, { arch: false, w: .62, h: .55, box: true });
    k.win(1.05, 3.5, 2.02, 0, { w: .32, h: .5 });
    for (const s of [-1, 1])
      k.banner(1.05 + s * .72, 2.0, 1.8, 0, .32, .9);
    for (const z of [.2, 1.2])
      k.win(2.15, 2.5, z, PI / 2, { arch: false, w: .3, h: .45, shut: '#4e7f96', box: true });
    k.win(2.05, 1.1, .75, PI / 2);
    for (const z of [-1.3, -.6])
      k.win(2.03, 2.5, z, PI / 2, { arch: false, shut: '#4e7f96' });
    // clock tower
    k.square(-.75, .95, .5, 1.35, 1.35, 4.6, P);
    k.corbelsSq(-.75, .95, 4.85, 1.45, 1.45, P);
    k.frameBox(-.75, 5.1, .95, 1.6, .85, 1.6, { n: 2 });
    k.pyramid(-.75, 5.95, .95, 1.95, 1.95, 1.75, PAL.red, { gold: true, flag: 1 });
    const clock = ry => k.at(-.75, 4.25, .95, ry, () => k.at(0, 0, .69, 0, () => {
      k.cyl(0, 0, 0, .44, .44, .1, '#8a5a2c', { seg: 20, mat: 10 });
      k.cyl(0, .05, 0, .36, .36, .08, '#fbf1d2', { seg: 20 });
      for (let i = 0; i < 12; i++)
        k.box(cos(i / 12 * TAU) * .3, .12, sin(i / 12 * TAU) * .3, .03, .02, .03, '#3b2415', { b: 0 });
      k.beam([0, .15, 0], [.0, .15, -.26], .035, '#3b2415', 0);
      k.beam([0, .15, 0], [.17, .15, .05], .04, '#3b2415', 0);
    }, { rx: PI / 2 }));
    clock(0);
    clock(PI / 2);
    for (const q of [.95, 2.3]) {
      k.win(-.75, q + .4, 1.63, 0, { w: .24, h: .48 });
      k.win(-.07, q + 1.9, .95, PI / 2, { w: .2 });
    }
    k.win(-.75, 5.35, 1.77, 0, { arch: false, w: .3, h: .38 });
    k.win(.07, 5.35, .95, PI / 2, { arch: false, w: .3, h: .38 });
    roundTower(k, -2.45, -1.75, 0, 3.7, .68, P, { rh: 1.8, flag: 1 });
    roundTower(k, 2.5, -1.75, 0, 3.3, .66, P, { rh: 1.7 });
    roundTower(k, -2.45, 1.5, 0, 2.4, .6, P, { rh: 1.4 });
    k.chimney(1.2, 4.3, -1.1, 1.25, P);
  },
  k => {
    const P = PAL.worn, G = PAL.sand; // 4 keep castle
    k.square(0, 0, 0, 6, 5.4, .6, P, { row: .3, batter: .1 });
    k.box(0, .54, 0, 5.8, .08, 5.2, '#cdb48c', { mat: 6 });
    k.square(0, -.55, .6, 3.5, 3.1, 4.5, P);
    k.corbelsSq(0, -.55, 4.9, 3.62, 3.22, P);
    k.square(0, -.55, 5.12, 3.95, 3.55, .36, P);
    k.merlonsSq(0, -.55, 5.46, 3.95, 3.55, G, .6, .36);
    k.frameBox(0, 5.4, -.55, 2.5, .85, 2.1);
    k.pyramid(0, 6.25, -.55, 3.0, 2.6, 1.7, PAL.red, { gold: true, flag: 1 });
    for (const s of [-1, 1])
      k.win(s * .6, 5.6, .52, 0, { arch: false, w: .3, h: .4 });
    k.win(1.27, 5.6, -.55, PI / 2, { arch: false, w: .3, h: .4 });
    for (const [x, z, h] of [[-1.75, 1.0, 5.6], [1.75, 1.0, 5.6], [1.75, -2.1, 5.9], [-1.75, -2.1, 6.2]])
      roundTower(k, x, z, .5, h - .5, .52, P, { roof: PAL.red, rh: 1.35, wins: h < 5.8, flag: h > 5.8 ? 1 : 0 });
    for (const x of [-.75, .75])
      for (const y of [2.9, 4.0])
        k.win(x, y, 1.0, 0, { w: .26, h: .5, shut: y < 3 ? '#a3392c' : null, box: y < 3 });
    for (const z of [-1.35, -.55, .25])
      for (const y of [2.0, 3.6])
        k.win(1.75, y, z, PI / 2, { w: .24, h: .48, box: y < 3 });
    k.banner(0, 4.55, 1.0, 0, .62, 1.9);
    // gatehouse porch
    k.square(0, 1.75, .6, 2.0, 1.5, 1.75, P);
    k.corbelsSq(0, 1.75, 2.2, 2.1, 1.6, P);
    k.square(0, 1.75, 2.4, 2.3, 1.8, .24, P, { row: .24 });
    k.merlonsSq(0, 1.75, 2.62, 2.3, 1.8, G, .5, .28);
    k.door(0, .6, 2.5, 0, .9, 1.4, { steps: 4 });
    for (const s of [-1, 1])
      k.banner(s * .85, 2.05, 2.5, 0, .26, .95);
    // timber lodging
    k.square(2.35, .15, .6, 1.1, 2.2, 1.1, P);
    k.frameBox(2.4, 1.7, .15, 1.3, .95, 2.4, { n: 2 });
    k.gable(2.4, 2.65, .15, 2.4, 1.3, 1.0, PAL.red, PI / 2, { over: .2 });
    for (const z of [-.4, .7])
      k.win(3.05, 1.95, z, PI / 2, { arch: false, shut: '#4f8a5b', box: true });
    k.win(2.9, .95, .15, PI / 2);
    k.win(2.4, 1.95, 1.36, 0, { arch: false, box: true });
    roundTower(k, -2.6, 2.25, 0, 1.9, .62, P, { top: 'open', flag: 1 });
    roundTower(k, 2.6, 2.25, 0, 1.9, .62, P, { top: 'open' });
    k.chimney(2.35, 3.1, -1.0, 1.0, P);
  },
  k => {
    const P = PAL.grey, G = ['#d5d8dd', '#c5cad2', '#e2e4e8'], B = 1; // 5 citadel
    k.square(0, 0, 0, 6.6, 6.2, .55, P, { row: .28, batter: .14 });
    k.square(0, -.2, .5, 5.8, 5.2, .6, P, { row: .3 });
    k.box(0, 1.04, -.2, 5.6, .08, 5.0, '#bfc4cc', { mat: 6 });
    k.merlonsSq(0, -.2, 1.1, 5.8, 5.2, G, .62, .3);
    k.square(0, -.7, 1.1, 3.3, 3.0, 4.1, P);
    k.corbelsSq(0, -.7, 5.0, 3.42, 3.12, P);
    k.square(0, -.7, 5.22, 3.7, 3.4, .34, P);
    k.merlonsSq(0, -.7, 5.55, 3.7, 3.4, G, .56, .32);
    k.ring(0, -.7, 5.3, 2.0, 1.2, 1.1, P);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU + PI / 8;
      k.win(cos(a) * 1.14, 6.25, -.7 + sin(a) * 1.14, PI / 2 - a, { w: .24, h: .6, stone: '#d5d8dd' });
    }
    k.cyl(0, 7.28, -.7, 1.32, 1.32, .14, '#e6b340', { seg: 20, mat: 10 });
    k.spire(0, 7.4, -.7, 1.5, 3.4, PAL.slate, { gold: true, flag: B });
    for (const [x, z, h] of [[-1.7, .85, 5.2], [1.7, .85, 5.2], [1.7, -2.25, 6.0], [-1.7, -2.25, 6.6]])
      roundTower(k, x, z, 1.0, h - 1, .5, P, { roof: PAL.slate, rh: 1.9, gold: true, wins: h < 5.5 });
    for (const [x, z, h, f] of [[-2.75, 2.25, 3.1, B], [2.75, 2.25, 3.1, B], [2.75, -2.7, 3.7, 0], [-2.75, -2.7, 4.2, B]])
      roundTower(k, x, z, 0, h, .74, P, { roof: PAL.slate, rh: 2.1, gold: true, flag: f });
    // chapel nave facing the gate
    k.square(0, 1.35, 1.1, 2.2, 1.9, 1.9, P);
    k.gable(0, 3.0, 1.25, 2.1, 2.2, 1.7, PAL.slate, PI / 2, { over: .16, plaster: '#b4bac5', sag: 0 });
    k.at(0, 3.45, 2.33, 0, () => {
      k.at(0, 0, 0, 0, () => { k.cyl(0, 0, 0, .42, .42, .1, '#e6b340', { seg: 20, mat: 10 }); }, { rx: PI / 2 });
      const p = [];
      for (let i = 0; i < 16; i++)
        p.push([cos(i / 16 * TAU) * .34, sin(i / 16 * TAU) * .34, .12]);
      k.poly(p, '#ffcf73', 2, [0, 0, 1]);
      for (let i = 0; i < 4; i++)
        k.beam([cos(i * PI / 4) * .34, sin(i * PI / 4) * .34, .13], [-cos(i * PI / 4) * .34, -sin(i * PI / 4) * .34, .13], .03, '#4a4e5a', 0);
    });
    k.door(0, 1.1, 2.3, 0, .95, 1.5, { steps: 7, stone: '#d5d8dd' });
    for (const s of [-1, 1]) {
      k.banner(s * .86, 2.85, 2.3, 0, .32, 1.2);
      k.box(s * 1.05, 1.1, 2.35, .3, 2.0, .4, jit(P), { mat: 6, top: .8 });
      k.finial(s * 1.05, 3.08, 2.35, true);
    }
    for (const s of [-1, 1])
      k.win(s * .95, 4.1, .82, 0, { w: .28, h: .62, stone: '#d5d8dd' });
    for (const z of [-1.5, -.7, .1])
      for (const y of [2.2, 3.7])
        k.win(1.65, y, z, PI / 2, { w: .26, h: .62, stone: '#d5d8dd' });
    for (const z of [-1.1, -.3])
      k.banner(1.67, 4.75, z, PI / 2, .34, 1.35);
    // lodging with a warm roof
    k.square(2.35, -.6, 1.1, .95, 2.0, 1.0, P);
    k.frameBox(2.4, 2.1, -.6, 1.1, .75, 2.2, { n: 2 });
    k.gable(2.4, 2.85, -.6, 2.2, 1.1, .9, PAL.slate, PI / 2, { over: .16 });
    for (const z of [-1.1, -.1])
      k.win(2.95, 2.28, z, PI / 2, { arch: false, h: .36, box: true });
    k.chimney(2.3, 3.25, -1.35, .8, P);
  }
];
const HALL_SCALE = [.5, .48, .425, .425, .375];

/** The Town Hall at `stage` (1 to 5). */
export function cosyHall(stage) {
  srand(stage * 31);
  const k = new Kit({ grain: 1.4 }), s = HALL_SCALE[stage - 1];
  k.box(0, -.02, 0, 2.88, .06, 2.88, stage >= 5 ? '#b9b2a2' : '#cdb082', { b: .03 });
  k.at(0, .03, stage === 3 ? -.08 : stage === 2 ? -.06 : -.1, 0, () => HALLS[stage - 1](k), { s });
  return k;
}

/**
 * Where each stage's chimney smokes and its pennants fly (tops of the poles), in the model's coordinates; `w` is the
 * cloth's length. Written out, so the game needn't build the halls to know; test/cosyModels.test.js keeps them true.
 */
const at = ([x, y, z]) => ({ x, y, z }), fly = p => ({ ...at(p), w: .36 }), effects = (chimney, ...poles) => ({ chimney: at(chimney), pennants: poles.map(fly) });
export const HALL_EFFECTS = {
  1: effects([-.47, 2.13, -.6], [-.3, 2.49, -.47]),
  2: effects([-.65, 2.45, -.47], [0, 3.59, -.11]),
  3: effects([.51, 2.49, -.55], [-.32, 3.8, .32], [-1.04, 3.14, -.82]),
  4: effects([1, 1.87, -.52], [0, 3.91, -.33], [.74, 3.89, -.99], [-.74, 4.01, -.99], [-1.1, 1.48, .86]),
  5: effects([.86, 1.64, -.61], [0, 4.56, -.36], [-1.03, 2.71, .74], [1.03, 2.71, .74], [-1.03, 3.12, -1.11])
};

/** A fringe of grass round a footprint `w` tiles across. */
export function tufts(k, w, n = 9) {
  for (let i = 0; i < n; i++) {
    const a = RR(-.5, .5) * w, o = w / 2 + RR(.02, .1), [x, z] = pick([[a, o], [o, a], [a, -o], [-o, a]]);
    for (let j = 0; j < 3; j++) {
      const b = R() * TAU, h = RR(.1, .19);
      k.poly([[x - .025, 0, z], [x + .025, 0, z], [x + cos(b) * .06, h, z + sin(b) * .06]], jit(PAL.green, .1), 1, [0, 1, 0], 0, [0, 1, 0]);
    }
  }
}

// ---- archer towers. `floor` is where the lookouts stand (their sprite is drawn over the tower)

export function cosyArcherTower(stage) {
  srand(stage * 17 + 5);
  const k = new Kit({ grain: .75 });
  let floor;
  if (stage === 1) {
    const s = .655;
    floor = 2.62 * s;
    k.at(0, 0, 0, 0, () => watchTower(k), { s });
  }
  else if (stage === 2) {
    const P = PAL.sand;
    floor = 1.62;
    k.square(0, 0, 0, 1.24, 1.24, .18, P, { row: .18, len: .3 });
    k.square(0, 0, .18, 1.02, 1.02, 1.34, P, { row: .17, len: .3, batter: .08 });
    for (let t = -.42; t < .45; t += .21)
      for (const q of [-1, 1]) {
        k.box(t, 1.42, q * .56, .08, .09, .16, '#5b3721', { mat: 7 });
        k.box(q * .56, 1.42, t, .16, .09, .08, '#5b3721', { mat: 7 });
      }
    k.box(0, 1.51, 0, 1.28, .09, 1.28, '#a06b3c', { mat: 7 });
    for (let s = 0; s < 4; s++)
      k.at(0, 1.6, 0, s * PI / 2, () => {
        for (let i = 0; i < 8; i++)
          k.box(-.55 + i * .157, 0, .6, .14, .32 * RR(.92, 1.08), .055, jit(PAL.wood), { mat: 7 });
        k.box(0, .24, .63, 1.28, .06, .05, '#6a4026', { mat: 7 });
      });
    k.at(0, 0, 0, 0, () => { k.door(-.1, .18, .52, 0, .32, .55, { lamps: false }); });
    k.win(.3, .95, .51, 0, { w: .13, h: .24 });
    k.win(.51, .95, .12, PI / 2, { w: .13, h: .24 });
    for (const [x, z, r] of [[-.28, .65, 0], [.3, .65, 0], [.65, -.25, PI / 2]])
      k.at(x, 1.76, z, r, () => k.at(0, 0, 0, 0, () => { k.cyl(0, 0, 0, .115, .115, .03, '#7d4e29', { seg: 14, mat: 7 }); k.cyl(0, .01, 0, .09, .09, .03, [1, 1, 1], { seg: 14, mat: 12 }); k.ball(0, .045, 0, .03, '#f0bf4a', { d: 1, mat: 10 }); }, { rx: PI / 2 }));
    k.banner(.53, 1.36, -.2, PI / 2, .22, .46);
  }
  else {
    const P = [0, 0, 0, PAL.sand, PAL.worn, PAL.grey][stage], T = stage === 5 ? PALE : PAL.sand, h = [0, 0, 0, 1.7, 1.8, 2.0][stage], r = stage === 5 ? .5 : .47;
    floor = h + .13;
    if (stage === 5)
      k.ring(0, 0, 0, .26, .78, .76, P, { row: .17, len: .3 });
    k.ring(0, 0, 0, .42, r * 1.42, r * 1.26, P, { row: .2, len: .3 });
    k.ring(0, 0, .42, h - .42, r * 1.14, r * .94, P, { row: .18, len: .28 });
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU;
      k.box(cos(a) * r * 1.02, h - .17, sin(a) * r * 1.02, .1, .19, .18, jit(P, .1), { ry: PI / 2 - a, mat: 6 });
    }
    k.cyl(0, h, 0, r * 1.22, r * 1.22, .12, shade(P[0], 1.1), { seg: 20, mat: 6 });
    k.cyl(0, h + .1, 0, r * 1.02, r * 1.02, .04, '#b27c48', { seg: 18, mat: 7 });
    k.merlonsRing(0, 0, h + .12, r * 1.1, T, 9, .19);
    k.door(0, .05, r * 1.3, 0, .34, .62, { lamps: false, stone: T[0] });
    for (const [a, y] of [[1.5, h * .68], [.12, h * .42], [.12, h * .72]])
      k.win(cos(a) * r * 1.03, y, sin(a) * r * 1.03, PI / 2 - a, { w: .12, h: .26, stone: T[0] });
    k.banner(cos(.8) * r * 1.06, h - .16, sin(.8) * r * 1.06, PI / 2 - .8, .24, .55);
    if (stage >= 4) {
      const top = floor + 1.24;
      for (let i = 0; i < 4; i++) {
        const a = i * PI / 2 + PI / 4;
        k.box(cos(a) * r * .98, floor, sin(a) * r * .98, .08, top - floor, .08, '#7d4e29', { mat: 7 });
      }
      k.spire(0, top, 0, r * 1.34, stage === 5 ? 1.25 : .85, stage === 5 ? PAL.slate : PAL.red, { gold: stage === 5 });
      if (stage === 5)
        k.cyl(0, h + .02, 0, r * 1.25, r * 1.25, .05, '#e6b340', { seg: 20, mat: 10 });
    }
  }
  tufts(k, 1.45);
  k.floor = floor;
  return k;
}

function watchTower(k) {
  const t = .62, b = .86, H = 2.5;
  for (const a of [-1, 1])
    for (const c of [-1, 1]) {
      k.beam([a * b, 0, c * b], [a * t, H, c * t], .19, '#8c5a30');
      k.box(a * b, -.02, c * b, .42, .2, .42, jit(PAL.sand), { mat: 6 });
    }
  for (let l = 0; l < 2; l++) {
    const y0 = .15 + l * 1.15, y1 = y0 + 1.1, f = y => mix(b, t, y / H);
    for (let s = 0; s < 4; s++)
      k.at(0, 0, 0, s * PI / 2, () => { k.beam([-f(y0), y0, f(y0)], [f(y1), y1, f(y1)], .1, '#7d4e29'); k.beam([f(y0), y0, f(y0)], [-f(y1), y1, f(y1)], .1, '#7d4e29'); k.beam([-f(y1), y1, f(y1)], [f(y1), y1, f(y1)], .12, '#8c5a30'); });
  }
  k.box(0, H, 0, 1.75, .12, 1.75, '#a06b3c', { mat: 7 });
  for (let s = 0; s < 4; s++)
    k.at(0, H + .12, 0, s * PI / 2, () => {
      for (let i = 0; i < 8; i++)
        k.box(-.75 + i * .215, 0, .82, .19, .52 * RR(.94, 1.06), .07, jit(PAL.wood), { mat: 7 });
      k.box(0, .42, .86, 1.75, .09, .07, '#6a4026', { mat: 7 });
    });
  for (const a of [-1, 1])
    for (const c of [-1, 1])
      k.box(a * .78, H, c * .78, .13, 2.08, .13, '#7d4e29', { mat: 7 });
  k.grain = 1.05;
  k.pyramid(0, H + 2.08, 0, 1.96, 1.96, 1.05, PAL.red, { flag: 1 });
  for (const s of [-1, 1])
    k.beam([s * .17, 0, 1.35], [s * .17, H + .1, .88], .07, '#c08a50');
  for (let i = 1; i < 9; i++) {
    const q = i / 9;
    k.beam([-.17, H * q, 1.35 - .47 * q], [.17, H * q, 1.35 - .47 * q], .055, '#c08a50');
  }
}

// ---- the magic spire. `crystalY` is where its floating crystal hangs (a sprite of its own)

function shard(k, x, y, z, s, rx, rz) { k.at(x, y, z, R() * 3, () => { k.cyl(0, 0, 0, .1, .075, .24, '#b56cf0', { seg: 6, mat: 5, cap: false }); k.cyl(0, .24, 0, .075, 0, .17, '#d9a6ff', { seg: 6, mat: 5 }); }, { s, rx, rz }); }

/** `ring`: how far out stage 2's standing stones are, on each axis. */
export function cosySpire(stage, { ring = .88 } = {}) {
  srand(stage * 13 + 3);
  const k = new Kit({ grain: .62 }), G = stage >= 5, P = G ? PAL.grey : ['#8f86a6', '#7d7496', '#a299b8', '#6f6687'], gold = '#e6b340', st = stage >= 3 ? .24 : .22;
  for (let i = 0; i < 3; i++) {
    const w = 1.64 - i * .36;
    k.square(0, 0, i * st, w, w, st + .01, P, { row: st / .62, len: .5 });
    k.box(0, (i + 1) * st - .03, 0, w - .04, .04, w - .04, shade(P[2], 1.08), { mat: 6, b: .015 });
    if (i < 2)
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          shard(k, a * (w / 2 - .1), (i + 1) * st - .02, b * (w / 2 - .1), i ? .75 : .95, b * .25, -a * .25);
    for (const ry of [0, PI / 2])
      k.at(0, i * st, 0, ry, () => {
        for (const u of [-.27, 0, .27])
          k.box(u * w, st * .3, w / 2 + .012, .08, st * .42, .03, '#c98bff', { mat: 5, b: .01 });
      });
  }
  const y = 3 * st;
  if (stage <= 2) {
    k.box(0, y, 0, .56, .16, .56, P[0], { mat: 6, b: .05 });
    k.box(0, y + .15, 0, .36, .14, .36, P[2], { mat: 6, b: .05 });
    k.cyl(0, y + .28, 0, .16, .1, .07, gold, { seg: 10, mat: 10 });
    k.crystalY = 1.36;
  }
  else {
    const H = [0, 0, 0, .85, 1.1, 1.4][stage], w = .33, t = .2;
    k.box(0, y, 0, .4, H, .4, shade(P[3], .8), { mat: 6, top: .6 });
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        k.beam([a * w, y, b * w], [a * t, y + H, b * t], .13, P[0], 6);
        k.box(a * w, y, b * w, .2, .14, .2, jit(P), { mat: 6 });
      }
    for (let s = 0; s < 4; s++)
      k.at(0, y, 0, s * PI / 2, () => { k.poly([[-.12, .12, w - .02], [.12, .12, w - .02], [0, H * .62, mix(w, t, .62)]], '#c98bff', 5, [0, 0, 1]); k.box(0, H * .66, mix(w, t, .66), .34, .07, .07, jit(P), { mat: 6 }); });
    k.box(0, y + H - .02, 0, .62, .13, .62, P[2], { mat: 6, b: .04 });
    k.cyl(0, y + H + .1, 0, .24, .15, .1, gold, { seg: 12, mat: 10 });
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        k.cyl(a * .25, y + H + .1, b * .25, .06, 0, .24, stage >= 4 ? gold : P[0], { seg: 5, mat: stage >= 4 ? 10 : 6 });
      }
    k.crystalY = y + H + .5;
    if (stage >= 4) {
      for (let i = 0; i < 4; i++) {
        const a = i * PI / 2;
        k.beam([cos(a) * .27, y + H + .05, sin(a) * .27], [cos(a) * .36, k.crystalY, sin(a) * .36], .05, gold, 10);
      }
      for (let i = 0; i < 20; i++) {
        const a = i / 20 * TAU, b = (i + 1) / 20 * TAU;
        k.beam([cos(a) * .36, k.crystalY, sin(a) * .36], [cos(b) * .36, k.crystalY, sin(b) * .36], .055, gold, 10);
      }
      for (const ry of [0, PI / 2])
        k.at(0, 0, 0, ry, () => k.banner(0, y + H - .04, .27, 0, .2, .46));
    }
  }
  if (stage === 2)
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        k.at(a * ring, 0, b * ring, atan2(a, b), () => {
          k.box(0, 0, 0, .19, .66 * RR(.92, 1.08), .14, P[2], { mat: 6, b: .045, top: .8 });
          for (const y of [.18, .36])
            k.box(0, y, .07, .06, .1, .03, '#c98bff', { mat: 5, b: .008 });
        });
  tufts(k, 1.6);
  return k;
}

export function cosyCrystal() {
  srand(9);
  const k = new Kit({ ground: false });
  for (const s of [1, -1])
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU, b = (i + 1) / 6 * TAU;
      k.poly([[cos(a) * .17, 0, sin(a) * .17], [cos(b) * .17, 0, sin(b) * .17], [0, s > 0 ? .36 : -.25, 0]], shade(i % 2 ? '#cb95ff' : '#a864ee', s > 0 ? 1.1 : .8), 5, [cos(a), s * .5, sin(a)]);
    }
  return k;
}

// ---- stone walls (stages 3 to 5). A run goes from `a` to `b` tiles out along (dx, dz)
const WALL = { 3: { h: .76, t: .36, P: PAL.sand, T: PAL.sand }, 4: { h: 1.02, t: .36, P: PAL.worn, T: PAL.sand }, 5: { h: 1.3, t: .42, P: PAL.grey, T: PALE } };

function wallRun(k, dx, dz, a, b, stage, merlonFrom = a) {
  const { h, t, P, T } = WALL[stage], L = b - a;
  // local +x runs out along the wall; `f` is the side the camera sees
  k.at(dx * a, 0, dz * a, -atan2(dz, dx), () => {
    const f = dx < 0 || dz > 0 ? -1 : 1, row = stage === 3 ? .19 : .2, lay = (z, w, o) => k.stones(0, z, L, z, 0, h, w, P, { row: row / k.grain, len: .32 / k.grain, ...o });
    lay(0, t, { batter: stage === 5 ? .12 : .07 });
    if (stage === 3) {
      for (const s of [-1, 1])
        k.box(L / 2, h - .01, s * .13, L, .06, .07, '#6a4026', { mat: 7 });
      const n = max(1, round(L / .125));
      for (let i = 0; i < n; i++)
        k.box((i + .5) * L / n, h + .05, RR(-.01, .01), L / n - .012, .045, .46, jit(PAL.wood, .1), { mat: 7, b: .012 });
      return;
    }
    k.box(L / 2, h - .03, 0, L, .08, t + .1, shade(T[0], 1.02), { mat: 6, b: .02 });
    if (stage === 5)
      for (let d = a + .0625; d < b; d += .125)
        for (const s of [-1, 1])
          k.box(d - a, h - .13, s * (t / 2 + .03), .065, .11, .09, jit(P), { mat: 6 });
    if (L > .3) {
      const u = L * .5;
      k.box(u, h * .42, f * (t / 2 + .012), .05, .25, .05, '#33251c', { b: .008 });
      k.box(u, h * .42 + .25, f * (t / 2 + .015), .13, .05, .07, T[0], { mat: 6 });
      k.box(u, h * .42 - .05, f * (t / 2 + .015), .13, .05, .07, T[0], { mat: 6 });
    }
    const w = stage === 4 ? .15 : .16, mh = stage === 4 ? .2 : .27;
    for (let d = Math.ceil((merlonFrom - .125) / .25 - 1e-6) * .25 + .125; d < b - 1e-6; d += .25) {
      k.box(d - a, h + .04, 0, w, mh, t + .03, jit(P, .06), { mat: 6, b: .03 });
      k.box(d - a, h + .03 + mh, 0, w + .035, .05, t + .07, shade(T[0], 1.1), { mat: 6, b: .018 });
    }
  });
}

function pier(k, stage, tower) {
  const { h, P, T } = WALL[stage];
  if (stage === 3) {
    k.square(0, 0, 0, .5, .5, .92, P, { row: .19 / k.grain, len: .26 / k.grain });
    k.box(0, .9, 0, .58, .08, .58, shade(T[0], 1.12), { mat: 6 });
    k.box(0, .97, 0, .34, .1, .34, T[2], { mat: 6, top: .5 });
    return;
  }
  if (stage === 5 && tower) {
    k.ring(0, 0, 0, 1.6, .4, .34, P, { row: .2 / k.grain, len: .24 / k.grain });
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * TAU;
      k.box(cos(a) * .35, 1.47, sin(a) * .35, .08, .14, .12, jit(P), { ry: PI / 2 - a, mat: 6 });
    }
    k.cyl(0, 1.6, 0, .42, .42, .09, T[0], { seg: 18, mat: 6 });
    for (const a of [PI / 2, 0])
      k.win(cos(a) * .36, 1.1, sin(a) * .36, PI / 2 - a, { w: .1, h: .22, stone: T[0] });
    const g = k.grain;
    k.grain = .8;
    k.spire(0, 1.72, 0, .52, .82, PAL.slate, { gold: true });
    k.grain = g;
    return;
  }
  const w = stage === 4 ? .46 : .54;
  k.square(0, 0, 0, w, w, h + .08, P, { row: .2 / k.grain, len: .24 / k.grain });
  k.box(0, h + .07, 0, w + .06, .06, w + .06, T[0], { mat: 6 });
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      k.box(a * (w / 2 - .07), h + .12, b * (w / 2 - .07), .16, .2, .16, jit(P), { mat: 6 });
      k.box(a * (w / 2 - .07), h + .31, b * (w / 2 - .07), .2, .05, .2, shade(T[0], 1.1), { mat: 6 });
    }
}
const DIRS = [['e', 1, 0], ['w', -1, 0], ['s', 0, 1], ['n', 0, -1]];

/** A wall tile joined to its neighbours: `connections` = { n, e, s, w }. */
export function cosyWall({ connections = {}, variant = 0, stage }) {
  const dirs = DIRS.filter(([d]) => connections[d]);
  srand(dirs.reduce((s, [d]) => s + { n: 1, e: 2, s: 4, w: 8 }[d], 0) * 11 + variant * 137 + stage * 1009);
  const k = new Kit({ grain: .6 });
  const straight = dirs.length === 2 && dirs[0][1] === -dirs[1][1] && dirs[0][2] === -dirs[1][2];
  if (straight)
    wallRun(k, abs(dirs[0][1]), abs(dirs[0][2]), -.5, .5, stage);
  else {
    for (const [, dx, dz] of dirs)
      wallRun(k, dx, dz, .1, .5, stage, .26);
    if (!dirs.length)
      wallRun(k, 1, 0, -.36, .36, stage);
    pier(k, stage, true);
  }
  for (let i = 0; i < 3; i++) {
    const x = RR(-.35, .35), z = RR(-.35, .35);
    if (dirs.some(([, dx]) => dx ? abs(z) < .24 : abs(x) < .24))
      continue;
    k.poly([[x - .03, 0, z], [x + .03, 0, z], [x + .03, .16, z]], pick(PAL.green), 1, [0, 1, 0], 0, [0, 1, 0]);
  }
  return k;
}

/** Where a wall meets a building; `dir` points from the building out to the wall. */
export function cosyJoint({ dir = 'e', stage }) { srand('nesw'.indexOf(dir) * 13 + 411 + stage); const k = new Kit({ grain: .6 }), [, dx, dz] = DIRS.find(([d]) => d === dir); wallRun(k, dx, dz, .1, .5, stage, .26); pier(k, stage, false); return k; }

/** The stretch of wall from a tower's side, `from` to `to` tiles out along `dir`. */
export function cosyWallArm(dir, from, to, stage) { srand('nesw'.indexOf(dir) * 31 + round(from * 100) + round(to * 7) + stage * 53); const k = new Kit({ grain: .6 }), [, dx, dz] = DIRS.find(([d]) => d === dir); wallRun(k, dx, dz, from - .04, to, stage); return k; }

// ---- woods and rocks

function oak(k, s, c) {
  const H = .75 * s;
  k.cyl(0, -.1, 0, .2 * s, .11 * s, H + .3, '#7a5030', { seg: 7, mat: 7, cap: false });
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + R();
    k.beam([0, H * .75, 0], [cos(a) * .4 * s, H + .35 * s, sin(a) * .4 * s], .09 * s, '#7a5030');
  }
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * TAU + .5;
    k.beam([0, .14, 0], [cos(a) * .27 * s, -.06, sin(a) * .27 * s], .1 * s, '#6d4629');
  }
  const n = 6;
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + R(), r = .44 * s;
    k.ball(cos(a) * r, H + (.42 + RR(-.08, .12)) * s, sin(a) * r, .42 * s * RR(.88, 1.12), shade(c, .9), { d: 2, rough: .34, mat: 1, w: .12, var: .1, grad: .24, flat: .4, sy: .86 });
  }
  k.ball(0, H + .88 * s, 0, .55 * s, shade(c, 1.08), { d: 2, rough: .32, mat: 1, w: .18, var: .1, grad: .2, flat: .4, sy: .85 });
}

function pine(k, s, c) {
  k.cyl(0, -.1, 0, .13 * s, .09 * s, .6 * s, '#6d4629', { seg: 6, mat: 7, cap: false });
  const T = 5;
  for (let j = 0; j < T; j++) {
    const y = (.34 + j * .36) * s, r = (.72 - j * .125) * s, h = .62 * s, n = 11, tw = R() * 2, cc = shade(c, .82 + j * .09);
    for (let i = 0; i < n; i++) {
      const a = (i + tw) / n * TAU, b = a + TAU / n, m = (a + b) / 2, rr = r * RR(.92, 1.1), e = [cos(m) * rr, y - .1 * s, sin(m) * rr], A = [cos(a) * r * .74, y + .05 * s, sin(a) * r * .74], B = [cos(b) * r * .74, y + .05 * s, sin(b) * r * .74], t = [0, y + h, 0], q = jit(cc, .09), w = [.1, .1, .02 * j];
      k.poly([A, e, t], q, 1, [cos(a), .6, sin(a)], w);
      k.poly([e, B, t], shade(q, .93), 1, [cos(b), .6, sin(b)], w);
      k.poly([A, e, B], shade(q, .45), 1, [0, -1, 0], .08);
    }
  }
}
const LEAVES = { oak: ['#7da53e', '#8fac45', '#6c9a40'], beech: ['#5f9440', '#6b9d46', '#548a3e'], birch: ['#a4b44a', '#b1ba52', '#97ac48'], pine: ['#4b8048', '#578844', '#417752'], spruce: ['#3c6f4a', '#447647', '#35684c'] };
const TREES = {
  oak: (k, v) => oak(k, .84, LEAVES.oak[v]),
  beech: (k, v) => { k.at(0, 0, 0, 0, () => oak(k, .92, LEAVES.beech[v]), { s: 1 }); },
  birch: (k, v) => {
    k.cyl(0, -.05, 0, .085, .05, 1.5, '#f4eddc', { seg: 8, cap: false });
    for (let i = 0; i < 6; i++) {
      const a = RR(0, 1.6);
      k.box(cos(a) * .066, .15 + i * .2, sin(a) * .066, .07, .03, .03, '#3a332c', { ry: PI / 2 - a, b: .005 });
    }
    const c = LEAVES.birch[v], o = { rough: .32, mat: 1, var: .1, grad: .22, flat: .4 };
    for (let i = 0; i < 4; i++) {
      const a = i * PI / 2 + R();
      k.ball(cos(a) * .24, 1.3 + RR(-.1, .1), sin(a) * .24, .32, shade(c, .92), { d: 2, ...o });
    }
    k.ball(0, 1.68, 0, .4, shade(c, 1.06), { d: 2, sy: 1.05, ...o });
    k.ball(.04, 2.05, 0, .26, shade(c, 1.12), { d: 2, ...o });
  },
  pine: (k, v) => pine(k, .88, LEAVES.pine[v]),
  spruce: (k, v) => { pine(k, .8, LEAVES.spruce[v]); k.at(0, 1.15, 0, 1, () => pine(k, .55, LEAVES.spruce[v])); },
  bush: (k, v) => {
    const c = LEAVES.oak[v];
    for (let i = 0; i < 4; i++) {
      const a = i * 1.6 + R();
      k.ball(cos(a) * .16, .17, sin(a) * .16, RR(.17, .23), shade(c, i ? .95 : 1.08), { d: 2, rough: .32, mat: 1, grad: .24, var: .1, flat: .4 });
    }
    if (v === 1)
      for (let i = 0; i < 8; i++)
        k.ball(RR(-.3, .3), RR(.24, .4), RR(.05, .32), .035, '#d8443a', { d: 1, flat: 0 });
  },
  rock: (k) => { boulders(k, 3, .34); tufts(k, .6, 3); },
  outcrop: (k, v) => {
    const a = v * 2.1;
    for (const [x, z, r, y] of [[-.2, -.18, .44, .2], [.24, .1, .42, .16], [-.14, .28, .34, .12], [.24, -.28, .34, .14], [-.04, -.04, .4, .6]])
      stone(k, x * cos(a) - z * sin(a), y, x * sin(a) + z * cos(a), r * RR(.92, 1.1));
    if (v === 2)
      stone(k, .02, .98, -.04, .25);
    tufts(k, .9, 4);
  }
};
const STONE = ['#c9c0ae', '#bcb2a0', '#d6cdb9'];

function stone(k, x, y, z, r) { k.ball(x, y, z, r, pick(STONE), { d: 1, rough: .4, flat: 1, sy: .86, mat: 6, var: .05, grad: .12 }); }

function boulders(k, n, s) {
  for (let i = 0; i < n; i++) {
    const a = R() * TAU, r = i ? .32 : 0;
    stone(k, cos(a) * r, .1 * (i ? .7 : 1.6), sin(a) * r, s * (i ? .55 : 1) * RR(.9, 1.15));
  }
}
Object.assign(TREES, {
  snag: (k, v) => {
    const c = '#a89a88', lean = RR(-.12, .12);
    k.beam([0, 0, 0], [lean, .85, 0], .2, c);
    k.beam([lean, .8, 0], [lean * 1.6, 1.4, .02], .14, c);
    k.cyl(lean * 1.6, 1.38, .02, .075, .004, .24, shade(c, 1.1), { seg: 5, mat: 7 });
    for (let i = 0; i < 3 + v; i++) {
      const a = i * 2.3 + R(), y = .6 + i * .16, l = RR(.32, .5), m = [lean * 1.2 + cos(a) * l * .6, y + l * .5, sin(a) * l * .6];
      k.beam([lean * 1.1, y, 0], m, .08, c);
      k.beam(m, [m[0] + cos(a + .5) * .16, m[1] + .2, m[2] + sin(a + .5) * .16], .05, shade(c, 1.08));
    }
    for (let i = 0; i < 4; i++)
      k.beam([0, .12, 0], [cos(i * 1.6 + .5) * .27, 0, sin(i * 1.6 + .5) * .27], .1, shade(c, .92));
    k.at(.2, 0, .16, 0, () => TREES.bush(k, 0), { s: .5 });
  },
  stump: (k, v) => {
    k.cyl(0, 0, 0, .26, .2, .27, '#7a5030', { seg: 11, mat: 7 });
    for (const [r, c] of [[.185, '#e2b57c'], [.12, '#c99a62'], [.06, '#e2b57c']])
      k.cyl(0, .265 + (.19 - r) * .05, 0, r, r, .012, c, { seg: 11, mat: 7 });
    for (let i = 0; i < 4; i++)
      k.beam([0, .12, 0], [cos(i * 1.6 + .4) * .34, 0, sin(i * 1.6 + .4) * .34], .11, '#6d4629');
    for (let i = 0; i < 2 + v; i++) {
      const x = -.2 + i * .15, z = .27 + (i % 2) * .05;
      k.cyl(x, 0, z, .025, .02, .08, '#f6eedb', { seg: 6 });
      k.dome(x, .07, z, .06, '#d8443a', { sy: .8 });
      k.ball(x + .02, .115, z + .025, .013, '#fff3d8', { d: 0 });
    }
    tufts(k, .5, 3);
  }
});
export const COSY_SCENERY = Object.keys(TREES);

export function cosyScenery(kind, variant) { srand(kind.length * 31 + variant * 7 + 3); const k = new Kit(); TREES[kind](k, variant); return k; }
