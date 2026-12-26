// Every picture in Sky Isles. Each entry draws a model with its foot at the origin; bake.mjs renders it by day and by
// night. `ppu` is pixels per game unit, `sh` how far the shadow map reaches (small for small things), `ink` the outline.
const EL = 0.5; // the camera's tilt: the same number as SKY.view.tilt in src/sim/config.js (bake.mjs checks)
const P_STONE = ['#e6ddc8', '#d8cdb4', '#f0e8d6'];
const LOOK = { front: 0.55, back: 2.55 }; // facing right, towards us or away; the game mirrors them for left

/** An isle's top: a slightly ragged disc of turf with a tufted rim, on a cone of rock. */
function islet(k, r, c, fn, dep = 1) {
  const n = 44, e = (a) => r * (1 + 0.045 * sin(a * 3 + r) + 0.03 * sin(a * 7 + 1)), P = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU; P.push([cos(a) * e(a), 0, sin(a) * e(a)]); }
  land(k, -r * 1.06, r * 1.06, -r * 1.06, r * 1.06, () => 0, (x, z) => (hypot(x, z) < e(Math.atan2(z, x)) ? shade(c[0], 0.95 + 0.1 * noise(x * 0.55 + r, z * 0.55) + RR(-0.015, 0.015)) : null), 0.22);
  for (let i = 0; i < n; i++) { const p = P[i]; k.ball(p[0] * 0.985, -0.2, p[2] * 0.985, RR(0.42, 0.62) * min(1, r / 4 + 0.2), shade(pick(c), 0.86), { d: 1, rough: 0.3, mat: 1, sy: 0.6, w: 0 }); }
  k.cyl(0, -r * 1.05 * dep, 0, r * 0.12, r * 0.84, r * 1.05 * dep - 0.25, '#8b7a66', { seg: 18, mat: 6 });
  rockUnder(k, 0, 0, r, -0.35 - r * 0.13, r * 0.95 * dep);
  fn?.();
}
const crags = (k, r, from, to, n, c = ['#a8957c', '#97856e', '#b7a68c'], h = 1.5) => {
  for (let i = 0; i < n; i++) { const a = PI + from + ((to - from) * i) / (n - 1); k.ball(cos(a) * r * 0.86, 0.3, sin(a) * r * 0.84, RR(0.75, 1.15), pick(c), { d: 2, rough: 0.4, flat: 1, mat: 6, sy: h * RR(0.8, 1.2) }); }
};
const DRY = ['#b3a862', '#a89c58', '#c0b56e'], CHALK = ['#a7b7b0', '#b7c5bd', '#97a9a3'], SNOW = ['#dfeaf0', '#eef5f8', '#cfdfe8'], ASH = ['#a58a72', '#97795f', '#b39a80'];
const ICE = ['#6fd0ea', '#4fb3d8', '#a5e8f5'];

const SPRITES = {};
const add = (id, opt, fn) => (SPRITES[id] = { ppu: 104, sh: 4, ink: 2, ...opt, build: fn });

