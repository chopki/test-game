/** The interface's own pieces: buttons, frames, badges and dials. Each entry: [width, height, drawing, options]. Frames meant
    for `border-image` say where they are cut in SLICES (style.css uses the same numbers). */
import { INK, box, circle, clip, cog, flat, g, glow, grain, line, solid, star, studs } from './kit.mjs';
import { coin, mark, sunFace, sword } from './icons.mjs';

/** A bronze-rimmed medallion with an enamel face. */
const medal = (face, art = '', { rim = 'brass', k = 12 } = {}) =>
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

/** A bronze L bracket with its bolt, for the corner of an oak frame (`a` long, `t` wide). */
const bracket = (a, t) => solid(`M1 7Q1 1 7 1H${a}L${a - 5} ${t}H${t + 5}Q${t} ${t} ${t} ${t + 5}V${a - 5}L1 ${a}Z`, ['#b98d5a', '#84603c', '#4a2e18'], { s: 2.5, r: 1.8, w: 2.6, hatch: false }) + `<circle cx="${t / 2 + 0.5}" cy="${t / 2 + 0.5}" r="3.4" fill="#f3d6a0" stroke="${INK}" stroke-width="1.6"/>`;
const corners = (w, h, art) => [[0, 0, 1, 1], [w, 0, -1, 1], [0, h, 1, -1], [w, h, -1, -1]].map(([x, y, sx, sy]) => g(`translate(${x} ${y}) scale(${sx} ${sy})`, art)).join('');
/** A carved oak frame, bronze beads along both its edges and a bracket on each corner; clear in the middle. */
const oakFrame = (w, h, t = 17, a = 36) => {
  const ring = (i) => box(i, i, w - 2 * i, h - 2 * i, Math.max(2, 7 - i / 3));
  return solid(`${ring(1.5)} ${ring(t)}`, 'oak', { s: 2, r: 0, w: 0, hatch: false, rule: 'evenodd' }) + line(ring(t * 0.5), 1.4, '#2a180d', 0.55) + line(ring(3.6), 2.6, '#a87c48') + line(ring(t - 2.6), 2.4, '#8a6238') + line(ring(1.4), 2.8) + line(ring(t), 2.6) + corners(w, h, bracket(a, t + 1));
};
/** A dark plate let into the oak, its rim bronze. */
const inset = (w, h, fill = ['#4a3120', '#38230f', '#21140a']) =>
  solid(box(1.5, 1.5, w - 3, h - 3, 9), 'brass', { s: 2, r: 1.5, w: 2.6, hatch: false }) + solid(box(6, 6, w - 12, h - 12, 6), 'oak', { s: 0, r: 0, w: 2.4, hatch: false }) + solid(box(9.5, 9.5, w - 19, h - 19, 5), fill, { s: 0, r: 0, w: 2, hatch: false });

/** Where each border-image frame is cut (px in the finished picture). */
export const SLICES = { 'ui-frame-panel': 96, 'ui-inset-oak': 40, 'ui-plaque-day': '30 76', 'ui-dock-slot-frame': 60, 'ui-dock-slot-active': 60, 'ui-tray-tab-pill': '30 60', 'ui-tray-tab-idle': '30 60', 'ui-btn-wax-primary': '40 60', 'ui-btn-leather-secondary': '40 60', 'ui-btn-paper': '40 60', 'ui-bar-trough': '20 26', 'ui-plank': '48 72' };

const button = (tone, stitch) =>
  solid(box(2, 2, 252, 100, 15), 'brass', { s: 4, r: 2.5, w: 3.4, hatch: false }) + solid(box(10, 10, 236, 84, 10), tone, { s: 5, r: 3, w: 3.2, hatch: false }) +
  (stitch ? `<path d="${box(18, 18, 220, 68, 6)}" fill="none" stroke="${stitch}" stroke-width="2" stroke-dasharray="8 6" opacity=".55"/>` : '') + corners(256, 104, `<circle cx="11" cy="11" r="3.6" fill="#f3d6a0" stroke="${INK}" stroke-width="1.8"/>`);
