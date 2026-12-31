import { SKY } from '../config.js';
import { FEET } from './feet.js';
import { standing } from './decor.js';
import { newLand } from './engine.js';
import { walk } from './move.js';

/**
 * Getting about town. The home isle, the isles moored beside it, the bridges between and the jetty are one map of small squares; buildings,
 * trees and whatever else stands there are cut out of it, and people find their way over what's left. The map is made anew when the town changes.
 */
const CELL = 0.25, BODY = 0.22; // a square's side; how much room a person needs either side
const H = SKY.home;

/** What a building looks like just now: the name of its picture, and of its footprint. */
export const lookOf = (b) => {
  if (b.type === 'hall') return `hall-${b.level}`;
  const n = b.shop ? b.shop.parts.works : b.level;
  return n > 1 && FEET[`${b.type}-${n}`] ? `${b.type}-${n}` : b.type;
};

/** How far forward (and back) a building reaches, `dx` from its middle: [front, back], or null beyond its sides. */
export function frontage(b, dx, room = 0) {
  const p = FEET[lookOf(b)];
  if (!p || dx < p[0][0] - room || dx > p.at(-1)[0] + room) return null;
  const x = Math.min(p.at(-1)[0], Math.max(p[0][0], dx));
  let i = 1;
  while (i < p.length - 1 && p[i][0] < x) i++;
  const [x0, f0, b0] = p[i - 1], [x1, f1, b1] = p[i], t = (x - x0) / (x1 - x0 || 1);
  return [f0 + (f1 - f0) * t, b0 + (b1 - b0) * t];
}

/** Just in front of a building's door. */
export function doorstep(b) {
  const f = Math.max(...[-0.4, 0, 0.4].map((x) => frontage(b, x)?.[0] ?? 1));
  return [b.x, b.z + f + 0.45];
}

const moored = (w) => w.isles.filter((i) => i.state === 'home' && i.slot && w.ship.tow !== i.id && Math.hypot(i.slot[0] - i.x, i.slot[1] - i.z) < 0.4);

/** The bridge to a moored isle: from home, to the isle. */
export function bridgeTo(i) {
  const [[x, z], [a, b]] = H.bridges[H.towSlots.indexOf(i.slot)];
  return [x, z, i.x + a, i.z + b];
}

export const landBridge = ({ at, bridge: [[x, z], [a, b]] }) => [x, z, at[0] + a, at[1] + b];

function toSegment(x, z, [x0, z0, x1, z1]) {
  const dx = x1 - x0, dz = z1 - z0, t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - x0 - dx * t, z - z0 - dz * t);
}

