// The insides of the shops, cut open like a doll's house and seen nearly straight on: a shell for each (one storey, then two), and every part of
// it (SKY.shops.parts) at each of its three levels. All share one origin, the middle of the front doorstep, so they fit together wherever they
// are drawn. Runs after town.js; `el` is the camera's tilt for these alone.
const HH = 2.35, DD = 1.25, XX = 2.75;
const INSIDE = { el: 0.17, ppu: 150, sh: 5.5, ink: 2, day: true, dusk: 0.34 }; // (a little dusk, so the lamps are lit)
const glow = (k) => { for (const [x, y] of [[-0.3, 1.7], [2.2, 1.7], [-2.0, 1.2], [-1.0, 1.7 + HH], [1.4, 1.7 + HH]]) lit(k, x, y, 1.3); };
const LOOKS = {
  forge: { roof: TILE.teal, wall: '#ecd5a8', floor: ['#b58050', '#a87343', '#c08c5a'], cloth: '#3f8f8c', board: '#2f4d6e' },
  kitchen: { roof: TILE.gold, wall: '#f5e3bb', floor: ['#d9a868', '#cf9b5a', '#e2b577'], cloth: '#c04a39', board: '#a8442f' },
  curio: { roof: TILE.plum, wall: '#e6d3c4', floor: ['#a9745a', '#9b684f', '#b68268'], cloth: '#7d62a8', board: '#4d3b6e' },
  apothecary: { roof: TILE.moss, wall: '#e2dfb8', floor: ['#a98a55', '#9c7d4a', '#b79862'], cloth: '#5b9140', board: '#3a5a3a' },
};
function shell(k, n, L) {
  for (let f = 0; f < n; f++) {
    const y = f * (HH + 0.12);
    k.box(0, y - 0.12, 0, 2 * XX + 0.3, 0.14, 2 * DD + 0.25, '#8c5a30', { mat: 7, b: 0.03 });
    for (let i = 0; i < 22; i++) k.box(-XX + 0.13 + i * 0.25, y + 0.01, 0, 0.24, 0.025, 2 * DD, jit(L.floor, 0.06), { mat: 7, b: 0.01 });
    for (let i = 0; i < 14; i++) k.box(-XX + 0.2 + i * 0.392, y, -DD, 0.4, HH, 0.1, shade(L.wall, RR(0.94, 1.03)), { b: 0.01 });
    for (const x of [-XX, XX]) k.box(x, y, 0, 0.18, HH, 2 * DD + 0.1, DARK, { mat: 7, b: 0.03 });
    k.box(0, y + HH * 0.62, -DD + 0.07, 2 * XX, 0.1, 0.08, WOOD, { mat: 7 });
    for (const x of [-1.35, 0, 1.35]) k.box(x, y, -DD + 0.07, 0.12, HH, 0.08, WOOD, { mat: 7 });
    if (f) k.box(0, y - 0.12, DD + 0.02, 2 * XX + 0.2, 0.17, 0.16, DARK, { mat: 7, b: 0.03 });
    for (const x of f ? [-1.0, 0.9] : [-0.3, 2.3]) hangLamp(k, x, y + 1.95, 0.5, '#ffcf6b', 1.4);
  }
  const T = n * (HH + 0.12);
  k.box(0, T - 0.12, 0, 2 * XX + 0.4, 0.16, 2 * DD + 0.35, DARK, { mat: 7, b: 0.03 });
  k.at(0, T + 0.02, -0.1, 0, () => {
    k.gable(0, 0, 0, 2 * XX + 0.3, 2 * DD + 0.3, 1.7, L.roof, 0, { plaster: L.wall, over: 0.22 });
    k.at(1.45, 0.15, 1.05, 0, () => { k.box(0, 0, 0, 1, 0.7, 0.7, L.wall, { b: 0.01 }); k.win(0, 0.12, 0.37, 0, { w: 0.4, h: 0.42 }); k.gable(0, 0.68, 0.02, 1.3, 0.95, 0.5, L.roof, PI / 2, { over: 0.12, plaster: L.wall }); });
  });
  k.chimney(-2.0, T + 0.5, -0.5, 1.8, PAL.worn);
  if (n > 1) { for (const x of [0.42, 0.72]) k.beam([x, 0.05, -0.75], [x + 0.06, HH + 0.1, -1.05], 0.07, WOOD); for (let i = 1; i < 9; i++) { const t = i / 9; k.beam([0.42 + 0.06 * t, HH * t, -0.75 - 0.3 * t], [0.72 + 0.06 * t, HH * t, -0.75 - 0.3 * t], 0.05, '#a06b3c'); } }
}
const UP = HH + 0.12;
const boxy = (k, x, y, z, w, h, d, c) => { k.box(x, y, z, w, h, d, c, { mat: 7, b: 0.03 }); k.box(x, y + h, z, w + 0.14, 0.08, d + 0.12, shade(c, 1.22), { mat: 7, b: 0.02 }); };
const coins = (k, x, y, z, n) => { for (let i = 0; i < n; i++) k.cyl(x + RR(-0.17, 0.17), y + 0.03 * (i % 4), z + RR(-0.1, 0.1), 0.055, 0.055, 0.03, GOLD, { seg: 9, mat: 10 }); };
const potOf = (k, x, y, z, s, c) => { k.cyl(x, y, z, 0.16 * s, 0.2 * s, 0.2 * s, c, { seg: 14, mat: 10 }); k.cyl(x, y + 0.2 * s, z, 0.21 * s, 0.21 * s, 0.03, shade(c, 1.12), { seg: 14, mat: 10 }); };
const cakeOf = (k, x, y, z, c, s = 1) => k.at(x, y, z, 0, () => { k.cyl(0, 0, 0, 0.05, 0.05, 0.1, '#e8e2d4', { seg: 8 }); k.cyl(0, 0.1, 0, 0.2, 0.2, 0.02, '#f4ecda', { seg: 16 }); k.cyl(0, 0.12, 0, 0.15, 0.15, 0.14, '#e0b070', { seg: 14 }); k.cyl(0, 0.25, 0, 0.155, 0.15, 0.05, c, { seg: 14 }); k.ball(0, 0.34, 0, 0.037, '#d24a34', { d: 1 }); }, { s });
const bottle = (k, x, y, z, c, s = 1) => k.at(x, y, z, 0, () => { k.cyl(0, 0, 0, 0.1, 0.1, 0.17, c, { seg: 12, mat: 5 }); k.cyl(0, 0.17, 0, 0.1, 0.035, 0.08, c, { seg: 12, mat: 5 }); k.cyl(0, 0.25, 0, 0.035, 0.035, 0.07, '#d9b978', { seg: 8 }); }, { s });
const shieldAt = (k, x, y, z, c, s = 1) => k.at(x, y, z, 0, () => { k.cyl(0, 0, 0, 0.26 * s, 0.24 * s, 0.06, c, { seg: 18 }); k.cyl(0, 0.01, 0, 0.28 * s, 0.28 * s, 0.04, '#b9c2cc', { seg: 18, mat: 10 }); k.cyl(0, 0.04, 0, 0.22 * s, 0.22 * s, 0.04, c, { seg: 18 }); k.ball(0, 0.09, 0, 0.07 * s, GOLD, { mat: 10, d: 2 }); }, { rx: PI / 2 });
const POTIONS = ['#7fd05a', '#c58bff', '#ff9a5a', '#6fd0ea', '#f0657a', '#ffd45e'];

