"""Cuts Sky Isles' painted pictures out of the concept art: python3 scripts/sky-art/painted/cut.py [name...]

Sources are docs/reference/sky-ui/ (four painted screens, 756 x 1344) and docs/reference/sky-heroes/ (the ten heroes).
Icons go to src/assets/ui/sky/. KEYED ones sit on a plain ground, which is flooded away from the edge of the box;
WHOLE ones keep their own frame and only have their corners rounded off."""
import os
import sys

import cv2
import numpy as np

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..')
OUT = os.environ.get('CUT_OUT', os.path.join(ROOT, 'src/assets/ui/sky/'))
SHOTS = {n: cv2.imread(os.path.join(ROOT, f'docs/reference/sky-ui/{f}.jpg')) for n, f in ((1, '01-home-isle'), (2, '02-hero-gwen'), (3, '03-shops-drawer'), (4, '04-sky-chart'))}

# name: (screen, x0, y0, x1, y1, how far a colour may drift and still be ground)
KEYED = {
    'coin': (1, 41, 104, 94, 154, 9), 'timber': (1, 202, 107, 262, 154, 9, True), 'crystal': (1, 348, 103, 394, 159, 9), 'star': (1, 480, 103, 535, 154, 9, True),
    'build': (1, 52, 1206, 130, 1271, 11), 'shops': (1, 166, 1206, 239, 1272, 11), 'heroes': (1, 280, 1205, 350, 1271, 11), 'orders': (1, 392, 1206, 462, 1271, 11), 'chart': (1, 505, 1203, 572, 1272, 11), 'sail': (1, 613, 1178, 705, 1268, 11),
    'journal': (1, 11, 353, 77, 417, 8), 'gear': (1, 676, 114, 709, 147, 9, True), 'quest': (1, 135, 216, 207, 284, 7),
   
    'medal': (4, 525, 13, 570, 67, 12), 'sack': (2, 40, 646, 94, 700, 9, True), 'trait': (2, 75, 936, 119, 982, 8), 'trick': (2, 75, 1024, 119, 1068, 8), 'aim': (2, 75, 1086, 119, 1131, 8), 'book': (4, 74, 955, 122, 998, 8),
}
# name: (screen, x0, y0, x1, y1, corner radius)
WHOLE = {
    'shop-forge': (3, 53, 542, 153, 639, 19), 'shop-kitchen': (3, 53, 680, 153, 777, 19), 'shop-curio': (3, 53, 818, 153, 915, 19), 'shop-apothecary': (3, 53, 956, 153, 1053, 19), 'shop-market': (3, 53, 1094, 153, 1190, 19),
}
TILES = {
    'slot-bow': (2, 78, 236, 192, 337), 'slot-armour': (2, 78, 449, 192, 550), 'slot-keepsake': (2, 564, 236, 678, 337), 'slot-company': (2, 564, 449, 678, 550),
}


# Things that touch a picture but aren't part of it: painted out with the ground first. (screen, x0, y0, x1, y1, ground from x, y)
STRAY = [(1, 529, 130, 536, 150, 545, 160), (1, 698, 103, 722, 125, 690, 111), (4, 207, 455, 230, 477, 200, 478)]
for n, x0, y0, x1, y1, gx, gy in STRAY:
    SHOTS[n][y0:y1, x0:x1] = SHOTS[n][gy, gx]


def rgba(bgr, alpha):
    return np.dstack([bgr, (np.clip(alpha, 0, 1) * 255 + 0.5).astype(np.uint8)])


def bleed(bgr, solid):
    """Let the picture's own colours run out past its edge, so none of the old ground shows there."""
    return cv2.inpaint(bgr, (1 - solid).astype(np.uint8), 3, cv2.INPAINT_TELEA)