/** The map of the town as it is now. */
export function townMap(w) {
  const isles = moored(w), land = newLand(w);
  const key = `${land ? 'land' : ''}${w.hall.level}|${w.buildings.map((b) => `${lookOf(b)}@${b.plot}${b.shut ? 's' : ''}`).join()}|${isles.map((i) => i.id + H.towSlots.indexOf(i.slot)).join()}|${w.open('orders')}`;
  if (w._map?.key === key) return w._map;
  const ends = isles.map(bridgeTo), out = [[0, 0, H.r], ...isles.map((i) => [i.x, i.z, H.isle.r])];
  if (land) ends.push(landBridge(land)), out.push([...land.at, land.r]);
  const x0 = Math.min(...out.map(([x, , r]) => x - r)) - 1, x1 = Math.max(...out.map(([x, , r]) => x + r)) + 1, z0 = Math.min(...out.map(([, z, r]) => z - r)) - 1, z1 = Math.max(H.pier[1], ...out.map(([, z, r]) => z + r)) + 1;
  const wide = Math.ceil((x1 - x0) / CELL), deep = Math.ceil((z1 - z0) / CELL), free = new Uint8Array(wide * deep);
  const round = [...H.trees.map(([x, z]) => [x, z, 0.4]), ...standing(w).filter((d) => d.r).map((d) => [d.x, d.z, d.r * (d.size ?? 1)]), ...isles.map((i) => [i.x + H.isle.mark[0], i.z + H.isle.mark[1], 1.35]), [...H.fire, 0.45]];
  for (let j = 0; j < deep; j++) for (let i = 0; i < wide; i++) {
    const x = x0 + (i + 0.5) * CELL, z = z0 + (j + 0.5) * CELL;
    let ok = out.some(([a, b, r]) => Math.hypot(x - a, z - b) < r * 0.92 - 0.05) || ends.some((e) => toSegment(x, z, e) < 0.38) || (Math.abs(x - H.pier[0]) < 0.5 && z > H.r * 0.75 && z < H.pier[1] + 0.1);
    if (ok) ok = !round.some(([a, b, r]) => Math.hypot(x - a, (z - b) * 1.1) < r + BODY);
    if (ok) for (const b of w.buildings) {
      if (Math.abs(x - b.x) > 4 || Math.abs(z - b.z) > 4) continue;
      const f = frontage(b, x - b.x, BODY);
      if (f && z - b.z < f[0] + BODY && z - b.z > f[1] - BODY) { ok = false; break; }
    }
    free[j * wide + i] = ok ? 1 : 0;
  }
  // Only what can be reached from the jetty counts: nobody should be stood in a gap behind a house.
  const seen = new Uint8Array(wide * deep), at = (x, z) => Math.floor((z - z0) / CELL) * wide + Math.floor((x - x0) / CELL), queue = [at(H.pier[0], H.pier[1] - 0.4)];
  seen[queue[0]] = 1;
  while (queue.length) {
    const c = queue.pop();
    for (const d of [1, -1, wide, -wide]) if (free[c + d] && !seen[c + d]) (seen[c + d] = 1), queue.push(c + d);
  }
  return (w._map = { key, x0, z0, wide, deep, free: seen, n: (w._map?.n ?? 0) + 1 });
}

const cellOf = (m, x, z) => { const i = Math.floor((x - m.x0) / CELL), j = Math.floor((z - m.z0) / CELL); return i < 0 || j < 0 || i >= m.wide || j >= m.deep ? -1 : j * m.wide + i; };
const middle = (m, c) => [m.x0 + ((c % m.wide) + 0.5) * CELL, m.z0 + (Math.floor(c / m.wide) + 0.5) * CELL];

export const isOpen = (w, x, z) => { const m = townMap(w), c = cellOf(m, x, z); return c >= 0 && m.free[c] === 1; };

/** The nearest place to (x, z) that somebody could stand. */
export function openSpot(w, x, z, ok = () => true) {
  const m = townMap(w), c = cellOf(m, x, z);
  if (c >= 0 && m.free[c] && ok(x, z)) return [x, z];
  const ci = Math.floor((x - m.x0) / CELL), cj = Math.floor((z - m.z0) / CELL);
  let best = null, bd = Infinity;
  for (let r = 1; r < 60 && !(best && r * CELL > bd + CELL); r++) for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) {
    if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r || i < 0 || j < 0 || i >= m.wide || j >= m.deep || !m.free[j * m.wide + i]) continue;
    const p = middle(m, j * m.wide + i), d = Math.hypot(p[0] - x, p[1] - z);
    if (d < bd && ok(...p)) (bd = d), (best = p);
  }
  return best ?? [x, z];
}

/** Is the straight way clear? */
function clear(m, x0, z0, x1, z1) {
  const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / (CELL * 0.5));
  for (let i = 1; i <= n; i++) { const c = cellOf(m, x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n); if (c < 0 || !m.free[c]) return false; }
  return true;
}

