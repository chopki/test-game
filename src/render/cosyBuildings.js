import { Kit, PI, RR, R, TAU, cos, floor, jit, max, mix, pick, round, shade, sin, srand } from './cosyKit.js';
import { PAL, PALE, roundTower, tufts } from './cosyModels.js';
import { guard } from './cosyUnits.js';
// The storybook models of the 2 x 2 buildings: cannon tower and catapult platforms, the gatehouse, barracks, flag fort
// and Realm's guilds, smithy and outlaw camp. Like the halls, most are worked large and shrunk to tiles by SCALE.
const SCALE = .5, W = [1, 1, 1], LOG = ['#c08850', '#b27c48', '#a06b3c', '#cb9660'], MOSS = ['#7f9a48', '#718c40', '#8ea852'], DUSK = ['#77699a', '#695c8a', '#8578aa'], STEEL = '#cdd3dc', DARK = '#8d95a3';

/** A plot worked at SCALE on a packed-earth yard 1.94 tiles across. */
function plot(seed, fn, { yard = '#cdb082', grain = 1.25 } = {}) {
  srand(seed);
  const k = new Kit({ grain });
  k.box(0, -.02, 0, 1.94, .055, 1.94, yard, { b: .025 });
  k.at(0, .03, 0, 0, () => fn(k), { s: SCALE });
  tufts(k, 1.8, 6);
  return k;
}

// ---- yard pieces (in worked units, twice tile size)

/** A round shield in the side's colour, flat against a wall facing `ry`. */
const shield = (k, x, y, z, ry = 0, r = .22) => k.at(x, y, z, ry, () => k.at(0, 0, 0, 0, () => {
  k.cyl(0, 0, 0, r, r, .05, DARK, { seg: 16, mat: 10 });
  k.cyl(0, .03, 0, r * .84, r * .82, .04, W, { seg: 16, mat: 12 });
  k.dome(0, .06, 0, r * .3, '#f0bf4a', { sy: .6, mat: 10 });
}, { rx: PI / 2 }));

/** A sign hung from a bracket over a door: a painted board with the guild's badge. */
function sign(k, x, y, z, ry, badge) {
  k.at(x, y, z, ry, () => {
    k.beam([0, .42, 0], [0, .42, .62], .07, '#4b4a50', 10);
    for (const q of [.2, .54])
      k.beam([0, .42, q], [0, .3, q], .03, '#4b4a50', 10);
    k.at(0, 0, .37, PI / 2, () => {
      k.box(0, -.26, 0, .58, .58, .08, '#7d4e29', { mat: 7, b: .04 });
      for (const s of [0, PI])
        k.at(0, 0, 0, s, () => { k.box(0, -.21, .035, .46, .48, .03, badge === 'shield' ? W : '#f0dfba', { mat: badge === 'shield' ? 12 : 0, b: .02 }); k.at(0, .03, .075, 0, () => BADGES[badge](k)); });
    });
  });
}
const BADGES = {
  shield: k => { for (const s of [-1, 1])
    k.beam([-s * .15, -.17, 0], [s * .15, .17, 0], .05, STEEL, 10); k.ball(0, 0, .02, .06, '#f0bf4a', { d: 1, mat: 10 }); },
  bow: k => { const at = t => [-.1 + .18 * cos(t), .19 * sin(t), 0]; for (let i = 0; i < 6; i++)
    k.beam(at((i / 6 - .5) * PI), at(((i + 1) / 6 - .5) * PI), .045, '#7d4e29', 7); k.beam([-.17, 0, .01], [.17, 0, .01], .035, '#5f8a3e', 0); },
  dagger: k => { k.beam([0, -.17, 0], [0, .06, 0], .06, STEEL, 10); k.beam([-.11, .07, .01], [.11, .07, .01], .045, '#f0bf4a', 10); k.beam([0, .08, 0], [0, .18, 0], .045, '#4a2f1c', 0); }
};

/** A straw archery butt with painted rings and a few arrows. */
const butt = (k, x, z, ry = 0) => k.at(x, 0, z, ry, () => {
  for (const s of [-1, 1])
    k.beam([s * .3, 0, -.05], [s * .16, .95, -.16], .09, '#7d4e29');
  k.beam([0, 0, -.6], [0, .85, -.16], .08, '#7d4e29');
  k.at(0, .62, -.06, 0, () => { for (const [r, c, m] of [[.42, '#dcb553', 7], [.31, '#f6eedb', 0], [.21, W, 12], [.1, '#f0bf4a', 0]])
    k.cyl(0, 0, 0, r, r * .98, .12 + (.42 - r) * .12, c, { seg: 18, mat: m }); }, { rx: PI / 2 - .15 });
  for (const [u, v] of [[.08, .7], [-.14, .56], [.18, .5]]) {
    k.beam([u, v, .08], [u + .02, v + .06, .46], .025, '#c08850');
    k.box(u + .02, v + .03, .42, .09, .07, .09, '#f6eedb', { b: .01 });
  }
});