def keyed(shot, x0, y0, x1, y1, tol, one=False):
    im = SHOTS[shot][y0:y1, x0:x1]
    s = 3
    big = cv2.resize(im, None, fx=s, fy=s, interpolation=cv2.INTER_CUBIC)
    soft = cv2.bilateralFilter(big, 9, 22, 7)
    h, w = big.shape[:2]
    mask = np.zeros((h + 2, w + 2), np.uint8)
    for x, y in [(x, y) for x in range(2, w, 8) for y in (2, h - 3)] + [(x, y) for y in range(2, h, 8) for x in (2, w - 3)]:
        if not mask[y + 1, x + 1]:
            cv2.floodFill(soft.copy(), mask, (x, y), 0, (tol / 5,) * 3, (tol / 5,) * 3, 4 | cv2.FLOODFILL_MASK_ONLY | (255 << 8))
    solid = (mask[1:-1, 1:-1] == 0).astype(np.uint8)
    solid = cv2.morphologyEx(solid, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
    n, lab, stat, _ = cv2.connectedComponentsWithStats(solid)
    big_enough = [i for i in range(1, n) if stat[i, cv2.CC_STAT_AREA] > (0.012 if one is False else 0) * h * w]
    if one:
        big_enough = [max(big_enough, key=lambda i: stat[i, cv2.CC_STAT_AREA])]
    keep = np.isin(lab, big_enough).astype(np.uint8)
    return refine(big, keep, 7 if s == 3 else 5)


def refine(big, keep, band):
    """Settle the edge by colour (a drop shadow is ground, not picture), then smooth it."""
    E = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
    gc = np.where(keep > 0, cv2.GC_PR_FGD, cv2.GC_BGD).astype(np.uint8)
    gc[cv2.erode(keep, E, iterations=band) > 0] = cv2.GC_FGD
    near = cv2.dilate(keep, E, iterations=2)
    gc[(near > 0) & (keep == 0)] = cv2.GC_PR_BGD
    cv2.grabCut(big, gc, None, np.zeros((1, 65)), np.zeros((1, 65)), 5, cv2.GC_INIT_WITH_MASK)
    fg = np.isin(gc, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.uint8)
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    round_ = (cv2.GaussianBlur(fg.astype(np.float32), (0, 0), 2.2) > 0.52).astype(np.uint8)
    core = cv2.erode(round_, E, iterations=3)
    return rgba(bleed(big, core), cv2.GaussianBlur(cv2.erode(round_, E).astype(np.float32), (0, 0), 1.2))


def tile(shot, x0, y0, x1, y1):
    """A leather tile with a bowed outline, on sky."""
    big = cv2.resize(SHOTS[shot][y0:y1, x0:x1], None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC)
    h, w = big.shape[:2]
    # a rounded square whose sides bow outwards
    y, x = np.mgrid[0:h * 2, 0:w * 2].astype(np.float32)
    u, v = np.abs(x / w - 1) / 0.968, np.abs((y + 4) / h - 1) / 0.955
    m = ((u ** 5.4 + v ** 5.4) < 1).astype(np.float32)
    return rgba(big, cv2.GaussianBlur(cv2.resize(m, (w, h), interpolation=cv2.INTER_AREA), (0, 0), 0.6))


def whole(shot, x0, y0, x1, y1, r):
    im = cv2.resize(SHOTS[shot][y0:y1, x0:x1], None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC)
    h, w = im.shape[:2]
    m = np.zeros((h * 4, w * 4), np.uint8)
    R = r * 8
    cv2.rectangle(m, (R, 0), (w * 4 - R, h * 4), 255, -1)
    cv2.rectangle(m, (0, R), (w * 4, h * 4 - R), 255, -1)
    for c in ((R, R), (w * 4 - R, R), (R, h * 4 - R), (w * 4 - R, h * 4 - R)):
        cv2.circle(m, c, R, 255, -1)
    return rgba(im, cv2.resize(m, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32) / 255)


def fill(im, hole, rounds=1400):
    """Carry what's round a hole smoothly across it (coarse to fine)."""
    im = im.astype(np.float32)
    levels = [(im, hole)]
    while min(levels[-1][0].shape[:2]) > 12:
        a, m = levels[-1]
        k = (1 - m).astype(np.float32)
        wsum = cv2.pyrDown(k)
        small = cv2.pyrDown(a * k[..., None]) / np.maximum(wsum, 1e-3)[..., None]
        levels.append((small, (wsum < 0.02).astype(np.uint8)))
    a, m = levels[-1]
    a[m > 0] = a[m == 0].mean(0) if (m == 0).any() else 0
    for b, mb in levels[-2::-1]:
        up = cv2.pyrUp(a, dstsize=(b.shape[1], b.shape[0]))
        b = b.copy()
        b[mb > 0] = up[mb > 0]
        for _ in range(60):
            blur = cv2.blur(b, (3, 3))
            b[mb > 0] = blur[mb > 0]
        a = b
    return a


def scene():
    """The hero's page: sky, isles and a stone to stand on, with Gwen and everything pinned round her painted out."""
    im = SHOTS[2][100:745].copy()
    h, w = im.shape[:2]
    hole = np.zeros((h, w), np.uint8)
    g = cv2.imread(os.path.join(ROOT, 'docs/reference/sky-heroes/gwen.webp'), cv2.IMREAD_UNCHANGED)[..., 3]
    ys, xs = np.where(g > 40)
    g = g[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    g = cv2.resize(g, (524 - 236, 668 - 208), interpolation=cv2.INTER_AREA)
    hole[108:108 + g.shape[0], 236:524] = g > 20
    hole = cv2.dilate(hole, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17)))
    for x0, y0, x1, y1 in ((66, 230, 204, 402), (66, 443, 204, 614), (552, 230, 690, 402), (552, 443, 690, 614), (190, 288, 246, 326), (190, 478, 246, 514), (508, 288, 566, 326), (508, 478, 566, 514), (36, 640, 208, 708), (0, 100, 756, 132), (0, 716, 756, 745)):
        hole[max(0, y0 - 100):y1 - 100, x0:x1] = 1
    # the stone's own top, filled from the stone alone
    stone = np.zeros((h, w), np.uint8)
    cv2.ellipse(stone, (378, 562), (166, 44), 0, 0, 360, 1, -1)
    sky = fill(np.where((stone > 0)[..., None], im, im), np.maximum(hole, stone))
    out = np.where((hole > 0)[..., None], sky, im)
    top = fill(im, np.maximum(hole, 1 - stone))
    out = np.where(((hole > 0) & (stone > 0))[..., None], top, out).astype(np.float32)
    rng = np.random.default_rng(3)
    grain = cv2.GaussianBlur(rng.normal(0, 1, (h, w)).astype(np.float32), (0, 0), 1.1)
    cracks = np.zeros((h, w), np.float32)
    for a in (-2.6, -1.9, -1.2, -0.5, 0.35, 1.0, 1.65, 2.3, 2.9):
        p = [(378 + np.cos(a + 0.1 * np.sin(q * 5)) * 150 * q, 562 + np.sin(a + 0.1 * np.sin(q * 5)) * 38 * q) for q in np.linspace(0.42, 1, 9)]
        cv2.polylines(cracks, [np.int32(p)], False, 1, 2, cv2.LINE_AA)
    cv2.ellipse(cracks, (378, 562), (62, 16), 0, 0, 360, 1, 2, cv2.LINE_AA)
    cracks = cv2.GaussianBlur(cracks, (0, 0), 0.9) * ((hole > 0) & (stone > 0))
    out += (grain * 5)[..., None] * hole[..., None]
    out -= cracks[..., None] * np.array([52, 50, 44], np.float32)
    # cloud over the places where an isle's dark side had bled into the gap
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from paint import puffs
    haze = out[..., ::-1].copy()
    for i, (x, y, q) in enumerate(((92, 440, 60), (672, 440, 58), (118, 318, 58), (150, 372, 74), (104, 392, 60), (190, 420, 66), (640, 322, 62), (612, 384, 76), (664, 400, 56), (560, 430, 60), (232, 470, 50), (520, 468, 46))):
        puffs(haze, x, y + 24, q, (255, 250, 238), (222, 222, 220), 0.92, 24, 300 + i)
    haze = cv2.GaussianBlur(haze, (0, 0), 3.4)[..., ::-1]
    near = np.zeros((h, w), np.float32)
    for x, y, q in ((96, 436, 46), (664, 436, 44), (118, 330, 60), (156, 384, 78), (108, 392, 60), (190, 428, 64), (640, 330, 60), (610, 390, 80), (660, 398, 54), (560, 436, 60), (232, 470, 50), (520, 468, 46)):
        cv2.circle(near, (x, y), q, 1, -1)
    keep = np.zeros((h, w), np.float32)
    keep[:, 84:680] = 1
    near = cv2.GaussianBlur(near, (0, 0), 14) * cv2.GaussianBlur(keep, (0, 0), 13) * (1 - cv2.GaussianBlur(stone.astype(np.float32), (0, 0), 3))
    out = out * (1 - near[..., None]) + haze * near[..., None]
    out = np.clip(out[42:616], 0, 255).astype(np.uint8)
    cv2.imwrite(f'{OUT}scene.webp', cv2.resize(out, None, fx=1.4, fy=1.4, interpolation=cv2.INTER_CUBIC), [cv2.IMWRITE_WEBP_QUALITY, 86])