// ---- the isles (each its own picture)
const big = { ppu: 100, sh: 12, ink: 2.2, page: 'own' };
add('isle-home', big, (k) => {
  islet(k, HOME.r, G.g, () => {
    const { pier: q } = HOME;
    cobble(k, [[q[0], HOME.r - 0.2], [q[0] * 0.8, 3.0], [0.1, 1.2], [0, -0.6]], 0.5);
    cobble(k, [[0.1, 1.4], [-2.4, 1.0], [-3.6, 1.6]], 0.36); cobble(k, [[0.1, 1.4], [2.4, 1.0], [3.6, 1.6]], 0.36);
    for (const [x, z] of HOME.plots) cobble(k, [[x - 0.8, z], [x + 0.8, z]], 0.8, () => 0, ['#c9b88f', '#bda97e', '#d3c49d']);
    for (const [x, z, s, t, v] of [[-5.1, -1.8, 1.1, 'beech', 0], [5.2, -1.7, 1.15, 'oak', 1], [-3.9, -3.9, 1.1, 'pine', 0], [4.1, -3.9, 1.1, 'spruce', 1], [-0.9, -5.4, 0.9, 'bush', 1], [1.2, -5.5, 1, 'oak', 2]]) tree(k, x, z, 0, s, t, v);
    for (const [x, z] of [[-5.6, 0.6], [5.7, 0.4], [-4.0, 3.9], [4.8, 3.2], [-0.8, 4.9]]) flowers(k, x, z, 0, 7, 0.4);
    well(k, -1.35, 2.35); lampPost(k, 1.15, 2.6); lampPost(k, -0.95, 0.75); lit(k, 0, 1.2, 0.8);
    jetty(k, q[0], 0, HOME.r - 0.35, 0, 1.75, 1.15);
  });
  fall(k, -3.6, HOME.r * 0.8, -0.02, -7, 0.8, -0.6);
});
add('isle-goblin', big, (k) => islet(k, RAID_R, DRY, () => { crags(k, RAID_R, 0.35, 2.8, 9); for (const [x, z, t] of [[-4.4, 1.2, 'snag'], [4.5, 0.8, 'pine'], [-3.6, 3.0, 'bush']]) tree(k, x, z, 0, 1, t, 1); flowers(k, 3.4, 3.1, 0, 6, 0.4); }));
add('isle-crystal', big, (k) => islet(k, RAID_R, CHALK, () => { crags(k, RAID_R, 0.5, 2.6, 6, ['#8f9ba0', '#7f8c93', '#a3afb3']); for (const [x, z, s] of [[-3.9, -2.2, 1.7], [3.9, -2.3, 1.9], [-4.6, 0.6, 1.1], [4.7, 0.9, 1.2], [0.6, -4.4, 1.6]]) crystals(k, x, z, 0, s, ICE, 6); }));
add('isle-frost', big, (k) => islet(k, RAID_R, SNOW, () => { crags(k, RAID_R, 0.3, 2.85, 9, ['#c5d5de', '#b3c6d1', '#dce8ee'], 1.9); for (const [x, z, t] of [[-4.5, 0.9, 'pine'], [4.5, 1.1, 'spruce'], [-3.9, 2.4, 'snag']]) tree(k, x, z, 0, 1.1, t, 1); }));
add('isle-dragon', big, (k) => islet(k, RAID_R, ASH, () => { crags(k, RAID_R, 0.2, 2.95, 11, ['#7d6a62', '#6c5a55', '#8f7a70'], 2); for (let i = 0; i < 110; i++) { const a = RR(0, TAU), q = RR(0, 1.6); k.cyl(cos(a) * q, 0.02 + 0.16 * R(), -2.6 + sin(a) * q * 0.7, 0.12, 0.12, 0.05, '#f0bf4a', { seg: 9, mat: 10 }); } tree(k, -4.4, 1.0, 0, 1.1, 'snag', 1); tree(k, 4.4, 1.3, 0, 1, 'snag', 0); }));
// (towed home, they shrink to these)
const small = { ppu: 104, sh: 5, ink: 2 };
add('tow-goblin', small, (k) => islet(k, 2.1, ['#cdb35a', '#d9c06a', '#bfa44f'], () => { for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) k.ball(-1 + j * 0.4, 0.12, -0.7 + i * 0.5, 0.17, pick(['#e0bb4a', '#cfa63c', '#8fb04a']), { d: 1, rough: 0.3 }); tree(k, 1.35, -0.9, 0, 0.9, 'oak', 1); folk(k, 0.3, 1.35, 0, { hat: 'straw', ry: 0.2 }); }, 0.9));
add('tow-crystal', small, (k) => islet(k, 2.1, CHALK, () => { crystals(k, 0, -0.3, 0, 1.6, ICE, 6); crystals(k, 1.1, 0.4, 0, 0.8, ICE); crystals(k, -1.1, 0.5, 0, 0.7, ICE); }, 0.9));
add('tow-frost', small, (k) => islet(k, 2.1, SNOW, () => { house(k, -0.2, -0.3, { ry: -0.3, n: 1, w: 1.5, roof: TILE.night, s: 0.85, rh: 1.4 }); tree(k, 1.4, -0.5, 0, 1, 'pine', 0); tree(k, -1.5, -0.4, 0, 0.9, 'spruce', 1); }, 0.9));
add('tow-dragon', small, (k) => islet(k, 2.1, ASH, () => { tower(k, 0, -0.4, { r: 0.65, h: 2, roof: TILE.gold, rh: 1.8, pal: P_STONE }); }, 0.9));

