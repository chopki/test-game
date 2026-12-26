/** The icons: what each one shows, drawn with the kit on a 128 × 128 sheet. The keys are the entries' IDs (their file names). */
import { INK, box, circle, clip, fade, flat, g, glow, grain, line, poly, solid, star } from './kit.mjs';

// ---------------------------------------------------------------- things more than one icon shows

/** A sword standing point up, centred on x = 0, from y = -52 to 50. */
export const sword = (blade = 'steel', hilt = 'gold') =>
  solid('M0 -54L10 -40V18H-10V-40Z', blade, { s: 0, r: 0, w: 0 }) +
  flat('M0 -54L10 -40V18H0Z', blade === 'cream' ? '#b8935a' : '#7f8da0') + line('M0 -42V14', 2, blade === 'cream' ? '#7a5628' : '#55606f') + line('M0 -54L10 -40V18H-10V-40Z', 5) +
  solid(box(-5, 24, 10, 18, 2), 'leather', { s: 3, r: 1.5, w: 4.5 }) + solid('M-23 15Q0 21 23 15L24 25Q0 30 -24 25Z', hilt, { s: 4, r: 2, w: 4.5 }) +
  solid(circle(0, 45, 7.5), hilt, { s: 4, r: 2, w: 4.5 });
/** The same, simple and bold, for emblems (on banners, badges and seals). */
export const mark = {
  sword: (c = INK) => flat('M0 -30L6 -22V8H15V15H4V27H-4V15H-15V8H-6V-22Z', c),
  swords: (c = INK) => g('rotate(42)', mark.sword(c)) + g('rotate(-42)', mark.sword(c)),
  bow: (c = INK) => line('M-14 -26Q22 0 -14 26', 7, c) + line('M-14 -26V26', 2.6, c) + line('M-24 0H22', 4, c) + flat('M30 0L16 -8V8Z', c),
  shield: (c = INK) => flat('M0 -26Q12 -18 24 -19Q26 14 0 29Q-26 14 -24 -19Q-12 -18 0 -26Z', c),
  crown: (c = INK) => flat('M-26 18L-29 -14L-13 1L0 -23L13 1L29 -14L26 18Z', c) + flat(box(-26, 21, 52, 7, 2), c),
  compass: (c = INK) => line(circle(0, 0, 22), 4, c) + flat(star(0, 0, 4, 31, 7), c),
  coins: (c = INK) => flat('M-12 -20H12L7 -10Q26 4 22 18Q19 26 0 26Q-19 26 -22 18Q-26 4 -7 -10Z', c),
  dagger: (c = INK) => flat('M0 -30L7 -18L5 6H15V13H5V28H-5V13H-15V6H-5L-7 -18Z', c),
  tower: (c = INK) => flat('M-20 -24H-11V-15H-5V-24H5V-15H11V-24H20V-6H15V26H-15V-6H-20Z', c),
  skull: (c = '#f5efe2') =>
    solid('M0 -24C18 -24 24 -10 22 3C21 10 15 12 14 16V24H-14V16C-15 12 -21 10 -22 3C-24 -10 -18 -24 0 -24Z', [c, c, '#cdbfa5'], { s: 4, r: 0, w: 4 }) +
    flat(circle(-9, 0, 6.5) + circle(9, 0, 6.5) + 'M0 7L4 14H-4Z', INK) + line('M-5 24V18M5 24V18', 2.6),
};
export const coin = (r = 40, face = mark.crown) =>
  solid(circle(4, 5, r), ['#c98f2c', '#a9691a', '#6f430f'], { s: 3, r: 0, w: 5 }) + solid(circle(0, 0, r), 'gold', { s: r * 0.14, r: r * 0.08, w: 5 }) +
  line(circle(0, 0, r * 0.76), r * 0.055, '#a9691a') + (face ? g(`scale(${r / 58})`, fade(0.9, face('#a5651a'))) : '');
const flatCoin = (x, y, r) => solid(`M${x - r} ${y}v13a${r} ${r * 0.46} 0 0 0 ${2 * r} 0v-13Z`, 'gold', { s: 6, r: 0, w: 4.5, hatch: false }) +
  solid(circle(x, y, r, r * 0.46), ['#fff3bd', '#f7cd58', '#cf9328'], { s: 2.5, r: 2, w: 4.5, hatch: false });