/** A training dummy: straw on a post, in an old helmet. */
const dummy = (k, x, z) => k.at(x, 0, z, .4, () => {
  k.cyl(0, 0, 0, .06, .05, 1.2, '#7d4e29', { seg: 7, mat: 7 });
  k.beam([-.45, .92, 0], [.45, .92, 0], .09, '#8c5a30');
  k.cyl(0, .5, 0, .2, .24, .5, '#dcb553', { seg: 10, mat: 7 });
  for (const y of [.62, .86])
    k.cyl(0, y, 0, .235, .24, .05, '#8c5a30', { seg: 10 });
  k.ball(0, 1.2, 0, .18, '#e4c474', { d: 1, mat: 7 });
  k.dome(0, 1.24, 0, .2, STEEL, { sy: .8, mat: 10, rim: .05 });
});

/** A rack of spears, with shields hung on the front. */
const rack = (k, x, z, ry = 0) => k.at(x, 0, z, ry, () => {
  for (const s of [-1, 1])
    k.box(s * .62, 0, 0, .1, .92, .1, '#7d4e29', { mat: 7 });
  for (const y of [.3, .8])
    k.box(0, y, 0, 1.4, .08, .1, '#a06b3c', { mat: 7 });
  for (let i = 0; i < 5; i++) {
    const u = -.44 + i * .22;
    k.beam([u, 0, .22], [u, 1.35, -.06], .045, '#c08850');
    k.cyl(u, 1.33, -.055, .055, .004, .2, STEEL, { seg: 4, mat: 10 });
  }
  for (const s of [-1, 1])
    shield(k, s * .33, .42, .14, 0, .24);
});
const woodpile = (k, x, z, ry = 0) => k.at(x, 0, z, ry, () => { for (let r = 0; r < 3; r++)
  for (let i = 0; i < 4 - r; i++)
    k.at(-.36 + i * .24 + r * .12, .12 + r * .2, -.45, 0, () => { k.cyl(0, 0, 0, .12, .12, .9, jit(PAL.wood), { seg: 8, mat: 7 }); k.cyl(0, .9, 0, .1, .1, .01, '#e2b57c', { seg: 8, mat: 7 }); }, { rx: PI / 2 }); });
const bannerPole = (k, x, z) => { k.cyl(x, 0, z, .05, .04, 2.1, '#6f4726', { seg: 7, mat: 7 }); k.ball(x, 2.14, z, .07, '#f0bf4a', { d: 1, mat: 10 }); k.beam([x - .22, 1.95, z + .04], [x + .22, 1.95, z + .04], .05, '#6f4726'); k.banner(x, 1.93, z + .02, 0, .36, .85); };
const sack = (k, x, z, r = .2) => { k.ball(x, r * .8, z, r, '#d9c08f', { d: 2, rough: .15, sy: .95 }); k.cyl(x, r * 1.55, z, .05, .09, .1, '#c4a874', { seg: 7 }); };
const lantern = (k, x, y, z) => k.at(x, y, z, 0, () => k.lamp(0, 0, 0), { s: 1.5 });

// ---- barracks

/** The barracks at `stage` 1 to 3: the hall stays put, and its yard fills up round it. */
export const cosyBarracks = (stage = 1) => plot(231, k => {
  const P = PAL.sand, hz = -.72, x = -.12;
  k.square(x, hz, 0, 3.4, 2.0, .42, P, { row: .21 });
  k.frameBox(x, .42, hz, 3.2, 1.15, 1.8);
  k.gable(x, 1.57, hz, 3.2, 1.8, 1.15, PAL.red, 0, { over: .22 });
  k.door(x + .15, .42, hz + .9, 0, .62, .92, { steps: 2 });
  for (const u of [-1.05, 1.1])
    k.win(x + u, .82, hz + .92, 0, { arch: false, w: .32, h: .42, shut: '#a3392c' });
  k.win(x + 1.62, .85, hz - .35, PI / 2, { arch: false, w: .3, h: .4 });
  k.banner(x + 1.62, 1.42, hz + .38, PI / 2, .4, .8);
  k.win(x + 1.62, 1.78, hz, PI / 2, { w: .24, h: .36 });
  k.flag(1.36, 2.55, hz, 1, .46);
  k.chimney(-1.1, 2.0, hz - .42, .8, P);
  dummy(k, -1.15, 1.2);
  rack(k, .75, 1.35);
  k.barrel(1.7, 0, .5, 1.25);
  k.crate(1.6, 0, -1.75 + .1, .4, .4);
  if (stage >= 2) {
    for (const [u, c] of [[-.52, 0], [.72, 0]])
      shield(k, x + u, 1.02, hz + .98, c);
    for (const s of [-1, 1])
      bannerPole(k, s * 1.72, 1.72);
    butt(k, -.3, 1.3, .1);
  }
  if (stage >= 3) {
    const tx = -1.42, tz = -1.3;
    k.square(tx, tz, 0, 1.0, 1.0, 2.7, PAL.worn, { row: .26 });
    k.corbelsSq(tx, tz, 2.5, 1.06, 1.06, PAL.worn);
    k.square(tx, tz, 2.7, 1.2, 1.2, .24, PAL.worn, { row: .2 });
    k.merlonsSq(tx, tz, 2.94, 1.2, 1.2, PAL.sand, .5, .24);
    k.pyramid(tx, 3.02, tz, .98, .98, .85, PAL.red);
    k.win(tx, 1.95, tz + .52, 0, { w: .2, h: .4 });
    k.win(tx + .52, 1.95, tz, PI / 2, { w: .2, h: .4 });
    for (let i = 0; i < 9; i++)
      for (const s of [-1, 1])
        k.box(s * 1.84, 0, -.2 + i * .23, .2, .22, .21, jit(P), { mat: 6 });
  }
});

