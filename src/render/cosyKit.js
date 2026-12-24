/**
 * The storybook modelling kit: rounded stones, scalloped tile roofs, timber framing, arched windows, leafy crowns.
 * Plain geometry with per-stone colours and no three.js, so models build in Node too (test/cosyModels.test.js);
 * cosyMesh.js turns a finished Kit into meshes. The pieces are worked in a comfortable scale and shrunk to tiles
 * with `at(..., { s })`; `grain` coarsens stones and tiles to match, so they still read at game size.
 *
 * Material codes: 0 plain, 1 leaf, 2 window glow, 5 crystal, 6 stone, 7 wood, 9 fire, 10 metal, 12 the side's
 * banner colour, 13 the army's livery, 14 its trim, 15 what a building's own people wear.
 */
export const TAU = Math.PI * 2, { sin, cos, sqrt, abs, min, max, floor, round, hypot, atan2, PI } = Math;
export const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
let seed = 1;
export const srand = s => { seed = s * 7919 + 13; };
export const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, RR = (a, b) => a + (b - a) * R(), pick = a => a[floor(R() * a.length)];
export const hex = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255);
export const hash = (x, y) => { const s = sin(x * 127.1 + y * 311.7) * 43758.5453; return s - floor(s); };
export const noise = (x, y) => { const i = floor(x), j = floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], addv = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const shade = (c, k) => { c = typeof c === 'string' ? hex(c) : c; return [clamp(c[0] * k), clamp(c[1] * k), clamp(c[2] * k)]; }, jit = (c, a = .08) => shade(Array.isArray(c) && typeof c[0] === 'string' ? pick(c) : c, 1 + RR(-a, a));