const pole = (x = 34, top = 10, end = 118) => solid(box(x - 4, top, 8, end - top, 3), 'wood', { s: 3, r: 1.5, w: 4.5 }) + solid(circle(x, top - 1, 7), 'gold', { s: 3, r: 2, w: 4.5 });
const PENNANT = 'M38 20Q62 8 84 20T122 16L108 38L120 60Q100 68 82 58T38 66Z';
const pennant = (tone, emblem = '') => g('rotate(-7 34 64)', pole(), solid(PENNANT, tone, { s: 8 }), line('M62 18Q58 38 64 60', 2.5, INK, 0.35), emblem);
const hung = (tone, emblem) =>
  solid(box(60, 6, 8, 116, 3), 'wood', { s: 3, r: 1.5, w: 4.5 }) + solid('M28 27H100V88L82 99L64 90L46 99L28 88Z', tone, { s: 8 }) + solid(box(18, 18, 92, 11, 5), 'wood', { s: 4, r: 2, w: 4.5 }) +
  solid(circle(18, 23.5, 7), 'gold', { s: 3, r: 2, w: 4 }) + solid(circle(110, 23.5, 7), 'gold', { s: 3, r: 2, w: 4 }) + solid(circle(64, 8, 7), 'gold', { s: 3, r: 2, w: 4 }) + g('translate(64 59) scale(.86)', emblem);
const WAX = (() => {
  const pts = [];
  for (let i = 0; i < 20; i++) {
    const t = (i / 20) * Math.PI * 2;
    const q = 53 + [3, -3, 2, -1, 4, -4, 1, -2, 3, -3][i % 10];
    pts.push([64 + Math.cos(t) * q, 64 + Math.sin(t) * q]);
  }
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const at = (p) => p.map((v) => v.toFixed(1)).join(' ');
  return `M${at(mid(pts[19], pts[0]))}${pts.map((p, i) => `Q${at(p)} ${at(mid(p, pts[(i + 1) % 20]))}`).join('')}Z`;
})();
/** A wax seal: the emblem pressed into it. */
export const wax = (tone, emblem) => {
  const [hi, mid, lo] = tone;
  return solid(WAX, tone, { s: 8, r: 5 }) + solid(circle(64, 64, 36), [mid, mid, lo], { s: 0, r: 0, w: 0 }) + line('M38 89A36 36 0 1 1 89 89', 4, lo) + line('M89 39A36 36 0 1 1 39 89', 3, hi, 0.8) +
    g('translate(65.5 65.5) scale(.9)', fade(0.75, emblem(hi))) + g('translate(64 64) scale(.9)', emblem(lo));
};
const sparkle = (x, y, r, c = '#fff7cf') => glow(x, y, r * 1.9, '#ffe27a', 0.7) + flat(star(x, y, 4, r, r * 0.24), c);

// ---------------------------------------------------------------- the entries

const helmet = () =>
  solid('M58 30C52 4 84 2 104 18C118 30 116 50 108 60C106 46 98 34 66 34Z', 'red', { s: 7 }) + line('M72 14Q92 18 100 40M66 22Q84 24 94 36', 2.4, INK, 0.4) +
  solid('M24 74C22 38 42 24 64 24C86 24 106 38 104 74L100 98C98 108 88 114 78 116L72 78H56L50 116C40 114 30 108 28 98Z', 'steel', { s: 9 }) +
  solid('M58 24H70V74L64 88L58 74Z', 'gold', { s: 4, r: 2, w: 4 }) + solid('M22 60Q64 46 106 60L105 72Q64 58 23 72Z', 'gold', { s: 4, r: 2, w: 4 }) +
  flat('M33 76Q44 70 54 74V83Q42 84 33 80ZM95 76Q84 70 74 74V83Q86 84 95 80Z', INK) + line('M38 92V104M90 92V104M46 94V108M82 94V108', 3, INK, 0.7);

const house = () =>
  solid('M88 20H103V52H88Z', 'stone', { s: 5 }) + solid(box(85, 14, 21, 9, 2), 'stone', { s: 3, r: 2, w: 4.5 }) + solid(poly([26, 62], [102, 62], [102, 112], [26, 112]), 'white', { s: 8 }) +
  line('M27 87H101M44 62V112M84 62V112', 6, '#6d4323') + solid('M52 112V86Q64 74 76 86V112Z', 'dark', { s: 4, r: 2 }) + solid(poly([64, 18], [118, 66], [106, 74], [64, 40], [22, 74], [10, 66]), 'red', { s: 7 }) +
  line('M34 58L41 65M46 47L53 54M82 47L75 54M94 58L87 65', 3, INK, 0.45);