/** Conquest's Flag Fort: a stockade round a lookout platform, the captured flag on a tall pole. */
export const cosyFlagFort = () => plot(241, k => {
  const e = 1.68;
  for (const [a, b, c, d] of [[-e, -e, e, -e], [-e, -e, -e, e], [e, -e, e, e], [-e, e, -.5, e], [.5, e, e, e]])
    k.stakes(a, b, c, d, 1.25, .13);
  for (const s of [-1, 1]) {
    k.beam([-e, .85, s * e + s * .14], [s > 0 ? -.5 : e, .85, s * e + s * .14], .1, '#7d4e29');
    k.beam([s * (e + .14), .85, -e], [s * (e + .14), .85, e], .1, '#7d4e29');
    for (const z of [-e, e]) {
      k.cyl(s * e, 0, z, .19, .18, 1.75, '#8c5a30', { seg: 8, mat: 7 });
      k.cyl(s * e, 1.75, z, .2, .01, .3, '#e2b57c', { seg: 8, mat: 7 });
    }
    k.cyl(s * .55, 0, e, .15, .14, 1.7, '#8c5a30', { seg: 8, mat: 7 });
    shield(k, s * 1.1, .8, e + .2, 0, .26);
  }
  k.beam([.55, .85, e + .14], [e, .85, e + .14], .1, '#7d4e29');
  k.beam([-.75, 1.7, e], [.75, 1.7, e], .18, '#7d4e29');
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      k.beam([a * .7, 0, b * .7], [a * .56, 1.9, b * .56], .15, '#a06b3c');
  for (let s = 0; s < 4; s++)
    k.at(0, 0, 0, s * PI / 2, () => { k.beam([-.66, .3, .66], [.58, 1.7, .58], .08, '#7d4e29'); k.box(0, 2.42, .74, 1.56, .09, .08, '#7d4e29', { mat: 7 }); for (let i = 0; i < 6; i++)
      k.box(-.62 + i * .25, 2.02, .74, .2, .4 * RR(.92, 1.06), .07, jit(PAL.wood), { mat: 7 }); });
  k.box(0, 1.9, 0, 1.6, .13, 1.6, '#b27c48', { mat: 7 });
  k.flag(0, 2.02, 0, 1, 1.26);
  k.crate(-1.1, 0, -1.0, .42, .3);
  k.barrel(1.1, 0, -1.05, 1.2);
  sack(k, 1.15, .7);
});

// ---- Realm's guilds
export const cosyWarriorsHall = () => plot(251, k => {
  const P = PAL.sand, hz = -.6;
  k.square(0, hz, 0, 3.1, 2.1, .3, P, { row: .3, batter: .12 });
  k.square(0, hz, .3, 2.9, 1.9, 1.2, P);
  k.gable(0, 1.5, hz, 2.95, 1.95, 1.5, PAL.red, 0, { over: .22 });
  k.door(0, .3, hz + .95, 0, .86, 1.05, { steps: 2 });
  sign(k, 0, 1.52, hz + .95, 0, 'shield');
  for (const s of [-1, 1]) {
    k.banner(s * .82, 1.42, hz + .96, 0, .4, .9);
    k.win(1.45, .8, hz + s * .5, PI / 2, { w: .24, h: .45, shut: '#a3392c' });
  }
  k.win(1.49, 1.75, hz, PI / 2, { w: .3, h: .5 });
  roundTower(k, -1.42, hz - .5, 0, 2.1, .44, P, { rh: 1.05, wins: false, flag: 0 });
  k.flag(1.25, 2.7, hz, 1, .42);
  // the practice ring
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU, b = (i + 1) / 8 * TAU, X = 1.0, Z = 1.2;
    k.cyl(X + cos(a) * .62, 0, Z + sin(a) * .5, .07, .06, .5, '#8c5a30', { seg: 7, mat: 7 });
    k.beam([X + cos(a) * .62, .4, Z + sin(a) * .5], [X + cos(b) * .62, .4, Z + sin(b) * .5], .04, '#d9bf8a', 0);
  }
  k.cyl(1.0, 0, 1.2, .14, .12, 1.0, '#a06b3c', { seg: 8, mat: 7 });
  shield(k, 1.0, .68, 1.33, 0, .2);
  dummy(k, -1.1, 1.25);
  k.barrel(-1.72, 0, .75, 1.2);
});
export const cosyRangersLodge = () => plot(261, k => {
  const x = -.25, hz = -.65, L = 2.8, D = 1.8;
  for (let i = 0; i < 6; i++) {
    const y = .13 + i * .22;
    for (const s of [-1, 1]) {
      k.at(x - L / 2 - .18, y, hz + s * D / 2, 0, () => log(k, L + .36), { rz: -PI / 2 });
      k.at(x + s * L / 2, y + .1, hz - D / 2 - .18, 0, () => log(k, D + .36), { rx: PI / 2 });
    }
  }
  k.box(x, 0, hz, L - .1, 1.38, D - .1, '#5d3b22', { b: 0 });
  k.gable(x, 1.42, hz, L + .1, D + .15, 1.15, MOSS, 0, { over: .26, plaster: '#a06b3c' });
  for (let i = 0; i < 5; i++)
    k.ball(x + RR(-1.2, 1.2), 1.95 + RR(-.1, .1), hz + .55, .07, pick(['#fff3d8', '#f7c948', '#ea6a58']), { d: 0, mat: 1 });
  k.door(x + .3, .02, hz + D / 2 + .1, 0, .6, .98, { stone: '#c08850', lamps: false });
  for (const s of [-1, 1]) {
    k.beam([x + .3 + s * .05, 1.28, hz + D / 2 + .22], [x + .3 + s * .3, 1.62, hz + D / 2 + .32], .06, '#f3e6c8', 0);
    k.beam([x + .3 + s * .18, 1.45, hz + D / 2 + .27], [x + .3 + s * .4, 1.48, hz + D / 2 + .34], .05, '#f3e6c8', 0);
  }
  k.win(x - .75, .55, hz + D / 2 + .1, 0, { arch: false, w: .34, h: .42, shut: '#5f8a3e', stone: '#c08850', box: true });
  k.win(x + L / 2 + .1, .6, hz, PI / 2, { arch: false, w: .34, h: .42, shut: '#5f8a3e', stone: '#c08850' });
  sign(k, x + 1.02, 1.05, hz + D / 2 + .08, 0, 'bow');
  k.chimney(x - .85, 1.9, hz - .45, .85, PAL.worn);
  butt(k, 1.15, 1.25, -.1);
  woodpile(k, -1.2, 1.25, .1);
  k.at(1.6, 0, -1.55, 0, () => { k.cyl(0, 0, 0, .1, .07, .5, '#6d4629', { seg: 7, mat: 7 }); for (let j = 0; j < 4; j++)
    k.cyl(0, .35 + j * .34, 0, .5 - j * .1, .06, .55, shade('#4b8048', .85 + j * .1), { seg: 8, mat: 1 }); });
});

