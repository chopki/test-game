"""Makes the isles you walk on out of paintings of isles (docs/reference/sky-renders/isle-<id>.webp and won-<id>.webp, on white).

A painted isle is a picture to look at: its ship, cave or trees stand where heroes fight and houses go. So each is taken apart here. Its rock and
the lip of its turf are kept, bent to the round edge the game counts on; the ground is made fresh in the same clay and colours, flat, with paths
and building plots where they really are; and what stood on it is cut out and stood at the back or the sides. Won isles give up their landmark too
(`mark-…`), a picture of its own that grows.

`python3 scripts/sky-art/painted/isles.py [new pictures…]` files new ones, and remakes every isle into pages/ with isles.json saying where each
is; then `node scripts/sky-art/traced/heroes.mjs` puts them in the game. ISLES, BITS and MARKS below say what comes from where: places in a
painting are in its own dots (1024 across), places on an isle in the game's units, x to the right and z towards you.
"""
import json, os, re, sys
import cv2
import numpy as np
from renders import REF, PAGES, dusk, sunlit

ONLY = [a[1:] for a in sys.argv[1:] if a.startswith('+')]  # (+isle-home: only that one, to look at)
for f in sys.argv[1:]:
    if not f.startswith('+'):
        cv2.imwrite(REF + os.path.splitext(os.path.basename(f))[0] + '.webp', cv2.imread(f), [cv2.IMWRITE_WEBP_QUALITY, 95])
CONFIG = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../src/sim/config.js')).read()
RAID, SPOT = (float(re.search(k + r': ([\d.]+)', CONFIG).group(1)) for k in ('raidRadius', 'spotRadius'))
HOME, TOW = (float(re.search(k, CONFIG[CONFIG.index('  home: {\n    r: '):]).group(1)) for k in (r'r: ([\d.]+),\n    hall', r'isle: \{ r: ([\d.]+)'))
TREES = [tuple(q) for q in json.loads(re.search(r'trees: (\[\[[^a-z]*?\]\])', CONFIG).group(1))]
PLOTS, TOW_PLOTS = (json.loads(m) for m in re.findall(r'plots: (\[\[[^a-z]*?\]\])', CONFIG)[-2:])
TILT, PPU = np.sin(0.5), 100


# ---- the paintings

class Painting:
    """One of them: its colours, what's paper (a), and the lip of its turf."""

    def __init__(self, name):
        im = cv2.imread(f'{REF}{name}.webp')
        f = im.astype(np.float32)
        lum, chroma = f.mean(-1), f.max(-1) - f.min(-1)
        snow = name in SNOWY
        white = (lum > (251.5 if snow else 246)) & (chroma < 6)
        n, lab, stat, _ = cv2.connectedComponentsWithStats(white.astype(np.uint8), connectivity=4)
        edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
        below = max(p[1] for p in LIPS[name]) + 12
        holes = {i for i in range(1, n) if stat[i, cv2.CC_STAT_AREA] > 40 and (not snow or stat[i, cv2.CC_STAT_TOP] > below)}
        paper = np.isin(lab, list(edge | holes)).astype(np.uint8)
        if snow:  # paper seen between icicles, which is anywhere white under the lip
            n, lab, stat, mid = cv2.connectedComponentsWithStats(((lum > 246) & (chroma < 7)).astype(np.uint8), connectivity=4)
            lip = np.array(LIPS[name], np.float32)
            paper |= np.isin(lab, [i for i in range(1, n) if stat[i, cv2.CC_STAT_AREA] > 5 and mid[i][1] > np.interp(mid[i][0], lip[:, 0], lip[:, 1]) + 22]).astype(np.uint8)
        a = 1 - cv2.GaussianBlur(cv2.dilate(paper, np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), 0.8)
        if name in HAZY:  # lamplight and mist on the paper: keep only what's under them
            pale = ((lum > 205) & (chroma < 75) & (cv2.dilate(paper, np.ones((3, 3), np.uint8), iterations=60) > 0)).astype(np.uint8)
            n, lab = cv2.connectedComponents(pale | paper, connectivity=4)
            paper = np.isin(lab, np.unique(lab[paper > 0])).astype(np.uint8) & (lab > 0).astype(np.uint8)
            a = 1 - cv2.GaussianBlur(cv2.dilate(paper, np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), 0.8)
        solid = cv2.erode((a > 0.97).astype(np.uint8), np.ones((3, 3), np.uint8))
        # colours next to the paper have paper in them: take them from further in
        near = cv2.dilate(solid, np.ones((3, 3), np.uint8), iterations=5) > 0
        clean = cv2.inpaint(im, ((solid == 0) & near).astype(np.uint8), 3, cv2.INPAINT_TELEA)
        if not snow:  # roots and ropes are all edge: they get their own darkest colour
            thick = cv2.dilate(solid, np.ones((3, 3), np.uint8), iterations=2) > 0
            clean = np.where(((solid == 0) & ~thick)[..., None], cv2.erode(im, np.ones((5, 5), np.uint8)), clean)
        self.rgb = sunlit(clean).astype(np.float32)
        self.a, self.white = a.astype(np.float32), (lum > 249) & (chroma < 6)
        self.lip = LIPS[name]


