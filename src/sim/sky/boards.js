/**
 * Where turn-based battles are fought. The squares are the very plates, planks, steps and rocks painted on each battlefield (public/sky/bt-<id>.webp).
 * On every board i runs to the lower right and j to the lower left. A painting has several levels, so a board is made of `plates`: some squares, and
 * where they are on the picture, in pixels: either `map` (a homography), or the corners `to` of the block of squares i[0]…i[1] by j[0]…j[1].
 */
const block = (...list) => list.flatMap(([i0, i1, j0, j1]) => { const out = []; for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) out.push([i, j]); return out; });
const key = (c) => `${c[0]},${c[1]}`;

/** The homography taking a block of squares to its four corners: (i0,j0), (i1,j0), (i1,j1), (i0,j1). */
function toCorners([i0, i1], [j0, j1], [[x0, y0], [x1, y1], [x2, y2], [x3, y3]]) {
  const sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3, dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, det = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / det, h = (dx1 * sy - sx * dy1) / det, a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, d = y1 - y0 + g * y1, e = y3 - y0 + h * y3;
  return (i, j) => { const u = (i - i0) / (i1 - i0), v = (j - j0) / (j1 - j0), w = g * u + h * v + 1; return [(a * u + b * v + x0) / w, (d * u + e * v + y0) / w]; };
}
const byMap = ([a, b, c, d, e, f, g, h]) => (i, j) => { const w = g * i + h * j + 1; return [(a * i + b * j + c) / w, (d * i + e * j + f) / w]; };

function board(def) {
  const on = new Map(), squares = [];
  for (const p of def.plates) {
    const at = p.map ? byMap(p.map) : toCorners(p.i, p.j, p.to);
    for (const c of p.cells) on.set(key(c), at), squares.push(c);
  }
  return { ...def, squares, on };
}