/** A peeled log lying along +y from the origin, its cut ends pale. */
function log(k, len) { k.cyl(0, 0, 0, .13, .13, len, jit(LOG), { seg: 9, mat: 7 }); k.cyl(0, len, 0, .105, .105, .012, '#e2b57c', { seg: 9, mat: 7 }); k.at(0, 0, 0, 0, () => k.cyl(0, 0, 0, .105, .105, .012, '#e2b57c', { seg: 9, mat: 7 }), { rx: PI }); }
export const cosyRoguesDen = () => plot(271, k => {
  const x = .2, hz = -.5;
  k.square(x, hz, 0, 2.15, 2.1, .3, PAL.grey, { row: .3 });
  k.frameBox(x, .3, hz, 1.95, 1.0, 1.95, { plaster: '#e2d0b4' });
  k.at(x, 1.3, hz + .06, .035, () => {
    for (let i = 0; i < 6; i++)
      k.box(-.95 + i * .38, -.08, 1.05, .12, .14, .22, '#5b3721', { mat: 7 });
    k.frameBox(0, 0, 0, 2.3, .95, 2.15, { plaster: '#e2d0b4' });
    k.gable(0, .95, 0, 2.15, 2.3, 1.45, DUSK, PI / 2, { over: .2, plaster: '#e2d0b4', sag: .12 });
    for (const u of [-.55, .55])
      k.win(u, .26, 1.09, 0, { arch: false, w: .32, h: .42, shut: '#5f5480' });
    k.win(1.16, .28, .1, PI / 2, { arch: false, w: .32, h: .42, shut: '#5f5480' });
    k.win(0, 1.2, 1.1, 0, { w: .26, h: .4 });
  }, { rz: -.03 });
  k.door(x - .42, .3, hz + .98, 0, .55, .82, { steps: 2, stone: '#aab0bc', lamps: false });
  k.win(x + .45, .55, hz + .98, 0, { arch: false, w: .32, h: .36 });
  lantern(k, x - 1.0, .85, hz + 1.0);
  sign(k, x + .92, .62, hz + .98, 0, 'dagger');
  k.chimney(x + .55, 2.7, hz - .5, .75, PAL.grey);
  k.crate(-1.35, 0, .65, .5, .2);
  k.crate(-1.32, .5, .65, .36, .7);
  k.crate(-1.5, 0, .1, .4, -.2);
  k.barrel(-1.35, 0, 1.35, 1.3);
  k.barrel(-.95, 0, 1.55, 1.15);
  k.barrel(1.45, 0, 1.2, 1.25);
  sack(k, 1.05, 1.5, .22);
});
export const cosySmithy = () => plot(281, k => {
  const G = PAL.grey, x = -.7;
  k.square(0, -1.25, 0, 3.0, .56, 1.5, G);
  k.square(x, -.72, 0, 1.15, .72, .66, G, { row: .22 });
  k.box(x, .64, -.72, 1.24, .09, .8, shade(G[2], 1.05), { mat: 6 });
  k.poly([[x - .32, .1, -.35], [x + .32, .1, -.35], [x + .32, .5, -.35], [x - .32, .5, -.35]], '#ff9a3c', 9, [0, 0, 1]);
  for (let i = 0; i < 9; i++)
    k.ball(x + RR(-.4, .4), .77, -.72 + RR(-.2, .2), .1, pick(['#ff8a2a', '#ffb347', '#4a3a34']), { d: 0, mat: 9 });
  k.square(x, -1.25, 1.5, .78, .6, 1.42, G, { row: .24 });
  k.box(x, 2.9, -1.25, .92, .12, .74, shade(G[2], 1.08), { mat: 6 });
  for (const a of [-1, 1])
    for (const z of [-1.1, .42])
      k.box(a * 1.42, 0, z, .17, 1.72, .17, '#8c5a30', { mat: 7 });
  for (const a of [-1, 1]) {
    k.beam([a * 1.42, 1.72, -1.2], [a * 1.42, 1.72, .55], .16, '#7d4e29');
    k.beam([a * 1.42, 1.2, .42], [a * 1.0, 1.7, .42], .1, '#7d4e29');
  }
  k.beam([-1.5, 1.72, .42], [1.5, 1.72, .42], .17, '#7d4e29');
  k.gable(0, 1.78, -.38, 3.05, 1.75, .85, PAL.red, 0, { over: .16, plaster: '#b27c48' });
  k.cyl(.45, 0, .1, .26, .24, .46, '#a06b3c', { seg: 10, mat: 7 });
  k.box(.45, .46, .1, .26, .12, .2, '#5b606c', { mat: 10 });
  k.box(.45, .57, .1, .6, .15, .26, '#6d7280', { mat: 10, b: .03 });
  k.at(.75, .65, .1, 0, () => k.cyl(0, 0, 0, .1, .01, .26, '#6d7280', { seg: 7, mat: 10 }), { rz: -PI / 2 });
  k.beam([.3, .74, .2], [.52, .76, -.05], .05, '#c08850');
  k.box(.27, .7, .22, .14, .12, .12, '#8d95a3', { mat: 10 });
  k.box(-.85, 0, .95, 1.0, .4, .5, '#7d4e29', { mat: 7 });
  k.box(-.85, .37, .95, .84, .05, .36, '#4aa3c4', { b: .01 });
  for (const s of [-1, 1])
    k.beam([1.1 + s * .17, 0, 1.15], [1.1 + s * .17, .5, 1.05], .08, '#7d4e29');
  k.at(1.1, .5, 1.05, 0, () => k.cyl(0, -.09, 0, .32, .32, .18, '#b9b2a4', { seg: 16, mat: 6 }), { rz: PI / 2 });
  k.box(1.52, .9, -.35, .07, .09, 1.2, '#7d4e29', { mat: 7 });
  for (let i = 0; i < 4; i++) {
    k.box(1.57, .32, -.8 + i * .3, .05, .62, .1, STEEL, { mat: 10, b: .01 });
    k.box(1.57, .92, -.8 + i * .3, .07, .06, .22, '#e6b340', { mat: 10 });
  }
  k.barrel(1.65, 0, 1.65, 1.2);
  k.crate(-1.6, 0, 1.6, .38, .3);
});
export const cosyOutlawCamp = () => plot(291, k => {
  const HIDE = ['#b59a72', '#a58a64', '#c2a87e'];
  for (const [x, z, r, h, ry] of [[-.85, -.75, .95, 1.6, .15], [.95, -.85, .8, 1.35, -.2]])
    k.at(x, 0, z, ry, () => {
      const n = 8;
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU + PI / 8, b = (i + 1) / n * TAU + PI / 8;
        k.poly([[cos(a) * r, 0, sin(a) * r], [cos(b) * r, 0, sin(b) * r], [cos(b) * .06, h, sin(b) * .06], [cos(a) * .06, h, sin(a) * .06]], i === 1 ? '#4a3526' : jit(HIDE, .07), 0, [cos((a + b) / 2), .4, sin((a + b) / 2)]);
      }
      for (let i = 0; i < 4; i++) {
        const a = i * PI / 2 + .4;
        k.beam([cos(a) * .1, h - .12, sin(a) * .1], [-cos(a) * .16, h + .3, -sin(a) * .16], .05, '#7d4e29');
      }
      k.at(r * .52, h * .36, r * .5, PI / 4, () => k.box(0, 0, 0, .3, .26, .04, '#8a5a3c', { rx: -.45, b: .01 }));
    });
  for (const s of [-1, 1])
    k.box(-1.1 + s * .5, 0, 1.05, .1, .85, .1, '#7d4e29', { mat: 7 });
  k.poly([[-1.75, .1, .35], [-.45, .1, .35], [-.45, .92, 1.15], [-1.75, .92, 1.15]], '#a58a64', 0, [0, 1, -.6]);
  k.box(-1.1, 0, .85, 1.0, .1, .5, '#8a5a3c');
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * TAU;
    k.ball(.25 + cos(a) * .34, .06, .4 + sin(a) * .34, .11, jit(['#b9b2a4', '#a8a294'], .08), { d: 1, rough: .3, flat: 1 });
  }
  for (const a of [0, 1.05, 2.1])
    k.beam([.25 - cos(a) * .24, .08, .4 - sin(a) * .24], [.25 + cos(a) * .24, .16, .4 + sin(a) * .24], .09, '#5d3b22');
  for (const [r, h, c] of [[.19, .5, '#ff7a1e'], [.12, .38, '#ffc247']]) {
    k.cyl(.25, .1, .4, r * .7, r, h * .3, c, { seg: 7, mat: 9, cap: false });
    k.cyl(.25, .1 + h * .3, .4, r, .005, h * .7, c, { seg: 7, mat: 9, cap: false });
  }
  k.stakes(-1.75, -1.78, 1.75, -1.78, .85, .085);
  k.stakes(1.78, -1.5, 1.78, .3, .8, .085);
  k.box(1.1, 0, .95, .58, .3, .4, '#8c5a30', { mat: 7 });
  k.box(1.1, .3, .95, .6, .14, .42, '#a06b3c', { mat: 7, b: .06 });
  k.box(1.1, .22, 1.16, .12, .16, .05, '#f0bf4a', { mat: 10 });
  for (let i = 0; i < 5; i++)
    k.ball(1.1 + RR(-.4, .4), .04, 1.35 + RR(-.1, .15), .05, '#f0bf4a', { d: 1, mat: 10, flat: 0 });
  sack(k, 1.5, .5, .22);
  sack(k, .6, 1.4, .2);
  k.barrel(1.55, 0, 1.55, 1.2);
  k.cyl(-1.7, 0, 1.6, .05, .04, 2.2, '#6f4726', { seg: 7, mat: 7 });
  k.poly([[-1.68, 2.1, 1.6], [-1.68, 1.55, 1.6], [-1.25, 1.62, 1.6], [-1.36, 1.8, 1.6], [-1.02, 2.0, 1.6]], '#5f5a55', 0, [0, 0, 1]);
}, { yard: '#b89a6c' });