const PART = {
  // -- the left of the ground floor: where the work's done
  works: {
    forge(k, n) {
      const big = n > 1, w = [0, 0.95, 1.2, 1.4][n], h = [0, 0.7, 0.85, 0.95][n], x = -1.95, z = -0.62;
      k.square(x, z, 0, w, w * 0.75, h, PAL.worn, { row: 0.2 }); k.box(x, h, z, w - 0.25, 0.12, w * 0.6, '#4a3a32', { mat: 6 });
      for (let i = 0; i < 6 + 5 * n; i++) k.ball(x + RR(-0.3, 0.3) * w, h + 0.13, z + RR(-0.2, 0.2) * w, 0.1, pick(['#ff8a2a', '#ffb545', '#6b3a28']), { d: 1, mat: 9, flat: 1 });
      if (big) { k.square(x, z - 0.23, 1.5, w * 0.8, 0.5, 0.8, PAL.worn, { row: 0.2 }); for (const s of [-0.5, 0.5]) k.beam([x + s * w * 0.75, h, z + 0.32], [x + s * w * 0.75, 1.55, z + 0.17], 0.1, '#6b7280', 10); k.box(x, 0.28, z + 0.5 * w * 0.78, 0.5, 0.4, 0.06, '#ff9a35', { mat: 9 }); }
      if (n > 2) k.at(x - 0.45, 0.45, z + 0.98, 0.4, () => { k.box(0, 0, 0, 0.35, 0.5, 0.6, '#8a3a2c', { b: 0.1 }); k.beam([0, 0.4, 0.3], [0.1, 0.75, 0.55], 0.06, WOOD); });
      k.cyl(-0.62, 0, 0.35, 0.24, 0.2, 0.42, '#7a5030', { seg: 10, mat: 7 }); k.box(-0.62, 0.42, 0.35, 0.62, 0.18, 0.27, '#6b7280', { mat: 10, b: 0.04 }); k.box(-0.62, 0.58, 0.35, 0.44, 0.1, 0.24, n > 2 ? '#d9b04a' : '#9aa3ad', { mat: 10, b: 0.02 }); k.beam([-0.78, 0.72, 0.35], [-0.42, 0.72, 0.38], 0.05, '#ff9a35', 9);
      if (big) { k.barrel(0.02, 0.02, -0.85, 1.2); k.cyl(0.02, 0.5, -0.85, 0.19, 0.19, 0.02, '#3d8fa8', { seg: 12, mat: 3 }); }
    },
    kitchen(k, n) {
      if (n > 1) { const s = n > 2 ? 1.12 : 0.95, x = -1.95; k.square(x, -0.7, 0, 1.4 * s, 0.95, 1.2, PAL.worn, { row: 0.22 }); k.ball(x, 1.2, -0.7, 0.6 * s, '#d8c3a0', { d: 3, sy: 0.55, flat: 0 }); k.box(x, 0.48, -0.2, 0.62, 0.5, 0.06, '#ff9a35', { mat: 9 }); k.box(x, 0.96, -0.2, 0.74, 0.1, 0.12, '#8c7a62', { b: 0.03 }); for (const q of [-1, 1]) k.box(x + q * 0.36, 0.43, -0.2, 0.1, 0.55, 0.12, '#8c7a62', { b: 0.03 }); }
      const sx = n > 1 ? -0.6 : -1.75, big = n > 2;
      k.box(sx, 0.02, -0.8, n > 1 ? 0.95 : 1.1, 0.75, 0.6, '#4d5661', { mat: 10, b: 0.04 }); if (big) k.box(sx, 0.72, -0.8, 1.02, 0.05, 0.66, GOLD, { mat: 10, b: 0.02 }); k.box(sx, 0.18, -0.48, 0.5, 0.35, 0.05, n > 1 ? '#6b7683' : '#ff9a35', { mat: n > 1 ? 10 : 9, b: 0.02 });
      potOf(k, sx - 0.22, 0.78, -0.75, 1.3, '#b5673a'); if (n > 1) potOf(k, sx + 0.24, 0.78, -0.75, 1, '#3f6fae'); for (let i = 0; i < 5; i++) k.ball(sx - 0.22 + 0.05 * i, 1.18 + i * 0.14, -0.7, 0.07 + 0.02 * i, '#fffaf0', { d: 1, flat: 0 });
      for (let i = 0; i < n + 1; i++) { k.beam([-0.95 + i * 0.3, 1.75, -DD + 0.15], [-0.95 + i * 0.3, 1.55, -DD + 0.15], 0.03, '#6b7280', 10); k.cyl(-0.95 + i * 0.3, 1.38, -DD + 0.17, 0.11, 0.13, 0.12, pick(['#b5673a', '#9aa3ad']), { seg: 12, mat: 10 }); }
    },
    curio(k, n) {
      boxy(k, -1.75, 0.02, -0.6, 1.5, 0.62, 0.62, '#8c5a30');
      for (let i = 0; i < 3 + 2 * n; i++) { const a = RR(0, TAU); k.at(-2.3 + i * (1.2 / (2 + 2 * n)), 0.74, -0.55 + 0.15 * sin(i * 2), 0, () => k.at(0, 0.08, 0, 0, () => k.cyl(0, 0, 0, 0.09 + 0.03 * (i % 3), 0.09 + 0.03 * (i % 3), 0.035, i % 2 ? GOLD : '#b5673a', { seg: 9, mat: 10 }), { rx: a % 1.4 })); }
      k.at(-1.05, 0.72, -0.5, 0.3, () => { k.beam([0, 0, 0], [0.05, 0.5, 0], 0.05, '#6b7280', 10); k.at(0.08, 0.5, 0.06, 0, () => k.cyl(0, 0, 0, 0.17, 0.17, 0.03, '#cfeaf2', { seg: 16, mat: 5 }), { rx: 1.0 }); });
      if (n > 1) k.at(-1.9, 1.15, -DD + 0.18, 0, () => { k.box(0, -0.35, 0, 0.5, 1.0, 0.18, DARK, { mat: 7, b: 0.03 }); k.at(0, 0.32, 0.12, 0, () => k.cyl(0, 0, 0, 0.18, 0.18, 0.03, '#fbf3dc', { seg: 18 }), { rx: PI / 2 }); k.beam([0, 0.32, 0.16], [0, 0.44, 0.16], 0.02, '#33210f'); k.beam([0, 0.32, 0.16], [0.08, 0.32, 0.16], 0.02, '#33210f'); k.ball(0, -0.12, 0.12, 0.08, GOLD, { d: 2, mat: 10, sy: 1 }); });
      if (n > 2) k.at(-0.55, 0, -0.55, 0, () => { k.cyl(0, 0, 0, 0.32, 0.26, 0.5, '#b5673a', { seg: 16, mat: 10 }); k.ball(0, 0.85, 0, 0.38, GOLD, { d: 3, mat: 10, flat: 0 }); for (const [r, a] of [[0.55, 0.4], [0.62, -0.5]]) k.at(0, 0.85, 0, 0, () => { for (let i = 0; i < 20; i++) { const q = (i / 20) * TAU, p = ((i + 1) / 20) * TAU; k.beam([cos(q) * r, 0, sin(q) * r], [cos(p) * r, 0, sin(p) * r], 0.035, '#f7d98a', 10); } k.ball(r, 0, 0, 0.09, '#6fd0ea', { d: 1, mat: 5 }); }, { rx: a, rz: a }); });
    },
    apothecary(k, n) {
      const x = -1.75, s = 0.75 + 0.15 * n; for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; k.beam([x, 0.06, -0.35], [x + cos(a) * 0.35, 0.1, -0.35 + sin(a) * 0.3], 0.12, '#7a5030', 7); } for (let i = 0; i < 8; i++) k.ball(x + RR(-0.25, 0.25), 0.16, -0.35 + RR(-0.2, 0.2), 0.1, pick(['#ff8a2a', '#ffb545']), { d: 1, mat: 9, flat: 1 });
      k.at(x, 0.28, -0.35, 0, () => { k.ball(0, 0.32, 0, 0.44, '#4a4f5c', { d: 3, mat: 10, flat: 0, sy: 0.85 }); k.cyl(0, 0.58, 0, 0.42, 0.44, 0.09, '#5d6472', { seg: 20, mat: 10 }); k.cyl(0, 0.63, 0, 0.37, 0.37, 0.03, '#8dff7a', { seg: 18, mat: 9 }); for (let i = 0; i < 7; i++) k.ball(RR(-0.25, 0.25), 0.7 + RR(0, 0.35), RR(-0.2, 0.2), RR(0.04, 0.09), '#b8ff9a', { d: 1, flat: 0, mat: 5 }); }, { s });
      if (n > 1) { boxy(k, -0.45, 0.02, -0.75, 0.95, 0.68, 0.5, '#8c5a30'); k.ball(-0.7, 0.97, -0.72, 0.19, '#c58bff', { d: 2, flat: 0, mat: 5 }); k.cyl(-0.7, 1.1, -0.72, 0.05, 0.05, 0.22, '#e0ccff', { seg: 8, mat: 5 }); k.beam([-0.7, 1.3, -0.72], [-0.25, 1.12, -0.72], 0.05, '#e0ccff', 5); bottle(k, -0.22, 0.79, -0.7, '#6fd0ea', 1.3); }
      if (n > 2) { k.beam([-0.22, 1.2, -0.72], [-0.22, 1.75, -0.9], 0.07, GOLD, 10); k.beam([-0.22, 1.75, -0.9], [-1.75, 1.75, -0.9], 0.07, GOLD, 10); k.beam([-1.75, 1.75, -0.9], [-1.75, 1.35, -0.6], 0.07, GOLD, 10); k.ball(-1.0, 1.75, -0.86, 0.15, '#ff9a5a', { d: 2, mat: 5, flat: 0 }); }
    },
  },
  // -- the right of the ground floor
  counter(k, n, L, id) {
    const w = [0, 1.15, 1.5, 1.75][n], x = 1.62; boxy(k, x, 0.02, 0.1, w, 0.7, 0.48, n > 2 ? '#8a4f2c' : '#a06b3c'); if (n > 1) for (let i = 0; i < Math.round(w / 0.26); i++) k.box(x - w / 2 + 0.13 + i * 0.26, 0.3, 0.36, 0.2, 0.34, 0.03, L.cloth, { b: 0.02 });
    coins(k, x - 0.25, 0.81, 0.15, [0, 3, 9, 18][n]); if (n > 1) { k.box(x + 0.4, 0.81, 0.08, 0.42, 0.26, 0.34, n > 2 ? '#c9a35a' : '#8c5a30', { mat: n > 2 ? 10 : 7, b: 0.05 }); k.box(x + 0.4, 0.95, 0.26, 0.24, 0.1, 0.03, '#fbf3dc', { b: 0.01 }); }
    if (n > 2) k.at(x - 0.68, 0.81, 0.05, 0, () => { k.cyl(0, 0, 0, 0.1, 0.07, 0.05, GOLD, { seg: 12, mat: 10 }); k.beam([0, 0, 0], [0, 0.45, 0], 0.04, GOLD, 10); k.beam([-0.22, 0.42, 0], [0.22, 0.46, 0], 0.035, GOLD, 10); for (const s of [-1, 1]) k.cyl(s * 0.22, 0.24 + s * 0.02, 0, 0.05, 0.11, 0.05, GOLD, { seg: 12, mat: 10 }); });
    // what's for sale, on the wall behind
    const N = [0, 1, 3, 4][n]; if (id === 'forge') for (let i = 0; i < N; i++) shieldAt(k, 0.95 + i * 0.5, 1.72, -DD + 0.14, ['#c04a39', '#3f6fae', '#5b9140', '#e0a83a'][i], 0.9);
    else { k.box(1.72, 1.45, -DD + 0.24, 1.75, 0.06, 0.3, '#8c5a30', { mat: 7 }); for (let i = 0; i < 2 + 2 * n; i++) { const q = 1.0 + (i * 1.45) / (1 + 2 * n); if (id === 'kitchen') k.ball(q, 1.58, -DD + 0.25, 0.1, jit(['#d99a55', '#c98440'], 0.08), { d: 1, sy: 0.7, flat: 0 }); else if (id === 'apothecary') bottle(k, q, 1.51, -DD + 0.25, POTIONS[i % 6], 0.95); else k.box(q, 1.51, -DD + 0.25, 0.15, 0.12 + 0.1 * (i % 3), 0.15, pick(['#c04a39', GOLD, '#3f8f8c', '#7d62a8']), { b: 0.03, mat: i % 2 ? 10 : 0 }); } }
  },
  // -- outside, by the path
  window: {
    forge(k, n) { for (let i = 0; i < (n > 2 ? 2 : 1); i++) k.at(-1.75 + i * 0.75, 0, 2.0, 0.15, () => { k.cyl(0, 0, 0, 0.28, 0.24, 0.1, WOOD, { seg: 12, mat: 7 }); k.beam([0, 0.1, 0], [0, 0.75, 0], 0.09, '#a06b3c'); const m = i ? '#d9b04a' : '#c3ccd6'; k.box(0, 0.5, 0, 0.4, 0.43, 0.27, m, { mat: 10, b: 0.1 }); if (n > 1) for (const s of [-1, 1]) k.ball(s * 0.26, 0.9, 0, 0.13, shade(m, 0.92), { d: 2, mat: 10 }); if (n > 1) { k.ball(0, 1.12, 0, 0.17, m, { d: 2, mat: 10, flat: 0 }); for (let j = 0; j < 5; j++) k.ball(0, 1.32 + 0.05 * sin(j), 0.06 - j * 0.05, 0.055, i ? '#c04a39' : '#3f8f4f', { d: 1 }); } }); },
    kitchen(k, n) { boxy(k, -1.55, 0, 2.0, 0.7 + 0.3 * n, 0.5, 0.42, '#c98f56'); const c = ['#f2a7b8', '#fff2d6', '#b5d99a', '#c58bff', '#ffd45e']; for (let i = 0; i < 1 + n; i++) cakeOf(k, -1.55 + (i - n / 2) * 0.36, 0.58, 2.0, c[i], 0.95); if (n > 2) { cakeOf(k, -1.55, 0.98, 1.95, '#f0657a', 1.2); awning(k, -1.55, 1.62, 1.75, 0, 1.9, 0.6, '#c04a39'); } },
    curio(k, n) { boxy(k, -1.55, 0, 2.0, 0.6 + 0.3 * n, 0.45, 0.42, '#7a5a68'); k.at(-1.55 - 0.18 * (n - 1), 0.53, 2.0, 0, () => { k.cyl(0, 0, 0, 0.12, 0.05, 0.08, GOLD, { seg: 12, mat: 10 }); k.ball(0, 0.27, 0, 0.2, '#3f8fa8', { d: 2, flat: 0.2 }); k.at(0, 0.27, 0, 0, () => k.cyl(0, -0.02, 0, 0.25, 0.25, 0.03, GOLD, { seg: 18, mat: 10 }), { rz: 0.4 }); }); if (n > 1) { k.box(-1.2, 0.53, 2.0, 0.22, 0.34, 0.2, '#c04a39', { b: 0.03 }); k.cyl(-1.2, 0.87, 2.0, 0.04, 0.1, 0.16, GOLD, { seg: 10, mat: 10 }); } if (n > 2) { k.at(-2.0, 0.53, 2.0, 0, () => crystals(k, 0, 0, 0, 0.5, ICE, 4)); awning(k, -1.55, 1.62, 1.75, 0, 1.9, 0.6, '#7d62a8'); } },
    apothecary(k, n) { boxy(k, -1.55, 0, 2.0, 0.6 + 0.3 * n, 0.5, 0.42, '#8a7a4a'); for (let i = 0; i < 1 + 2 * n; i++) bottle(k, -1.55 + (i - n) * 0.2, 0.58, 2.0 + 0.08 * (i % 2), POTIONS[i % 6], 1.05 + 0.25 * (i % 2)); if (n > 1) flowers(k, -2.5, 2.0, 0, 9, 0.25); if (n > 2) awning(k, -1.55, 1.62, 1.75, 0, 1.9, 0.6, '#5b9140'); },
  },
  // -- upstairs, left
  bench: {
    forge(k, n) { k.at(-1.9, UP, 0.25, 0, () => { for (const s of [-1, 1]) for (const q of [-1, 1]) k.beam([q * 0.22, 0, s * 0.18], [0, 0.5, s * 0.1], 0.07, WOOD); k.at(0, 0.52, 0, 0, () => k.cyl(0, -0.06, 0, 0.27 + 0.03 * n, 0.27 + 0.03 * n, 0.12, '#b7a68c', { seg: 20, mat: 6 }), { rx: PI / 2 }); }); if (n > 1) { boxy(k, -1.0, UP, -0.7, 1.1, 0.6, 0.55, '#a06b3c'); k.cyl(-1.25, UP + 0.7, -0.68, 0.19, 0.15, 0.24, '#c3ccd6', { seg: 14, mat: 10 }); k.ball(-1.25, UP + 0.95, -0.68, 0.17, '#c3ccd6', { d: 2, mat: 10, flat: 0 }); shieldAt(k, -0.8, UP + 0.72, -0.5, '#c04a39', 0.7); } for (let i = 0; i < 2 + 2 * n; i++) { k.beam([-2.45 + i * 0.28, UP + 1.25, -DD + 0.14], [-2.45 + i * 0.28, UP + 1.7, -DD + 0.14], 0.045, '#7a5030'); k.box(-2.45 + i * 0.28, UP + 1.65, -DD + 0.14, 0.17, 0.13, 0.08, n > 2 && i % 2 ? GOLD : '#9aa3ad', { mat: 10, b: 0.02 }); } },
    kitchen(k, n) { const at = [[-1.85, 0.2], [-0.45, 0.35], [-1.15, -0.65]].slice(0, n); at.forEach(([x, z], i) => { k.cyl(x, UP, z, 0.1, 0.08, 0.52, WOOD, { seg: 8, mat: 7 }); k.cyl(x, UP + 0.52, z, 0.44, 0.44, 0.07, '#c98f56', { seg: 20, mat: 7 }); k.cyl(x, UP + 0.59, z, 0.46, 0.44, 0.02, i % 2 ? '#fbf3dc' : '#d9584a', { seg: 20 }); cakeOf(k, x + 0.1, UP + 0.6, z, ['#f2a7b8', '#b5d99a', '#ffd45e'][i], 0.8); k.cyl(x - 0.2, UP + 0.6, z + 0.12, 0.06, 0.05, 0.12, '#f4ecda', { seg: 10 }); for (const s of [-1, 1]) k.cyl(x + s * 0.6, UP, z + 0.1, 0.17, 0.15, 0.32, '#a06b3c', { seg: 12, mat: 7 }); }); if (n > 2) for (const x of [-2.1, -1.0]) { k.box(x, UP + 1.1, -DD + 0.12, 0.6, 0.5, 0.04, GOLD, { mat: 10, b: 0.02 }); k.box(x, UP + 1.15, -DD + 0.15, 0.48, 0.38, 0.03, pick(['#6fa8c0', '#8fb86a']), { b: 0.01 }); } },
    curio(k, n) { boxy(k, -1.7, UP, -0.45, 1.3, 0.6, 0.55, '#8c5a30'); k.at(-1.95, UP + 0.9, -0.42, 0, () => { k.at(0, 0, 0, 0, () => k.cyl(0, -0.05, 0, 0.17 + 0.03 * n, 0.17 + 0.03 * n, 0.1, '#e8dcc0', { seg: 18, flat: 0 }), { rx: PI / 2 }); k.beam([0, 0, -0.15], [0, 0, 0.15], 0.06, GOLD, 10); }); for (let i = 0; i < 1 + n; i++) k.ball(-1.5 + i * 0.17, UP + 0.75, -0.35 + 0.08 * (i % 2), 0.07, pick([GOLD, '#6fd0ea', '#f0657a', '#8dff7a']), { d: 1, mat: 5 }); if (n > 1) k.at(-0.5, UP, -0.5, 0, () => { k.beam([0, 0, 0], [0, 1.0, 0], 0.07, GOLD, 10); k.at(0, 1.2, 0, 0, () => { k.cyl(0, -0.03, 0, 0.32, 0.32, 0.06, GOLD, { seg: 20, mat: 10 }); k.cyl(0, 0.02, 0, 0.26, 0.26, 0.05, '#dff2f6', { seg: 20, mat: 5 }); }, { rx: 1.45 }); }); if (n > 2) for (let i = 0; i < 5; i++) { k.beam([-2.4 + i * 0.4, UP + 2.2, -0.2], [-2.4 + i * 0.4, UP + 1.75 - 0.1 * (i % 2), -0.2], 0.012, '#6f5a3a'); k.ball(-2.4 + i * 0.4, UP + 1.7 - 0.1 * (i % 2), -0.2, 0.08, pick(['#f0657a', '#6fd0ea', '#ffd45e', '#c58bff']), { d: 1, mat: 5 }); } },
    apothecary(k, n) { for (let r = 0; r < Math.min(2, n); r++) { k.beam([-2.5, UP + 1.95 - r * 0.5, -0.5 - r * 0.4], [-0.4, UP + 1.95 - r * 0.5, -0.5 - r * 0.4], 0.05, WOOD, 7); for (let i = 0; i < 7; i++) { const x = -2.35 + i * 0.3, c = pick(['#6f9d3f', '#8fb84a', '#a98ad0', '#d9803a']); for (let j = 0; j < 4; j++) k.ball(x + 0.02 * (j % 2), UP + 1.85 - r * 0.5 - j * 0.08, -0.5 - r * 0.4, 0.085 - j * 0.01, shade(c, RR(0.85, 1.1)), { d: 1, rough: 0.3 }); } } boxy(k, -1.6, UP, -0.35, 1.3, 0.55, 0.5, '#8a7a4a'); k.cyl(-1.85, UP + 0.63, -0.3, 0.1, 0.17, 0.17, '#d8c3a0', { seg: 12 }); k.beam([-1.85, UP + 0.7, -0.3], [-1.72, UP + 1.0, -0.25], 0.05, '#c9b48c'); if (n > 1) for (let i = 0; i < 3; i++) k.cyl(-1.45 + i * 0.22, UP + 0.63, -0.3, 0.08, 0.08, 0.15, pick(['#c04a39', '#e0b04a', '#5b9140']), { seg: 10 }); if (n > 2) k.at(-0.45, UP, 0.1, 0, () => { k.cyl(0, 0, 0, 0.17, 0.24, 0.3, '#b5673a', { seg: 12 }); for (let i = 0; i < 14; i++) { const a = i * 2.4; k.ball(cos(a) * 0.2, 0.42 + (i % 5) * 0.13, sin(a) * 0.2, 0.13, pick(['#7fb14a', '#6f9d3f', '#a5d06a']), { d: 1, rough: 0.3 }); } for (let i = 0; i < 5; i++) k.ball(RR(-0.25, 0.25), 0.5 + RR(0, 0.5), 0.25, 0.06, '#c58bff', { d: 1 }); }); },
  },
  // -- upstairs, right
  store(k, n, L, id) {
    const x = 1.75, H = [0, 0.75, 1.35, 1.9][n]; for (const q of [x - 0.85, x + 0.85]) k.box(q, UP, -0.85, 0.08, H, 0.6, WOOD, { mat: 7 });
    for (let r = 0; r < n; r++) { const y = UP + 0.5 + r * 0.58; k.box(x, y, -0.85, 1.75, 0.07, 0.6, '#8c5a30', { mat: 7 }); for (let i = 0; i < 4; i++) { const q = x - 0.6 + i * 0.4; if (id === 'forge') r === 1 ? k.at(q, y + 0.07, -0.8, 0, () => crystals(k, 0, 0, 0, 0.26, ICE, 3)) : k.box(q, y + 0.07, -0.8, 0.3, 0.14, 0.36, pick(['#8b93a0', '#a8b1bc', '#c98f4a']), { mat: 10, b: 0.03 }); else if (id === 'kitchen') { const c = pick(['#c04a39', '#5b9140', '#e0b04a', '#8a5a9c']); if (r === 1) k.cyl(q, y + 0.07, -0.78, 0.17, 0.17, 0.13, '#f0cf6a', { seg: 14 }); else { k.cyl(q, y + 0.07, -0.75, 0.12, 0.12, 0.24, c, { seg: 12 }); k.cyl(q, y + 0.31, -0.75, 0.13, 0.13, 0.05, '#f4ecda', { seg: 12 }); } } else if (id === 'apothecary') bottle(k, q, y + 0.07, -0.75, POTIONS[(i + r * 2) % 6], 1.15); else k.box(q, y + 0.07, -0.78, 0.26, 0.16 + 0.12 * ((i + r) % 2), 0.26, pick(['#c04a39', '#3f8f8c', '#7d62a8', '#e0b04a']), { b: 0.04 }); } }
    k.crate(1.3, UP, 0.2, 0.46, 0.2); if (n > 1) { k.crate(1.88, UP, 0.15, 0.46, -0.1); k.barrel(2.38, UP, 0.3, 1.15); } if (n > 2) k.crate(1.6, UP + 0.46, 0.18, 0.38, 0.4);
  },
  // -- on the eaves (drawn for two storeys; the page puts it lower on one)
  sign(k, n, L, id) {
    const y = 2 * UP + 0.05, w = 1.2 + 0.3 * n, h = 0.6 + 0.1 * n; k.at(-0.75, y, DD + 0.32, 0, () => {
      for (const s of [-1, 1]) k.beam([s * w * 0.4, -0.25, -0.1], [s * w * 0.4, h * 0.9, 0], 0.09, '#5a3a20', 7); k.box(0, 0, 0, w, h, 0.12, n > 2 ? GOLD : DARK, { mat: n > 2 ? 10 : 7, b: 0.06 }); k.box(0, 0.07, 0.05, w - 0.18, h - 0.14, 0.06, L.board, { b: 0.04 });
      k.at(0, h / 2, 0.12, 0, () => { const m = { mat: 10, b: 0.02 }; if (id === 'forge') { k.box(0, -0.2, 0, 0.34, 0.1, 0.08, '#e9eef4', m); k.box(0, -0.1, 0, 0.16, 0.14, 0.08, '#e9eef4', m); k.box(0.02, 0.02, 0, 0.56, 0.15, 0.09, '#e9eef4', m); } else if (id === 'kitchen') { k.ball(0, -0.04, 0, 0.21, '#e9eef4', { d: 2, sy: 0.8, mat: 10, flat: 0 }); k.box(0, 0.1, 0, 0.5, 0.07, 0.1, '#e9eef4', m); k.ball(0, 0.2, 0, 0.05, GOLD, { d: 1, mat: 10 }); } else if (id === 'curio') { k.ball(0, 0, 0, 0.2, '#6fd0ea', { d: 2, mat: 5, flat: 0 }); k.at(0, 0, 0.02, 0, () => k.cyl(0, -0.02, 0, 0.3, 0.3, 0.03, GOLD, { seg: 18, mat: 10 }), { rz: 0.5, rx: 0.3 }); } else { bottle(k, 0, -0.24, 0, '#8dff7a', 1.5); } }, { s: 0.85 + 0.1 * n });
      if (n > 1) for (const s of [-1, 1]) hangLamp(k, s * (w / 2 + 0.16), h * 0.5, 0.1, '#ffcf6b', 1.4); if (n > 2) bunting(k, [-w * 0.75, h + 0.35, 0], [w * 0.75, h + 0.35, 0], 9);
    });
  },
};
for (const [id, L] of Object.entries(LOOKS)) {
  const o = { ...INSIDE, group: `shop-${id}` };
  for (const n of [1, 2]) add(`in-${id}-shell-${n}`, o, (k) => (glow(k), shell(k, n, L)));
  for (const [part, make] of Object.entries(PART)) for (const n of [1, 2, 3]) add(`in-${id}-${part}-${n}`, o, (k) => { glow(k); const go = () => (typeof make === 'function' ? make(k, n, L, id) : make[id](k, n, L)); if (part === 'window') k.at(-0.15, 0, 2.5, 0, go, { s: 0.92 }); else go(); });
}