const scroll = (seal = '') =>
  solid('M30 24H98V104H30Z', 'paper', { s: 8 }) + line('M44 44H84M44 56H84M44 68H72', 4, '#8a6a44') + solid(box(18, 12, 92, 17, 8), 'paper', { s: 6 }) + solid(box(18, 98, 92, 17, 8), 'paper', { s: 6 }) +
  line('M28 21H40M28 107H40', 3, INK, 0.35) + seal;

const handGlow = () => {
  const d = 'M44 116C40 98 24 84 16 68C12 58 24 54 30 62L42 76L34 34C32 22 46 20 49 31L56 58L56 20C56 8 71 8 72 20L74 56L82 26C85 15 98 18 96 30L90 64L98 52C104 44 115 50 111 60C104 78 100 96 88 104L88 116Z';
  return glow(66, 70, 62, '#b8f36a', 0.9) + solid(d, 'skin', { s: 8 }) + line('M40 80Q58 74 70 92M60 66Q74 70 86 66', 2.8, INK, 0.45) + solid(box(38, 104, 54, 18, 4), 'green', { s: 5 }) + solid('M60 66H72V78H84V90H72V102H60V90H48V78H60Z', ['#ffffff', '#d9ff96', '#7fbf3c'], { s: 3, r: 2, w: 4 });
};

const book = () =>
  solid('M22 26Q22 14 34 14H104V102H34Q22 102 22 112Z', 'purple', { s: 8 }) + solid('M34 100H102V113H34Q24 113 24 106Q24 100 34 100Z', 'paper', { s: 4, r: 0, w: 4 }) + line('M36 106H100', 2, INK, 0.5) +
  line('M34 16V100', 4, INK, 0.5) + solid('M104 14H88L104 30Z', 'gold', { s: 0, r: 2, w: 4 }) + solid('M104 102H88L104 86Z', 'gold', { s: 0, r: 2, w: 4 }) +
  solid(star(68, 58, 5, 28, 12), 'gold', { s: 5, r: 3 });

const crown = () =>
  solid('M22 96L12 38L40 60L64 20L88 60L116 38L106 96Z', 'gold', { s: 9, r: 4 }) + solid('M20 90Q64 80 108 90V110Q64 120 20 110Z', 'gold', { s: 6, r: 4 }) +
  [[12, 34, 8, 'red'], [64, 16, 9, 'blue'], [116, 34, 8, 'red']].map(([x, y, r, t]) => solid(circle(x, y, r), t, { s: 3.5, r: 2.5, w: 4.5 })).join('') +
  solid('M64 90L74 100L64 110L54 100Z', 'red', { s: 3, r: 2, w: 4 }) + solid(circle(34, 101, 5.5), 'blue', { s: 2, r: 2, w: 3.5 }) + solid(circle(94, 101, 5.5), 'blue', { s: 2, r: 2, w: 3.5 }) + line('M34 72L46 66M94 72L82 66', 3, '#fff3bd', 0.9);

const hammer = () =>
  solid(poly([20, 78], [58, 66], [108, 78], [108, 104], [66, 118], [20, 104]), 'stone', { s: 8 }) + line('M20 80L66 92L108 80M66 92V116', 3.5) + line('M34 98L46 101M80 101L94 97', 2.5, INK, 0.45) +
  g('translate(2 12) rotate(38 64 56) scale(.92)', solid(box(57, 28, 14, 74, 5), 'wood', { s: 5, extra: grain(57, 28, 14, 74, 3, false) }), solid('M34 8H88Q98 12 100 28L88 34H34Z', 'steel', { s: 8 }), solid(box(26, 5, 16, 32, 4), 'steel', { s: 5 }));

const bountyScroll = () =>
  g('rotate(-10 64 64)', scroll()) + g('translate(84 84) scale(.62)', coin(44));

