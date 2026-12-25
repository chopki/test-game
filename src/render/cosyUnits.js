import { Kit, PI, TAU, cos, sin, srand } from './cosyKit.js';
// The storybook soldiers and siege engines: parts for the rigs in models.js, each built round its own pivot (hips,
// shoulders, hands), facing +z. Men are drawn 45 to 60 pixels tall, so they are toy-like: big round heads with dot
// eyes, barrel bodies, broad shields, and a few bold blocks of colour. Codes 13 and 14 are the side's livery and trim.
const SKIN = '#f0c49c', STEEL = '#cdd3dc', DARK = '#8d95a3', BRASS = '#e6b340', LEATHER = '#7d5230', BOOT = '#553520', WOOD = '#a06b3c', EYE = '#2a1a12';
const W = [1, 1, 1]; // (the side's own materials bring their colour)
export const HEAD_Y = .56;
const HAND_Y = -.25;

/** Build one part about its pivot. */
const part = fn => { const k = new Kit({ ground: false }); srand(7); fn(k); return k; };
export const manLeg = ({ trousers = LEATHER, boots = BOOT, greave = null, mat = 0 } = {}) => part(k => {
  k.cyl(0, -.3, 0, .062, .074, .32, trousers, { seg: 9, mat, cap: false });
  k.box(0, -.34, .025, .125, .11, .19, boots, { b: .035 });
  if (greave)
    k.cyl(0, -.25, 0, .075, .08, .17, greave, { seg: 9, mat: 10 });
});

/** The torso, belt and head (pivot at the hips), then whatever `dress` puts on them. */
export const manBody = ({ coat = W, coatMat = 13, under = STEEL, stripe = 14, bare = true, dress } = {}) => part(k => {
  k.cyl(0, -.09, 0, .2, .165, .2, coat, { seg: 14, mat: coatMat, cap: false });
  k.cyl(0, -.095, 0, .206, .2, .035, W, { seg: 14, mat: 14, cap: false });
  k.cyl(0, .1, 0, .17, .15, .24, coat, { seg: 14, mat: coatMat });
  k.dome(0, .33, 0, .15, coat, { sy: .55, mat: coatMat });
  k.cyl(0, .07, 0, .182, .182, .05, '#4a2f1c', { seg: 14 });
  k.box(0, .065, .18, .07, .06, .025, BRASS, { mat: 10, b: .01 });
  if (stripe) {
    k.box(0, .125, .152, .085, .21, .02, W, { mat: stripe, b: .005 });
    k.box(0, -.08, .186, .085, .14, .02, W, { mat: stripe, b: .005, rx: -.17 });
  }
  for (const s of [-1, 1])
    k.ball(s * .165, .335, 0, .078, under, { d: 1, flat: 0, var: 0 });
  if (bare) {
    k.ball(0, HEAD_Y, 0, .162, SKIN, { d: 2, flat: 0, var: 0 });
    for (const s of [-1, 1])
      k.box(s * .062, HEAD_Y - .02, .146, .034, .052, .022, EYE, { b: .01 });
    k.ball(0, HEAD_Y - .035, .165, .026, '#e0a67c', { d: 1, flat: 0, var: 0 });
  }
  dress?.(k);
});

/** A sleeve and hand (pivot at the shoulder), and what the hand holds. */
export const manArm = ({ sleeve = STEEL, sleeveMat = 0, hand = SKIN, hold } = {}) => part(k => {
  k.cyl(0, -.22, 0, .05, .064, .22, sleeve, { seg: 9, mat: sleeveMat });
  k.ball(0, HAND_Y, 0, .062, hand, { d: 1, flat: 0, var: 0 });
  hold?.(k);
});

// ---- headgear
export const nasalHelm = k => { k.dome(0, HEAD_Y + .035, -.005, .18, STEEL, { sy: .95, mat: 10, rim: .018 }); k.box(0, HEAD_Y - .06, .168, .04, .12, .03, STEEL, { mat: 10, b: .01 }); k.ball(0, HEAD_Y + .215, 0, .032, BRASS, { d: 1, flat: 0, mat: 10 }); };
export const kettleHat = k => { k.dome(0, HEAD_Y + .05, 0, .165, STEEL, { sy: .85, mat: 10, rim: .1 }); };
export const hood = (c, mat = 0) => k => {
  k.dome(0, HEAD_Y + .02, -.012, .186, c, { sy: 1, mat });
  k.cyl(0, HEAD_Y - .15, -.035, .16, .176, .18, c, { seg: 12, mat, cap: false });
  k.beam([0, HEAD_Y + .12, -.12], [0, HEAD_Y + .06, -.3], .11, c, mat);
};