cache = {}
def painting(name):
    if name not in cache:
        cache[name] = Painting(name)
    return cache[name]


def region(poly, soft=1.2, foot=0, shape=(1024, 1024)):
    """A cut-out's edge: crisp, but melting into the ground over its last `foot` dots."""
    m = np.zeros(shape, np.uint8)
    cv2.fillPoly(m, [np.array(poly, np.int32)], 255, cv2.LINE_AA)
    m = cv2.GaussianBlur(m.astype(np.float32) / 255, (0, 0), soft)
    if foot:
        low = max(p[1] for p in poly)
        inner = cv2.GaussianBlur(cv2.erode((m > 0.5).astype(np.uint8), np.ones((3, 3), np.uint8), iterations=max(1, foot // 2)).astype(np.float32), (0, 0), foot / 2)
        y = np.arange(shape[0], dtype=np.float32)[:, None]
        t = np.clip((y - (low - foot * 4)) / (foot * 1.5), 0, 1)
        m = m * (1 - t) + np.minimum(m, inner) * t
    return m


# ---- ground, made new

def noise(shape, size, rng):
    h, w = shape
    n = rng.standard_normal((max(2, int(h / size) + 3), max(2, int(w / size) + 3))).astype(np.float32)
    return cv2.resize(n, (w, h), interpolation=cv2.INTER_CUBIC)


def along(path, step):
    out = []
    for (x0, z0), (x1, z1) in zip(path, path[1:]):
        n = max(1, int(np.hypot(x1 - x0, z1 - z0) / step))
        out += [(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n) for i in range(n)]
    return out + [tuple(path[-1])]


def ground(R, turf, stone, paths=(), plots=(), dirt=None, lava=(), slabs=False, tufts=1.0, leaves=(), seed=1, snow=False, whole=False):
    """The top of an isle seen from the game's height: (colour + alpha, dots), with its middle in the middle."""
    rng = np.random.default_rng(seed)
    pad = 0.15
    n = int(2 * (R + pad) * PPU)
    ax = (np.arange(n, dtype=np.float32) + 0.5) / PPU - R - pad
    X, Z = np.meshgrid(ax, ax)
    height = 0.010 * noise((n, n), 210, rng) + 0.0035 * noise((n, n), 34, rng) + 0.0022 * noise((n, n), 13, rng)
    c = np.ones((n, n, 3), np.float32) * np.array(turf, np.float32)
    c *= (1 + 0.045 * noise((n, n), 190, rng) + 0.012 * noise((n, n), 60, rng))[..., None]
    if not snow:
        c *= 1 + 0.05 * noise((n, n), 110, rng)[..., None] * np.array([0.9, 0.3, 1.0], np.float32)
    stones = []

    def scatter(points, r, wide, k=1.0):
        for x, z in points:
            for _ in range(int(10 * k)):
                q, b = wide * np.sqrt(rng.random()), rng.random() * 2 * np.pi
                stones.append((x + np.cos(b) * q, z + np.sin(b) * q, r * rng.uniform(0.75, 1.2)))
    for path, wide in paths:
        scatter(along(path, 0.13), 0.17, wide)
    for x, z in plots:
        scatter([(x, z)], 0.2, 0.95, 45)
    if slabs:  # flat slabs of rock, close together
        near, next_, which = np.full((n, n), 9e9, np.float32), np.full((n, n), 9e9, np.float32), np.zeros((n, n), np.int32)
        wx, wz = 0.10 * noise((n, n), 45, rng), 0.10 * noise((n, n), 45, rng)
        tones = []
        for u in np.arange(-R - 1, R + 1, 1.15):
            for v in np.arange(-R - 1, R + 1, 1.15):
                d = np.hypot(X + wx - u - rng.uniform(-0.42, 0.42), Z + wz - v - rng.uniform(-0.42, 0.42))
                closer = d < near
                next_ = np.where(closer, near, np.minimum(next_, d))
                near, which = np.where(closer, d, near), np.where(closer, len(tones), which)
                tones.append(np.array(stone[rng.integers(len(stone))], np.float32) * rng.uniform(0.93, 1.05))
        top = np.clip((next_ - near) / 0.13, 0, 1)
        c = c * (0.5 + 0.5 * top[..., None]) * (1 - top[..., None]) + np.array(tones)[which] * top[..., None] * (1 + 0.05 * noise((n, n), 60, rng)[..., None])
        height += 0.05 * np.sqrt(top) + 0.012 * noise((n, n), 40, rng)
    kept = []
    for x, z, r in stones:
        if np.hypot(x, z) < R * 0.95 and all((x - u) ** 2 + (z - v) ** 2 > ((r + s) * 0.93) ** 2 for u, v, s in kept):
            kept.append((x, z, r))
    if dirt is not None and (paths or len(plots)):
        d = np.zeros((n, n), np.float32)
        for x, z, r in kept:
            cv2.circle(d, (int((x + R + pad) * PPU), int((z + R + pad) * PPU)), int((r + 0.06) * PPU), 1, -1)
        d = cv2.GaussianBlur(d, (0, 0), 7) + 0.1 * noise((n, n), 18, rng)
        d = np.clip((d - 0.3) * 2.4, 0, 1)
        c = c * (1 - 0.8 * d[..., None]) + np.array(dirt, np.float32) * 0.8 * d[..., None]
        height -= 0.03 * d
    for x, z, r in kept:
        px, pz, pr = (x + R + pad) * PPU, (z + R + pad) * PPU, r * PPU
        k = int(pr * 1.3)
        x0, x1, z0, z1 = max(0, int(px) - k), min(n, int(px) + k), max(0, int(pz) - k), min(n, int(pz) + k)
        if x1 <= x0 or z1 <= z0:
            continue
        u, v = (np.arange(x0, x1) - px) / pr, (np.arange(z0, z1) - pz)[:, None] / pr
        a, sq = np.arctan2(v, u + 0 * v), rng.uniform(0.82, 1)
        q = np.hypot(u, v / sq) / (1 + 0.09 * np.sin(3 * a + rng.random() * 6) + 0.06 * np.sin(5 * a + rng.random() * 6))
        on = np.clip((1 - q) * pr / 1.6, 0, 1)
        tone = np.array(stone[rng.integers(len(stone))], np.float32) * rng.uniform(0.92, 1.07)
        c[z0:z1, x0:x1] = c[z0:z1, x0:x1] * (1 - on[..., None]) + tone * on[..., None]
        dome = 0.055 * np.sqrt(np.clip(1 - np.clip(q, 0, 1) ** 6, 0, 1))
        height[z0:z1, x0:x1] += dome.astype(np.float32)
    glow = None
    for path, wide in lava:
        d = np.full((n, n), 9e9, np.float32)
        for x, z in along(path, 0.05):
            np.minimum(d, np.hypot(X - x, Z - z), out=d)
        d += 0.06 * noise((n, n), 30, rng)
        on = np.clip((wide - d) / 0.05, 0, 1)[..., None]
        hot = np.clip(1 - d / wide + 0.25 * noise((n, n), 22, rng), 0, 1)[..., None]
        c = c * (1 - on) + (np.array([20, 80, 235], np.float32) * (1 - hot) + np.array([90, 205, 255], np.float32) * hot) * on
        height -= 0.12 * np.clip((wide + 0.12 - d) / 0.14, 0, 1)
        halo = np.exp(-np.clip(d - wide, 0, None) / 0.3)[..., None] * (1 - on)
        c += halo * np.array([10, 45, 95], np.float32)
        glow = on if glow is None else np.maximum(glow, on)
    gy, gx = np.gradient(cv2.GaussianBlur(height, (0, 0), 1.0) * PPU)
    light = (0.52 * gx + 0.30 * gy + 0.8) / np.sqrt(1 + gx * gx + gy * gy) / 0.8
    light = np.clip(1 + (light - 1) * (0.55 if snow else 0.8), 0.5, 1.35)[..., None]
    c *= light if glow is None else light * (1 - glow) + glow
    for col, count in leaves:
        for _ in range(count):
            b, q = rng.random() * 2 * np.pi, R * 0.95 * np.sqrt(rng.random())
            at = (int((np.cos(b) * q + R + pad) * PPU), int((np.sin(b) * q + R + pad) * PPU))
            cv2.ellipse(c, (at[0] + 2, at[1] + 4), (9, 6), rng.uniform(0, 180), 0, 360, [float(v) * 0.6 for v in turf], -1, cv2.LINE_AA)
            cv2.ellipse(c, at, (9, 6), rng.uniform(0, 180), 0, 360, [float(v) * rng.uniform(0.85, 1.1) for v in col], -1, cv2.LINE_AA)
    ang = np.arctan2(Z, X)
    rim = R * (1 + 0.010 * np.sin(ang * 5 + seed) + 0.008 * np.sin(ang * 13 + seed * 2) + 0.004 * np.sin(ang * 31))
    t = np.hypot(X, Z) / rim
    back = np.clip((1 - t) * R * PPU / 1.5, 0, 1)
    front = np.clip(((np.sqrt(np.clip(R * R - X * X, 0, None)) - Z) * TILT - 0.17) / 0.14, 0, 1)
    k = np.clip((np.sin(ang) + 0.02) / 0.10, 0, 1)
    alpha = back if whole else np.minimum(back, back * (1 - k) + front * k)
    c *= (1 - 0.22 * np.clip((t - 0.93) / 0.07, 0, 1) * (1 - k))[..., None]
    c = np.clip(c, 0, 255)
    high = int(round(n * TILT))
    px = cv2.resize(np.dstack([c * alpha[..., None], alpha]), (n, high), interpolation=cv2.INTER_AREA)
    px[..., :3] /= np.maximum(px[..., 3:], 1e-3)
    if tufts and not whole:
        busy = [(x, z, r) for x, z, r in kept]
        spots = sorted(((rng.uniform(-R, R), rng.uniform(-R, R)) for _ in range(int(17 * R * R * tufts))), key=lambda s: s[1])
        art = np.clip(px[..., :3], 0, 255).astype(np.uint8).copy()
        for x, z in spots:
            if np.hypot(x, z) > R * 0.9 or any((x - u) ** 2 + (z - v) ** 2 < (r + 0.12) ** 2 for u, v, r in busy):
                continue
            bx, by, s = (x + R + pad) * PPU, (z + R + pad) * PPU * TILT, rng.choice([0.45, 0.55, 0.65, 0.8, 1.1])
            cv2.ellipse(art, (int(bx + 3), int(by + 2)), (int(13 * s), int(4 * s)), 0, 0, 360, [int(v * 0.86) for v in turf], -1, cv2.LINE_AA)
            for i in range(rng.integers(3, 6)):
                lean, tall, w = rng.uniform(-9, 9) * s, rng.uniform(9, 19) * s, 2.2 * s
                x0 = bx + lean * 0.6
                blade = np.array([[x0 - w, by], [x0 + lean * 0.4 - w * 0.5, by - tall * 0.6], [x0 + lean, by - tall], [x0 + lean * 0.4 + w * 0.7, by - tall * 0.55], [x0 + w, by]])
                cv2.fillPoly(art, [np.int32(blade * 16)], [int(min(255, v * f)) for v, f in zip(turf, [rng.uniform(0.72, 1.12)] * 3)], cv2.LINE_AA, 4)
        px[..., :3] = art
    px[..., 3] *= 255
    return px


# ---- putting an isle together

class Canvas:
    """Grows as wide as it needs; (0, 0) is the middle of the isle's top."""

    def __init__(self, R):
        self.R = R
        self.w, self.up, self.down = int(R * 1.25 * PPU), int((R * 1.1 + 3.2) * PPU), int(R * 1.75 * PPU)
        self.px = np.zeros((self.up + self.down, self.w * 2, 4), np.float32)

    def lay(self, art, x, y):
        """Lay a picture (straight alpha, 0-255) with its top left corner at x, y."""
        x0, y0 = int(round(x)) + self.w, int(round(y)) + self.up
        H, W = self.px.shape[:2]
        a, b, c, d = max(0, -x0), max(0, -y0), min(art.shape[1], W - x0), min(art.shape[0], H - y0)
        if c <= a or d <= b:
            return
        art, into = art[b:d, a:c], self.px[y0 + b:y0 + d, x0 + a:x0 + c]
        s, t = art[..., 3:] / 255, into[..., 3:] / 255
        total = s + t * (1 - s)
        into[..., :3] = (art[..., :3] * s + into[..., :3] * t * (1 - s)) / np.maximum(total, 1e-4)
        into[..., 3:] = total * 255


def tinted(px, tint):
    return px if tint is None else np.dstack([tint(px[..., :3]), px[..., 3]])


def cutout(name, poly, size, flip=False, foot=0, tint=None, air=False):
    """A piece of a painting, `size` game units to every 100 dots of it (`air`: with white sky in it to take out). Gives the picture and how big a dot became."""
    p, k = painting(name), size * PPU / 100
    xs, ys = [q[0] for q in poly], [q[1] for q in poly]
    x0, x1, y0, y1 = max(0, min(xs) - 4), min(1024, max(xs) + 4), max(0, min(ys) - 4), min(1024, max(ys) + 4)
    a = (p.a * region(poly, foot=foot))[y0:y1, x0:x1]
    if air:
        n, lab = cv2.connectedComponents((((p.white[y0:y1, x0:x1] > 0) & (a > 0.02)) | (a <= 0.02)).astype(np.uint8), connectivity=4)
        sky = np.isin(lab, [i for i in np.unique(lab[a <= 0.02]) if i]) & (np.arange(y1 - y0)[:, None] < (y1 - y0) * 0.93)
        a = a * (1 - cv2.GaussianBlur(cv2.dilate(sky.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), 0.8))
    px = np.dstack([p.rgb[y0:y1, x0:x1] * a[..., None], a])
    px = cv2.resize(px, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC if k > 1 else cv2.INTER_AREA)
    if k > 1.2:
        px += 0.55 * (px - cv2.GaussianBlur(px, (0, 0), k))
    a = np.clip(px[..., 3:], 0, 1)
    px = np.dstack([np.clip(px[..., :3] / np.maximum(a, 1e-3), 0, 255), a * 255])
    px = tinted(px, tint)
    return (px[:, ::-1] if flip else px), k, x0, y0, x1


def stand(cv, name, poly, foot, at, size, flip=False, tint=None, shade=1.0, melt=6, air=False):
    """Stand a cut-out on the isle: the spot `foot` of the painting goes to `at` (x, z)."""
    px, k, x0, y0, x1 = cutout(name, poly, size, flip, melt, tint, air)
    fx = (x1 - foot[0] if flip else foot[0] - x0) * k
    X, Y = at[0] * PPU, at[1] * PPU * TILT
    if shade:
        w = int(np.ptp([q[0] for q in poly if q[1] > max(p[1] for p in poly) - 60] or [40]) * k * 0.5 * shade)
        h = max(6, int(w * 0.34))
        s = np.zeros((h * 4, w * 4, 4), np.float32)
        s[..., :3] = (30, 38, 30)
        cv2.ellipse(s, (w * 2, h * 2), (w, h), 0, 0, 360, (30, 38, 30, 90), -1)
        s[..., 3] = cv2.GaussianBlur(s[..., 3], (0, 0), max(3, h * 0.3))
        sx, sy = X - w * 2 + w * 0.12, Y - h * 2 + h * 0.05
        gx, gy = np.meshgrid(np.arange(w * 4) + sx, np.arange(h * 4) + sy)
        s[..., 3] *= np.clip((1 - np.hypot(gx, gy / TILT) / (cv.R * PPU * 0.985)) * 40, 0, 1)
        cv.lay(s, sx, sy)
    cv.lay(px, X - fx, Y - (foot[1] - y0) * k)


def cliff(cv, name, R, flip=False, tint=None, deep=1.0, keep=()):
    """The painting's rock and lip, bent so that the lip follows the round edge of the ground."""
    p = painting(name)
    lip = np.array(p.lip, np.float32)
    left, right = lip[0][0], lip[-1][0]
    cx, k = (left + right) / 2, 2 * R * PPU / (right - left) * 1.015
    X, Y = np.meshgrid(np.arange(-cv.w, cv.w, dtype=np.float32), np.arange(-cv.up, cv.down, dtype=np.float32))
    sx = cx + X / k
    col = np.interp(sx[0], lip[:, 0], lip[:, 1])
    col = cv2.GaussianBlur(col[None].astype(np.float32), (0, 0), 9 * k, borderType=cv2.BORDER_REPLICATE)[0]
    edge = TILT * np.sqrt(np.clip((R * PPU * 1.0) ** 2 - X[0] ** 2, 0, None)) + 0.03 * PPU
    sy = col + (Y - edge) / (k * deep)
    sx, sy = sx.astype(np.float32), sy.astype(np.float32)
    pre = np.dstack([p.rgb * p.a[..., None], p.a])
    px = cv2.remap(pre, sx, sy, cv2.INTER_CUBIC, borderValue=0)
    px += 0.5 * (px - cv2.GaussianBlur(px, (0, 0), k))
    hold = np.clip((Y - edge + 0.42 * PPU) / 6, 0, 1) * np.clip((Y + 0.18 * PPU) / 6, 0, 1)
    a = np.clip(px[..., 3], 0, 1)
    rgb = np.clip(px[..., :3] / np.maximum(a, 1e-3)[..., None], 0, 255)
    out = tinted(np.dstack([rgb, a * hold * 255]), tint)
    cv.lay(out[:, ::-1] if flip else out, -cv.w, -cv.up)
    kept = []
    for poly in keep:
        m = cv2.remap(region(poly, foot=5), sx, sy, cv2.INTER_LINEAR, borderValue=0)
        q = tinted(np.dstack([rgb, a * m * 255]), tint)
        kept.append(q[:, ::-1] if flip else q)
    return kept


# ---- colours

def shift(hue=0, sat=1.0, val=1.0, only=None):
    """Turn some colours into others: `only` is a range of hues (0-180) to change."""
    def go(rgb):
        hsv = cv2.cvtColor((np.clip(rgb, 0, 255) / 255).astype(np.float32), cv2.COLOR_BGR2HSV)
        new = hsv.copy()
        new[..., 0] = (new[..., 0] + hue * 2) % 360
        new[..., 1] = np.clip(new[..., 1] * sat, 0, 1)
        new[..., 2] = np.clip(new[..., 2] * val, 0, 1)
        out = cv2.cvtColor(new, cv2.COLOR_HSV2BGR) * 255
        if only is None:
            return out
        h = hsv[..., 0] / 2
        m = np.clip((h - only[0]) / 5, 0, 1) * np.clip((only[1] - h) / 5, 0, 1) * np.clip((hsv[..., 1] - 0.12) / 0.1, 0, 1)
        return rgb * (1 - m[..., None]) + out * m[..., None]
    return go


bgr = lambda h: [int(h[i:i + 2], 16) for i in (5, 3, 1)]
PEBBLE = [bgr(c) for c in ('#c9b79c', '#b7a68c', '#d6c6ac', '#a99a86', '#c4a98a')]
GREY = [bgr(c) for c in ('#a9a49b', '#98948d', '#b8b2a6', '#8d8a86')]
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'isles_plan.py')).read())