// ---- the gatehouse: the way through runs along z

export function cosyGatehouse() {
  srand(301);
  const k = new Kit({ grain: 1.05 });
  k.box(0, -.02, 0, .92, .05, 2.0, '#cdb082', { b: .02 });
  k.at(0, 0, 0, 0, () => {
    const X = 1.68, r = .54, H = 3.05;
    for (const s of [-1, 1]) {
      for (const [a, b, c, d] of [[-r, r, r, r], [-r, -r, r, -r], [r, -r, r, r], [-r, -r, -r, r]])
        k.stakes(s * X + a, b, s * X + c, d, H - .1, .125);
      for (const y of [.7, 2.2])
        for (const q of [-1, 1]) {
          k.box(s * X, y, q * (r + .13), 1.3, .13, .08, '#7d4e29', { mat: 7 });
          k.box(s * X + q * (r + .13), y, 0, .08, .13, 1.3, '#7d4e29', { mat: 7 });
        }
      k.box(s * X, H, 0, 1.5, .14, 1.5, '#b27c48', { mat: 7 });
      for (let q = 0; q < 4; q++)
        k.at(s * X, H + .14, 0, q * PI / 2, () => { for (let i = 0; i < 6; i++)
          k.box(-.6 + i * .24, 0, .7, .2, .42 * RR(.93, 1.06), .07, jit(PAL.wood), { mat: 7 }); k.box(0, .32, .75, 1.5, .08, .06, '#6a4026', { mat: 7 }); });
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          k.box(s * X + a * .66, H + .1, b * .66, .12, 1.35, .12, '#7d4e29', { mat: 7 });
      k.pyramid(s * X, H + 1.45, 0, 1.75, 1.75, .85, PAL.red, { flag: 0 });
      // the leaves, swung back
      k.at(s * 1.12, .06, .2, s < 0 ? 1.2 : PI - 1.2, () => { for (let i = 0; i < 5; i++)
        k.box(.11 + i * .2, 0, 0, .185, 2.05, .1, jit(PAL.wood), { mat: 7 }); for (const y of [.4, 1.55])
        for (const q of [-1, 1])
          k.box(.5, y, q * .06, .98, .12, .04, '#4b4a50', { mat: 10 }); });
      lantern(k, s * .98, 1.75, .62);
      shield(k, s * X, 1.55, r + .2, 0, .26);
    }
    k.box(0, 2.5, 0, 2.3, .18, 1.0, '#a06b3c', { mat: 7 });
    for (const z of [-1, 1]) {
      k.box(0, 3.0, z * .46, 2.2, .09, .08, '#7d4e29', { mat: 7 });
      for (let i = 0; i < 9; i++)
        k.box(-1 + i * .25, 2.66, z * .46, .2, .36 * RR(.92, 1.06), .06, jit(PAL.wood), { mat: 7 });
    }
    k.banner(0, 2.52, .5, 0, .72, .75);
    k.flag(-X, H + 2.42, 0, 1, .42);
  }, { s: SCALE });
  guard(k, .84, 1.6, .05, .4);
  tufts(k, 1.7, 5);
  return k;
}

