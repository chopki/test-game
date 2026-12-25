/** The interface's own pieces: buttons, frames, badges and dials. Each entry: [width, height, drawing, options]. Frames meant
    for `border-image` say where they are cut in SLICES (style.css uses the same numbers). */
import { INK, box, circle, clip, cog, flat, g, glow, grain, line, solid, star, studs } from './kit.mjs';
import { coin, mark, sunFace } from './icons.mjs';

/** A bronze-rimmed medallion with an enamel face. */
const medal = (face, art = '', { rim = 'bronze', k = 12 } = {}) =>
  solid(circle(64, 64, 58), rim, { s: 6, r: 3.5 }) + studs(64, 64, 51, k, 3) + solid(circle(64, 64, 43), face, { s: 6, r: 4, w: 4.5 }) + art;
const stamp = (d, colour, shade) => flat(d, shade).replace('<path', '<path transform="translate(2.5 3.5)"') + flat(d, colour) + line(d, 4.5);
const CHECK = 'M38 64L50 53L60 66L82 38L95 48L62 90Z';
const CROSS = 'M45 35L64 53L83 35L94 46L75 64L94 83L83 94L64 75L45 94L34 83L53 64L34 46Z';
const PAUSE = box(42, 38, 16, 52, 4) + box(70, 38, 16, 52, 4);
const PLAY = 'M48 36Q48 32 53 35L93 60Q97 64 93 68L53 93Q48 96 48 92Z';

const CREST = 'M64 8Q86 20 112 18Q120 84 64 122Q8 84 16 18Q42 20 64 8Z';
const crest = (tone, art, x = 1) => solid(CREST, 'gold', { s: 7 }) + g('translate(64 63) scale(.8) translate(-64 -63)', solid(CREST, tone, { s: 8, r: 4 })) + g(`translate(64 60) scale(${x})`, art);
const lozenge = (tone, art) => solid('M64 6L122 64L64 122L6 64Z', 'gold', { s: 6 }) + solid('M64 22L106 64L64 106L22 64Z', tone, { s: 6, w: 4 }) + g('translate(64 64) scale(.98)', art);
const cream = (m) => g('translate(2 2.5)', m(INK)) + m('#fff1d2');

/** Corner plates for a wooden frame `w` × `h`: a riveted brass quarter at each corner. */
const plates = (w, h, q = 30, tone = 'gold') =>
  [[0, 0, 1, 1], [w, 0, -1, 1], [0, h, 1, -1], [w, h, -1, -1]]
    .map(([x, y, sx, sy]) => g(`translate(${x} ${y}) scale(${sx} ${sy})`, solid(`M3 11Q3 3 11 3H${q}Q${q - 3} ${q * 0.55} ${q * 0.6} ${q * 0.6}Q${q * 0.55} ${q - 3} 3 ${q}Z`, tone, { s: 0, r: 0, w: 4 }), `<circle cx="13" cy="13" r="3.6" fill="#fff0b8" stroke="${INK}" stroke-width="2"/>`))
    .join('');
/** A wooden frame round a face; `t` thick. */
const frame = (w, h, { t = 13, r = 14, wood = 'wood', face = 'paper', plate = 'gold', q = 30, faceLine = 4 } = {}) =>
  solid(box(3, 3, w - 6, h - 6, r), wood, { s: 5, r: 3, w: 5, hatch: false }) + line(`M${r + q} ${3 + t * 0.55}H${w - r - q}M${r + q} ${h - 3 - t * 0.55}H${w - r - q}M${3 + t * 0.55} ${r + q}V${h - r - q}M${w - 3 - t * 0.55} ${r + q}V${h - r - q}`, 1.8, INK, 0.35) +
  (face ? solid(box(3 + t, 3 + t, w - 6 - 2 * t, h - 6 - 2 * t, Math.max(3, r - 6)), face, { s: 0, r: 0, w: faceLine }) : '') + (plate ? plates(w, h, q, plate) : '');

/** Where each border-image frame is cut (px in the finished picture). */
export const SLICES = { 'ui-frame-panel': 48, 'ui-btn-wax-primary': '40 60', 'ui-btn-leather-secondary': '40 60', 'ui-btn-paper': '40 60', 'ui-tray-tab-pill': '40 60 0', 'ui-bar-trough': '20 26', 'ui-plank': '48 72' };