const bell = () =>
  g('rotate(14 64 64)', solid(circle(64, 108, 11), 'bronze', { s: 4 }), solid('M64 22C88 22 92 44 93 66C94 82 104 88 108 98H20C24 88 34 82 35 66C36 44 40 22 64 22Z', 'gold', { s: 10, r: 5 }), line('M34 82Q64 90 94 82', 3.5, '#a9691a'), line('M50 38Q46 52 46 68', 5, '#fff6cc', 0.9),
    solid(circle(64, 15, 9), 'bronze', { s: 4 })) + line('M10 50Q4 64 10 78M118 44Q125 58 120 72', 4.5, INK, 0.8);

export const sunFace = (x, y, r) =>
  solid(star(x, y, 12, r, r * 0.68), 'gold', { s: r * 0.08, r: r * 0.05, w: 4 }) + solid(circle(x, y, r * 0.62), ['#fff6c4', '#fbd25a', '#d99227'], { s: r * 0.1, r: r * 0.07, w: 4 });

const bootDust = () =>
  solid(circle(18, 100, 11), 'white', { s: 4, r: 0, w: 4 }) + solid(circle(34, 108, 9), 'white', { s: 3, r: 0, w: 4 }) + line('M6 62H26M2 76H22', 4.5) +
  solid('M46 14H86L84 58Q86 70 104 74Q120 78 118 98V104H44Q40 70 46 14Z', 'leather', { s: 8 }) + solid('M42 100H119V112Q100 117 78 112H42Z', 'dark', { s: 4, r: 2 }) + solid('M42 10H90V28Q66 34 42 28Z', 'wood', { s: 5 }) +
  line('M64 42L82 46M63 54L81 58M66 66L84 69', 4, '#f3e2b8');

const sack = () =>
  solid('M44 38C16 62 10 88 22 106C32 120 96 120 106 106C118 88 112 62 84 38Z', 'leather', { s: 11 }) + solid('M42 34L32 14Q48 20 64 12Q80 20 96 14L86 34Z', 'leather', { s: 6 }) + solid(box(38, 31, 52, 11, 5), 'gold', { s: 4, r: 2, w: 4.5 }) +
  line('M34 64Q26 78 30 92', 4, '#d6a068', 0.7) + g('translate(66 80) scale(.56)', coin(40));

const heart = () => solid('M64 114C22 82 10 62 12 42C14 20 46 10 64 36C82 10 114 20 116 42C118 62 106 82 64 114Z', 'red', { s: 11, r: 5 }) + line('M28 48Q28 32 42 31', 7, '#ffd3c0', 0.95);

const goldPile = () => [104, 86, 68].map((y) => flatCoin(86, y - 6, 34)).join('') + [106, 88, 70, 52, 34].map((y) => flatCoin(44, y - 4, 36)).join('') + line('M26 26Q38 18 54 20', 4, '#fffbe0', 0.9);

const dayDial = () => solid(circle(64, 64, 54), 'gold', { s: 7 }) + clip(circle(64, 64, 41), flat(box(0, 0, 64, 128), '#8cc4ee'), flat(box(64, 0, 64, 128), '#2a3b70'), sunFace(64, 64, 36), flat('M64 0H128V128H64Z', '#2a3b70')) +
  clip('M64 0H128V128H64Z', solid('M66 34A30 30 0 1 1 66 94A38 38 0 0 0 66 34Z', 'white', { s: 5, r: 0, w: 4 })) + line(circle(64, 64, 41), 4.5) + line('M64 23V105', 4);

const lightning = () =>
  solid('M66 52L34 92H56L42 124L94 76H70L88 52Z', 'flame', { s: 6 }) + solid('M30 66C8 66 6 40 26 36C28 14 58 8 68 24C84 12 106 22 104 40C124 44 120 66 100 66Z', ['#c9d2e6', '#7f8cab', '#48536f'], { s: 9 }) + line('M34 44Q38 30 52 28', 5, '#f2f6ff', 0.8);
const fist = () =>
  solid('M64 4Q76 20 92 16Q88 30 108 34Q100 44 118 62Q104 70 112 92Q96 92 90 112Q64 124 38 112Q32 92 16 92Q24 70 10 62Q28 44 20 34Q40 30 36 16Q52 20 64 4Z', 'flame', { s: 7 }) +
  solid('M36 56Q36 40 48 42Q52 34 61 38Q70 33 76 40Q90 38 91 52L92 76Q90 88 82 92V112H48V92Q36 84 36 56Z', 'skin', { s: 8 }) + line('M49 44V60M62 40V60M76 42V60M38 62Q64 70 82 62Q92 66 84 76L62 78', 3.6) + solid(box(44, 98, 42, 16, 4), 'leather', { s: 4 });