def compass():
    """The rose on the chart, as ink: how much darker than its paper it is."""
    im = cv2.resize(SHOTS[4][212:364, 82:232], None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC).astype(np.float32)
    grey = im @ np.array([0.2, 0.5, 0.3], np.float32)
    paper = cv2.GaussianBlur(cv2.dilate(grey, np.ones((41, 41))), (0, 0), 14)
    ink = np.clip((paper - grey - 9) / 70, 0, 1) * 0.9
    h, w = ink.shape
    y, x = np.mgrid[0:h, 0:w]
    ink *= np.clip((1.02 - np.hypot((x - w / 2 + 1) / (w / 2), (y - h / 2) / (h / 2))) * 9, 0, 1)
    save('compass', rgba(np.full((h, w, 3), (38, 74, 116), np.uint8), ink))


def isle(shot, x0, y0, x1, y1, grow=0):
    """An isle on painted paper: found by colour inside its box."""
    big = cv2.resize(SHOTS[shot][y0:y1, x0:x1], None, fx=3, fy=3, interpolation=cv2.INTER_CUBIC)
    h, w = big.shape[:2]
    gc = np.full((h, w), cv2.GC_PR_FGD, np.uint8)
    e = 9
    gc[:e], gc[-e:], gc[:, :e], gc[:, -e:] = (cv2.GC_BGD,) * 4
    cv2.grabCut(big, gc, None, np.zeros((1, 65)), np.zeros((1, 65)), 8, cv2.GC_INIT_WITH_MASK)
    fg = np.isin(gc, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.uint8)
    fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
    n, lab, stat, _ = cv2.connectedComponentsWithStats(1 - fg)
    fg[np.isin(lab, [i for i in range(1, n) if stat[i, cv2.CC_STAT_AREA] < 0.01 * h * w])] = 1
    n, lab, stat, _ = cv2.connectedComponentsWithStats(fg)
    fg = np.isin(lab, [i for i in range(1, n) if stat[i, cv2.CC_STAT_AREA] > 0.004 * h * w]).astype(np.uint8)
    return refine(big, fg, 6)