const button = (tone, stitch, plate) =>
  solid(box(3, 3, 250, 98, 20), 'gold', { s: 5, r: 3, hatch: false }) + solid(box(12, 12, 232, 80, 13), tone, { s: 6, r: 4, w: 4.5, hatch: false }) +
  `<path d="${box(21, 21, 214, 62, 8)}" fill="none" stroke="${stitch}" stroke-width="2.4" stroke-dasharray="8 6" opacity=".75"/>` +
  (plate ? [[13, 13], [243, 13], [13, 91], [243, 91]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.5" fill="#fff0b8" stroke="${INK}" stroke-width="2.4"/>`).join('') : '');

const dial = () => {
  const stars = [[150, 60], [186, 92], [140, 104], [204, 130], [170, 160], [146, 190], [188, 188], [160, 82]].map(([x, y], i) => flat(star(x, y, 4, i % 2 ? 5 : 8, 1.8), '#fff3bd')).join('');
  return solid(circle(128, 128, 120), 'gold', { s: 10, r: 6, w: 8 }) + studs(128, 128, 108, 24, 4.5, 7.5) +
    clip(circle(128, 128, 94), flat(box(0, 0, 128, 256), '#8ccaf0'), flat('M0 176Q60 150 128 172V256H0Z', '#8fbb52'), flat('M0 200Q70 176 128 196V256H0Z', '#67983c'), g('translate(70 116)', sunFace(0, 0, 50)),
      flat(box(128, 0, 128, 256), '#263768'), flat('M128 172Q190 152 256 180V256H128Z', '#1c3a4c'), flat('M128 196Q190 178 256 204V256H128Z', '#142b38'), stars, glow(180, 116, 56, '#cfe0ff', 0.5), solid('M168 80A38 38 0 1 1 152 142A34 34 0 0 0 168 80Z', ['#ffffff', '#f4ecd2', '#c3b48e'], { s: 5, r: 3, w: 5 })) +
    line('M128 34V222', 6) + line(circle(128, 128, 94), 8);
};

export const hud = {
  'ui-badge-accept': [128, 128, medal('green', stamp(CHECK, '#fffbea', '#2c4a18'))],
  'ui-badge-decline': [128, 128, medal('red', stamp(CROSS, '#fffbea', '#6b1610'))],
  'ui-btn-confirm-check': [128, 128, medal('green', stamp(CHECK, '#fffbea', '#2c4a18'), { rim: 'gold' })],
  'ui-btn-cancel-cross': [128, 128, medal('red', stamp(CROSS, '#fffbea', '#6b1610'), { rim: 'gold' })],
  'ui-btn-pause': [128, 128, medal('paper', stamp(PAUSE, '#7a4a24', '#cfac72'), { rim: 'gold' })],
  'ui-btn-play': [128, 128, medal('green', stamp(PLAY, '#fffbea', '#2c4a18'), { rim: 'gold' })],
  'ui-btn-round': [128, 128, medal('paper', '', { rim: 'gold' })],
  'ui-btn-cog': [128, 128, solid(cog(64, 64, 10, 62, 49), 'bronze', { s: 6 }) + solid(circle(64, 64, 41), 'paper', { s: 6, r: 4, w: 4.5 }) + line(circle(64, 64, 34), 1.8, '#a9813f', 0.8)],
  'ui-btn-cog-red': [128, 128, solid(cog(64, 64, 10, 62, 49), 'gold', { s: 6 }) + solid(circle(64, 64, 41), 'red', { s: 7, r: 5, w: 4.5 }) + line(circle(64, 64, 34), 1.8, '#ffc9a8', 0.7)],
  'ui-btn-wax-primary': [256, 104, button('red', '#ffc9a8', true), { soft: true, out: 512 }],
  'ui-btn-leather-secondary': [256, 104, button('leather', '#e9bd78', true), { soft: true, out: 512 }],
  'ui-btn-paper': [256, 104, solid(box(3, 3, 250, 98, 20), 'wood', { s: 5, r: 3, hatch: false }) + solid(box(11, 11, 234, 82, 14), 'paper', { s: 6, r: 4, w: 4.5, hatch: false }), { soft: true, out: 512 }],
  'ui-plank': [320, 112, solid('M8 10L30 5L160 9L292 4L313 11L316 50L311 98L290 107L160 102L28 108L9 101L4 60Z', 'dark', { s: 6, r: 4 }) + solid('M17 18L160 16L303 18L305 56L302 94L160 93L18 95L15 54Z', 'paper', { s: 5, r: 4, w: 4 }) +
      [[27, 28], [293, 28], [27, 84], [293, 84]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="#efb93f" stroke="${INK}" stroke-width="2.6"/>`).join(''), { out: 640 }],
  'ui-frame-panel': [192, 192, frame(192, 192, { t: 11, r: 18, q: 32, wood: 'wood', face: '' }), { soft: true, out: 288, hole: box(14, 14, 164, 164, 12) }],
  'ui-cat-defence': [128, 128, lozenge('blue', cream(mark.tower))],
  'ui-cat-economy': [128, 128, lozenge('leather', g('translate(2 2.5)', mark.coins(INK)) + mark.coins('#f7cd58'))],
  'ui-cat-melee': [128, 128, lozenge('red', cream(mark.swords))],
  'ui-cat-ranged': [128, 128, lozenge('green', cream(mark.bow))],
  'ui-cat-stealth': [128, 128, lozenge('purple', cream(mark.dagger))],
  'ui-chip-gold-blank': [128, 128, g('translate(62 62)', coin(56, null)) + line('M28 48Q38 28 58 24', 6, '#fffbe0', 0.9)],
  'ui-dock-slot-frame': [160, 160, frame(160, 160, { t: 13, r: 22, q: 34, plate: 'bronze' })],
  'ui-dock-slot-active': [160, 160, frame(160, 160, { t: 13, r: 22, q: 40, wood: 'gold', face: ['#fff7c8', '#ffe08a', '#e9b23e'], plate: 'red' }) + ''],
  'ui-filter-all': [128, 128, crest('night', g('translate(2 2.5)', mark.crown(INK)) + mark.crown('#f7cd58'), 1.1)],
  'ui-filter-rangers': [128, 128, crest('green', cream(mark.bow), 1.15)],
  'ui-filter-rogues': [128, 128, crest('purple', cream(mark.dagger), 1.2)],
  'ui-filter-warriors': [128, 128, crest('red', cream(mark.sword), 1.2)],
  'ui-herald-scroll-end': [40, 176, solid(box(9, 20, 22, 136, 6), 'wood', { s: 6, extra: grain(9, 20, 22, 136, 3, false) }) + [30, 132].map((y) => solid(box(5, y, 30, 14, 5), 'gold', { s: 4, r: 2.5, w: 4 })).join('') + solid(circle(20, 13, 10), 'gold', { s: 4, r: 3, w: 4.5 }) + solid(circle(20, 163, 10), 'gold', { s: 4, r: 3, w: 4.5 }), { out: 60 }],
  'ui-icon-eye-look': [128, 128, solid('M4 64Q64 6 124 64Q64 122 4 64Z', 'white', { s: 7, r: 0, w: 7 }) + solid(circle(64, 64, 26), 'blue', { s: 7, r: 4, w: 6 }) + flat(circle(64, 64, 12), INK) + flat(circle(55, 54, 7), '#fff')],
  'ui-icon-heal-plus': [128, 128, solid('M44 12H84V44H116V84H84V116H44V84H12V44H44Z', 'green', { s: 9, r: 5, w: 7 })],
  'ui-icon-gear': [128, 128, solid(cog(64, 64, 8, 58, 42) + circle(64, 64, 17), 'iron', { s: 7, rule: 'evenodd', w: 6 })],
  'ui-icon-help': [128, 128, solid('M34 46Q34 14 66 14Q98 14 98 44Q98 60 82 68Q76 72 76 82H54Q52 62 66 54Q74 50 74 43Q74 34 66 34Q57 34 57 46Z', 'iron', { s: 7, w: 6 }) + solid(circle(65, 101, 13), 'iron', { s: 5, w: 6 })],
  'ui-sheet-handle': [192, 48, solid(box(26, 15, 140, 18, 9), 'gold', { s: 5, r: 3 }) + solid(box(74, 10, 44, 28, 10), 'bronze', { s: 6, r: 3 }) + [24, 168].map((x) => solid(circle(x, 24, 18), 'gold', { s: 6, r: 3 }) + `<circle cx="${x}" cy="24" r="5" fill="#fff0b8" stroke="${INK}" stroke-width="2.6"/>`).join('') + line('M86 17V31M96 17V31M106 17V31', 2.6, INK, 0.6), { out: 288 }],
  'ui-top-bar-rivet': [64, 64, solid('M4 12Q4 4 12 4H58Q54 26 34 34Q26 54 4 58Z', 'gold', { s: 0, r: 4, w: 5 }) + line('M12 40Q22 34 26 26Q34 22 40 12', 2.6, '#a9691a') + `<circle cx="17" cy="17" r="6" fill="#fff0b8" stroke="${INK}" stroke-width="3"/>`, { out: 96 }],
  'ui-top-crest-shield': [128, 128, solid(CREST, 'gold', { s: 7 }) + g('translate(64 63) scale(.8) translate(-64 -63)', solid(CREST, 'red', { s: 8, r: 4, extra: flat('M64 0H130V130H64Z', '#f3e2b8') }), line('M64 10V120', 4)) + g('translate(64 60) scale(1.18)', solid('M-20 -26H-10V-17H-5V-26H5V-17H10V-26H20V-7H15V27H-15V-7H-20Z', 'stone', { s: 5, r: 3, w: 4 }), flat('M-6 27V14Q0 6 6 14V27Z', INK))],
  'ui-top-day-dial': [256, 256, dial(), { out: 288 }],
  'ui-top-dial-hand': [256, 256, solid('M128 20L143 62L134 74V132H122V74L113 62Z', 'red', { s: 5, r: 3, w: 6 }) + solid(circle(128, 128, 20), 'gold', { s: 6, r: 4, w: 7 }) + solid(circle(128, 128, 7), 'red', { s: 2, r: 1.5, w: 4 })],
  'ui-top-wave-wedge': [128, 128, solid('M122 64L56 118V86H8V42H56V10Z', 'blue', { s: 9, r: 5, w: 8 })],
  'ui-tray-card-frame': [224, 300, frame(224, 300, { t: 11, r: 20, q: 34, plate: 'bronze' }) + solid('M24 26Q24 24 28 24H196Q200 24 200 28V170H24Z', ['#d8ecf6', '#b9dcec', '#8fbdd0'], { s: 0, r: 0, w: 4, hatch: false, extra: flat('M20 140Q70 112 120 132T210 124V180H20Z', '#b5cf74') + flat('M20 158Q90 138 204 156V180H20Z', '#8fb850') }) +
      solid('M22 246H202V278Q202 282 196 282H28Q22 282 22 278Z', 'dark', { s: 5, r: 3, w: 4, hatch: false }), { out: 224 }],
  'ui-tray-tab-pill': [192, 80, solid('M4 86V28Q4 4 28 4H164Q188 4 188 28V86Z', 'wood', { s: 5, r: 3, hatch: false }) + solid('M14 90V30Q14 14 30 14H162Q178 14 178 30V90Z', 'paper', { s: 0, r: 4, w: 4 }), { soft: true, out: 384 }],
  'ui-bar-trough': [192, 48, solid('M4 24L16 5H176L188 24L176 43H16Z', 'iron', { s: 4, r: 3, w: 5, hatch: false }) + solid(box(17, 12, 158, 24, 5), ['#3a2414', '#2a180d', '#1b0f07'], { s: 0, r: 0, w: 3 }), { soft: true, out: 288 }],
  'ui-medal-frame': [128, 128, solid(circle(64, 64, 60), 'gold', { s: 6 }) + solid(circle(64, 64, 49), ['#d8ecf6', '#c3e1ee', '#9cc7d8'], { s: 0, r: 0, w: 4.5, extra: flat('M0 78Q40 60 74 74T128 70V128H0Z', '#b5cf74') + flat('M0 94Q60 78 128 92V128H0Z', '#8fb850') })],
  'ui-ring-iron': [160, 160, solid(circle(80, 80, 77) + circle(80, 80, 69), 'gold', { s: 4, r: 2, w: 4, rule: 'evenodd', hatch: false }) + solid(circle(80, 80, 55) + circle(80, 80, 49), 'gold', { s: 3, r: 2, w: 4, rule: 'evenodd', hatch: false }), { soft: true }],
  'ui-rail-wood': [256, 128, flat(box(0, 0, 256, 128), '#7d4e29') + [0, 1, 2].map((i) => flat(box(0, i * 43, 256, 43), ['#8f5c33', '#80502b', '#6f4423'][i]) + grain(0, i * 43, 256, 40, 5) + grain(110, i * 43 + 3, 150, 34, 4) + line(`M0 ${i * 43}H256`, 4) + line(`M0 ${i * 43 + 4}H256`, 2, '#c08a55', 0.8)).join(''), { soft: true, out: 384 }],
};