// ---- the town
add('hall-1', {}, (k) => { house(k, 0, 0, { flat: 1, w: 2.1, d: 1.7, n: 1, roof: TILE.night, rh: 1.7, s: 1.1 }); tower(k, 1.35, -0.45, { flat: 1, r: 0.5, h: 1.9, roof: TILE.slate, rh: 1.4, pal: P_STONE }); });
add('hall-2', {}, (k) => { tower(k, 0, -0.2, { flat: 1, r: 0.95, h: 2.7, roof: TILE.night, rh: 2.2, pal: P_STONE }); house(k, -1.15, 0.35, { flat: 1, ry: 0.35, w: 1.4, d: 1.2, n: 1, roof: TILE.slate, rh: 1.2, s: 0.95 }); tower(k, 1.35, 0.1, { flat: 1, r: 0.55, h: 2.1, roof: TILE.slate, rh: 1.6, pal: P_STONE }); });
add('hall-3', { sh: 5 }, (k) => { tower(k, 0, -0.5, { flat: 1, r: 1, h: 3.7, roof: TILE.night, rh: 2.6, pal: P_STONE, crystal: 1 }); tower(k, -1.45, 0.1, { flat: 1, r: 0.58, h: 2.3, roof: TILE.slate, rh: 1.7, pal: P_STONE }); tower(k, 1.45, 0, { flat: 1, r: 0.58, h: 2.7, roof: TILE.slate, rh: 1.8, pal: P_STONE }); });
add('inn', {}, (k) => { house(k, 0, 0, { flat: 1, ry: 0.35, n: 2, w: 1.7, roof: TILE.red, rh: 1.3 }); k.barrel(1.15, 0, 0.75, 1.1); k.barrel(1.4, 0, 0.4, 1.1); });
add('market', {}, (k) => { stall(k, -0.55, 0.2, 0, 0.3, '#3d6cba'); stall(k, 0.75, -0.35, 0, -0.35, '#cf4630'); k.crate(0.55, 0, 0.75, 0.4, 0.3); k.crate(-1.2, 0, -0.5, 0.42, -0.2); k.barrel(1.25, 0, 0.5, 1); });
add('forge', {}, (k) => k.at(-0.1, 0, 0, 0, () => smithy(k, 0, 0.1, { ry: -0.3, roof: TILE.teal })));
add('warriors', {}, (k) => { house(k, 0, 0, { flat: 1, ry: -0.2, n: 1, w: 2, d: 1.5, roof: TILE.rose, rh: 1.5, shut: '#a3392c' }); tower(k, -1.1, -0.35, { flat: 1, r: 0.45, h: 1.9, roof: TILE.red, rh: 1.3, pal: P_STONE }); for (const x of [0.75, 1.2]) k.at(x, 0.55, 1.05, 0, () => { k.cyl(0, 0, 0, 0.2, 0.2, 0.06, '#cf4630', { seg: 16 }); k.ball(0, 0.08, 0, 0.06, '#f0bf4a', { mat: 10, d: 1 }); }, { rx: PI / 2 }); });
add('rangers', {}, (k) => { house(k, 0, 0, { flat: 1, ry: 0.25, n: 1, w: 1.8, d: 1.4, roof: TILE.moss, rh: 1.7, shut: '#4f7f3a' }); tree(k, 1.35, -0.4, 0, 1.05, 'pine', 0); tree(k, -1.35, -0.3, 0, 0.9, 'spruce', 1); });
add('wizards', {}, (k) => { tower(k, 0, 0, { flat: 1, r: 0.72, h: 2.7, roof: TILE.plum, rh: 2.2, crystal: 1 }); crystals(k, 1.05, 0.5, 0, 0.8); crystals(k, -1.0, 0.45, 0, 0.6); });
add('watch', {}, (k) => { tower(k, 0, 0, { flat: 1, r: 0.55, h: 2.3, roof: TILE.gold, rh: 1.4, pal: PAL.grey }); });