// ---- the heroes large, for their pages in the book, and in fine gear everywhere else
for (const id of Object.keys(HEROES)) {
  const seed = () => srand(id.length * 31 + id.charCodeAt(0)), fine = { ...HEROES[id], fine: 1 };
  for (const [tag, H] of [['', HEROES[id]], ['-fine', fine]]) add(`big-${id}${tag}`, { ppu: 340, sh: 2, ink: 2.6, el: 0.13, day: true, group: 'book' }, (k) => (seed(), figure(k, H, 'idle', 0.35)));
  for (const [d, ry] of Object.entries(LOOK)) for (const p of Object.keys(POSES)) if (d === 'front' || p !== 'cheer') add(`${id}-fine-${d}-${p}`, { ...pose, group: 'gear' }, (k) => (seed(), figure(k, fine, p, ry)));
}

// ---- the tavern, of an evening: where it all begins
add('bar-room', { ppu: 150, sh: 7, ink: 2.2, el: 0.12, day: true, dusk: 0.45, group: 'bar' }, (k) => {
  for (let i = 0; i < 32; i++) k.box(-4.65 + i * 0.3, -0.03, 1, 0.29, 0.03, 6, jit(TIMBERS, 0.07), { mat: 7, b: 0.01 });
  for (let i = 0; i < 23; i++) k.box(-4.6 + i * 0.42, 0, -2, 0.43, 5, 0.1, shade('#e6cf9f', RR(0.93, 1.03)), { b: 0.01 });
  for (const x of [-4.4, -1.35, 1.35, 4.4]) k.box(x, 0, -1.92, 0.17, 5, 0.12, DARK, { mat: 7 });
  k.box(0, 2.75, -1.92, 9.4, 0.16, 0.12, DARK, { mat: 7 }); k.box(0, 1.0, -1.92, 9.4, 0.1, 0.1, WOOD, { mat: 7 });
  k.square(-2.75, -1.55, 0, 1.5, 0.7, 1.25, PAL.worn, { row: 0.22 }); k.square(-2.75, -1.7, 1.25, 1.1, 0.5, 3.6, PAL.worn, { row: 0.22 }); k.box(-2.75, 1.22, -1.35, 1.7, 0.12, 0.5, WOOD, { mat: 7, b: 0.03 }); k.box(-2.75, 0.1, -1.18, 0.85, 0.75, 0.06, '#3b2418');
  for (let i = 0; i < 10; i++) k.ball(-2.75 + RR(-0.28, 0.28), 0.2 + RR(0, 0.32), -1.1, 0.13, pick(['#ff8a2a', '#ffb545', '#ffd86a']), { d: 1, mat: 9, flat: 1 }); lit(k, -2.6, 0.8, -0.3); lit(k, -2.6, 0.5, 0.4);
  k.box(1.75, 0, -1.05, 4.2, 0.8, 0.5, '#8c5a30', { mat: 7, b: 0.03 }); k.box(1.75, 0.8, -1.05, 4.4, 0.1, 0.65, '#c98f56', { mat: 7, b: 0.03 }); for (const y of [1.5, 2.1]) k.box(2.3, y, -1.75, 3.0, 0.07, 0.35, '#8c5a30', { mat: 7 });
  for (let i = 0; i < 14; i++) k.cyl(0.95 + i * 0.21, 1.57, -1.75, 0.065, 0.055, 0.2, pick(['#5b9140', '#c04a39', '#3f6fae', '#d99a35']), { seg: 9 }); for (let i = 0; i < 8; i++) k.cyl(1.0 + i * 0.36, 2.17, -1.75, 0.11, 0.1, 0.2, '#a06b3c', { seg: 12, mat: 7 }); for (const x of [0.4, 1.1, 2.7, 3.4]) k.cyl(x, 0.9, -0.95, 0.08, 0.07, 0.15, '#a06b3c', { seg: 12, mat: 7 }); cakeOf(k, 2.0, 0.9, -1.0, '#f2a7b8', 1.1);
  k.win(-0.3, 1.5, -1.86, 0, { w: 0.75, h: 0.95 }); k.barrel(-4.0, 0, -0.9, 1.7); k.barrel(4.1, 0, 0.2, 1.7);
  for (const [x, y, z] of [[-1.7, 2.75, 0.2], [0, 3.0, 0], [1.7, 2.75, 0.2], [3.4, 2.9, 0]]) { hangLamp(k, x, y, z, '#ffcf6b', 1.8); k.beam([x, y + 0.5, z], [x, 5, z], 0.02, '#33302f'); lit(k, x, y - 0.3, z + 0.5); }
});
