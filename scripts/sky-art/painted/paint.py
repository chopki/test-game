"""Paints Sky Isles' materials and backdrops: python3 scripts/sky-art/painted/paint.py -> src/assets/ui/sky/
Wood, leather and paper repeat without a seam. The chart and the two skies are whole pictures."""
import os

import cv2
import numpy as np

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'src/assets/ui/sky/')
rng = np.random.default_rng(7)


def noise(h, w, sy, sx):
    """Soft seamless noise, blurred sy by sx, mean 0, spread 1."""
    a = np.fft.rfft2(rng.normal(0, 1, (h, w)))
    fy, fx = np.fft.fftfreq(h)[:, None], np.fft.rfftfreq(w)[None]
    a = np.fft.irfft2(a * np.exp(-2 * np.pi ** 2 * ((fy * sy) ** 2 + (fx * sx) ** 2)), (h, w))
    return (a / a.std()).astype(np.float32)


def write(name, rgb, q=84):
    cv2.imwrite(f'{OUT}{name}.webp', cv2.cvtColor(np.clip(rgb, 0, 255).astype(np.uint8), cv2.COLOR_RGB2BGR), [cv2.IMWRITE_WEBP_QUALITY, q])


C = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32)


def wood():
    h, w = 256, 512
    y = np.arange(h, dtype=np.float32)[:, None] / h * 2 * np.pi
    warp = noise(h, w, 26, 120) * 0.9
    rings = np.sin(y * 9 + warp * 1.7) * 0.5 + np.sin(y * 23 + warp * 2.6) * 0.3
    v = rings * 0.55 + noise(h, w, 1.1, 46) * 0.42 + noise(h, w, 0.6, 14) * 0.18 + noise(h, w, 40, 80) * 0.35
    v = v / 2.4
    base = C('#8a5232')
    write('wood', base * (1 + 0.17 * v[..., None]) + np.array([8, 3, -3], np.float32) * v[..., None])


def leather():
    h = w = 320
    a = noise(h, w, 2.2, 2.2)
    pores = np.minimum(a + 0.6, 0) * 0.9
    v = pores + noise(h, w, 30, 30) * 0.45 + noise(h, w, 0.8, 0.8) * 0.16
    write('leather', C('#7e4a2f') * (1 + 0.075 * v[..., None]))


def paper():
    h = w = 384
    v = noise(h, w, 34, 34) * 0.55 + noise(h, w, 9, 9) * 0.22 + noise(h, w, 0.7, 0.7) * 0.18 + noise(h, w, 0.7, 5) * 0.14
    write('paper', C('#f5e8cf') + v[..., None] * np.array([2.6, 3.4, 5.4], np.float32), 80)


def puffs(img, x, y, s, light=(255, 253, 246), shade=(203, 205, 214), alpha=1.0, n=22, seed=0):
    """A heap of cloud: soft balls, lit from the upper left, flat-bottomed."""
    r = np.random.default_rng(seed)
    H, W = img.shape[:2]
    balls = []
    for i in range(n):
        u = r.uniform(-1, 1)
        top = (1 - u * u) ** 0.7
        rad = s * (0.16 + 0.26 * top * r.uniform(0.6, 1.05))
        balls.append((x + u * s * 1.35, y - top * s * 0.62 * r.uniform(0, 1) - rad * 0.35, rad))
    balls.sort(key=lambda b: b[1])
    for bx, by, rad in balls:
        x0, x1, y0, y1 = int(max(0, bx - rad)), int(min(W, bx + rad + 1)), int(max(0, by - rad)), int(min(H, by + rad + 1))
        if x1 <= x0 or y1 <= y0:
            continue
        Y, X = np.mgrid[y0:y1, x0:x1].astype(np.float32)
        dx, dy = (X - bx) / rad, (Y - by) / rad
        d = np.sqrt(dx * dx + dy * dy)
        a = np.clip((1 - d) * 1.9, 0, 1) ** 1.2 * alpha
        a *= np.clip((y + s * 0.10 - Y) / (s * 0.20), 0, 1)
        lit = np.clip(0.70 - 0.22 * dx - 0.42 * dy, 0, 1)[..., None]
        c = np.array(shade, np.float32) * (1 - lit) + np.array(light, np.float32) * lit
        img[y0:y1, x0:x1] = img[y0:y1, x0:x1] * (1 - a[..., None]) + c * a[..., None]


def paintery(img, much=7):
    """Push the picture about a little, as a brush would."""
    h, w = img.shape[:2]
    Y, X = np.mgrid[0:h, 0:w].astype(np.float32)
    a, b = noise(h, w, 9, 9), noise(h, w, 9, 9)
    return cv2.remap(img, X + a * much, Y + b * much, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)


def ramp(h, w, stops):
    t = np.linspace(0, 1, h)
    return np.repeat(np.stack([np.interp(t, [s[0] for s in stops], [C(s[1])[i] for s in stops]) for i in range(3)], -1)[:, None], w, 1).astype(np.float32)