def isle(what):
    cv = Canvas(what['R'])
    under = ground(what['R'] * 0.985, **{**what['ground'], 'paths': (), 'plots': (), 'lava': (), 'leaves': (), 'whole': True})
    cv.lay(under, -under.shape[1] / 2, -under.shape[0] / 2)
    kept = cliff(cv, what['from'], what['R'], what.get('flip', False), what.get('tint'), what.get('deep', 1.0), what.get('keep', ()))
    g = ground(what['R'], **what['ground'])
    cv.lay(g, -g.shape[1] / 2, -g.shape[0] / 2)
    for q in kept:
        cv.lay(q, -cv.w, -cv.up)
    for piece in sorted(what.get('stand', ()), key=lambda s: s['at'][1]):
        n = PIECES[piece['a']]
        stand(cv, n['from'], n['cut'], n['foot'], piece['at'], piece.get('size', n['size']), piece.get('flip', False), piece.get('tint', n.get('tint')), n.get('shade', 1.0), n.get('melt', 6), n.get('air', False))
    return cv


def mark(parts):
    cv = Canvas(TOW)
    for a, at, size in parts:
        n = PIECES[a]
        stand(cv, n['from'], n['cut'], n['foot'], at, size, shade=n.get('shade', 1.0), melt=n.get('melt', 4))
    return cv