def home():
    """The home isle off the first screen, for the chart, without the isles bridged to it."""
    x0, y0, x1, y1 = 14, 366, 742, 1100
    im = SHOTS[1][y0:y1, x0:x1]
    h, w = im.shape[:2]
    gc = np.full((h, w), cv2.GC_PR_FGD, np.uint8)
    gc[:6], gc[-6:], gc[:, :4], gc[:, -4:] = (cv2.GC_BGD,) * 4
    for a, b, c, d in ((0, 790, 128, 1100), (616, 790, 742, 1100), (0, 366, 210, 480), (560, 366, 742, 470), (0, 700, 40, 1100), (720, 740, 742, 1100), (14, 1040, 260, 1100), (450, 1010, 742, 1100)):
        gc[b - y0:d - y0, max(0, a - x0):c - x0] = cv2.GC_BGD
    gc[540 - y0:880 - y0, 90 - x0:650 - x0] = cv2.GC_FGD
    cv2.grabCut(im, gc, None, np.zeros((1, 65)), np.zeros((1, 65)), 8, cv2.GC_INIT_WITH_MASK)
    fg = np.isin(gc, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.uint8)
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    n, lab, stat, _ = cv2.connectedComponentsWithStats(fg)
    fg = (lab == 1 + int(np.argmax(stat[1:, cv2.CC_STAT_AREA]))).astype(np.uint8)
    n, lab, stat, _ = cv2.connectedComponentsWithStats(1 - fg)
    fg[np.isin(lab, [i for i in range(1, n) if stat[i, cv2.CC_STAT_AREA] < 6000])] = 1
    core = cv2.erode(fg, np.ones((3, 3), np.uint8), iterations=2)
    return rgba(bleed(im, core), cv2.GaussianBlur(cv2.erode(fg, np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), 1.2))