// ---- the ship: the whole boat, then her near side alone (drawn again over the crew, so they stand inside)
const CREW_LAMP = '#ffcf6b';
function hull(k, front) {
  const L = 2.5, H = 1.15, n = 26, hw = (q) => 1.0 * Math.pow(max(0, 1 - Math.pow(abs(q), 2.6)), 0.6);
  srand(5);
  for (let i = 0; i < n; i++) {
    const u = -1 + (2 * (i + 0.5)) / n, w = hw(u), up = 0.55 * Math.pow(abs(u), 3);
    for (let j = 0; j < 5; j++) { const yy = -H + (H * j) / 5 + up, ww = w * Math.pow((j + 0.8) / 5, 0.5); for (const q of front ? [1] : [-1, 1]) k.box(u * L, yy, q * ww, (2 * L) / n + 0.02, H / 5 + 0.02, 0.12, jit(j === 4 ? ['#c98f56', '#c28a52'] : ['#9a6236', '#93602f', '#a86f40'], 0.03), { mat: 7, b: 0.02 }); }
    for (const q of front ? [1] : [-1, 1]) k.box(u * L, up, q * w, (2 * L) / n + 0.03, 0.09, 0.2, '#6f4726', { mat: 7, b: 0.02 });
    if (front) continue;
    k.box(u * L, -H + up, 0, (2 * L) / n + 0.02, 0.1, w * 0.9, '#7d4e29', { mat: 7 });
    k.box(u * L, -0.42 + up * 0.5, 0, (2 * L) / n + 0.01, 0.08, 2 * w * 0.92, jit(['#bd8752', '#b27c48'], 0.06), { mat: 7, b: 0.01 });
  }
  return { L, hw };
}
add('ship', { sh: 5.5 }, (k) => {
  const { L, hw } = hull(k, false);
  limb(k, [[L - 0.05, 0.45, 0], [L + 0.35, 0.8, 0], [L + 0.45, 1.25, 0]], 0.2, 0.15, '#e0a83a'); k.ball(L + 0.55, 1.42, 0, 0.22, '#eebc55', { d: 2, mat: 10 }); k.beam([L + 0.7, 1.42, 0], [L + 0.95, 1.3, 0], 0.11, '#c98a2c', 10);
  k.beam([-L, 0.1, 0], [-L - 0.4, 0.1, 0], 0.12, '#b07b3a', 10); for (let i = 0; i < 4; i++) k.at(-L - 0.4, 0.1, 0, 0, () => k.box(0, 0, 0, 0.05, 0.6, 0.2, '#c98f56', { mat: 7, ry: 0.5 }), { rx: (i * PI) / 2 + 0.4 });
  balloon(k, 0, 4.1, 0, 2.6, 1.3); for (const u of [-1.9, -0.7, 0.7, 1.9]) for (const q of [-1, 1]) k.beam([u, 0.1, q * hw(u / L)], [u * 0.95, 3.35 + (abs(u) > 1 ? 0.25 : 0), q * 0.75], 0.04, '#6f5a3a', 0);
  for (const u of [-1.4, 1.4]) { hangLamp(k, u, 2.4, 0.3, CREW_LAMP, 1.3); k.beam([u, 2.7, 0.3], [u, 3.1, 0.25], 0.02, '#6f5a3a', 0); lit(k, u, 1.6, 0.6); }
});
add('ship-side', { sh: 5.5 }, (k) => { hull(k, true); lit(k, 0, 1.6, 0.6); });
add('raft', {}, (k) => { for (let i = 0; i < 9; i++) k.box(-1.2 + i * 0.3, 0, 0, 0.28, 0.2, 1.7, jit(['#5f4a3a', '#6c5543', '#54402f'], 0.07), { mat: 7 }); balloon(k, 0, 2.9, 0, 1.35, 0.72, '#4e3a5a', '#2f2838', 0); for (const a of [-1, 1]) for (const b of [-0.6, 0.6]) k.beam([a, 0.2, b], [a * 0.8, 2.4, b * 0.7], 0.03, '#6f5a3a', 0); });