def crop(cv):
    ys, xs = np.where(cv.px[..., 3] > 3)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    return {'px': cv.px[y0:y1, x0:x1], 'ax': float(cv.w - x0), 'ay': float(cv.up - y0)}


def save(sheets, name, group, items, nights, wide=2000, gap=4):
    x = y = shelf = 0
    for it in sorted(items, key=lambda i: -i['px'].shape[0]):
        h, w = it['px'].shape[:2]
        if x and x + w > wide:
            x, y, shelf = 0, y + shelf + gap, 0
        it['at'] = (x, y)
        x, shelf = x + w + gap, max(shelf, h)
    W, H = max(i['at'][0] + i['px'].shape[1] for i in items), y + shelf
    for t in ('day', 'night') if nights else ('day',):
        page = np.zeros((H, W, 4), np.float32)
        for it in items:
            X, Y = it['at']
            page[Y:Y + it['px'].shape[0], X:X + it['px'].shape[1]] = it['px'] if t == 'day' else dusk(it['px'])
        cv2.imwrite(f'{PAGES}{name}-{t}.webp', np.clip(page + 0.5, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 84])
    sheets[name] = {'group': group, 'dayOnly': not nights, 'sprites': {it['id']: [*it['at'], it['px'].shape[1], it['px'].shape[0], round(it['ax'], 1), round(it['ay'], 1), PPU] for it in items}}
    print(name, (W, H), os.path.getsize(f'{PAGES}{name}-day.webp') // 1024, 'KB', flush=True)


def main():
    if ONLY:
        for i in ONLY:
            it = crop(mark(MARKS[i]) if i in MARKS else isle(ISLES[i]))
            bg = np.full(it['px'].shape[:2] + (3,), (215, 190, 160), np.float32)
            a = it['px'][..., 3:] / 255
            cv2.imwrite(f'/tmp/isle-{i}.png', (it['px'][..., :3] * a + bg * (1 - a)).astype(np.uint8))
        return
    sheets = {}
    for i, what in ISLES.items():
        if i.startswith('isle-'):
            save(sheets, i, 'season' if 'home' in i else 'own', [{'id': i, **crop(isle(what))}], 'home' in i)
    for land in sorted({i.split('-')[1] for i in ISLES if i.startswith('bit-')}):
        save(sheets, f'painted-land-{land}', f'land-{land}', [{'id': i, **crop(isle(w))} for i, w in ISLES.items() if i.startswith(f'bit-{land}-')], False)
    tows = [i for i in ISLES if i.startswith('tow-')]
    for n in range(0, len(tows), 4):
        save(sheets, f'painted-tows-{n // 4 + 1}', 'isles', [{'id': i, **crop(isle(ISLES[i]))} for i in tows[n:n + 4]], True)
    save(sheets, 'painted-marks', 'isles', [{'id': i, **crop(mark(m))} for i, m in MARKS.items()], True)
    for name, chart in CHARTS.items():  # as they came (or as made here, if none did), for the sky chart
        made = crop(isle(ISLES[name]))['px'] if name in ISLES and not os.path.exists(f'{REF}{name}.webp') else None
        p = painting(name) if made is None else type('Made', (), {'rgb': made[..., :3], 'a': made[..., 3] / 255})
        a = p.a * (cv2.GaussianBlur(cv2.dilate((p.a > 0.5).astype(np.uint8), np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), 1) > 0)
        ys, xs = np.where(a > 0.05)
        px = np.dstack([p.rgb * a[..., None], a])[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        k = 340 / max(px.shape[:2])
        px = cv2.resize(px, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
        cv2.imwrite(os.path.join(os.path.dirname(os.path.abspath(__file__)), f'../../../src/assets/ui/sky/{chart}.webp'), np.clip(np.dstack([px[..., :3] / np.maximum(px[..., 3:], 1e-3), px[..., 3] * 255]), 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88])
    json.dump(sheets, open(PAGES + 'isles.json', 'w'), indent=1)


main()