// ---- gun and catapult platforms. `top` is where the machine stands
const shot = (k, x, y, z) => { for (const [a, b, c] of [[0, 0, 0], [.14, 0, 0], [.07, 0, -.12], [.07, .11, -.04]])
  k.ball(x + a, y + .07 + b, z + c, .072, '#3b3e47', { d: 1, flat: 0, var: 0, mat: 10 }); };
const gabion = (k, x, y, z) => { k.cyl(x, y, z, .125, .145, .34, '#b98f55', { seg: 10, mat: 7 }); for (const q of [.06, .2])
  k.cyl(x, y + q, z, .142, .146, .035, '#8c5a30', { seg: 10, mat: 7, cap: false }); k.cyl(x, y + .335, z, .125, .125, .02, '#8a6a45', { seg: 10 }); };

export function cosyGunPlatform(stage) {
  srand(stage * 23 + 7);
  const k = new Kit({ grain: .72 }), P = [0, PAL.sand, PAL.sand, PAL.sand, PAL.worn, PAL.grey][stage], T = stage === 5 ? PALE : PAL.sand;
  if (stage === 1) {
    for (const [i, w] of [[0, 1.64], [1, 1.34], [2, 1.08]]) {
      k.square(0, 0, i * .24, w, w, .24, P, { row: .33, len: .5 });
      k.box(0, i * .24 + .2, 0, w + .05, .05, w + .05, shade(P[2], 1.05), { mat: 6, b: .02 });
    }
    k.cyl(0, .73, 0, .47, .47, .05, '#b27c48', { seg: 18, mat: 7 });
    shot(k, -.72, .24, .5);
    k.barrel(.62, .24, -.6, .8);
    k.top = .78;
  }
  else if (stage === 2) {
    k.square(0, 0, 0, 1.6, 1.6, .18, P, { row: .25 });
    k.square(0, 0, .18, 1.38, 1.38, .56, P, { row: .25 });
    k.box(0, .72, 0, 1.46, .08, 1.46, shade(P[2], 1.06), { mat: 6 });
    k.box(0, .78, 0, 1.24, .05, 1.24, '#b27c48', { mat: 7 });
    for (const [x, z] of [[.6, .6], [-.6, .6], [.6, -.08]])
      k.merlon(x, .79, z, 0, P, .22, .2, .22);
    for (const [x, z] of [[-.52, -.56], [-.18, -.6], [.18, -.6], [-.6, -.2], [.54, -.56]])
      gabion(k, x, .8, z);
    k.door(-.3, .04, .8, 0, .3, .5, { lamps: false });
    k.win(.7, .38, .1, PI / 2, { w: .14, h: .22 });
    shot(k, .44, .8, .3);
    k.top = .83;
  }
  else if (stage === 3) {
    k.ring(0, 0, 0, .3, .88, .85, P, { row: .25, len: .4 });
    k.ring(0, 0, .3, .58, .82, .78, P, { row: .25, len: .4 });
    k.cyl(0, .86, 0, .86, .86, .1, shade(P[2], 1.05), { seg: 24, mat: 6 });
    k.cyl(0, .95, 0, .66, .66, .03, '#b27c48', { seg: 20, mat: 7 });
    k.merlonsRing(0, 0, .95, .76, P, 11, .2);
    k.door(.12, .03, .86, .12, .32, .56, { lamps: false });
    k.win(.82, .42, -.1, PI / 2, { w: .13, h: .24 });
    k.banner(cos(.75) * .83, .82, sin(.75) * .83, PI / 2 - .75, .22, .44);
    k.top = .98;
  }
  else if (stage === 4) {
    k.square(0, 0, 0, 1.56, 1.56, .22, P, { row: .25 });
    k.square(0, 0, .22, 1.36, 1.36, 1.1, P, { row: .25, batter: .08 });
    k.corbelsSq(0, 0, 1.13, 1.38, 1.38, P);
    k.box(0, 1.3, 0, 1.48, .1, 1.48, shade(T[2], 1.05), { mat: 6 });
    k.box(0, 1.38, 0, 1.22, .04, 1.22, '#b27c48', { mat: 7 });
    k.merlonsSq(0, 0, 1.39, 1.46, 1.46, T, .42, .2);
    k.door(-.22, .06, .75, 0, .34, .6, { lamps: false });
    k.win(.3, .75, .69, 0, { w: .14, h: .28 });
    k.win(.69, .75, -.2, PI / 2, { w: .14, h: .28 });
    k.banner(.69, 1.16, .26, PI / 2, .24, .52);
    k.top = 1.42;
  }
  else {
    k.square(0, 0, 0, 1.86, 1.86, .3, P, { row: .28, len: .5 });
    k.square(0, 0, .3, 1.66, 1.66, .7, P, { row: .26, batter: .1 });
    k.corbelsSq(0, 0, .84, 1.68, 1.68, P);
    k.box(0, 1.0, 0, 1.76, .1, 1.76, T[0], { mat: 6 });
    k.box(0, .93, 0, 1.79, .05, 1.79, '#e6b340', { mat: 10, b: .01 });
    k.box(0, 1.08, 0, 1.5, .04, 1.5, '#b27c48', { mat: 7 });
    k.merlonsSq(0, 0, 1.09, 1.74, 1.74, T, .44, .2);
    k.at(0, 0, 0, 0, () => { for (const s of [-1, 1])
      roundTower(k, s * 1.62, -1.62, 0, 2.7, .42, P, { roof: PAL.slate, rh: 1.1, gold: true, wins: false }); }, { s: SCALE });
    for (const s of [-1, 1])
      k.banner(s * .42, .9, .85, 0, .24, .5);
    k.door(0, .1, .9, 0, .34, .56, { lamps: false, stone: T[0] });
    k.win(.86, .45, .2, PI / 2, { w: .14, h: .26, stone: T[0] });
    k.top = 1.13;
  }
  tufts(k, 1.8, 7);
  return k;
}
const stones = (k, x, y, z) => { for (const [a, b, r] of [[0, 0, .13], [.15, -.1, .11], [-.03, -.2, .1], [.05, -.1, .1]])
  k.ball(x + a, y + (r < .105 ? .16 : r * .8), z + b, r, jit(['#c9c0ae', '#b9b2a4'], .06), { d: 1, rough: .35, flat: 1 }); };