/** A short cape over the shoulders in the livery. */
export const cape = k => { k.cyl(0, .27, -.005, .235, .15, .15, W, { seg: 14, mat: 13, cap: false }); k.cyl(0, .262, -.005, .24, .235, .025, W, { seg: 14, mat: 14, cap: false }); };
export const quiver = k => k.at(.07, .1, -.17, 0, () => { k.cyl(0, 0, 0, .05, .06, .3, LEATHER, { seg: 9 }); for (const s of [-1, 1])
  k.box(s * .025, .29, 0, .04, .09, .015, W, { mat: 14, b: .003 }); }, { rx: -.2, rz: -.3 });
export const greatHelm = k => {
  const r = .178, y = HEAD_Y - .15;
  k.cyl(0, y, 0, r * .94, r, .24, STEEL, { seg: 14, mat: 10 });
  k.dome(0, y + .24, 0, r, STEEL, { sy: .42, mat: 10 });
  k.box(0, y + .15, r - .012, .23, .035, .02, '#241810', { b: .004 });
  k.box(0, y + .01, r - .006, .035, .24, .025, BRASS, { mat: 10, b: .006 });
  k.cyl(0, y + .205, 0, r + .008, r + .008, .03, BRASS, { seg: 14, mat: 10, cap: false });
  for (let i = 0; i < 5; i++)
    k.ball(0, y + .35 + .05 * sin(i / 4 * PI), .06 - i * .06, .062 - i * .006, W, { d: 1, flat: .2, mat: 14 });
};
export const pauldrons = k => { for (const s of [-1, 1])
  k.ball(s * .182, .345, 0, .1, STEEL, { d: 2, sy: .8, flat: 0, var: 0, mat: 10 }); };
export const scarf = k => { k.cyl(0, HEAD_Y - .15, .005, .15, .172, .1, '#5d4a2e', { seg: 12, cap: false }); };
export const crown = () => part(k => {
  k.cyl(0, 0, 0, .15, .16, .075, '#f0bf4a', { seg: 12, mat: 10 });
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU;
    k.cyl(cos(a) * .148, .07, sin(a) * .148, .034, .004, .095, '#f0bf4a', { seg: 4, mat: 10 });
  }
});

// ---- in the hand
const TILT = .6;
const blade = (len, w) => k => k.at(0, HAND_Y, 0, 0, () => {
  k.plate([[-w / 2, .05], [w / 2, .05], [w / 2, .05 + len], [0, .05 + len + w * 1.2], [-w / 2, .05 + len]], -.014, .028, STEEL, 10);
  k.box(0, .025, 0, w * 2.9, .04, .05, BRASS, { mat: 10, b: .012 });
  k.cyl(0, -.05, 0, .022, .022, .08, LEATHER, { seg: 6 });
  k.ball(0, -.065, 0, .034, BRASS, { d: 1, flat: 0, mat: 10 });
}, { rx: TILT });
export const sword = blade(.4, .072);
export const longSword = blade(.5, .076);
export const knife = blade(.2, .052);

/** A big round shield in the livery, crossed with the trim. */
export const roundShield = k => k.at(-.085, -.15, .07, 0, () => {
  k.cyl(0, 0, 0, .222, .222, .03, DARK, { seg: 20, mat: 10 });
  k.cyl(0, .012, 0, .196, .19, .03, W, { seg: 20, mat: 13 });
  for (const ry of [0, PI / 2])
    k.box(0, .034, 0, .37, .014, .075, W, { ry, mat: 14, b: .003 });
  k.dome(0, .04, 0, .06, BRASS, { sy: .7, mat: 10 });
}, { rx: PI / 2 });

/** A heater shield in the livery. */
export const heaterShield = k => k.at(-.085, -.17, .085, 0, () => {
  const o = s => [[-.165 * s, .2 * s], [-.16 * s, -.02 * s], [-.1 * s, -.16 * s], [0, -.26 * s], [.1 * s, -.16 * s], [.16 * s, -.02 * s], [.165 * s, .2 * s]];
  k.plate(o(1.06), -.012, .03, BRASS, 10);
  k.plate(o(.92), .01, .024, W, 13);
  k.box(0, -.2, .038, .07, .37, .012, W, { mat: 14, b: .003 });
  k.box(0, .035, .038, .27, .07, .012, W, { mat: 14, b: .003 });
});