const arrow = (x, y) => g(`translate(${x} ${y}) rotate(28)`, line('M0 -34V26', 9), line('M0 -34V26', 4.5, '#c98f56'), solid('M0 42L10 22H-10Z', 'steel', { s: 4, r: 2, w: 4 }), solid('M0 -28L-12 -40V-52L0 -42L12 -52V-40Z', 'red', { s: 4, r: 2, w: 4 }));
const candle = () => {
  const leaf = (a, r) => g(`translate(64 68) rotate(${a}) translate(0 ${r})`, solid('M0 -13Q11 0 0 14Q-11 0 0 -13Z', 'green', { s: 3, r: 2, w: 3.6 }));
  return glow(64, 40, 46, '#ffd86a', 0.95) + line('M60 118A50 50 0 0 1 22 40M68 118A50 50 0 0 0 106 40', 6, '#4b3417') + [28, 52, 76, 100, 122].map((a) => leaf(a, 50) + leaf(-a, 50)).join('') +
    solid('M50 58H78V104H50Z', 'white', { s: 7 }) + line('M64 58V48', 4) + solid('M64 14Q80 34 64 50Q48 34 64 14Z', 'flame', { s: 4, r: 3 }) + solid(box(42, 100, 44, 12, 5), 'gold', { s: 4, r: 2.5 });
};
const eye = () => star(64, 64, 8, 60, 34);

// The dock's five: cream and bronze, to read on dark oak.
const tools = () =>
  g('translate(64 66) rotate(43)', solid(box(-7, -30, 14, 84, 5), 'leather', { s: 5, w: 4.5 }), solid('M-32 -52H20Q34 -50 36 -34L22 -28H-32Z', 'steel', { s: 7, w: 4.5 }), solid(box(-38, -55, 14, 30, 4), 'steel', { s: 5, w: 4.5 })) +
  g('translate(64 66) rotate(-43)', solid(box(-7, 18, 14, 40, 6), 'leather', { s: 5, w: 4.5 }), line('M0 20V4', 11), line('M0 20V4', 5, '#bcc7d3'), solid('M0 -62L24 -8Q0 8 -24 -8Z', 'steel', { s: 7, w: 4.5 }), line('M0 -48V-10', 2.4, INK, 0.4));
const creamFlag = () =>
  g('rotate(-14 40 70)', solid(box(27, 8, 9, 112, 4), 'cream', { s: 4, r: 2, w: 4.5 }), solid(circle(31.5, 8, 8), 'brass', { s: 3, r: 2, w: 4.5 }), solid('M37 18Q60 6 82 20T124 18L108 41L124 64Q102 72 82 62T37 66Z', 'cream', { s: 9, w: 4.5 }), line('M64 17Q58 40 66 62M92 23Q88 42 94 64', 2.6, INK, 0.32));
const spellScroll = () =>
  g('rotate(9 64 64)', solid('M36 26H92Q88 60 96 100H40Q32 60 36 26Z', 'cream', { s: 8, w: 4.5 }), line('M50 44H80M50 57H82M52 70H82M53 83H74', 4.2, '#7a5628'), solid(box(26, 12, 76, 18, 9), 'cream', { s: 6, w: 4.5 }), solid(box(32, 94, 76, 18, 9), 'cream', { s: 6, w: 4.5 })) +
  sparkle(17, 50, 15) + sparkle(112, 38, 13) + sparkle(110, 84, 10) + sparkle(20, 92, 9);
const heroShield = () => {
  const d = 'M64 8Q86 20 112 18Q120 84 64 122Q8 84 16 18Q42 20 64 8Z';
  return solid(d, 'brass', { s: 8, w: 5 }) + g('translate(64 63) scale(.78) translate(-64 -63)', solid(d, 'dark', { s: 8, r: 0, w: 5 })) +
    clip('M64 24Q82 33 101 32Q106 78 64 107Q22 78 27 32Q46 33 64 24Z', solid('M26 112Q28 74 64 74Q100 74 102 112Z', 'cream', { s: 7, w: 4.5 })) + solid(circle(64, 54, 17, 19), 'cream', { s: 6, w: 4.5 });
};
const pouch = () =>
  solid('M46 42C20 62 12 88 24 104C34 116 94 116 104 104C116 88 108 62 82 42Z', 'cream', { s: 10, w: 5 }) + solid('M44 38L34 18Q50 24 64 15Q78 24 94 18L84 38Z', 'cream', { s: 5, w: 4.5 }) + solid(box(40, 35, 48, 10, 5), 'brass', { s: 3, r: 2, w: 4.5 }) + g('translate(64 78) scale(.56)', coin(42));