export function cosyCatapultPlatform(stage) {
  srand(stage * 29 + 3);
  const k = new Kit({ grain: .72 }), P = [0, 0, 0, PAL.sand, PAL.worn, PAL.grey][stage], T = stage === 5 ? PALE : PAL.sand;
  if (stage === 1) {
    k.cyl(0, 0, 0, .86, .8, .03, '#cdb082', { seg: 20 });
    k.top = 0;
  }
  else if (stage === 2) {
    k.box(0, 0, 0, 1.7, .12, 1.7, '#7d4e29', { mat: 7 });
    for (let i = 0; i < 8; i++)
      k.box(-.75 + i * .214, .1, 0, .2, .08, 1.74, jit(PAL.wood), { mat: 7, b: .015 });
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        k.cyl(a * .82, 0, b * .82, .1, .095, .5, '#a06b3c', { seg: 8, mat: 7 });
        k.cyl(a * .82, .5, b * .82, .1, .005, .18, '#e2b57c', { seg: 8, mat: 7 });
        k.cyl(a * .82, .32, b * .82, .106, .106, .05, DARK, { seg: 8, mat: 10 });
      }
    k.top = .19;
  }
  else {
    const h = [0, 0, 0, .4, .44, .75][stage], w = 1.78;
    if (stage === 5) {
      k.square(0, 0, 0, 1.88, 1.88, .3, P, { row: .28, len: .5 });
      k.square(0, 0, .3, w, w, h - .3, P, { row: .27 });
      k.box(0, h - .12, 0, w + .05, .05, w + .05, '#e6b340', { mat: 10, b: .01 });
    }
    else
      k.square(0, 0, 0, w, w, h, P, { row: .28, batter: .06 });
    k.box(0, h - .05, 0, w + .06, .09, w + .06, shade(T[2], 1.05), { mat: 6 });
    k.box(0, h + .02, 0, 1.52, .04, 1.52, '#b27c48', { mat: 7 });
    if (stage >= 4) {
      for (const [x, z] of [[-.76, -.76], [-.26, -.76], [.26, -.76], [.76, -.76], [-.76, -.26], [.76, -.26], [-.76, .76], [.76, .76]])
        k.merlon(x, h + .03, z, 0, T, .22, .2, .22);
      k.banner(.9, h - .02, .25, PI / 2, .26, .36);
      if (stage === 5)
        for (const s of [-1, 1])
          k.banner(s * .4, h - .02, .9, 0, .26, .44);
    }
    else
      for (const x of [-1, 1])
        for (const z of [-1, 1])
          k.box(x * .8, h + .02, z * .8, .22, .16, .22, T[2], { mat: 6, top: .7 });
    k.top = h + .06;
  }
  stones(k, -.62, k.top, -.45);
  tufts(k, 1.75, 7);
  return k;
}