export class Kit {
  // `ground`: nothing dips below y = 0 (a sprite has no ground to hide it)
  constructor({ grain = 1, ground = true } = {}) { this.grain = grain; this.ground = ground; this.flags = []; this.v = []; this.i = []; this.n = 0; this.m = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]; this.stack = []; this.smoke = []; }
  // transform: rotation about y, optional tilt x / z, scale
  at(x, y, z, ry, fn, { s = 1, rx = 0, rz = 0 } = {}) {
    const p = this.m;
    this.stack.push(p);
    const a = cos(ry), b = sin(ry), c = cos(rx), d = sin(rx), e = cos(rz), f = sin(rz);
    const r = [a * e + b * d * f, -a * f + b * d * e, b * c, c * f, c * e, -d, -b * e + a * d * f, b * f + a * d * e, a * c].map(k => k * s), o = [];
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++)
        o[i * 3 + j] = p[i * 3] * r[j] + p[i * 3 + 1] * r[3 + j] + p[i * 3 + 2] * r[6 + j];
    const t = this.tp([x, y, z]);
    o[9] = t[0];
    o[10] = t[1];
    o[11] = t[2];
    this.m = o;
    fn(this);
    this.m = this.stack.pop();
  }
  tp(p) { const m = this.m; return [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[9], m[3] * p[0] + m[4] * p[1] + m[5] * p[2] + m[10], m[6] * p[0] + m[7] * p[1] + m[8] * p[2] + m[11]]; }
  tn(p) { const m = this.m; return norm([m[0] * p[0] + m[1] * p[1] + m[2] * p[2], m[3] * p[0] + m[4] * p[1] + m[5] * p[2], m[6] * p[0] + m[7] * p[1] + m[8] * p[2]]); }
  vert(p, n, c, mat = 0, w = 0) {
    const q = this.tp(p), k = this.tn(n);
    if (this.ground && q[1] < 0)
      q[1] = 0;
    this.v.push(q[0], q[1], q[2], k[0], k[1], k[2], mat, c[0], c[1], c[2], w);
    return this.n++;
  }
  poly(pts, c, mat = 0, out = null, w = 0, nr = null) {
    c = typeof c === 'string' ? hex(c) : c;
    let n = nr || norm(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])));
    if (out && dot(n, out) < 0)
      n = n.map(k => -k);
    const b = this.n;
    pts.forEach((p, i) => this.vert(p, n, c, mat, Array.isArray(w) ? w[i] : w));
    for (let i = 1; i < pts.length - 1; i++)
      this.i.push(b, b + i, b + i + 1);
  }
  // rounded box, y is the bottom. top<1 narrows the top
  box(x, y, z, w, h, d, c, { ry = 0, b = .03, mat = 0, rx = 0, rz = 0, top = 1 } = {}) {
    c = typeof c === 'string' ? hex(c) : c;
    b = min(b, w * .45, h * .45, d * .45);
    if (ry || rx || rz)
      return this.at(x, y, z, ry, () => this.box(0, 0, 0, w, h, d, c, { b, mat, top }), { rx, rz });
    const W = w / 2, D = d / 2, id = [];
    for (let k = 0; k < 8; k++) {
      const sx = k & 1 ? 1 : -1, sy = k & 2 ? 1 : -1, sz = k & 4 ? 1 : -1, s = sy > 0 ? top : 1, py = sy > 0 ? h : 0;
      const X = x + sx * W * s, Y = y + py, Z = z + sz * D * s;
      id.push([this.vert([X, Y - sy * b, Z - sz * b], [sx, 0, 0], c, mat), this.vert([X - sx * b, Y, Z - sz * b], [0, sy, 0], c, mat), this.vert([X - sx * b, Y - sy * b, Z], [0, 0, sz], c, mat)]);
    }
    const q = (a, b, c, d) => this.i.push(a, b, c, a, c, d);
    for (const s of [0, 1]) {
      q(id[s][0], id[s | 2][0], id[s | 6][0], id[s | 4][0]);
      q(id[s * 2][1], id[s * 2 | 1][1], id[s * 2 | 5][1], id[s * 2 | 4][1]);
      q(id[s * 4][2], id[s * 4 | 1][2], id[s * 4 | 3][2], id[s * 4 | 2][2]);
    }
    for (const p of [0, 1])
      for (const r of [0, 1]) {
        let a = p * 2 | r * 4;
        q(id[a][1], id[a | 1][1], id[a | 1][2], id[a][2]);
        a = p | r * 4;
        q(id[a][0], id[a | 2][0], id[a | 2][2], id[a][2]);
        a = p | r * 2;
        q(id[a][0], id[a | 4][0], id[a | 4][1], id[a][1]);
      }
    for (const t of id)
      this.i.push(...t);
  }
  // tube between two radii, smooth sides
  cyl(x, y, z, r0, r1, h, c, { seg = 12, mat = 0, cap = true } = {}) {
    c = typeof c === 'string' ? hex(c) : c;
    const sl = (r0 - r1) / h;
    let b = this.n;
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * TAU, n = norm([cos(a), sl, sin(a)]);
      this.vert([x + cos(a) * r0, y, z + sin(a) * r0], n, c, mat);
      this.vert([x + cos(a) * r1, y + h, z + sin(a) * r1], n, c, mat);
    }
    for (let i = 0; i < seg; i++) {
      const k = b + i * 2;
      this.i.push(k, k + 1, k + 3, k, k + 3, k + 2);
    }
    if (cap && r1 > 0) {
      const p = [];
      for (let i = 0; i < seg; i++)
        p.push([x + cos(i / seg * TAU) * r1, y + h, z + sin(i / seg * TAU) * r1]);
      this.poly(p, c, mat, [0, 1, 0]);
    }
  }
  // the top half of a ball, `sy` its height over its radius; `rim` adds a brim that wide
  dome(x, y, z, r, c, { sy = 1, mat = 0, seg = 12, rim = 0 } = {}) {
    const n = 4, a = i => i / n * PI / 2;
    for (let i = 0; i < n; i++)
      this.cyl(x, y + sin(a(i)) * r * sy, z, cos(a(i)) * r, max(.002, cos(a(i + 1)) * r), (sin(a(i + 1)) - sin(a(i))) * r * sy, c, { seg, mat, cap: false });
    if (rim)
      this.cyl(x, y - .012, z, r + rim, r + rim * .8, .028, shade(c, .92), { seg: seg + 4, mat });
  }
  // a flat plate cut to the outline `pts` ([x, y] pairs, anticlockwise), facing +z, `d` thick
  plate(pts, z, d, c, mat = 0, edge = c, edgeMat = mat) {
    this.poly(pts.map(([x, y]) => [x, y, z + d]), c, mat, [0, 0, 1]);
    this.poly(pts.map(([x, y]) => [x, y, z]), shade(edge, .8), edgeMat, [0, 0, -1]);
    pts.forEach(([x, y], i) => {
      const [u, v] = pts[(i + 1) % pts.length];
      this.poly([[x, y, z], [u, v, z], [u, v, z + d], [x, y, z + d]], edge, edgeMat, [v - y, x - u, 0]);
    });
  }
  // beam from a to b
  beam(a, b, t, c, mat = 7) {
    const d = sub(b, a), l = hypot(...d), n = norm(d), u = norm(abs(n[1]) > .95 ? [1, 0, 0] : cross(n, [0, 1, 0])), v = cross(n, u), h = t / 2;
    const P = (p, i, j) => addv(addv(p, u, i * h), v, j * h), q = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
    c = jit(c, .1);
    for (let i = 0; i < 4; i++) {
      const A = q[i], B = q[(i + 1) % 4];
      this.poly([P(a, ...A), P(a, ...B), P(b, ...B), P(b, ...A)], c, mat, addv(u.map(k => k * (A[0] + B[0])), v, A[1] + B[1]));
    }
    this.poly(q.map(k => P(b, ...k)), shade(c, 1.2), mat, n);
    this.poly(q.map(k => P(a, ...k)), c, mat, n.map(k => -k));
  }
  ball(x, y, z, r, c, { d = 1, mat = 0, rough = 0, sy = 1, flat = .5, var: va = .06, w = 0, grad = 0 } = {}) {
    const g = ico(d), sd = R() * 99;
    c = typeof c === 'string' ? hex(c) : c;
    const P = g.p.map(p => { const k = r * (1 + rough * (noise(p[0] * 2.3 + sd, p[1] * 2.3 + p[2] * 1.7 + sd) - .5) * 2); return [x + p[0] * k, y + p[1] * k * sy, z + p[2] * k]; });
    for (const t of g.f) {
      const q = t.map(i => P[i]), fn = norm(cross(sub(q[1], q[0]), sub(q[2], q[0]))), mid = g.p[t[0]];
      const f = dot(fn, mid) < 0 ? fn.map(k => -k) : fn;
      const cc = shade(c, 1 + RR(-va, va) + grad * mid[1]);
      const b = this.n;
      t.forEach((i, j) => this.vert(q[j], norm([mix(g.p[i][0], f[0], flat), mix(g.p[i][1], f[1], flat), mix(g.p[i][2], f[2], flat)]), cc, mat, w));
      this.i.push(b, b + 1, b + 2);
    }
  }
  // --- masonry
  stones(x0, z0, x1, z1, y, h, th, pal, { row = .3, len = .5, batter = 0, rough = .05 } = {}) {
    row *= this.grain;
    len *= this.grain;
    const L = hypot(x1 - x0, z1 - z0), ry = -atan2(z1 - z0, x1 - x0), n = max(1, round(h / row)), rh = h / n;
    this.at(x0, y, z0, ry, () => {
      this.box(L / 2, 0, 0, L - .04, h - .02, th * .86, shade(pal[0], .55), { b: 0, mat: 6 });
      for (let i = 0; i < n; i++) {
        const t = th + batter * (1 - i / n);
        let u = 0;
        const first = i % 2 ? len * .55 : len;
        while (u < L - .01) {
          let l = (u ? len : first) * RR(.75, 1.25);
          if (L - u - l < len * .4)
            l = L - u;
          this.box(u + l / 2, i * rh, 0, l - .018, rh - .014, t * (1 + RR(-rough, rough)), jit(pal, .09), { b: .035, mat: 6 });
          u += l;
        }
      }
    });
  }
  ring(x, z, y, h, r0, r1, pal, { row = .3, len = .42 } = {}) {
    row *= this.grain;
    len *= this.grain;
    const n = max(1, round(h / row)), rh = h / n;
    this.cyl(x, y, z, r0 - .05, r1 - .05, h, shade(pal[0], .5), { seg: 16, mat: 6 });
    for (let i = 0; i < n; i++) {
      const r = mix(r0, r1, (i + .5) / n), k = max(7, round(TAU * r / len)), a0 = (i % 2) * .5 / k * TAU + i * .13;
      for (let j = 0; j < k; j++) {
        const a = a0 + (j + .5) / k * TAU, w = 2 * r * Math.tan(PI / k);
        this.box(x + cos(a) * (r - .09), y + i * rh, z + sin(a) * (r - .09), w - .012, rh - .014, .2 * RR(.9, 1.15), jit(pal, .09), { ry: PI / 2 - a, b: .035, mat: 6 });
      }
    }
  }
  square(x, z, y, w, d, h, pal, o = {}) {
    const t = .24, a = w / 2 - t / 2, b = d / 2 - t / 2;
    this.stones(x - w / 2, z + b, x + w / 2, z + b, y, h, t, pal, o);
    this.stones(x + w / 2, z - b, x - w / 2, z - b, y, h, t, pal, o);
    this.stones(x + a, z + d / 2 - t, x + a, z - d / 2 + t, y, h, t, pal, o);
    this.stones(x - a, z - d / 2 + t, x - a, z + d / 2 - t, y, h, t, pal, o);
    this.box(x, y, z, w - .3, h - .02, d - .3, shade(pal[0], .6), { b: 0, mat: 6 });
  }
  merlon(x, y, z, ry, pal, w = .3, h = .34, d = .24) { this.box(x, y, z, w, h, d, jit(pal, .07), { ry, b: .04, mat: 6 }); this.box(x, y + h - .02, z, w + .07, .09, d + .07, shade(pal[0], 1.17), { ry, b: .035, mat: 6 }); }
  merlonsSq(x, z, y, w, d, pal, sp = .5, s = .3) {
    const a = w / 2 - .12, b = d / 2 - .12, k = max(2, round(w / sp)), m = max(2, round(d / sp));
    for (let i = 0; i <= k; i++)
      for (const q of [-1, 1])
        this.merlon(x - a + 2 * a * i / k, y, z + q * b, 0, pal, s);
    for (let i = 1; i < m; i++)
      for (const q of [-1, 1])
        this.merlon(x + q * a, y, z - b + 2 * b * i / m, PI / 2, pal, s);
  }
  merlonsRing(x, z, y, r, pal, k = 8, s = .28) {
    for (let i = 0; i < k; i++) {
      const a = (i + .5) / k * TAU;
      this.merlon(x + cos(a) * r, y, z + sin(a) * r, PI / 2 - a, pal, s, .3, .2);
    }
  }
  corbelsSq(x, z, y, w, d, pal) {
    const k = round(w / .36), m = round(d / .36);
    for (let i = 0; i <= k; i++)
      for (const q of [-1, 1])
        this.box(x - w / 2 + .1 + (w - .2) * i / k, y, z + q * d / 2, .14, .24, .24, jit(pal, .1), { mat: 6 });
    for (let i = 0; i <= m; i++)
      for (const q of [-1, 1])
        this.box(x + q * w / 2, y, z - d / 2 + .1 + (d - .2) * i / m, .24, .24, .14, jit(pal, .1), { mat: 6 });
  }
  // --- tiled roofs: S(u,v) gives a surface point, v up the slope
  tiles(S, rows, cols, pal, mat = 0) {
    for (let j = 0; j < rows; j++) {
      const v0 = j / rows, v1 = min(1, (j + 1.25) / rows), n = cols(j);
      for (let i = -(j % 2) * .5; i < n; i++) {
        const u0 = max(0, i / n), u1 = min(1, (i + 1) / n);
        if (u1 - u0 < .004)
          continue;
        const g = (u1 - u0) * .04, a = S(u0 + g, v0), b = S(u1 - g, v0), c = S(u1 - g, v1), d = S(u0 + g, v1), um = (u0 + u1) / 2;
        let N = norm(cross(sub(b, a), sub(S(um, v1), a)));
        if (N[1] < 0)
          N = N.map(k => -k);
        const l = .055 + RR(-.01, .02), A = addv(a, N, l), B = addv(b, N, l), v = v0 - .2 / rows, m = S(um, max(-.1, v)), M = addv(m, N, l * .9), k = jit(pal, .1);
        this.poly([A, M, B, addv(c, N, .01), addv(d, N, .01)], k, mat, N, 0, N);
        const e = shade(k, .62);
        this.poly([a, m, M, A], e, mat, sub(a, d), 0);
        this.poly([m, b, B, M], e, mat, sub(a, d), 0);
      }
    }
  }
  spire(x, y, z, r, h, pal, { rows = max(3, round(h / .21 / this.grain)), gold = false, flag = 0, seg = 0 } = {}) {
    const pr = v => r * ((1 - v) * .8 + .2 * (1 - v) ** 5);
    const S = (u, v) => [x + cos(u * TAU) * pr(v), y + h * v, z + sin(u * TAU) * pr(v)];
    this.cyl(x, y - .05, z, r * .99, r * .62, h * .25, shade(pal[0], .4), { seg: 16 });
    this.cyl(x, y + h * .2, z, r * .62, .01, h * .76, shade(pal[0], .45), { seg: 12, cap: false });
    this.tiles(S, rows, j => max(5, round(TAU * pr(j / rows) / .24 / this.grain)), pal);
    this.cyl(x, y - .09, z, r * 1.0, r * 1.03, .08, '#5d3b22', { seg: 18, mat: 7 });
    this.finial(x, y + h - .1, z, gold, flag);
  }
  finial(x, y, z, gold, flag) {
    const c = gold ? '#f2c14a' : '#6a4a30';
    this.cyl(x, y, z, .05, .03, .24, c, { seg: 7, mat: gold ? 10 : 0 });
    this.ball(x, y + .28, z, .075, c, { mat: gold ? 10 : 0, flat: 0, var: 0 });
    if (flag)
      this.flag(x, y + .3, z, flag, .42);
  }
  pyramid(x, y, z, w, d, h, pal, o = {}) {
    const e = v => (1 - v) * .86 + .14 * (1 - v) ** 4, rows = max(3, round(hypot(h, w / 2) / .2 / this.grain));
    this.at(x, y, z, 0, () => {
      this.box(0, -.08, 0, w * .98, .09, d * .98, '#5d3b22', { mat: 7 });
      this.poly([[-w * .42, .05, d * .42], [w * .42, .05, d * .42], [0, h * .94, 0]], shade(pal[0], .4));
      this.poly([[w * .42, .05, d * .42], [w * .42, .05, -d * .42], [0, h * .94, 0]], shade(pal[0], .4));
      for (let k = 0; k < 4; k++) {
        const A = k % 2 ? d : w, B = k % 2 ? w : d;
        this.at(0, 0, 0, k * PI / 2, () => this.tiles((u, v) => [(u - .5) * A * e(v), h * v, B / 2 * e(v)], rows, j => max(1, round(A * e(j / rows) / .25 / this.grain)), pal));
      }
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          for (let i = 0; i < rows; i++) {
            const v = i / rows, v2 = (i + 1.1) / rows;
            this.beam([a * w / 2 * e(v), h * v + .05, b * d / 2 * e(v)], [a * w / 2 * e(min(1, v2)), h * min(1, v2) + .04, b * d / 2 * e(min(1, v2))], .09, pal[1], 0);
          }
      this.finial(0, h - .06, 0, o.gold, o.flag);
    });
  }
  gable(x, y, z, L, W, H, pal, ry = 0, { over = .22, plaster = '#f0dfba', sag = .07 } = {}) {
    this.at(x, y, z, ry, () => {
      const hw = W / 2 + over, hl = L / 2 + over, yo = -over * H / (W / 2) * .7;
      const S = s => (u, v) => [(u - .5) * 2 * hl * (1 - .015 * v), yo + (H - yo) * (v * .88 + .12 * v * v) - sag * sin(u * PI) * v, s * hw * (1 - v)];
      for (const s of [-1, 1]) {
        this.poly([[-hl + .05, yo - .02, s * (hw - .03)], [hl - .05, yo - .02, s * (hw - .03)], [hl - .05, H - .1, 0], [-hl + .05, H - .1, 0]], '#4a2d1a', 7, [0, -1, 0]);
        this.tiles(S(s), max(3, round(hypot(hw, H) / .2 / this.grain)), () => max(3, round(hl * 2 / .26 / this.grain)), pal);
      }
      for (const s of [-1, 1]) {
        this.poly([[s * L / 2, -.02, -W / 2], [s * L / 2, -.02, W / 2], [s * L / 2, H - .12, 0]], plaster, 0, [s, 0, 0]);
        for (const q of [-1, 1]) {
          this.beam([s * (L / 2 + over * .8), yo + .02, q * (hw - .03)], [s * (L / 2 + over * .8), H + .0, 0], .11, '#6a4026');
          this.beam([s * (L / 2 + .02), .02, q * W * .24], [s * (L / 2 + .02), H * .5, q * .02], .08, '#5b3721');
        }
        this.beam([s * (L / 2 + .02), 0, 0], [s * (L / 2 + .02), H * .85, 0], .09, '#5b3721');
        this.beam([s * (L / 2 + .02), .02, -W / 2], [s * (L / 2 + .02), .02, W / 2], .12, '#5b3721');
        this.beam([s * (L / 2 + .02), H * .48, -W * .25], [s * (L / 2 + .02), H * .48, W * .25], .08, '#5b3721');
      }
      const n = round(hl * 2 / .24);
      for (let i = 0; i < n; i++) {
        const u = (i + .5) / n;
        this.box((u - .5) * 2 * hl, H - .06 - sag * sin(u * PI), 0, .23, .13, .2, jit(pal, .1), { b: .05 });
      }
    });
  }
  // --- details, all face local +z
  timber(x, y, z, w, h, ry = 0, { n = max(2, round(w / .62)), plaster = '#f0dfba' } = {}) {
    this.at(x, y, z, ry, () => {
      const c = '#5b3721';
      this.poly([[-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, h, 0], [-w / 2, h, 0]], jit(plaster, .03), 0, [0, 0, 1]);
      this.beam([-w / 2, .05, .02], [w / 2, .05, .02], .12, c);
      this.beam([-w / 2, h - .05, .02], [w / 2, h - .05, .02], .12, c);
      for (let i = 0; i <= n; i++)
        this.beam([-w / 2 + w * i / n, 0, .02], [-w / 2 + w * i / n, h, .02], .1, c);
      for (const i of [0, n - 1]) {
        const a = -w / 2 + w * i / n, b = a + w / n;
        this.beam(i ? [b, h * .95, .01] : [a, h * .95, .01], i ? [a, .08, .01] : [b, .08, .01], .075, c);
      }
    });
  }
  frameBox(x, y, z, w, h, d, o = {}) { this.box(x, y, z, w - .02, h, d - .02, o.plaster || '#f0dfba', { b: 0 }); this.timber(x, y, z + d / 2, w, h, 0, o); this.timber(x, y, z - d / 2, w, h, PI, o); this.timber(x + w / 2, y, z, d, h, PI / 2, o); this.timber(x - w / 2, y, z, d, h, -PI / 2, o); }
  win(x, y, z, ry = 0, { w = .26, h = .42, arch = true, shut = null, box = false, stone = '#e8d3a6' } = {}) {
    this.at(x, y, z, ry, () => {
      const p = [[-w / 2, 0, .05], [w / 2, 0, .05]], k = arch ? h - w / 2 : h;
      if (arch)
        for (let i = 0; i <= 6; i++)
          p.push([cos(i / 6 * PI) * w / 2, k + sin(i / 6 * PI) * w / 2, .05]);
      else
        p.push([w / 2, h, .05], [-w / 2, h, .05]);
      this.poly(p, '#ffd27a', 2, [0, 0, 1]);
      const c = shade(stone, 1), t = .075;
      for (const s of [-1, 1])
        this.box(s * (w / 2 + t / 2 - .01), -.02, .05, t, k + .02, .14, c, { b: .02, mat: 6 });
      this.box(0, -.09, .07, w + .22, .09, .2, shade(stone, 1.08), { b: .025, mat: 6 });
      if (arch)
        for (let i = 0; i < 5; i++) {
          const a = (i + .5) / 5 * PI, r = w / 2 + .035;
          this.box(cos(a) * r, k + sin(a) * r - .05, .05, .1, .1, .15, shade(stone, i == 2 ? 1.15 : 1), { rz: 0, b: .02, mat: 6 });
        }
      else
        this.box(0, h - .01, .05, w + .16, .08, .15, c, { b: .02, mat: 6 });
      this.box(0, 0, .07, .025, h - .02, .025, '#4a2d1a', { b: 0 });
      this.box(0, k * .55, .07, w, .025, .025, '#4a2d1a', { b: 0 });
      if (shut)
        for (const s of [-1, 1])
          this.box(s * (w * 1.02 + .1), -.01, .06, w * .62, k + .05, .045, shut, { ry: -s * .3, b: .015, mat: 7 });
      if (box) {
        this.box(0, -.2, .16, w + .2, .12, .15, '#7a4b2a', { mat: 7 });
        for (let i = 0; i < 7; i++)
          this.ball(-w / 2 + w * i / 6, -.06 + RR(0, .03), .17, .055, pick(['#e8574a', '#f7c948', '#f2f0e6', '#5f9a48']), { d: 0 });
      }
    });
  }
  door(x, y, z, ry, w, h, { stone = '#e8d3a6', steps = 0, lamps = true } = {}) {
    this.at(x, y, z, ry, () => {
      const k = h - w / 2, p = [[-w / 2, 0, .05], [w / 2, 0, .05]];
      for (let i = 0; i <= 8; i++)
        p.push([cos(i / 8 * PI) * w / 2, k + sin(i / 8 * PI) * w / 2, .05]);
      this.poly(p, '#7d4c29', 7, [0, 0, 1]);
      const n = max(3, round(w / .13));
      for (let i = 1; i < n; i++) {
        const u = -w / 2 + w * i / n;
        this.box(u, 0, .055, .018, k + sqrt(max(0, w * w / 4 - u * u)) - .02, .02, '#4a2b17', { b: 0 });
      }
      for (const q of [.22, .7])
        this.box(0, h * q * .95, .07, w * .96, .05, .03, '#3c3a40', { b: .01, mat: 10 });
      this.ball(w * .28, h * .42, .1, .035, '#d9a63f', { mat: 10 });
      for (const s of [-1, 1])
        for (let i = 0; i < 3; i++)
          this.box(s * (w / 2 + .07), i * k / 3, .05, .15 + .04 * (i % 2), k / 3 - .012, .2, jit(stone, .06), { mat: 6 });
      for (let i = 0; i < 7; i++) {
        const a = (i + .5) / 7 * PI, r = w / 2 + .07;
        this.at(cos(a) * r, k + sin(a) * r, .05, 0, () => this.box(0, -.08, 0, TAU * r / 14 * 1.02, .16, .22, jit(stone, .06), { mat: 6 }), { rz: a - PI / 2 });
      }
      for (let i = 0; i < steps; i++)
        this.box(0, -(i + 1) * .13, .18 + i * .17, w + .34 + i * .16, .14, .24 + i * .02, jit('#d8c39a', .06), { mat: 6 });
      if (lamps)
        for (const s of [-1, 1])
          this.lamp(s * (w / 2 + .32), h * .72, .1);
    });
  }
  lamp(x, y, z) { this.box(x, y + .16, z - .02, .05, .05, .16, '#33302f'); this.box(x, y, z + .05, .1, .15, .1, '#ffcf6b', { mat: 2, b: .01 }); this.box(x, y + .14, z + .05, .15, .05, .15, '#33302f', { top: .4 }); }
  // a banner in the side's colour (material 12, see cosyMesh.js), with gold trim and a little hall emblem
  banner(x, y, z, ry, w, h) {
    const T = [1, 1, 1], g = '#f0bf4a';
    this.at(x, y, z, ry, () => {
      this.beam([-w / 2 - .06, 0, .07], [w / 2 + .06, 0, .07], .05, '#6a4026');
      this.poly([[-w / 2, 0, .08], [w / 2, 0, .08], [w / 2, -h, .08], [0, -h - w * .45, .08], [-w / 2, -h, .08]], T, 12, [0, 0, 1]);
      const q = (px, py, pw, ph) => this.poly([[px - pw / 2, py, .1], [px + pw / 2, py, .1], [px + pw / 2, py + ph, .1], [px - pw / 2, py + ph, .1]], g, 0, [0, 0, 1]);
      q(0, -h * .62, w * .52, h * .22);
      for (const s of [-1, 1])
        q(s * w * .18, -h * .42, w * .15, h * .09);
      q(0, -h * .1, w, h * .05);
    });
  }
  // a flagpole; its waving cloth is a sprite of its own in game, so the pole's top is noted in tile units.
  // `h` is in tiles, whatever the model's scale
  flag(x, y, z, _c, h = .5) { const m = this.m, s = hypot(m[0], m[3], m[6]), H = h / s; this.cyl(x, y, z, .022 / s, .018 / s, H, '#5b3b25', { seg: 6, mat: 7 }); this.ball(x, y + H, z, .036 / s, '#f0bf4a', { d: 1, mat: 10, flat: 0, var: 0 }); const t = this.tp([x, y + H - .02 / s, z]); this.flags.push(t); }
  // a cart wheel, its axle along x
  wheel(x, y, z, r, w = r * .45) {
    this.at(x, y, z, 0, () => {
      this.cyl(0, -w / 2, 0, r, r, w, '#6f4726', { seg: 14, mat: 7 });
      for (const s of [-1, 1])
        this.at(0, 0, 0, 0, () => {
          this.cyl(0, w / 2 - .004, 0, r * .8, r * .8, .012, '#b27c48', { seg: 14, mat: 7 });
          for (let i = 0; i < 2; i++)
            this.box(0, w / 2, 0, r * 1.5, .02, r * .2, '#7d4e29', { ry: i * PI / 2, mat: 7, b: .004 });
          this.cyl(0, w / 2, 0, r * .28, r * .2, .035, '#8d929c', { seg: 8, mat: 10 });
        }, { rx: s > 0 ? 0 : PI });
    }, { rz: PI / 2 });
  }
  // a row of sharpened stakes from one point to another
  stakes(x0, z0, x1, z1, h, r = .13, pal = ['#c08850', '#b27c48', '#a06b3c', '#cb9660']) {
    const n = max(1, round(hypot(x1 - x0, z1 - z0) / (r * 2.05)));
    for (let i = 0; i <= n; i++) {
      const x = mix(x0, x1, i / n), z = mix(z0, z1, i / n), H = h * RR(.93, 1.07), q = r * RR(.92, 1.05);
      this.cyl(x, 0, z, q, q * .95, H, jit(pal, .06), { seg: 7, mat: 7, cap: false });
      this.cyl(x, H, z, q * .95, .01, r * 1.7, '#e2b57c', { seg: 7, mat: 7, cap: false });
    }
  }
  chimney(x, y, z, h, pal) { this.square(x, z, y, .42, .42, h, pal, { row: .18, len: .24 }); this.box(x, y + h, z, .52, .09, .52, shade(pal[0], 1.1), { mat: 6 }); this.cyl(x, y + h + .08, z, .1, .08, .16, '#a8543a', { seg: 8 }); this.smoke.push(this.tp([x, y + h + .24, z])); }
  barrel(x, y, z, s = 1) {
    for (const [a, b, r, t] of [[0, .16, .13, .165], [.16, .16, .165, .13]])
      this.cyl(x, y + a * s, z, r * s, t * s, b * s, '#9a6236', { seg: 10, mat: 7 });
    for (const q of [.06, .24])
      this.cyl(x, y + q * s, z, .162 * s, .162 * s, .035 * s, '#4b4a50', { seg: 10, mat: 10 });
  }
  crate(x, y, z, s, ry = 0) {
    this.at(x, y, z, ry, () => {
      this.box(0, 0, 0, s, s, s, '#b27a44', { mat: 7, b: .01 });
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          this.box(a * s * .46, 0, b * s * .46, s * .14, s * 1.02, s * .14, '#8a5930', { mat: 7, b: .01 });
          this.box(0, b > 0 ? s * .88 : 0, a * s * .47, s, s * .13, s * .12, '#8a5930', { mat: 7, b: .01 });
          this.box(a * s * .47, b > 0 ? s * .88 : 0, 0, s * .12, s * .13, s, '#8a5930', { mat: 7, b: .01 });
        }
    });
  }
}
const icoC = {};

function ico(d) {
  if (icoC[d])
    return icoC[d];
  const t = (1 + sqrt(5)) / 2;
  let p = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(norm);
  let f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let k = 0; k < d; k++) {
    const c = {}, m = (a, b) => {
      const q = a < b ? a + '_' + b : b + '_' + a;
      if (c[q] == null) {
        c[q] = p.length;
        p.push(norm(addv(p[a], p[b])));
      }
      return c[q];
    }, g = [];
    for (const [a, b, e] of f) {
      const x = m(a, b), y = m(b, e), z = m(e, a);
      g.push([a, x, z], [b, y, x], [e, z, y], [x, y, z]);
    }
    f = g;
  }
  return icoC[d] = { p, f };
}