export const BOARDS = {
  /** A cross of gratings, a pier with the ship alongside, and steps up to the tower's terrace. */
  dock: board({
    name: 'the Airship Dock', middle: [490, 500], who: 100,
    plates: [
      { map: [46.12658, -57.27336, 506.33551, 24.88865, 17.89888, 473.49949, -0.00523, -0.01347], cells: block([0, 1, -2, 3], [1, 1, 4, 5], [-2, -1, 0, 1], [2, 3, 0, 1], [4, 4, 1, 1], [-3, -3, 0, 2], [-4, -4, 1, 2]) },
      { i: [0, 2], j: [-4, -2], to: [[655, 377], [737, 410], [690, 478], [600, 435]], cells: block([0, 1, -4, -3]) },
      { i: [0, 2], j: [-7, -4], to: [[766, 329], [845, 362], [737, 410], [655, 377]], cells: block([0, 1, -6, -5], [0, 0, -7, -7], [-1, -1, -6, -5], [-2, -2, -5, -5]) },
    ],
    vents: [[0, 0], [1, 0], [0, 1], [1, 1]],
    land: [[-3, 1], [-2, 0], [-2, 1], [-3, 2], [-1, 0], [-3, 0]], // off the ship…
    heroes: [[1, 3], [0, 2], [1, 4], [0, 3], [1, 5], [1, 2]], // …or over a bridge
    foes: [[0, -2], [3, 0], [1, -3], [0, -5], [2, 1], [-1, 0], [1, -1], [-1, -5], [-2, 1], [3, 1], [-3, 0], [1, -6], [0, -6]],
    core: [0, -6], things: [[4, 1], [-2, -5], [-4, 2]],
    door: { at: [240, 672], by: [1, 5] }, out: { at: [772, 322], by: [0, -7] },
  }),
  /** The ore line's trestle, steps up to the furnace, and the rocky yard round the back. */
  foundry: board({
    name: 'the Foundry', middle: [470, 500], who: 94,
    plates: [
      { i: [0, 3], j: [0, 5], to: [[445, 512], [553, 578], [332, 688], [228, 610]], cells: block([0, 2, 0, 4]) },
      { i: [0, 3], j: [-5, 0], to: [[660, 414], [768, 481], [553, 578], [445, 512]], cells: [...block([0, 2, -2, -1], [3, 3, -3, -2], [0, 0, -3, -3], [2, 2, -5, -3], [1, 1, -6, -5], [-1, -1, -4, -2]), [0, -6], [0, -7], [-1, -7], [-1, -8]] },
      { i: [-2, 0], j: [0, 1], to: [[368, 405], [445, 508], [378, 535], [302, 428]], cells: [[-1, 0], [-2, 0]] },
      { i: [-4, -2], j: [-5, 1], to: [[493, 302], [560, 340], [308, 429], [241, 388]], cells: [...block([-3, -3, -5, 0]), [-4, 0], [-4, -4], [-4, -5]] },
      { i: [-4, -2], j: [1, 3], to: [[241, 388], [308, 429], [225, 452], [165, 408]], cells: [[-3, 1], [-4, 1]] },
      { i: [-2, 0], j: [-5, -4], to: [[553, 342], [603, 415], [545, 428], [500, 350]], cells: [[-2, -5], [-1, -5]] },
      { i: [3, 5], j: [0, 1], to: [[553, 578], [613, 645], [540, 684], [478, 606]], cells: [[3, 0], [4, 0]] },
      { i: [5, 6], j: [0, 1], to: [[613, 645], [662, 682], [594, 722], [540, 684]], cells: [[5, 0]] },
    ],
    vents: [[1, 1], [1, 2], [-3, -2], [0, -2]],
    land: [[1, 3], [0, 3], [2, 3], [1, 4], [0, 4], [2, 4]],
    heroes: [[1, 3], [0, 3], [2, 3], [1, 4], [0, 4], [2, 4]],
    foes: [[1, -1], [-3, -1], [3, -2], [0, -2], [2, -3], [-3, -3], [2, -1], [-1, -3], [2, -4], [-3, 0], [1, -5], [-3, -4], [0, -6]],
    core: [2, -4], things: [[5, 0], [-4, 1], [-4, -5]],
    door: { at: [280, 650], by: [1, 4] }, out: { at: [728, 335], by: [-1, -8] },
  }),
  /** A great open floor of plates, a terrace by the boilers up one flight of steps, and a landing down another. (Made in Higgsfield, from the other two.) */
  hall: board({
    name: 'the Boiler Hall', middle: [490, 480], who: 94,
    plates: [
      { map: [25.17471, -53.38245, 408.61774, 7.26887, 8.23559, 518.26872, -0.02451, -0.02266], cells: block([-3, -3, -4, -3], [-2, -2, -6, -3], [-1, 0, -10, 0], [0, 1, 1, 1], [1, 1, -7, 0], [2, 3, -5, 1], [4, 4, -2, 1], [1, 2, 2, 4]) },
      { i: [-4, -1], j: [-1, 0], to: [[340, 357], [420, 477], [351, 505], [271, 377]], cells: [[-2, -1], [-3, -1], [-4, -1]] },
      { i: [-6, -4], j: [-7, 1], to: [[513, 234], [585, 270], [250, 385], [178, 351]], cells: block([-5, -5, -7, -1], [-6, -6, -6, 0]) },
      { i: [5, 8], j: [-2, -1], to: [[701, 593], [783, 689], [717, 729], [635, 622]], cells: [[5, -2], [6, -2], [7, -2]] },
      { i: [8, 9], j: [-2, -1], to: [[785, 690], [845, 724], [778, 770], [716, 732]], cells: [[8, -2]] },
    ],
    vents: [[0, -2], [1, -2], [0, -3], [1, -3]],
    land: [[1, 2], [2, 3], [1, 3], [2, 2], [1, 4], [2, 4]],
    heroes: [[1, 2], [2, 3], [1, 3], [2, 2], [1, 4], [2, 4]],
    foes: [[2, -3], [0, -4], [3, -1], [-1, -5], [-5, -2], [1, -5], [3, -4], [0, -6], [-1, -2], [2, -5], [-2, -4], [-5, -4], [0, -8]],
    core: [0, -7], things: [[8, -2], [-6, 0], [-6, -6]],
    door: { at: [214, 677], by: [1, 4] }, out: { at: [764, 354], by: [0, -10] },
  }),
};

/** Where a spot on the board is on the picture, going by the plate that square `c` is part of. Whole numbers are corners; add a half for the middle. */
export const onPicture = (b, i, j, c = [Math.floor(i), Math.floor(j)]) => (b.on.get(key(c)) ?? b.on.get(key(b.squares[0])))(i, j);
export const middleOf = (b, c) => onPicture(b, c[0] + 0.5, c[1] + 0.5, c);

/**
 * Areas laid out one beyond another, each a painting (every other pair turned round, so that the way winds up the sky), with a bridge from the top of
 * one to the foot of the next: [{ board, flip, x, y }], in the pixels of the first.
 */
const SPAN = [125, -150], WIDE = 1024;
export function layAreas(ids) {
  const out = [];
  ids.forEach((id, n) => {
    const flip = Math.floor(((n + 2) % 4) / 2) === 0, f = BOARDS[id], last = out[n - 1];
    if (!last) return void out.push({ id, flip: false, x: 0, y: 0 });
    const from = inWorld(last, BOARDS[last.id].out.at), to = [from[0] + (flip ? -SPAN[0] : SPAN[0]), from[1] + SPAN[1]], [dx, dy] = inWorld({ flip, x: 0, y: 0 }, f.door.at);
    out.push({ id, flip, x: to[0] - dx, y: to[1] - dy });
  });
  return out;
}
export const inWorld = (area, [x, y]) => [area.x + (area.flip ? WIDE - x : x), area.y + y];