/** A dock button: a dark oak plate in a bronze rim with notched corners. */
const dockPlate = (face, rim, rimW) => {
  const notch = (i, q) => `M${i + q} ${i}H${160 - i - q}Q${160 - i - q} ${i + q} ${160 - i} ${i + q}V${160 - i - q}Q${160 - i - q} ${160 - i - q} ${160 - i - q} ${160 - i}H${i + q}Q${i + q} ${160 - i - q} ${i} ${160 - i - q}V${i + q}Q${i + q} ${i + q} ${i + q} ${i}Z`;
  return solid(box(2, 2, 156, 156, 12), 'oak', { s: 4, r: 2, w: 3.4, hatch: false }) + solid(box(9, 9, 142, 142, 8), face, { s: 0, r: 0, w: 2.6, hatch: false }) + line(notch(14, 15), rimW + 2.6) + line(notch(14, 15), rimW, rim) + corners(160, 160, `<circle cx="17.5" cy="17.5" r="3.2" fill="#e6c085" stroke="${INK}" stroke-width="1.6"/>`);
};
/** A folder tab with pointed ends. */
const hexTab = (face, rim) => solid('M2 32L20 3H172L190 32L172 61H20Z', rim, { s: 3, r: 2, w: 3, hatch: false }) + solid('M12 32L25 10H167L180 32L167 54H25Z', face, { s: 3, r: 0, w: 2.6, hatch: false });
/** A build card: a sheet of parchment, a little worn at the edges. */
const cardSheet = () => solid('M6 8L60 5L118 7L170 4L218 8L219 80L216 150L220 214L217 272L160 275L96 272L40 276L6 272L4 200L7 120L4 60Z', ['#fbf0d6', '#efdfbd', '#d3b684'], { s: 5, r: 3, w: 2.6, hatch: false }) + line('M14 16H210V264H14Z', 1.5, '#b99864', 0.55);

/** The day dial: half a disc, the sun's sky on the left and the moon's on the right; its hand sweeps from one to the other. */
const dome = (r, y = 140) => `M${128 - r} ${y}A${r} ${r} 0 0 1 ${128 + r} ${y}Z`;
const dial = () =>
  solid(dome(125, 147), 'brass', { s: 5, r: 3, w: 4 }) + line('M12 147A116 116 0 0 1 244 147', 2, INK, 0.45) + solid(dome(104, 147), 'oak', { s: 0, r: 0, w: 4 }) +
  clip(dome(98, 147), flat(box(0, 0, 128, 160), '#86c2e6'), flat(box(128, 0, 128, 160), '#2c3a70'), glow(80, 86, 56, '#fff0b0', 0.9), flat('M20 150Q34 126 54 134Q62 116 84 128Q104 122 128 140V160H20Z', '#e6f1f2'), flat('M128 142Q148 128 168 136Q190 124 210 140Q226 136 236 150V160H128Z', '#46568f'), flat('M44 78Q50 70 58 74Q64 66 72 74Q78 80 70 82H48Q42 82 44 78Z', '#f4fafa', 0.9),
    g('translate(80 86)', sunFace(0, 0, 29)), [[147, 74], [160, 60], [208, 106], [144, 110], [190, 124], [166, 118]].map(([x, y], i) => flat(star(x, y, 4, i % 2 ? 4 : 7, 1.6), '#fff3bd')).join(''), glow(178, 86, 38, '#cfe0ff', 0.55), solid('M174 62A22 22 0 1 1 158 98A20 20 0 0 0 174 62Z', ['#ffffff', '#f4ecd2', '#c3b48e'], { s: 4, r: 2, w: 3.4 })) +
  line('M128 49V147', 3, INK, 0.55) + line('M30 147A98 98 0 0 1 226 147', 4) + studs(128, 147, 114, 24, 2.6);

