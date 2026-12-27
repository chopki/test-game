"""
The inside of the ship's hold (src/assets/ui/sky/hold.webp), put together from the painted wood, a window on the painted sky, and the lantern
off its post. What's stowed in it is drawn over it by the page (holdPage in src/sky/hold.js).

  python3 scripts/sky-art/painted/hold.py
"""
import json
import pathlib

import cv2
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[3]
UI = ROOT / 'src/assets/ui/sky'
W, H, FLOOR = 1080, 760, 500
rng = np.random.default_rng(4)
wood = cv2.imread(str(UI / 'wood.webp')).astype(np.float32)
wood = np.hstack([wood, wood[:, ::-1], wood, wood[:, ::-1]])


def plank(w, h, light=1.0, warm=0):
    """A board: a strip of the wood, a bright top edge, a dark lower one and rounded shading."""
    y, x = rng.integers(0, 256 - min(h, 200)), rng.integers(0, 2048 - w)
    b = cv2.resize(wood[y:y + min(h, 200), x:x + w], (w, h), interpolation=cv2.INTER_LINEAR)
    t = np.linspace(-1, 1, h)[:, None, None]
    b = b * (1.0 - 0.2 * t**4 - 0.1 * t) * light * rng.uniform(0.9, 1.1)
    b[..., 2] += warm
    b[:3] *= 1.28
    b[-3:] *= 0.42
    return b


def beam(points, wide, light):
    """A curved timber along `points`, lit from the middle of the room."""
    global art
    mask = np.zeros((H, W), np.uint8)
    cv2.polylines(mask, [np.int32(points)], False, 255, wide, cv2.LINE_AA)
    far = cv2.distanceTransform((mask > 127).astype(np.uint8), cv2.DIST_L2, 5) / (wide / 2)
    grain = cv2.resize(np.rot90(wood[:, :1024]), (W, H)) * light
    body = grain * (0.55 + 0.62 * np.clip(far, 0, 1) ** 0.6)[..., None]
    shade = cv2.GaussianBlur(cv2.warpAffine(mask, np.float32([[1, 0, 9], [0, 1, 12]]), (W, H)), (0, 0), 9) / 255 * 0.55
    art *= (1 - shade)[..., None]
    a = (mask / 255.0)[..., None]
    art = art * (1 - a) + body * a