const keep = () =>
  solid('M16 18H30V28H38V18H50V54H78V18H90V28H98V18H112V50H106V114H22V50H16Z', 'cream', { s: 8, w: 5 }) + solid('M50 114V84Q64 66 78 84V114Z', 'dark', { s: 4, r: 0, w: 4.5 }) + solid('M46 46H53V54H60V46H68V54H75V46H82V62H46Z', 'cream', { s: 4, r: 2, w: 4 }) +
  line('M31 44V60M97 44V60', 6) + line('M24 78H38M30 94H44M90 86H104M84 100H98', 3, INK, 0.4) + line('M57 92V114M64 88V114M71 92V114', 2.6, '#8c6a3c');

export const icons = {
  'bk-attack': pennant('red', g('translate(74 39) rotate(38) scale(.78)', mark.sword('#fff1d2'))),
  'bk-defend': hung('gold', mark.shield('#8a4a18') + g('scale(.5)', mark.tower('#f7cd58'))),
  'bk-explore': hung('paper', mark.compass('#7a3a1e')),
  'bk-fear': g('rotate(-7 34 64)', pole(), solid('M38 20Q62 8 84 20T122 16L112 26L120 34L108 40L118 50L106 52L112 64Q96 62 82 58L74 66L66 60L52 68L38 66Z', 'black', { s: 8 }), g('translate(72 38) scale(.72)', mark.skull())),
  'in-bounty': pennant('red', g('translate(76 39) scale(.5)', coin(38, null))),
  'in-explore': solid(circle(64, 64, 54), 'bronze', { s: 7 }) + solid(circle(64, 64, 40), 'paper', { s: 5, r: 0, w: 4 }) + flat(star(64, 64, 4, 26, 7, -45), '#b9924f') + g('rotate(28 64 64)', solid('M64 24L74 64H54Z', 'red', { s: 3, r: 2, w: 4 }), solid('M64 104L74 64H54Z', 'steel', { s: 3, r: 2, w: 4 })) + solid(circle(64, 64, 6), 'gold', { s: 2, r: 1.5, w: 4 }),
  'in-fight': g('translate(64 64) rotate(44) scale(1.12)', sword()) + g('translate(64 64) rotate(-44) scale(1.12)', sword()),
  'in-flee': bootDust(),
  'in-greed': g('translate(62 62)', coin(52)),
  'in-home': house(),
  'in-shop': sack(),
  'res-bell': bell(),
  'res-day-dial': dayDial(),
  'res-gold': goldPile(),
  'res-heart': heart(),
  'seal-bad': wax(['#ffc27a', '#dd7a24', '#87400e'], (c) => mark.shield(c)),
  'seal-good': wax(['#fff0a8', '#ecb53a', '#96600f'], (c) => flat(star(0, 0, 10, 30, 17), c)),
  'seal-neutral': wax(['#e3ddd2', '#a79a88', '#5f5344'], (c) => flat('M-20 26Q-18 -8 20 -28Q24 4 -8 14L-14 28Z', c)),
  'seal-threat': wax(['#ff9d80', '#cb3526', '#6f1511'], (c) => mark.swords(c)),
  'ui-btn-bounty': creamFlag(),
  'ui-btn-build': tools(),
  'ui-btn-heroes': heroShield(),
  'ui-btn-realm': keep(),
  'ui-btn-spells': spellScroll(),
  'ui-btn-sell': pouch(),
  'ui-btn-ship': skyShip(),
  'ui-btn-targets': targetRing(),
  'ui-btn-wave': g('translate(64 64) rotate(44) scale(1.1)', sword('cream', 'brass')) + g('translate(64 64) rotate(-44) scale(1.1)', sword('cream', 'brass')),
};