export const hud = {
  'ui-badge-accept': [128, 128, medal('green', stamp(CHECK, '#fffbea', '#2c4a18'))],
  'ui-badge-decline': [128, 128, medal('red', stamp(CROSS, '#fffbea', '#6b1610'))],
  'ui-btn-confirm-check': [128, 128, medal('green', stamp(CHECK, '#fffbea', '#2c4a18'), { rim: 'brass' })],
  'ui-btn-cancel-cross': [128, 128, medal('red', stamp(CROSS, '#fffbea', '#6b1610'), { rim: 'brass' })],
  'ui-btn-pause': [128, 128, medal('paper', stamp(PAUSE, '#7a4a24', '#cfac72'), { rim: 'brass' })],
  'ui-btn-play': [128, 128, medal('green', stamp(PLAY, '#fffbea', '#2c4a18'), { rim: 'brass' })],
  'ui-btn-round': [128, 128, medal('paper', '', { rim: 'brass' })],
  'ui-btn-cog': [128, 128, solid(cog(64, 64, 10, 62, 49), 'bronze', { s: 6 }) + solid(circle(64, 64, 41), 'paper', { s: 6, r: 4, w: 4.5 }) + line(circle(64, 64, 34), 1.8, '#a9813f', 0.8)],
  'ui-btn-cog-red': [128, 128, solid(cog(64, 64, 10, 62, 49), 'gold', { s: 6 }) + solid(circle(64, 64, 41), 'red', { s: 7, r: 5, w: 4.5 }) + line(circle(64, 64, 34), 1.8, '#ffc9a8', 0.7)],
  'ui-btn-wax-primary': [256, 104, button('red', '#ffc9a8'), { soft: true, out: 512 }],
  'ui-btn-leather-secondary': [256, 104, button('dark', ''), { soft: true, out: 512 }],
  'ui-btn-paper': [256, 104, button('paper', ''), { soft: true, out: 512 }],
  'ui-plank': [320, 112, solid(box(3, 3, 314, 106, 12), 'brass', { s: 4, r: 2.5, w: 3.4, hatch: false }) + solid(box(11, 11, 298, 90, 8), 'oak', { s: 5, r: 3, w: 3.2, hatch: false, extra: grain(20, 14, 280, 84, 6) + grain(150, 18, 150, 76, 4) }) + corners(320, 112, bracket(38, 20)), { out: 640, soft: true, grit: 0.45 }],
  'ui-frame-panel': [192, 192, oakFrame(192, 192), { soft: true, grit: 0.4, out: 384, hole: box(18, 18, 156, 156, 3) }],
  'ui-cat-defence': [128, 128, g('translate(64 64) scale(2.05)', solid('M-24 -24H-12V-15H-6V-24H6V-15H12V-24H24V-4H18V27H-18V-4H-24Z', 'stone', { s: 5, r: 2.5, w: 4 }), flat('M-6 27V14Q0 6 6 14V27Z', INK))],
  'ui-cat-economy': [128, 128, g('translate(62 62)', coin(52))],
  'ui-cat-melee': [128, 128, g('translate(64 64) rotate(44) scale(1.15)', sword()) + g('translate(64 64) rotate(-44) scale(1.15)', sword())],
  'ui-cat-ranged': [128, 128, solid(circle(58, 68, 52), 'red', { s: 6, w: 6 }) + solid(circle(58, 68, 36), 'white', { s: 4, r: 0, w: 4 }) + solid(circle(58, 68, 19), 'red', { s: 3, r: 0, w: 4 }) + line('M58 68L106 20', 11) + line('M58 68L106 20', 5, '#d39a5e') + solid('M98 28L100 10L116 0L114 14L128 12L118 28Z', 'steel', { s: 3, r: 0, w: 5 })],
  'ui-cat-stealth': [128, 128, g('translate(64 62) rotate(40) scale(1.2)', sword('steel', 'purple'))],
  'ui-chip-gold-blank': [128, 128, g('translate(62 62)', coin(56, null)) + line('M28 48Q38 28 58 24', 6, '#fffbe0', 0.9)],
  'ui-dock-slot-frame': [160, 160, dockPlate(['#76553a', '#5a3e29', '#33210f'], '#a87c48', 2.4), { soft: true, grit: 0.4, out: 240 }],
  'ui-dock-slot-active': [160, 160, dockPlate(['#ffd28a', '#c47a2c', '#7c4313'], '#ffe2a0', 3.2) , { soft: true, grit: 0.3, out: 240 }],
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
  'ui-top-crest-shield': [128, 128, solid(CREST, 'grey', { s: 7, w: 4.5 }) + g('translate(64 63) scale(.8) translate(-64 -63)', solid(CREST, 'red', { s: 9, r: 4, w: 4 })) + g('translate(64 62) scale(1.05)', solid('M-32 -8V-20H-26V-15H-21V-20H-14V-6H-11V-30H-5V-24H5V-30H11V-6H14V-20H21V-15H26V-20H32V-8H29V26H-29V-8Z', 'cream', { s: 5, r: 2, w: 3.6 }), flat('M-6 26V12Q0 4 6 12V26ZM-23 0H-18V9H-23ZM18 0H23V9H18ZM-3 -16H3V-6H-3Z', INK))],
  'ui-top-day-dial': [256, 150, dial(), { out: 384 }],
  'ui-top-dial-hand': [256, 256, solid('M128 34L139 118H117Z', 'brass', { s: 4, r: 2, w: 5 }) + solid(circle(128, 128, 17), 'brass', { s: 5, r: 3, w: 5 }) + solid(circle(128, 128, 6.5), 'gold', { s: 2, r: 1.5, w: 3 })],
  'ui-top-wave-wedge': [128, 128, solid('M122 64L20 112L44 64L20 16Z', 'cream', { s: 8, r: 4, w: 7 })],
  'ui-tray-card-frame': [224, 280, cardSheet(), { out: 224, soft: true }],
  'ui-tray-tab-pill': [192, 64, hexTab(['#fff2cf', '#e9cf9c', '#c39c62'], 'brass'), { soft: true, out: 384 }],
  'ui-tray-tab-idle': [192, 64, hexTab(['#dcc79c', '#c3a877', '#997a4b'], 'oak'), { soft: true, out: 384 }],
  'ui-tray-card-active': [224, 280, solid(box(3, 3, 218, 274, 10), 'green', { s: 4, r: 3, w: 3, hatch: false }) + solid(box(13, 13, 198, 254, 5), ['#fdf5de', '#f3e6c6', '#d8c294'], { s: 0, r: 0, w: 2.6 }) + corners(224, 280, solid('M4 8Q4 4 8 4H34Q30 18 20 20Q18 30 4 34Z', 'green', { s: 2, r: 2, w: 2.4, hatch: false })), { out: 224, soft: true }],
  'ui-inset-oak': [128, 64, inset(128, 64), { soft: true, out: 256 }],
  'ui-plaque-day': [256, 64, solid('M2 32L18 12V3H238V12L254 32L238 52V61H18V52Z', 'brass', { s: 3, r: 2, w: 3, hatch: false }) + solid('M12 32L25 15V10H231V15L244 32L231 49V54H25V49Z', 'oak', { s: 3, r: 0, w: 2.6, hatch: false, extra: grain(26, 12, 200, 42, 4) }) + `<circle cx="15" cy="32" r="3" fill="#f3d6a0" stroke="${INK}" stroke-width="1.5"/><circle cx="241" cy="32" r="3" fill="#f3d6a0" stroke="${INK}" stroke-width="1.5"/>`, { soft: true, out: 512 }],
  'ui-bar-trough': [192, 48, solid('M4 24L16 5H176L188 24L176 43H16Z', 'iron', { s: 4, r: 3, w: 5, hatch: false }) + solid(box(17, 12, 158, 24, 5), ['#3a2414', '#2a180d', '#1b0f07'], { s: 0, r: 0, w: 3 }), { soft: true, out: 288 }],
  'ui-medal-frame': [128, 128, solid(circle(64, 64, 60), 'gold', { s: 6 }) + solid(circle(64, 64, 49), ['#d8ecf6', '#c3e1ee', '#9cc7d8'], { s: 0, r: 0, w: 4.5, extra: flat('M0 78Q40 60 74 74T128 70V128H0Z', '#b5cf74') + flat('M0 94Q60 78 128 92V128H0Z', '#8fb850') })],
  'ui-ring-iron': [160, 160, solid(circle(80, 80, 77) + circle(80, 80, 69), 'gold', { s: 4, r: 2, w: 4, rule: 'evenodd', hatch: false }) + solid(circle(80, 80, 55) + circle(80, 80, 49), 'gold', { s: 3, r: 2, w: 4, rule: 'evenodd', hatch: false }), { soft: true }],
  'ui-rail-wood': [256, 128, flat(box(0, 0, 256, 128), '#5a3b23') + [0, 1, 2].map((i) => flat(box(0, i * 43, 256, 43), ['#64432a', '#573922', '#4c301b'][i]) + grain(0, i * 43, 256, 40, 5) + grain(110, i * 43 + 3, 150, 34, 4) + line(`M0 ${i * 43}H256`, 4) + line(`M0 ${i * 43 + 4}H256`, 2, '#8a6238', 0.7)).join(''), { soft: true, out: 384 }],
};