// ---- the footbridge, in tile-long pieces along x: 'mid' over the water, 'start' and 'end' ramping to the banks

export function cosyBridge(part) {
  srand(['mid', 'start', 'end'].indexOf(part) * 19 + 5);
  const k = new Kit(), D = .3, half = .36, post = (x, y, z, h) => { k.box(x, y, z, .075, h, .075, '#8c5a30', { mat: 7 }); k.ball(x, y + h + .02, z, .052, '#c08850', { d: 1, flat: 0, mat: 7 }); };
  if (part === 'mid') {
    for (const s of [-1, 1]) {
      k.cyl(0, 0, s * (half - .03), .085, .075, D - .02, '#8c5a30', { seg: 8, mat: 7 });
      k.box(0, D - .11, s * (half - .08), 1, .08, .08, '#7d4e29', { mat: 7 });
    }
    for (let i = 0; i < 6; i++)
      k.box(-.5 + (i + .5) / 6, D - .03, RR(-.012, .012), 1 / 6 - .018, .055, 2 * half + .04, jit(PAL.wood, .08), { mat: 7, b: .015 });
    for (const s of [-1, 1]) {
      for (const x of [-.45, .05])
        post(x, D, s * half, .3);
      k.box(0, D + .2, s * half, 1, .055, .05, '#b27c48', { mat: 7, b: .015 });
    }
    return k;
  }
  const dir = part === 'start' ? 1 : -1;
  for (let i = 0; i < 5; i++) {
    const t = (i + .5) / 5;
    k.box(dir * (-.5 + t), .02 + t * (D - .05), RR(-.012, .012), .185, .055, 2 * half + .04, jit(PAL.wood, .08), { mat: 7, b: .015, rz: dir * .26 });
  }
  for (const s of [-1, 1]) {
    post(-dir * .45, 0, s * half, .46);
    k.beam([-dir * .45, .36, s * half], [dir * .5, D + .225, s * half], .055, '#b27c48');
    k.ball(-dir * .4, .05, s * (half + .1), .09, '#c9c0ae', { d: 1, rough: .35, flat: 1 });
  }
  return k;
}

// ---- where the plots' pennants fly and the smithy's chimney smokes (checked by test/cosyModels.test.js)
const spot = (x, y, z, w) => ({ x, y, z, ...(w ? { w } : {}) });
export const PLOT_EFFECTS = {
  barracks: { pennants: [spot(.68, 1.75, -.36, .32)] },
  flagFort: { pennants: [spot(0, 2.27, 0, .44)] },
  warriorsHall: { pennants: [spot(.63, 1.78, -.3, .32)] },
  gatehouse: { pennants: [spot(-.84, 3.13, 0, .36)] },
  smithy: { chimney: spot(-.35, 1.56, -.63) }
};
