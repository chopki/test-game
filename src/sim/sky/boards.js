/**
 * Where turn-based battles are fought. The squares are the very plates and gratings painted on each battlefield (public/sky/bt-<id>.webp): `map`
 * turns a place on the board (i to the lower right, j to the lower left or upper right) into one on the picture, in pixels.
 */
const squares = (list) => list.flatMap(([i0, i1, j0, j1]) => { const out = []; for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) out.push([i, j]); return out; });
const without = (list, gone) => list.filter(([i, j]) => !gone.some(([a, b]) => a === i && b === j));

export const BOARDS = {
  dock: {
    name: 'the Airship Dock', middle: [470, 560], who: 104,
    map: [46.12658, -57.27336, 506.33551, 24.88865, 17.89888, 473.49949, -0.00523, -0.01347],
    squares: without(squares([[0, 1, -2, 5], [-2, -1, 0, 1], [2, 4, 0, 1], [-3, -3, 0, 2], [-4, -4, 1, 2]]), [[0, 4], [0, 5], [4, 0]]),
    vents: [[0, 0], [1, 0], [0, 1], [1, 1]],
    heroes: [[1, 2], [1, 3], [0, 3], [1, 5], [0, 2], [1, 4]], // (nobody straight behind anybody else)
    foes: [[0, -2], [0, -1], [-2, 0], [2, 0], [-3, 1], [3, 1], [1, -2], [-1, 1], [4, 1], [-4, 1]],
    core: [1, -2],
  },
  foundry: {
    name: 'the Foundry', middle: [445, 560], who: 92,
    map: [18.02227, 47.76105, 231.03352, -1.43587, -0.87953, 616.71024, -0.04418, 0.02831],
    squares: without(squares([[0, 2, 0, 10], [2, 2, 11, 11], [3, 3, 7, 11], [-1, -1, 8, 9]]), [[1, 10], [0, 10], [3, 8]]),
    vents: [[1, 5], [1, 6]],
    heroes: [[2, 2], [1, 1], [0, 0], [2, 1], [1, 2], [1, 0]],
    foes: [[1, 8], [0, 7], [2, 9], [-1, 8], [3, 9], [2, 7], [0, 9], [3, 11], [2, 11], [3, 10]],
    core: [0, 9],
  },
};

/** Where a spot on the board is on the picture; whole numbers are corners, so add a half for the middle of a square. */
export function onPicture(board, i, j) {
  const [a, b, c, d, e, f, g, h] = board.map, w = g * i + h * j + 1;
  return [(a * i + b * j + c) / w, (d * i + e * j + f) / w];
}