/** The bow lies along the arm's z, so it stands upright when the arm is raised to shoot. */
export const bow = k => {
  const at = t => [0, HAND_Y + .12 - .12 * cos(t), .27 * sin(t)];
  for (let i = 0; i < 8; i++)
    k.beam(at((i / 8 - .5) * PI), at(((i + 1) / 8 - .5) * PI), .042, WOOD, 7);
  k.beam([0, HAND_Y + .12, -.27], [0, HAND_Y + .12, .27], .012, '#f4ead0', 0);
};

/** The pike (pivot at the right hand). */
export const pike = () => part(k => {
  k.cyl(0, -.35, 0, .027, .025, 1.62, WOOD, { seg: 7, mat: 7 });
  k.cyl(0, 1.24, 0, .062, .004, .24, STEEL, { seg: 4, mat: 10 });
  k.cyl(0, 1.17, 0, .04, .05, .08, BRASS, { seg: 7, mat: 10 });
  k.poly([[0, 1.14, 0], [0, 1.0, 0], [0, 1.07, -.2]], W, 13, [1, 0, 0]);
});

// ---- siege engines

/** The catapult's frame: two braced sides on wheels, turning about y with +z forward. */
export const catapultFrame = () => part(k => {
  for (const s of [-1, 1]) {
    k.box(s * .34, .23, 0, .15, .15, 1.34, WOOD, { mat: 7, b: .03 });
    for (const z of [-1, 1])
      k.beam([s * .34, .34, z * .36], [s * .34, .92, z * .03], .13, '#b27c48');
    k.beam([s * .34, .55, -.22], [s * .34, .55, .22], .08, '#8c5a30');
    for (const z of [-.44, .44])
      k.wheel(s * .485, .21, z, .21, .11);
    for (const z of [-.6, .6])
      k.box(s * .34, .215, z, .17, .18, .06, DARK, { mat: 10, b: .01 });
  }
  for (const z of [-.56, .56])
    k.box(0, .25, z, .84, .13, .14, '#8c5a30', { mat: 7 });
  k.at(-.42, .84, 0, 0, () => k.cyl(0, 0, 0, .05, .05, .84, DARK, { seg: 9, mat: 10 }), { rz: -PI / 2 });
  for (const s of [-1, 1])
    k.at(s * .17 - .06, .84, 0, 0, () => k.cyl(0, 0, 0, .1, .1, .12, '#d9bf8a', { seg: 10 }), { rz: -PI / 2 });
  k.box(0, .67, .38, .82, .13, .13, '#8c5a30', { mat: 7 });
  k.box(0, .655, .4, .3, .16, .15, '#d9bf8a', { b: .03 });
});

/** Its arm (pivot at the axle; the cup end points to -z when loaded) and the stone in the cup. */
export const catapultArm = () => part(k => {
  k.box(0, -.06, -.42, .12, .12, 1.22, '#b27c48', { mat: 7, b: .025 });
  for (const z of [-.75, -.2])
    k.box(0, -.07, z, .14, .14, .06, DARK, { mat: 10, b: .01 });
  k.cyl(0, .02, -1.0, .1, .19, .12, WOOD, { seg: 12, mat: 7 });
  k.cyl(0, .115, -1.0, .2, .2, .035, DARK, { seg: 12, mat: 10 });
});
export const catapultStone = () => part(k => k.ball(0, 0, 0, .135, '#b9b2a4', { d: 1, rough: .3, flat: 1 }));

/** The cannon on its wooden carriage (+z forward): chunky, brass-banded, with a dark mouth. */
export const cannon = () => part(k => {
  k.box(0, .04, -.02, .4, .15, .66, '#8c5a30', { mat: 7, b: .03 });
  for (const s of [-1, 1]) {
    k.box(s * .2, .1, -.02, .09, .23, .5, WOOD, { mat: 7, b: .03 });
    for (const z of [-.22, .2])
      k.wheel(s * .285, .1, z, .11, .07);
  }
  k.at(0, .34, -.3, 0, () => {
    k.ball(0, 0, 0, .19, '#a9823f', { d: 2, flat: 0, var: 0, mat: 10 });
    k.cyl(0, 0, 0, .19, .145, .82, '#b98f48', { seg: 16, mat: 10 });
    for (const y of [.06, .36])
      k.cyl(0, y, 0, .206, .2, .06, '#e6b340', { seg: 16, mat: 10 });
    k.cyl(0, .76, 0, .15, .185, .1, '#e6b340', { seg: 16, mat: 10 });
    k.cyl(0, .862, 0, .1, .1, .004, '#1c1612', { seg: 14 });
    k.ball(0, -.2, 0, .055, '#e6b340', { d: 1, flat: 0, mat: 10 });
  }, { rx: PI / 2 - .15 });
});