def sky(name, stops, light, shade, glow, far):
    h, w = 1100, 1000
    img = ramp(h, w, stops)
    Y, X = np.mgrid[0:h, 0:w].astype(np.float32)
    g = np.exp(-(((X - 90) / 520) ** 2 + ((Y - 60) / 560) ** 2))
    img += g[..., None] * np.array(glow, np.float32)
    r = np.random.default_rng(12)
    # long flat banks far off, then heaps, nearer ones lower and larger
    for i in range(16):
        puffs(img, r.uniform(0, w), r.uniform(0.20, 0.62) * h, r.uniform(50, 110), light, shade, far, 16, i)
    img = cv2.GaussianBlur(img, (0, 0), 3.2)
    for i in range(15):
        side = -1 if i % 2 else 1
        puffs(img, w / 2 + side * r.uniform(0.30, 0.62) * w, r.uniform(0.28, 0.80) * h, r.uniform(85, 150), light, shade, 0.9, 26, 50 + i)
    img = cv2.GaussianBlur(img, (0, 0), 1.5)
    for i in range(17):
        puffs(img, (i + 0.5) / 17 * w * 1.1 - 40 + r.uniform(-40, 40), h * r.uniform(0.88, 1.08), r.uniform(120, 200), light, shade, 0.96, 30, 90 + i)
    img = paintery(cv2.GaussianBlur(img, (0, 0), 1.6), 5) + noise(h, w, 0.7, 0.7)[..., None] * 1.6
    write(name, img, 82)


def cloud(name, seed, light, shade):
    """One cloud by itself: painted over black and over white, which together say how see-through each dot is."""
    h, w = 300, 640
    pair = []
    for ground in (0, 255):
        img = np.full((h, w, 3), ground, np.float32)
        for i, (x, y, s) in enumerate(((w * 0.32, h * 0.72, 130), (w * 0.68, h * 0.74, 120), (w * 0.5, h * 0.80, 190))):
            puffs(img, x, y, s, light, shade, 1, 30, seed + i)
        pair.append(cv2.GaussianBlur(img, (0, 0), 1.8))
    a = np.clip(1 - (pair[1] - pair[0]).mean(-1) / 255, 0, 1)
    rgb = np.clip(pair[0] / np.maximum(a, 0.02)[..., None], 0, 255)
    out = paintery(np.dstack([rgb[..., ::-1], a * 255]), 4)
    fade = np.clip(np.minimum(np.arange(w), np.arange(w)[::-1]) / 40, 0, 1)
    out[..., 3] *= fade
    cv2.imwrite(f'{OUT}{name}.webp', np.clip(out, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 86])


def chart():
    """Painted paper: cream, with washes of sky let in at the sides, and a navigator's lines."""
    h, w = 1500, 1400
    v = noise(h, w, 90, 90) * 0.6 + noise(h, w, 34, 34) * 0.3 + noise(h, w, 11, 11) * 0.12
    Y, X = np.mgrid[0:h, 0:w].astype(np.float32)
    rad = np.hypot((X - w / 2) / (w * 0.50), (Y - h * 0.44) / (h * 0.52))
    wash = 1 / (1 + np.exp(-((rad - 0.86) * 5 + v * 0.95) * 3.2))
    edge = np.exp(-((wash - 0.42) / 0.10) ** 2) * 0.35          # where a wash dries, a darker rim
    paper_, blue = C('#f2e6ca'), C('#a9cdd6')
    img = paper_ + (blue - paper_) * (wash * (0.80 + 0.16 * np.clip(v, -1, 1)))[..., None]
    img -= edge[..., None] * np.array([26, 15, 9], np.float32)
    img += (noise(h, w, 0.8, 0.8) * 1.7 + noise(h, w, 5, 5) * 1.5)[..., None]
    img = paintery(img, 3)
    lines = np.zeros((h * 2, w * 2), np.float32)
    c = (w, int(h * 0.88))
    for i in range(32):
        a = i / 32 * 2 * np.pi
        cv2.line(lines, c, (int(c[0] + np.cos(a) * 2400), int(c[1] + np.sin(a) * 2400)), 0.62 if i % 4 == 0 else 0.34, 3, cv2.LINE_AA)
    for q in (210, 470, 760, 1080, 1400):
        cv2.circle(lines, c, q, 0.55, 3, cv2.LINE_AA)
    lines = cv2.resize(lines, (w, h), interpolation=cv2.INTER_AREA) * np.clip(0.72 + 0.4 * noise(h, w, 16, 16), 0.15, 1)
    img += (C('#a98a58') - img) * (lines * 0.62)[..., None]
    r = np.random.default_rng(4)
    for i in range(20):
        side = -1 if i % 2 else 1
        puffs(img, w / 2 + side * r.uniform(0.24, 0.56) * w, r.uniform(0.02, 1.0) * h, r.uniform(44, 96), (255, 254, 250), (196, 214, 222), 0.86, 22, 200 + i)
    write('chart-paper', cv2.GaussianBlur(img, (0, 0), 0.6), 82)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    wood(), leather(), paper(), chart()
    for i, seed in ((1, 500), (2, 540)):
        cloud(f'cloud-{i}', seed, (255, 252, 243), (212, 212, 214))
        cloud(f'cloud-{i}-night', seed, (206, 176, 202), (104, 90, 142))
    sky('sky-day', [(0, '#6f9fcc'), (0.26, '#9cc0db'), (0.52, '#dcdcd6'), (1, '#f4e6d0')], (255, 251, 240), (207, 206, 208), (64, 36, 2), 0.6)
    sky('sky-night', [(0, '#232a56'), (0.3, '#433f74'), (0.58, '#8a628a'), (1, '#c48a86')], (196, 164, 190), (84, 72, 124), (22, 10, 26), 0.5)