// ---- people: facing right, towards us and away
const body = { ppu: 150, sh: 1.6, ink: 2 };
const pose = { ppu: 150, sh: 2, ink: 1.8 };
for (const id of Object.keys(HEROES)) for (const [d, ry] of Object.entries(LOOK)) for (const p of Object.keys(POSES)) if (d === 'front' || p !== 'cheer') add(`${id}-${d}-${p}`, pose, (k) => (srand(id.length * 31 + id.charCodeAt(0)), figure(k, HEROES[id], p, ry)));
for (const [d, ry] of Object.entries(LOOK)) {
  add(`villager-${d}`, body, (k) => folk(k, 0, 0, 0, { hat: 'straw', c: '#c98a35', s: 1.1, ry }));
  add(`porter-${d}`, body, (k) => folk(k, 0, 0, 0, { bag: 1, c: '#4f7f86', s: 1.1, ry }));
  add(`goblin-${d}`, body, (k) => brute(k, 0, 0, 0, 0.72, ry));
  add(`ogre-${d}`, body, (k) => brute(k, 0, 0, 0, 1.35, ry, '#9a7f5a'));
  add(`shaman-${d}`, body, (k) => folk(k, 0, 0, 0, { hat: 'hood', c: '#2f6b52', skin: '#8fae58', staff: '#8dff7a', s: 1.3, ry }));
  add(`imp-${d}`, body, (k) => imp(k, 0, 0.45, 0, 0.85, ry));
}
add('captain', body, (k) => folk(k, 0, 0, 0, { hat: 'cap', c: '#3f6fae', s: 1.25, ry: 1 }));
add('dragon', { ppu: 110, sh: 5 }, (k) => dragon(k, 0, 0, 0, 1.35, 0.9));
add('hut', {}, (k) => { k.cyl(0, 0, 0, 1.0, 0.12, 1.7, '#a07a4e', { seg: 11, mat: 7 }); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; k.beam([cos(a) * 1.05, 0, sin(a) * 1.05], [cos(a) * -0.12, 2.05, sin(a) * -0.12], 0.07, '#5f4a3a'); } k.box(0.1, 0, 0.86, 0.6, 0.75, 0.2, '#2f2119', { b: 0.1 }); k.ball(0.95, 0.15, 0.75, 0.2, '#f0e2c0', { d: 1 }); k.poly([[0, 2.0, 0], [0.8, 2.15, 0], [0.7, 1.85, 0], [0.85, 1.6, 0], [0, 1.65, 0]], '#8a3a2c', 0, [0, 0, 1]); });