/** The battering ram's shed: a hide roof over a wheeled frame, the side's flag at the back. */
export const ramShed = () => part(k => {
  const L = 1.34, H = .37;
  for (const s of [-1, 1]) {
    k.box(s * H, .22, 0, .11, .12, L, WOOD, { mat: 7 });
    for (const z of [-.44, .44])
      k.wheel(s * (H + .11), .18, z, .18, .1);
    for (const z of [-.58, 0, .58])
      k.box(s * H, .3, z, .1, .62, .1, '#8c5a30', { mat: 7 });
    k.box(s * H, .88, 0, .1, .1, L, WOOD, { mat: 7 });
    k.tiles((u, v) => [s * .52 * (1 - v), .86 + .42 * v, (u - .5) * (L + .2)], 3, () => 6, ['#a5744a', '#946540', '#b58256']);
    k.poly([[s * .5, .85, -L / 2 - .08], [s * .5, .85, L / 2 + .08], [0, 1.25, L / 2 + .08], [0, 1.25, -L / 2 - .08]], '#5d3b22');
  }
  for (const z of [-.6, .6])
    k.box(0, .24, z, .76, .1, .1, '#8c5a30', { mat: 7 });
  k.box(0, 1.22, 0, .1, .09, L + .22, '#6f4726', { mat: 7 });
  flag(k, -H, .95, -.6);
});

/** The ram itself, hung on ropes (pivot at the log's middle), with an iron head. */
export const ramLog = () => part(k => {
  k.at(0, 0, -.73, 0, () => {
    k.cyl(0, 0, 0, .12, .125, 1.45, '#c08850', { seg: 10, mat: 7 });
    k.cyl(0, 1.38, 0, .15, .15, .16, DARK, { seg: 10, mat: 10 });
    k.dome(0, 1.54, 0, .15, STEEL, { sy: .8, mat: 10 });
    for (const y of [.36, 1.06])
      k.cyl(0, y, 0, .135, .135, .06, DARK, { seg: 10, mat: 10 });
  }, { rx: PI / 2 });
  for (const z of [-.35, .35])
    k.beam([0, .1, z], [0, .5, z], .03, '#d9bf8a', 0);
});

/** The side's flag on a pole, flown from an engine. */
function flag(k, x, y, z) {
  k.cyl(x, y, z, .02, .018, .72, '#6f4726', { seg: 6, mat: 7 });
  k.poly([[x, y + .7, z], [x, y + .46, z], [x, y + .52, z - .3], [x, y + .64, z - .3]], W, 13, [1, 0, 0]);
  k.poly([[x + .004, y + .61, z], [x + .004, y + .55, z], [x + .004, y + .56, z - .3], [x + .004, y + .6, z - .3]], W, 14, [1, 0, 0]);
}
export const engineFlag = (x, y, z) => part(k => flag(k, x, y, z));

/** A lookout or guard from the waist up, for towers and gates (feet at y). Code 15 is his side's cloth. */
export function guard(k, x, y, z, ry = 0) {
  k.at(x, y, z, ry, () => {
    k.cyl(0, 0, 0, .115, .085, .24, W, { seg: 10, mat: 15 });
    k.dome(0, .24, 0, .085, W, { sy: .5, mat: 15 });
    k.ball(0, .36, 0, .092, SKIN, { d: 2, flat: 0, var: 0 });
    for (const s of [-1, 1])
      k.box(s * .036, .345, .083, .02, .03, .014, EYE, { b: .005 });
    k.dome(0, .385, -.004, .1, '#5f8a3e', { sy: .9 });
    k.cyl(0, .465, 0, .02, .002, .07, '#5f8a3e', { seg: 6 });
    const at = t => [.12 - .02 + .07 * cos(t), .2 + .15 * sin(t), .08];
    for (let i = 0; i < 6; i++)
      k.beam(at((i / 6 - .5) * PI), at(((i + 1) / 6 - .5) * PI), .022, WOOD, 7);
  });
}

/** The archer tower's two lookouts: only what shows over the boards (pivot at the floor). */
export const lookouts = () => part(k => { guard(k, -.2, .12, .06); guard(k, .2, .12, -.1); });
