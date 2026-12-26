// The heroes of Sky Isles, modelled after their painted portraits (src/assets/ui/portraits/): big heads, clear shapes, one thing each you
// could know them by from across the sky. `figure` builds one in a pose; HEROES says who wears what.
const SKIN = { fair: '#f2c6a0', warm: '#e0a878', tan: '#cf9264', goblin: '#93b25a' };
/** Each pose: arms as [raise, reach] in turns of a radian (right arm holds the weapon), legs' swing, lean, and a hop. */
const POSES = {
  idle: { r: [0.25, 0.25], l: [0.2, 0.2], leg: 0, lean: 0, up: 0 },
  walk1: { r: [0.3, -0.35], l: [0.25, 0.65], leg: 0.55, lean: 0.07, up: 0.03 },
  walk2: { r: [0.3, 0.65], l: [0.25, -0.35], leg: -0.55, lean: 0.07, up: 0.03 },
  hit1: { r: [2.5, -0.25], l: [0.5, 0.7], leg: -0.3, lean: -0.13, up: 0 },
  hit2: { r: [1.05, 1.35], l: [0.3, -0.3], leg: 0.6, lean: 0.24, up: 0 },
  cheer: { r: [2.95, 0.15], l: [2.6, 0.2], leg: 0, lean: -0.05, up: 0.12 },
};
/** A hand's place from the shoulder: `raise` out from the side and up, `reach` forward. */
function handOf(side, [raise, reach], len = 0.36) {
  const out = sin(raise) * 0.75, down = -cos(raise), f = sin(reach);
  const v = [side * out, down * cos(reach), f + (raise > 1.6 ? 0.1 : 0)], n = hypot(...v);
  return v.map((q) => (q / n) * len);
}
function figure(k, H, pose, ry) {
  const P = POSES[pose], skin = SKIN[H.skin || 'fair'], w = H.wide || 1;
  k.at(0, P.up, 0, ry, () => {
    k.at(0, 0, 0, 0, () => {
      // legs and boots, or a robe to the ground
      const hip = 0.36;
      if (H.robe) {
        k.cyl(0, 0.02, 0, 0.27 * w, 0.155 * w, 0.46, H.robe, { seg: 14 });
        k.cyl(0, 0.02, 0, 0.28 * w, 0.27 * w, 0.06, shade(H.trim || H.robe, H.trim ? 1 : 0.7), { seg: 14 });
        for (const s of [-1, 1]) k.box(s * 0.1, 0, 0.17 + s * P.leg * 0.14, 0.12, 0.08, 0.16, '#4a3220', { b: 0.03 });
      } else
        for (const s of [-1, 1]) {
          const a = s * P.leg, fx = s * 0.105 * w, fz = sin(a) * 0.3, fy = 0.05 + (1 - cos(a)) * 0.28;
          k.beam([s * 0.09 * w, hip, 0], [fx, fy + 0.03, fz], 0.125, H.legs || '#6b5236', 0);
          k.box(fx, fy - 0.05, fz + 0.03, 0.14, 0.12, 0.22, H.boots || '#4a3220', { b: 0.03 });
        }
      k.at(0, 0, 0, 0, () => {
        // body
        k.cyl(0, 0.33, 0, 0.185 * w, 0.165 * w, 0.36, H.tunic, { seg: 14 });
        if (!H.robe) k.cyl(0, 0.27, 0, 0.225 * w, 0.18 * w, 0.14, H.tunic, { seg: 14 });
        if (H.bare) k.ball(0, 0.6, 0.03, 0.17 * w, skin, { d: 2, sy: 0.7, flat: 0, var: 0 });
        k.cyl(0, 0.38, 0, 0.196 * w, 0.194 * w, 0.055, H.belt || '#5a3b23', { seg: 14 });
        k.box(0, 0.378, 0.185 * w, 0.08, 0.06, 0.03, '#e0b04a', { mat: 10, b: 0.01 });
        if (H.sash) k.beam([-0.15 * w, 0.66, 0.1], [0.13 * w, 0.4, 0.17 * w], 0.05, H.sash);
        if (H.scarf) { k.cyl(0, 0.645, 0, 0.2 * w, 0.125, 0.12, H.scarf, { seg: 14 }); k.cyl(0, 0.6, 0, 0.225 * w, 0.2 * w, 0.07, shade(H.scarf, 0.88), { seg: 14 }); }
        if (H.fur) for (let i = 0; i < 13; i++) { const a = (i / 13) * TAU; k.ball(cos(a) * 0.2 * w, 0.665 + 0.02 * sin(i * 5), sin(a) * 0.165, 0.09, shade(H.fur, RR(0.85, 1.12)), { d: 1, rough: 0.35, flat: 1 }); }
        if (H.steel) for (const s of [-1, 1]) { k.ball(s * 0.215 * w, 0.655, 0, 0.115, '#c3ccd6', { d: 2, flat: 0, sy: 0.8, mat: 10 }); k.cyl(s * 0.225 * w, 0.57, 0, 0.12, 0.115, 0.04, '#e0b04a', { seg: 12, mat: 10 }); }
        if (H.fine) {
          for (const s of [-1, 1]) { k.ball(s * 0.215 * w, 0.665, 0, 0.12, '#f0bf4a', { d: 2, flat: 0, sy: 0.7, mat: 10 }); k.cyl(s * 0.225 * w, 0.58, 0, 0.128, 0.122, 0.035, '#fff0c0', { seg: 12, mat: 10 }); }
          k.cyl(0, 0.27, 0, 0.232 * w, 0.226 * w, 0.04, '#f0bf4a', { seg: 14, mat: 10 }); if (H.robe) k.cyl(0, 0.08, 0, 0.285 * w, 0.275 * w, 0.05, '#f0bf4a', { seg: 14, mat: 10 });
          k.ball(0, 0.63, 0.19 * w, 0.045, '#6fd0ea', { d: 1, flat: 1, mat: 5 });
        }
        if (H.emblem) k.at(0, 0.53, 0.172 * w, 0, () => { k.cyl(0, 0, 0, 0.065, 0.065, 0.02, '#f0bf4a', { seg: 14, mat: 10 }); for (let i = 0; i < 8; i++) { const a = (i * PI) / 4; k.beam([cos(a) * 0.07, 0.01, sin(a) * 0.07], [cos(a) * 0.105, 0.01, sin(a) * 0.105], 0.022, '#f0bf4a', 10); } }, { rx: PI / 2 });
        if (H.cape) { const c = H.cape, sw = P.leg * 0.12 + 0.05; for (let i = 0; i < 5; i++) { const x0 = -0.2 + i * 0.08, x1 = x0 + 0.08, z = (x) => -0.13 - 0.05 * cos(x * 9); k.poly([[x0 * w, 0.68, z(x0)], [x1 * w, 0.68, z(x1)], [x1 * 1.5 * w, 0.14, z(x1) - 0.14 - sw], [x0 * 1.5 * w, 0.14, z(x0) - 0.14 - sw]], shade(c, i % 2 ? 0.92 : 1.04), 0, [0, 0.2, -1]); } }
        if (H.quiver) { k.beam([0.13, 0.42, -0.2], [-0.1, 0.86, -0.22], 0.11, '#7a4a2a', 7); for (let i = 0; i < 4; i++) k.beam([-0.1 + i * 0.02, 0.84, -0.22 + (i % 2) * 0.03], [-0.17 + i * 0.03, 1.0, -0.22 + (i % 2) * 0.04], 0.025, i % 2 ? '#f2e6cf' : '#c8472f'); }
        // arms
        const sh = [0.2 * w, 0.62, 0], hands = [];
        for (const s of [-1, 1]) {
          const d = handOf(s, s > 0 ? P.r : P.l), a = [s * sh[0], sh[1], sh[2]], h = addv(a, d), e = [a[0] + d[0] * 0.5 + s * 0.05, a[1] + d[1] * 0.5 - 0.02, a[2] + d[2] * 0.45 - 0.03];
          const sleeve = H.sleeve || H.tunic;
          k.beam(a, e, 0.115, sleeve); k.ball(a[0], a[1], a[2], 0.085, sleeve, { d: 1, flat: 0, var: 0 });
          k.beam(e, h, 0.09, H.cuff || sleeve); k.ball(e[0], e[1], e[2], 0.055, sleeve, { d: 1, flat: 0, var: 0 });
          k.ball(h[0], h[1], h[2], 0.066, H.glove || skin, { d: 2, flat: 0, var: 0 });
          hands.push(h);
        }
        const [L, Rr] = hands;
        // head
        k.cyl(0, 0.66, 0, 0.08, 0.08, 0.08, skin, { seg: 10 });
        k.at(0, 0.9, 0.01, 0, () => {
          k.ball(0, 0, 0, 0.2, skin, { d: 3, flat: 0, var: 0, sy: 1.02 });
          k.ball(0, -0.025, 0.2, 0.033, shade(skin, 0.93), { d: 1, flat: 0, var: 0 });
          for (const s of [-1, 1]) { k.ball(s * 0.075, 0.025, 0.178, 0.03, '#fffaf0', { d: 1, flat: 0, var: 0, sy: 1.2 }); k.ball(s * 0.073, 0.022, 0.196, 0.02, '#33210f', { d: 1, flat: 0, var: 0, sy: 1.25 }); k.beam([s * 0.045, 0.092 + (H.brow || 0), 0.18], [s * 0.115, 0.084, 0.163], 0.024, H.brows || H.hair || '#5a3b23'); k.ball(s * 0.2, -0.005, 0.0, 0.04, shade(skin, 0.95), { d: 1, flat: 0, var: 0 }); }
          H.head?.(k);
        });
        H.hold?.(k, Rr, L, P, pose);
      }, { rx: P.lean });
    }, { s: 1 });
  }, { s: (H.tall || 1) * 1.02 });
}
const hairCap = (k, c, { n = 22, y = 0.06, r = 0.075, back = 1 } = {}) => { for (let i = 0; i < n; i++) { const a = i * 2.4, q = 1 - (i + 0.5) / n, e = sqrt(1 - q * q); const x = cos(a) * e * 0.165, z = sin(a) * e * 0.165; if (z > 0.09 && q < 0.55) continue; k.ball(x, y + q * 0.15, z - 0.015, r, shade(c, RR(0.88, 1.12)), { d: 1, rough: 0.2, flat: 0.7 }); } if (back) for (let j = 0; j < 2; j++) for (let i = 0; i < 7; i++) k.ball(-0.15 + i * 0.05, -0.03 - j * 0.07, -0.13 - 0.02 * cos((i - 3) * 0.6), 0.07, shade(c, RR(0.85, 1.05)), { d: 1, rough: 0.2, flat: 0.7 }); };
const beard = (k, c, long = 0.1, wide = 0.1) => { for (let j = 0; j < 5; j++) for (const s of [-1, 0, 1]) { const t = j / 4; k.ball(s * wide * (1 - t * 0.65), -0.085 - t * long, 0.135 + 0.035 * (1 - t), 0.062 * (1 - t * 0.3), shade(c, RR(0.9, 1.1)), { d: 1, rough: 0.2, flat: 0.7 }); } for (const s of [-1, 1]) k.beam([0, -0.062, 0.2], [s * 0.1, -0.075, 0.165], 0.036, shade(c, 1.06)); };
const braid = (k, c, x, z, len, tie = '#c8472f') => { for (let i = 0; i < 6; i++) k.ball(x + (i % 2 ? 0.012 : -0.012), -0.05 - (i * len) / 6, z + i * 0.012, 0.045 - i * 0.003, shade(c, i % 2 ? 1.08 : 0.92), { d: 1, flat: 0.5 }); k.ball(x, -0.06 - len, z + 0.07, 0.03, tie, { d: 1 }); };
const blade = (k, h, P, len, o = {}) => { const up = P.r[0] > 1.6 ? 1 : 0.55, f = P.r[1] > 1 ? 1.4 : 0.35, v = norm([0.12, up, f]), tip = h.map((q, i) => q + v[i] * len), mid = h.map((q, i) => q + v[i] * 0.09); k.beam(h.map((q, i) => q - v[i] * 0.09), mid, 0.04, '#6b4a2a'); k.beam([mid[0] - 0.09, mid[1], mid[2]], [mid[0] + 0.09, mid[1], mid[2]], 0.045, '#e0b04a', 10); k.beam(mid, tip, o.w || 0.065, o.c || '#d5dce6', 10); };
const HEROES = {
  // Osric: bald, a proud moustache, mail and red wool; a pot lid of a shield and a ladle in his belt
  osric: { wide: 1.22, tunic: '#a83f31', sleeve: '#8b929c', cuff: '#8b929c', scarf: '#c04a39', legs: '#5a4a3a', brows: '#7a4526', skin: 'fair', head(k) { for (const s of [-1, 1]) { k.beam([0, -0.07, 0.2], [s * 0.1, -0.085, 0.175], 0.055, '#8a4f2b'); k.beam([s * 0.1, -0.085, 0.175], [s * 0.155, -0.045, 0.14], 0.04, '#8a4f2b'); } k.ball(0, -0.11, 0.14, 0.07, SKIN.fair, { d: 1, flat: 0, var: 0 }); }, hold(k, r, l, P) { const up = P.r[0] > 1.6; k.beam(r, [r[0], r[1] + (up ? 0.32 : 0.2), r[2] + (up ? -0.05 : 0.22)], 0.045, '#6b4a2a'); k.ball(r[0], r[1] + (up ? 0.36 : 0.24), r[2] + (up ? -0.06 : 0.27), 0.09, '#9aa3ad', { d: 1, flat: 1, mat: 10 }); k.at(l[0] - 0.05, l[1] + 0.04, l[2] + 0.07, -0.35, () => { k.cyl(0, 0, 0, 0.23, 0.21, 0.05, '#a8683a', { seg: 18, mat: 7 }); k.cyl(0, 0.03, 0, 0.235, 0.235, 0.03, '#b9c2cc', { seg: 18, mat: 10 }); k.cyl(0, 0.04, 0, 0.19, 0.19, 0.03, '#c04a39', { seg: 18 }); k.ball(0, 0.08, 0, 0.06, '#e0b04a', { d: 2, mat: 10 }); }, { rx: PI / 2 }); } },
  // Gwen: red hair, a feather, a green hood down her back, a bow as tall as her chest
  gwen: { wide: 0.88, tunic: '#4f8038', sleeve: '#e2d2ac', scarf: '#5b9140', legs: '#7a5a38', cape: '#4a7a35', quiver: 1, sash: '#7a4a2a', brows: '#8f4420', hair: '#c25a26', head(k) { hairCap(k, '#c25a26', { r: 0.08 }); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.ball(s * (0.17 + i * 0.006), -0.03 - i * 0.055, -0.03 + i * 0.01, 0.062, shade('#c25a26', RR(0.88, 1.1)), { d: 1, flat: 0.6 }); k.poly([[0.16, 0.06, 0.02], [0.23, 0.12, 0.0], [0.3, 0.27, -0.05], [0.2, 0.2, -0.02]], '#f0e2c8', 0, [0.2, 0, 1]); k.poly([[0.23, 0.17, 0.005], [0.265, 0.18, 0], [0.3, 0.275, -0.045], [0.26, 0.25, -0.03]], '#8a5a34', 0, [0.2, 0, 1]); }, hold(k, r, l, P, pose) { const h = pose.startsWith('hit') ? [l[0] + 0.12, 0.62, 0.38] : l; if (pose.startsWith('hit')) k.beam([-0.2, 0.62, 0], h, 0.085, '#e2d2ac'); const pts = [[0, 0.33, -0.05], [0, 0.2, 0.07], [0, 0, 0.1], [0, -0.2, 0.07], [0, -0.33, -0.05]].map((v) => addv(h, v)); for (let i = 0; i < 4; i++) k.beam(pts[i], pts[i + 1], 0.036, '#8c5a30', 7); k.beam(pts[0], pose === 'hit1' ? addv(h, [0.1, 0, -0.26]) : pts[4], 0.01, '#f2e6cf'); if (pose === 'hit1') { k.beam(addv(h, [0.1, 0, -0.26]), pts[4], 0.01, '#f2e6cf'); k.beam(addv(h, [0.1, 0, -0.26]), addv(h, [0, 0, 0.16]), 0.022, '#e9d9b0'); } } },
  // Pip: mop of hair, patched purple coat, a coin always in the air
  pip: { wide: 0.9, tall: 0.93, tunic: '#4a3f63', sleeve: '#5d4f7e', cape: '#54466f', belt: '#7a4a2a', legs: '#4a4038', brows: '#4f3420', brow: 0.015, hair: '#6b4628', head(k) { hairCap(k, '#6b4628', { n: 26, r: 0.085, y: 0.075 }); for (let i = 0; i < 5; i++) k.beam([-0.1 + i * 0.05, 0.17, 0.08], [-0.13 + i * 0.07, 0.22 + (i % 2) * 0.03, 0.14], 0.045, shade('#6b4628', RR(0.9, 1.15))); k.beam([-0.05, -0.08, 0.19], [0.07, -0.065, 0.185], 0.018, '#8a4a34'); }, hold(k, r, l, P, pose) { const v = P.r[1] > 1 ? [0, 0.05, 0.3] : [0.04, 0.2, 0.18]; k.beam(r, addv(r, v), 0.04, '#d5dce6', 10); if (pose === 'idle' || pose === 'cheer') k.at(l[0], l[1] + 0.2, l[2] + 0.06, 0.4, () => k.cyl(0, 0, 0, 0.07, 0.07, 0.022, '#f0bf4a', { seg: 14, mat: 10 }), { rx: PI / 2 }); else k.beam(l, addv(l, [0, 0.05, 0.22]), 0.035, '#d5dce6', 10); k.box(0.17, 0.3, 0.12, 0.13, 0.14, 0.09, '#9a6a3a', { b: 0.04 }); } },
  // Amity: white hood and habit, a sun on her breast, a lantern of daylight
  amity: { robe: '#e9dfca', trim: '#c9a35a', tunic: '#efe6d3', sleeve: '#c59a63', cuff: '#efe6d3', belt: '#c59a63', emblem: 1, brows: '#8a6a4a', head(k) { k.ball(0, 0.035, -0.045, 0.232, '#f4ecda', { d: 3, flat: 0, var: 0 }); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.ball(s * (0.18 - i * 0.012), 0.06 - i * 0.075, 0.07 - i * 0.01, 0.066, '#f4ecda', { d: 1, flat: 0, var: 0.02 }); for (let i = -2; i < 3; i++) k.ball(i * 0.07, 0.17 - abs(i) * 0.02, 0.1, 0.06, '#f4ecda', { d: 1, flat: 0, var: 0.02 }); k.cyl(0, -0.27, 0, 0.23, 0.15, 0.13, '#f4ecda', { seg: 14 }); }, hold(k, r) { const t = addv(r, [0.02, 0.42, 0.05]); k.beam(addv(r, [0, -0.5, 0.0]), t, 0.042, '#b98a50', 7); k.at(t[0], t[1] + 0.08, t[2], 0, () => { k.ball(0, 0, 0, 0.075, '#ffe27a', { d: 2, mat: 9, flat: 0 }); for (let i = 0; i < 8; i++) { const a = (i * PI) / 4; k.beam([cos(a) * 0.09, sin(a) * 0.09, 0], [cos(a) * 0.15, sin(a) * 0.15, 0], 0.03, '#f0bf4a', 10); } }); } },
  // Merrick: a yellow hat that has seen things, a beard to his belt, a crystal on a root
  merrick: { robe: '#c98a2c', trim: '#8a5a1f', tunic: '#d3963a', sleeve: '#c98a2c', cuff: '#a86f22', belt: '#6b4a2a', brows: '#d9d6cf', brow: 0.02, head(k) { const g = '#dcd9d2'; hairCap(k, g, { n: 10, y: -0.03, r: 0.07 }); beard(k, g, 0.34, 0.095); k.at(0, 0.115, -0.03, 0, () => k.cyl(0, 0, 0, 0.32, 0.3, 0.035, '#c98a2c', { seg: 20 }), { rx: -0.16 }); k.cyl(0, 0.125, -0.01, 0.2, 0.13, 0.17, '#d3963a', { seg: 16 }); k.cyl(0, 0.13, -0.01, 0.206, 0.196, 0.04, '#8a5a1f', { seg: 16 }); k.at(0, 0.29, -0.01, 0, () => { k.cyl(0, 0, 0, 0.13, 0.07, 0.14, '#d3963a', { seg: 14 }); k.at(0, 0.13, 0, 0, () => k.cyl(0, 0, 0, 0.07, 0.008, 0.17, '#c98a2c', { seg: 12 }), { rz: -0.9 }); }, { rz: -0.35 }); }, hold(k, r) { const t = addv(r, [0.02, 0.4, 0.06]); k.beam(addv(r, [-0.01, -0.5, 0]), addv(r, [0.02, 0.1, 0.02]), 0.05, '#7a5230', 7); k.beam(addv(r, [0.02, 0.1, 0.02]), t, 0.045, '#8a5f38', 7); for (const s of [-1, 1]) k.beam(t, addv(t, [s * 0.07, 0.1, 0]), 0.03, '#7a5230', 7); k.at(t[0], t[1] + 0.05, t[2], 0, () => crystals(k, 0, 0, 0, 0.17, undefined, 1)); } },
  // Bjorn: a red mane, furs, bare arms, an axe nobody else can lift
  bjorn: { wide: 1.35, tall: 1.12, tunic: '#6b4a30', bare: 1, sleeve: '#e7b48c', cuff: '#e7b48c', belt: '#4a3220', legs: '#7a6248', boots: '#8a7560', fur: '#8b7a66', brows: '#a84a1e', brow: -0.01, hair: '#c4551f', head(k) { hairCap(k, '#c4551f', { r: 0.085 }); beard(k, '#c4551f', 0.17, 0.11); for (const s of [-1, 1]) braid(k, '#c4551f', s * 0.17, 0.06, 0.24, '#e0b04a'); k.beam([0.05, 0.1, 0.18], [0.12, -0.04, 0.175], 0.013, '#b5543a'); }, hold(k, r, l, P) { const v = norm([0.05, P.r[0] > 1.6 ? 1 : 0.8, P.r[1] > 1 ? 1.1 : 0.15]), t = r.map((q, i) => q + v[i] * 0.52); k.beam(r.map((q, i) => q - v[i] * 0.2), t, 0.055, '#7a5230', 7); k.at(t[0], t[1] - 0.05, t[2], 0, () => { for (const s of [-1, 1]) k.poly([[s * 0.02, -0.07, 0.0], [s * 0.2, -0.16, 0.0], [s * 0.24, 0.02, 0], [s * 0.19, 0.18, 0.0], [s * 0.02, 0.09, 0]], '#c3ccd6', 10, [0, 0, 1]); for (const s of [-1, 1]) k.poly([[s * 0.02, 0.09, -0.03], [s * 0.19, 0.18, -0.03], [s * 0.24, 0.02, -0.03], [s * 0.2, -0.16, -0.03], [s * 0.02, -0.07, -0.03]], '#a8b1bc', 10, [0, 0, -1]); k.box(0, -0.07, -0.015, 0.07, 0.17, 0.07, '#8b93a0', { mat: 10 }); }); } },
  // Rowan: antlers and ivy, long grey braids, a coat of leaves
  rowan: { robe: '#5a7340', trim: '#7a5a38', tunic: '#64804a', sleeve: '#4d6637', cuff: '#7a5a38', fur: '#7d6a52', brows: '#a9a59c', head(k) { const g = '#b9b6ae'; hairCap(k, g, { r: 0.078 }); for (const s of [-1, 1]) braid(k, g, s * 0.17, 0.05, 0.3, '#7fae45'); for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU; k.ball(cos(a) * 0.19, 0.12, sin(a) * 0.185 - 0.01, 0.045, pick(['#74ad4e', '#5d9b46', '#8fbf5c']), { d: 1, rough: 0.3, flat: 1 }); } for (const s of [-1, 1]) { const b = '#c9a77a'; k.beam([s * 0.1, 0.17, 0], [s * 0.2, 0.33, -0.02], 0.04, b); k.beam([s * 0.2, 0.33, -0.02], [s * 0.17, 0.5, 0], 0.03, b); k.beam([s * 0.2, 0.33, -0.02], [s * 0.32, 0.42, 0.02], 0.028, b); k.beam([s * 0.15, 0.25, 0], [s * 0.26, 0.26, 0.05], 0.026, b); } }, hold(k, r) { const t = addv(r, [0.02, 0.42, 0.05]); k.beam(addv(r, [-0.01, -0.5, 0]), t, 0.045, '#7a5a38', 7); k.beam(t, addv(t, [0.1, 0.08, 0]), 0.035, '#7a5a38', 7); k.beam(addv(t, [0.1, 0.08, 0]), addv(t, [0.04, 0.17, 0]), 0.03, '#7a5a38', 7); for (let i = 0; i < 5; i++) k.ball(t[0] + 0.05 + 0.05 * cos(i * 1.4), t[1] + 0.08 + 0.05 * sin(i * 1.4), t[2], 0.035, pick(['#8fd05a', '#74ad4e']), { d: 1, flat: 1 }); } },
  // Caspian: polished to a mirror, a sun on his chest, a plume, a very good cape
  caspian: { wide: 1.05, tall: 1.06, tunic: '#efe6d3', sleeve: '#c3ccd6', cuff: '#d5dce6', glove: '#aab3be', belt: '#c98a2c', legs: '#aab3be', boots: '#8b93a0', steel: 1, emblem: 1, cape: '#3f6fae', skin: 'tan', brows: '#3a2818', hair: '#3a2818', head(k) { k.ball(0, 0.045, -0.02, 0.225, '#c3ccd6', { d: 3, flat: 0, var: 0, mat: 10 }); for (const s of [-1, 1]) { k.box(s * 0.185, -0.15, 0.03, 0.05, 0.22, 0.2, '#b4bdc8', { mat: 10, b: 0.02 }); } k.at(0, 0.12, 0.13, 0, () => k.box(0, 0, 0, 0.34, 0.09, 0.1, '#dfe5ec', { mat: 10, b: 0.04 }), { rx: -0.5 }); for (let i = 0; i < 9; i++) k.ball(0, 0.27 + 0.09 * sin((i / 8) * PI), 0.09 - i * 0.05, 0.062 - i * 0.002, shade('#d24a34', RR(0.92, 1.1)), { d: 1, rough: 0.25, flat: 0.5 }); }, hold(k, r, l, P) { blade(k, r, P, 0.58, { w: 0.07 }); k.at(l[0] - 0.05, l[1] + 0.05, l[2] + 0.07, -0.35, () => { k.plate([[-0.17, 0.2], [0.17, 0.2], [0.17, -0.04], [0, -0.27], [-0.17, -0.04]], 0, 0.05, '#f4ecda', 0); k.plate([[-0.03, 0.18], [0.03, 0.18], [0.03, -0.2], [0, -0.24], [-0.03, -0.2]], 0.05, 0.015, '#e0b04a', 10); k.ball(0, 0.05, 0.07, 0.06, '#f0bf4a', { d: 1, mat: 10, sy: 1 }); }); } },
  // Vexa: a violet hood, a captain's hat on top of it, a long coat, a gold earring
  vexa: { wide: 0.94, tunic: '#3d3350', sleeve: '#5b4a80', cuff: '#e2d2ac', cape: '#54417a', scarf: '#5b4a80', belt: '#7a4a2a', sash: '#c8472f', legs: '#3a3040', brows: '#5f2f20', hair: '#7a3a24', head(k) { hairCap(k, '#7a3a24', { n: 12, y: 0.02 }); k.ball(0, 0.045, -0.05, 0.222, '#5b4a80', { d: 3, flat: 0, var: 0 }); for (const s of [-1, 1]) { k.ball(s * 0.17, -0.05, 0.03, 0.06, '#5b4a80', { d: 1, flat: 0 }); k.beam([s * 0.13, 0.07, 0.15], [s * 0.17, -0.08, 0.12], 0.05, '#7a3a24'); } k.ball(0.2, -0.07, 0.04, 0.026, '#f0bf4a', { d: 1, mat: 10 }); k.at(0, 0.16, 0, 0, () => { k.cyl(0, 0, 0, 0.17, 0.15, 0.12, '#33293f', { seg: 16 }); for (const [a, q] of [[0, 0.1], [2.1, 0.12], [-2.1, 0.12]]) k.at(0, 0, 0, a, () => k.at(0, 0.02, 0.19, 0, () => k.box(0, 0, 0, 0.36, 0.13, 0.05, '#40344f', { b: 0.04 }), { rx: 0.35 + q })); k.beam([-0.16, 0.16, 0.2], [0.16, 0.16, 0.2], 0.02, '#f0bf4a', 10); }); }, hold(k, r, l, P) { blade(k, r, P, 0.46, { w: 0.06 }); } },
  // Nib: a very small goblin in a saucepan, with a flag he made himself
  nib: { wide: 0.98, tall: 0.74, skin: 'goblin', tunic: '#3f6fae', sleeve: '#d9cba4', cuff: '#d9cba4', belt: '#7a4a2a', legs: '#6b5a3a', brows: '#4f6a2a', scarf: '#d9cba4', emblem: 1, head(k) { for (const s of [-1, 1]) { k.at(s * 0.19, 0.0, -0.01, 0, () => k.cyl(0, 0, 0, 0.075, 0.008, 0.26, '#93b25a', { seg: 8 }), { rz: -s * 1.15 }); k.beam([s * 0.06, -0.105, 0.17], [s * 0.065, -0.07, 0.185], 0.022, '#fffaf0'); } k.beam([-0.07, -0.1, 0.175], [0.07, -0.1, 0.175], 0.016, '#5f7a34'); k.cyl(0, 0.055, -0.01, 0.215, 0.2, 0.16, '#9aa3ad', { seg: 18, mat: 10 }); k.cyl(0, 0.05, -0.01, 0.228, 0.228, 0.03, '#7d8792', { seg: 18, mat: 10 }); k.beam([-0.2, 0.15, -0.06], [-0.46, 0.2, -0.14], 0.05, '#6b4a2a', 7); }, hold(k, r, l) { const t = addv(r, [0.02, 0.62, 0.02]); k.beam(addv(r, [0, -0.35, 0]), t, 0.04, '#8c5a30', 7); k.poly([addv(t, [0, -0.02, 0]), addv(t, [0.42, -0.09, 0.02]), addv(t, [0.33, -0.19, 0.02]), addv(t, [0.44, -0.3, 0.02]), addv(t, [0, -0.34, 0])], '#d24a34', 0, [0, 0, 1]); k.poly([addv(t, [0, -0.34, -0.01]), addv(t, [0.44, -0.3, 0.01]), addv(t, [0.33, -0.19, 0.01]), addv(t, [0.42, -0.09, 0.01]), addv(t, [0, -0.02, -0.01])], '#b83f2c', 0, [0, 0, -1]); k.ball(t[0] + 0.17, t[1] - 0.18, t[2] + 0.03, 0.05, '#f0bf4a', { d: 1, mat: 10, sy: 1 }); } },
};