ISLES = {
    'chart-wreck': (4, 340, 218, 474, 346), 'chart-dragon': (4, 112, 360, 230, 476), 'chart-crystal': (4, 286, 700, 452, 852), 'chart-library': (4, 540, 246, 686, 402), 'chart-goblin': (4, 166, 552, 284, 664),
    'chart-frost': (4, 470, 494, 588, 602), 'chart-drift': (4, 582, 652, 678, 738), 'chart-today': (4, 74, 676, 162, 754), 'chart-ship': (4, 426, 410, 498, 474),
}


def blank():
    """The empty company tile, with the shadow of a person painted out."""
    im = tile(*TILES['slot-company'])
    h, w = im.shape[:2]
    hole = np.zeros((h, w), np.uint8)
    hole[int(h * 0.17):int(h * 0.93), int(w * 0.20):int(w * 0.80)] = 1
    out = fill(im[..., :3], hole)
    out += cv2.GaussianBlur(np.random.default_rng(5).normal(0, 1, (h, w)).astype(np.float32), (0, 0), 1.2)[..., None] * hole[..., None] * 5
    return rgba(np.clip(out, 0, 255).astype(np.uint8), im[..., 3] / 255)


def save(name, im, size=None):
    if size:
        k = size / max(im.shape[:2])
        im = cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
    cv2.imwrite(f'{OUT}{name}.webp', im, [cv2.IMWRITE_WEBP_QUALITY, 90])


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    only = sys.argv[1:]
    for n, a in KEYED.items():
        if not only or n in only:
            im = keyed(*a)
            if n == 'star':  # (its right side is hidden by a gauge: the left does for both)
                m = im.shape[1] // 2 - 6
                im = np.hstack([im[:, :m], im[:, :m][:, ::-1]])
                hsv = cv2.cvtColor(im[..., :3], cv2.COLOR_BGR2HSV)[..., 1]
                im[..., 3] = np.minimum(im[..., 3], cv2.GaussianBlur((((hsv > 92) | (cv2.erode(im[..., 3], np.ones((3, 3), np.uint8), iterations=13) > 200)) * 255).astype(np.uint8), (0, 0), 1.2))
            save(n, im, 168)
    if not only or 'scene' in only:
        scene()
    if not only or 'compass' in only:
        compass()
    for n, a in ISLES.items():
        if not only or n in only:
            save(n, isle(*a), 330)
    for n, a in TILES.items():
        if not only or n in only:
            save(n, tile(*a), 200)
    if not only or 'chart-home' in only:
        save('chart-home', home(), 380)
    if not only or 'slot-blank' in only:
        save('slot-blank', blank(), 200)
    for n, a in WHOLE.items():
        if not only or n in only:
            save(n, whole(*a), 200)