// ---- out on the isles: the smaller islets that lead to a boss's (two shapes for each kind of land), and what's found there
const LANDS = {
  goblin: { c: DRY, rock: ['#a8957c', '#97856e', '#b7a68c'], bits: (k, v) => { for (const [x, z, t, s] of v ? [[-2.3, -1.6, 'pine', 1], [2.5, -1.0, 'snag', 0.9]] : [[2.3, -1.7, 'pine', 1.05], [-2.6, -0.8, 'bush', 1], [-1.6, -2.5, 'oak', 1]]) tree(k, x, z, 0, s, t, 1); flowers(k, 1.8, 1.9, 0, 6, 0.4); k.box(v ? 1.3 : -1.0, 0, -2.4, 0.9, 0.5, 0.12, '#7d5a38', { mat: 7, ry: 0.2 }); } },
  crystal: { c: CHALK, rock: ['#8f9ba0', '#7f8c93', '#a3afb3'], bits: (k, v) => { for (const [x, z, s] of v ? [[-2.4, -1.4, 1.3], [2.2, -2.0, 1.0], [2.7, 0.8, 0.6]] : [[2.5, -1.2, 1.4], [-2.0, -2.2, 1.1], [-2.8, 0.7, 0.6]]) crystals(k, x, z, 0, s, ICE, 6); } },
  frost: { c: SNOW, rock: ['#c5d5de', '#b3c6d1', '#dce8ee'], bits: (k, v) => { for (const [x, z, t, s] of v ? [[-2.4, -1.5, 'pine', 1.15], [2.3, -1.9, 'spruce', 1]] : [[2.5, -1.3, 'spruce', 1.1], [-2.0, -2.2, 'pine', 1.1], [-2.8, 0.4, 'snag', 0.8]]) tree(k, x, z, 0, s, t, 1); } },
  dragon: { c: ASH, rock: ['#7d6a62', '#6c5a55', '#8f7a70'], bits: (k, v) => { for (const [x, z, s] of v ? [[-2.4, -1.6, 1], [2.5, -1.2, 0.8]] : [[2.4, -1.7, 1], [-2.6, -0.9, 0.9]]) tree(k, x, z, 0, s, 'snag', v); for (const [x, z] of [[1.0, -2.4], [-1.2, 2.0]]) { k.ball(x, 0.08, z, 0.3, '#5a3a34', { d: 2, rough: 0.3, flat: 1, sy: 0.4 }); k.ball(x, 0.14, z, 0.16, '#ff8a2a', { d: 1, mat: 9, sy: 0.4 }); } } },
};
for (const [land, L] of Object.entries(LANDS)) for (const v of [0, 1]) add(`bit-${land}-${v}`, { ppu: 100, sh: 6.5, ink: 2.1 }, (k) => islet(k, SPOT_R, L.c, () => { for (let i = 0; i < 3; i++) { const a = PI + 0.75 + i * 0.8 + v * 0.3; k.ball(cos(a) * 3.0, 0.2, sin(a) * 2.95, RR(0.4, 0.7), pick(L.rock), { d: 2, rough: 0.4, flat: 1, mat: 6, sy: RR(1, 1.5) }); } L.bits(k, v); }, 0.8));
const crate = { ppu: 120, sh: 2.2 };
const chest = (k, open) => { k.box(0, 0, 0, 0.8, 0.34, 0.5, '#9a5f30', { mat: 7, b: 0.04 }); for (const x of [-0.3, 0.3]) k.box(x, 0, 0.0, 0.08, 0.37, 0.54, '#d9a63f', { mat: 10, b: 0.02 }); if (open) { for (let i = 0; i < 22; i++) k.cyl(RR(-0.3, 0.3), 0.32 + RR(0, 0.08), RR(-0.15, 0.15), 0.07, 0.07, 0.03, '#f0bf4a', { seg: 9, mat: 10 }); k.at(0, 0.34, -0.25, 0, () => k.box(0, 0, 0.2, 0.8, 0.2, 0.4, '#8a5228', { mat: 7, b: 0.08 }), { rx: -1.5 }); } else { k.box(0, 0.35, 0, 0.82, 0.2, 0.52, '#8a5228', { mat: 7, b: 0.09 }); k.box(0, 0.24, 0.27, 0.14, 0.18, 0.05, '#f0bf4a', { mat: 10, b: 0.02 }); } };
add('chest', crate, (k) => k.at(0, 0, 0, 0.35, () => chest(k, 0))); add('chest-open', crate, (k) => k.at(0, 0, 0, 0.35, () => chest(k, 1)));
add('cage', crate, (k) => { k.cyl(0, 0, 0, 0.72, 0.72, 0.12, '#7d5a38', { seg: 14, mat: 7 }); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; k.beam([cos(a) * 0.62, 0.1, sin(a) * 0.62], [cos(a) * 0.62, 1.55, sin(a) * 0.62], 0.055, '#6b4a2a'); } k.cyl(0, 1.5, 0, 0.72, 0.6, 0.12, '#7d5a38', { seg: 14, mat: 7 }); k.cyl(0, 1.62, 0, 0.6, 0.08, 0.3, '#8c5a30', { seg: 14, mat: 7 }); });
add('ice', crate, (k) => { k.at(0, 0, 0, 0, () => { crystals(k, 0, 0, 0, 1.5, ICE, 7); }); });
add('shrine', crate, (k) => { k.cyl(0, 0, 0, 0.75, 0.7, 0.14, '#cfc6b4', { seg: 16, mat: 6 }); k.cyl(0, 0.14, 0, 0.45, 0.35, 0.3, '#ded5c2', { seg: 12, mat: 6 }); k.cyl(0, 0.44, 0, 0.5, 0.5, 0.1, '#cfc6b4', { seg: 16, mat: 6 }); k.cyl(0, 0.535, 0, 0.4, 0.4, 0.02, '#6fd8d0', { seg: 16, mat: 9 }); for (const s of [-1, 1]) k.beam([s * 0.6, 0.1, -0.35], [s * 0.6, 1.4, -0.35], 0.13, '#ded5c2', 6); k.box(0, 1.35, -0.35, 1.5, 0.16, 0.26, '#cfc6b4', { mat: 6 }); k.ball(0, 1.68, -0.35, 0.14, '#ffe27a', { mat: 9, d: 2 }); });
for (const [d, ry] of Object.entries(LOOK)) {
  const beast = { ppu: 120, sh: 3 };
  add(`slinger-${d}`, body, (k) => { brute(k, 0, 0, 0, 0.66, ry, '#a8b04a'); k.at(0, 0, 0, ry, () => k.beam([0.42, 0.35, 0.2], [0.46, 0.75, 0.25], 0.05, '#6b4a2a')); });
  // the lords of the isles
  add(`king-${d}`, beast, (k) => { brute(k, 0, 0, 0, 1.75, ry, '#6f9440'); k.at(0, 0, 0, ry, () => { k.cyl(0, 2.3, 0.26, 0.34, 0.4, 0.2, '#f0bf4a', { seg: 12, mat: 10 }); for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; k.at(cos(a) * 0.37, 2.48, 0.26 + sin(a) * 0.37, 0, () => k.cyl(0, 0, 0, 0.08, 0.005, 0.24, '#f0bf4a', { seg: 4, mat: 10 })); } k.beam([1.05, 0.3, 0.55], [1.3, 1.7, 0.75], 0.2, '#7a5230', 7); k.ball(1.32, 1.85, 0.78, 0.28, '#6b4a2a', { d: 1, rough: 0.3, flat: 1 }); for (let i = 0; i < 12; i++) k.ball(cos(i) * 0.5, 1.72, sin(i) * 0.4 + 0.1, 0.17, shade('#a83f31', RR(0.85, 1.1)), { d: 1, rough: 0.3, flat: 1 }); }); });
  add(`golem-${d}`, beast, (k) => k.at(0, 0, 0, ry, () => { const c = ['#8f9ba0', '#7f8c93', '#a3afb3']; const R0 = (x, y, z, r, sy = 1) => k.ball(x, y, z, r, pick(c), { d: 1, rough: 0.25, flat: 1, mat: 6, sy }); for (const s of [-1, 1]) { R0(s * 0.42, 0.3, 0, 0.38); R0(s * 1.05, 1.45, 0, 0.42); R0(s * 1.25, 0.85, 0.2, 0.36); R0(s * 1.25, 0.35, 0.35, 0.42); } R0(0, 1.15, 0, 0.85, 0.9); R0(0, 1.6, -0.05, 0.75, 0.7); R0(0, 2.1, 0.25, 0.4, 0.9); for (const s of [-1, 1]) k.ball(s * 0.15, 2.14, 0.6, 0.07, '#7fe6ff', { mat: 9, d: 1 }); k.ball(0, 1.25, 0.75, 0.2, '#7fe6ff', { mat: 9, d: 1 }); k.at(0, 1.9, -0.45, 0, () => crystals(k, 0, 0, 0, 0.95, ICE, 6), { rx: -0.4 }); for (const s of [-1, 1]) k.at(s * 0.95, 1.7, -0.1, 0, () => crystals(k, 0, 0, 0, 0.55, ICE, 4), { rz: -s * 0.5 }); }));
  add(`yeti-${d}`, beast, (k) => { k.at(0, 0, 0, ry, () => { const f = '#eef3f6', F = (x, y, z, r, sy = 1) => { for (let i = 0; i < 9; i++) { const a = i * 2.4, q = 1 - (2 * (i + 0.5)) / 9, e = sqrt(1 - q * q); k.ball(x + cos(a) * e * r * 0.45, y + q * r * 0.45 * sy, z + sin(a) * e * r * 0.45, r * 0.68, shade(f, RR(0.9, 1.04)), { d: 1, rough: 0.3, flat: 0.8 }); } }; F(0, 0.95, 0, 0.85); F(0, 1.55, 0.02, 0.72, 0.8); for (const s of [-1, 1]) { F(s * 0.4, 0.25, 0.05, 0.36); F(s * 0.9, 1.4, 0.05, 0.42); F(s * 1.1, 0.85, 0.2, 0.36); k.ball(s * 1.13, 0.45, 0.32, 0.26, '#9fb8cf', { d: 2, flat: 0.3 }); k.at(s * 0.32, 2.35, 0.2, 0, () => k.cyl(0, 0, 0, 0.11, 0.02, 0.45, '#8fa3b5', { seg: 7 }), { rz: -s * 0.6 }); } F(0, 2.1, 0.22, 0.46); k.ball(0, 2.05, 0.5, 0.27, '#9fb8cf', { d: 2, flat: 0.2, sy: 0.9 }); for (const s of [-1, 1]) { k.ball(s * 0.11, 2.13, 0.74, 0.05, '#33424f', { d: 1 }); k.beam([s * 0.05, 2.24, 0.73], [s * 0.2, 2.2, 0.68], 0.05, '#eef3f6'); k.beam([s * 0.09, 1.9, 0.74], [s * 0.1, 1.98, 0.76], 0.05, '#ffffff'); } }); });
}
add('sheep', body, (k) => k.at(0, 0, 0, 1.1, () => { for (let i = 0; i < 14; i++) { const a = i * 2.4, q = 1 - (2 * (i + 0.5)) / 14, e = sqrt(1 - q * q); k.ball(cos(a) * e * 0.2, 0.42 + q * 0.15, sin(a) * e * 0.28, 0.14, '#f7f1e4', { d: 1, rough: 0.25, flat: 0.5 }); } k.ball(0, 0.52, 0.42, 0.13, '#4a3f3a', { d: 2, flat: 0, sy: 1.1 }); for (const s of [-1, 1]) { k.ball(s * 0.13, 0.56, 0.4, 0.05, '#4a3f3a', { d: 1 }); k.ball(s * 0.055, 0.56, 0.54, 0.024, '#fffaf0', { d: 1, flat: 0 }); for (const z of [-0.17, 0.17]) k.beam([s * 0.12, 0.3, z], [s * 0.12, 0, z], 0.06, '#4a3f3a'); } }));

// ---- the sky and odds and ends
add('cloud-1', { ink: 1.2 }, (k) => cloud(k, 0, 0, 0, 1.5));
add('cloud-2', { ink: 1.2 }, (k) => { cloud(k, -0.9, 0, 0, 1.0); cloud(k, 1.1, 0.1, 0.2, 1.3); });
add('coin', { ppu: 120, sh: 1 }, (k) => k.at(0, 0.2, 0, 0, () => { k.cyl(0, 0, 0, 0.2, 0.2, 0.07, '#f0bf4a', { seg: 16, mat: 10 }); }, { rx: 1.1 }));