/** Sky Isles: the ship under her balloon, and the ring that marks a target. */
function skyShip() {
  const ropes = ['M36 52L44 88', 'M92 52L84 88', 'M64 58V88'].map((d) => `<path d="${d}" fill="none" stroke="#33200f" stroke-width="5" stroke-linecap="round"/>`).join('');
  return ropes + solid('M10 36Q12 10 64 10Q116 10 118 36Q116 62 64 62Q12 62 10 36Z', 'cream', { s: 8 }) + ['M40 12Q26 36 40 60L54 62Q44 36 54 10Z', 'M88 12Q102 36 88 60L74 62Q84 36 74 10Z'].map((d) => solid(d, 'red', { s: 4, r: 0, w: 4 })).join('') + solid('M22 86H106L94 114Q64 122 34 114Z', 'brass', { s: 7 });
}
function targetRing() {
  const ticks = ['M64 6V30', 'M64 98V122', 'M6 64H30', 'M98 64H122'];
  const ring = (w, c) => `<circle cx="64" cy="64" r="38" fill="none" stroke="${c}" stroke-width="${w}"/>` + ticks.map((d) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`).join('');
  return ring(22, '#33200f') + ring(11, '#ecd6a0') + solid('M64 50A14 14 0 1 1 63.9 50Z', 'red', { s: 5 });
}

export const spells = {
  'sp-bless': glow(64, 60, 62, '#ffe27a', 0.9) + g('translate(64 62) scale(1.08)', sword()) + ['M42 70Q40 58 64 52T88 30L92 42Q86 58 66 64T46 84Z', 'M46 40Q44 30 62 24L70 32Q56 36 54 46Z'].map((d) => solid(d, 'gold', { s: 4, r: 2.5, w: 4 })).join('') + sparkle(22, 30, 14) + sparkle(106, 84, 13) + sparkle(28, 92, 9),
  'sp-call-to-arms': g('translate(-2 2)', solid('M12 34Q10 88 52 92Q88 92 98 58L74 44Q70 62 54 62Q36 60 34 30Z', 'white', { s: 9 }), solid('M68 48Q84 30 90 6Q116 22 122 52Q112 66 96 68Q86 54 68 48Z', 'gold', { s: 7, r: 4 }), solid('M90 6Q116 22 122 52Q106 46 98 34Q90 22 90 6Z', 'dark', { s: 3, r: 0, w: 4.5 }), solid('M8 22Q20 14 36 18L37 36Q22 34 11 40Z', 'gold', { s: 4, r: 3 }), solid('M34 58L50 61L48 92L28 84Z', 'gold', { s: 4, r: 3, w: 4.5 }), solid('M24 82Q42 92 56 90L58 120L44 110L28 118Z', 'red', { s: 6 })),
  'sp-heal': handGlow(),
  'sp-lightning': lightning(),
  'sp-rage': fist(),
  'sp-rain-of-arrows': g('translate(6 10) scale(.88)', arrow(98, 44), arrow(62, 62), arrow(32, 40), arrow(92, 92)),
  'sp-resurrect': candle(),
  'sp-reveal': glow(64, 64, 64, '#ffe27a', 0.7) + solid(eye(), 'gold', { s: 6 }) + solid('M20 64Q64 22 108 64Q64 106 20 64Z', 'white', { s: 6, r: 0 }) + solid(circle(64, 64, 18), 'blue', { s: 5 }) + flat(circle(64, 64, 8), INK) + flat(circle(58, 57, 5), '#fff'),
  'sp-royal-decree': scroll(g('translate(64 58) scale(.72)', mark.crown('#b5701c')) + g('translate(50 66) scale(.52)', wax(['#ff9d80', '#cb3526', '#6f1511'], () => ''))).replace(/<path d="M44 44H84M44 56H84M44 68H72"[^>]*>/, ''),
  'sp-sanctuary': solid('M34 104V54Q36 30 64 28Q92 30 94 54V104H76V60Q74 48 64 48Q54 48 52 60V104Z', 'stone', { s: 7 }) + line('M34 70H52M76 70H94M35 88H52M76 88H94M44 40L54 52M84 40L74 52M64 28V48', 3) + sparkle(64, 80, 17) +
    `<path d="M8 104A56 78 0 0 1 120 104Z" fill="#ffe27a" fill-opacity=".22" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>` + line('M22 82Q26 50 48 36', 6, '#fffbe0', 0.9) + solid(box(6, 102, 116, 13, 6), 'gold', { s: 5 }),
};