/** The way from one place to another, as corners to turn at; the last is where they're bound. */
export function findPath(w, from, to) {
  const m = townMap(w), a = openSpot(w, ...from), b = openSpot(w, ...to), start = cellOf(m, ...a), end = cellOf(m, ...b), { wide } = m;
  if (clear(m, ...a, ...b)) return [b];
  const cost = new Float32Array(m.free.length).fill(Infinity), came = new Int32Array(m.free.length).fill(-1), heap = [[0, start]];
  const guess = (c) => { const dx = Math.abs((c % wide) - (end % wide)), dz = Math.abs(Math.floor(c / wide) - Math.floor(end / wide)); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
  const push = (e) => { let i = heap.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) { heap[0] = last; for (let i = 0; ;) { let k = i; for (const q of [2 * i + 1, 2 * i + 2]) if (q < heap.length && heap[q][0] < heap[k][0]) k = q; if (k === i) break; [heap[k], heap[i]] = [heap[i], heap[k]]; i = k; } }
    return top;
  };
  cost[start] = 0;
  while (heap.length) {
    const [f, c] = pop();
    if (c === end) break;
    if (f > cost[c] + guess(c) + 0.001) continue;
    for (const [d, k] of [[1, 1], [-1, 1], [wide, 1], [-wide, 1], [wide + 1, 1.414], [wide - 1, 1.414], [1 - wide, 1.414], [-1 - wide, 1.414]]) {
      const q = c + d;
      if (!m.free[q]) continue;
      if (k > 1 && !(m.free[c + (Math.abs(d) > wide ? Math.sign(d) : -Math.sign(d))] && m.free[c + Math.sign(d) * wide])) continue; // (no cutting corners)
      const g = cost[c] + k;
      if (g < cost[q]) (cost[q] = g), (came[q] = c), push([g + guess(q), q]);
    }
  }
  if (came[end] < 0) return [b];
  const cells = [b];
  for (let c = came[end]; c !== start && c >= 0; c = came[c]) cells.push(middle(m, c));
  cells.reverse();
  // Pull it straight: only turn where they must.
  const path = [];
  let p = a, i = 0;
  while (i < cells.length) {
    let j = i;
    for (let k = Math.min(cells.length - 1, i + 60); k > i; k--) if (clear(m, ...p, ...cells[k])) { j = k; break; }
    path.push((p = cells[j]));
    i = j + 1;
  }
  return path;
}

/** Walk towards (x, z), round whatever's in the way when it's in town; true once they're there (or as near as they can stand). */
export function go(w, u, x, z, speed, dt, near = 0.08) {
  if (u.at !== 'home' || u.def?.fly) return walk(u, x, z, speed, dt, near);
  if (Math.hypot(x - u.x, z - u.z) <= near) return (u.moving = false), true;
  const m = townMap(w), r = u.route;
  if (!r || r.n !== m.n || Math.hypot(r.x - x, r.z - z) > 0.5 || (r.age += dt) > 4) u.route = { n: m.n, x, z, age: 0, path: findPath(w, [u.x, u.z], [x, z]) };
  const { path } = u.route, fx = u.x, fz = u.z;
  if (path.length > 1) { if (walk(u, ...path[0], speed, dt, 0.12)) path.shift(); return (u.moving = true), false; }
  // The last stretch: to the very place, if one can stand there.
  const last = path[0], there = walk(u, ...(isOpen(w, x, z) ? [x, z] : last), speed, dt, near);
  if (!isOpen(w, u.x, u.z) && isOpen(w, fx, fz)) (u.x = fx), (u.z = fz);
  return there;
}

/** Somebody pushed or thrown into a wall, or off the edge, steps out again. */
export function settle(w, u, dt) {
  if (isOpen(w, u.x, u.z)) return;
  const [x, z] = openSpot(w, u.x, u.z), dx = x - u.x, dz = z - u.z, d = Math.hypot(dx, dz) || 1, step = Math.min(d, Math.max(4 * dt, d * Math.min(1, dt * 10)));
  u.x += (dx / d) * step;
  u.z += (dz / d) * step;
}