def paste(img, x, y, size):
    """A cut-out, its bottom middle at x, y."""
    global art
    k = size / img.shape[0]
    img = cv2.resize(img, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
    h, w = img.shape[:2]
    x, y = int(x - w / 2), int(y - h)
    a = img[..., 3:].astype(np.float32) / 255
    art[y:y + h, x:x + w] = art[y:y + h, x:x + w] * (1 - a) + img[..., :3] * a


def glow(x, y, r, much):
    global art
    yy, xx = np.mgrid[0:H, 0:W]
    g = np.exp(-(((xx - x) ** 2 + (yy - y) ** 2) / (2 * r * r)))[..., None] * much
    art = art + g * np.float32([40, 118, 190])


art = np.zeros((H, W, 3), np.float32)
# The side of the ship, board over board.
y = 0
while y < FLOOR:
    h = int(rng.integers(46, 60))
    h = min(h, FLOOR - y)
    x = 0
    while x < W:
        w = min(int(rng.integers(260, 460)), W - x)
        if W - x - w < 90:
            w = W - x
        art[y:y + h, x:x + w] = plank(w, h, 0.62)
        art[y:y + h, x:x + 2] *= 0.45
        for nx in (x + 12, x + w - 13):
            cv2.circle(art, (nx, y + h // 2), 3, (30, 44, 62), -1, cv2.LINE_AA)
            cv2.circle(art, (nx - 1, y + h // 2 - 1), 1, (110, 140, 170), -1, cv2.LINE_AA)
        x += w
    y += h
# A round window on the sky.
cx, cy, r = W // 2, 218, 92
sky = cv2.resize(cv2.imread(str(UI / 'scene.webp'))[330:590, 0:260], (200, 200), interpolation=cv2.INTER_AREA).astype(np.float32) * 0.94
mask = np.zeros((H, W), np.uint8)
cv2.circle(mask, (cx, cy), r, 255, -1, cv2.LINE_AA)
a = (mask[cy - 100:cy + 100, cx - 100:cx + 100] / 255.0)[..., None]
art[cy - 100:cy + 100, cx - 100:cx + 100] = art[cy - 100:cy + 100, cx - 100:cx + 100] * (1 - a) + sky * a
for rad, wide, col in ((r + 12, 34, (22, 40, 66)), (r + 12, 28, (52, 116, 176)), (r + 9, 12, (92, 176, 232)), (r + 18, 4, (150, 214, 250)), (r - 1, 5, (30, 60, 98))):
    cv2.circle(art, (cx, cy), rad, col, wide, cv2.LINE_AA)
for i in range(8):
    t = np.pi * (i + 0.5) / 4
    p = (int(cx + np.cos(t) * (r + 12)), int(cy + np.sin(t) * (r + 12)))
    cv2.circle(art, p, 7, (34, 74, 118), -1, cv2.LINE_AA)
    cv2.circle(art, (p[0] - 1, p[1] - 2), 4, (150, 208, 240), -1, cv2.LINE_AA)
# The floor: boards running away from you.
boards = np.zeros((H - FLOOR + 40, 1500, 3), np.float32)
x = 0
while x < 1500:
    w = min(int(rng.integers(92, 118)), 1500 - x)
    b = np.rot90(plank(boards.shape[0], w, 0.95, 5)) if w > 8 else 0
    boards[:, x:x + w] = b
    x += w
fh = boards.shape[0]
m = cv2.getPerspectiveTransform(np.float32([[0, 0], [1500, 0], [1500, fh], [0, fh]]), np.float32([[-60, FLOOR], [W + 60, FLOOR], [W + 620, H], [-620, H]]))
floor = cv2.warpPerspective(boards, m, (W, H), flags=cv2.INTER_AREA, borderMode=cv2.BORDER_REPLICATE)
art[FLOOR:] = floor[FLOOR:] * np.linspace(0.62, 1.05, H - FLOOR)[:, None, None]
art[FLOOR - 26:FLOOR] = plank(W, 26, 0.8)
art[FLOOR:FLOOR + 22] *= np.linspace(0.5, 1, 22)[:, None, None]
# Her ribs, bowing out, and the deck beams overhead.
for dx, wide, light in ((300, 40, 0.9), (430, 52, 1.0), (560, 70, 1.05)):
    for s in (-1, 1):
        t = np.linspace(0, 1, 30)
        xs = W / 2 + s * (dx - 40 + 90 * np.sin(np.pi * (0.15 + 0.55 * t)))
        beam(np.stack([xs, -20 + t * (FLOOR + 30 + (dx - 300) * 0.55)], 1), wide, light)
beam(np.float32([[-20, 20], [W / 2, 2], [W + 20, 20]]), 66, 1.0)
# Light: two lanterns and what comes in at the window.
atlas = json.loads((ROOT / 'public/sky/sky.json').read_text())
p, ax, ay, aw, ah = atlas['sprites']['lantern'][:5]
post = cv2.imread(str(ROOT / f"public/sky/{atlas['pages'][p]}-day.webp"), cv2.IMREAD_UNCHANGED)[ay:ay + ah, ax:ax + aw]
lamp = post[66:180, 82:136].copy()
for x in (W * 0.29, W * 0.71):
    cv2.line(art, (int(x), 30), (int(x), 72), (46, 58, 74), 4, cv2.LINE_AA)
    paste(lamp, x, 178, 112)
yy, xx = np.mgrid[0:H, 0:W]
art *= (1.08 - 0.5 * np.clip((((xx - W / 2) / (W * 0.62)) ** 2 + ((yy - H * 0.52) / (H * 0.66)) ** 2), 0, 1.2))[..., None]
glow(W * 0.29, 140, 120, 0.62)
glow(W * 0.71, 140, 120, 0.62)
glow(W / 2, FLOOR + 90, 260, 0.16)
cv2.imwrite(str(UI / 'hold.webp'), np.clip(art, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 86])
print('hold', W, H, (UI / 'hold.webp').stat().st_size // 1024, 'KB')
