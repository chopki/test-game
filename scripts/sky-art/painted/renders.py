"""Puts painted renders into Sky Isles: python3 scripts/sky-art/painted/renders.py [new pictures...]
then `node scripts/sky-art/traced/heroes.mjs` (or `npm run sky-art`, which also drops the models they replace).

Each is one picture on white, kept in docs/reference/sky-renders/ as building-<id>.webp or foe-<id>.webp (front and back, side by
side). New ones given on the command line (any format, named that way) are filed there first. A building can have a grander picture,
building-<id>-2.webp, that takes over from level 2, and another, -3, from level 3. This cuts them out, gives
buildings a dusk version with their windows lit, and packs them on sheets in ./pages/, with their places in renders.json."""
import json
import os
import sys

import cv2
import numpy as np

from feet import footprint, planted, write

HERE = os.path.dirname(os.path.abspath(__file__))
REF = os.path.join(HERE, '..', '..', '..', 'docs/reference/sky-renders/')
PAGES = os.path.join(HERE, 'pages/')
E3 = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))

# How wide each building is in the game's units at levels 1, 2 and 3; how far the middle of its floor is above its lowest
# point, as a part of its width; and smoke to paint out (the game has its own): the chimney's mouth, then boxes round it.
SIZE = 0.9  # of all of them, to leave room between
BUILDINGS = {
    'hall': ((4.9, 5.4, 5.9), 0.13, ((768, 494), (738, 420, 800, 492))),
    'kitchen': ((3.7, 3.9, 4.1), 0.21, ((418, 210), (396, 80, 570, 203))),
    'warriors': ((3.8, 4.0, 4.2), 0.27, None),
    'rangers': ((3.6, 3.75, 3.9), 0.20, ((682, 288), (650, 195, 725, 283))),
    'library': ((2.5, 2.7, 2.9), 0.17, None),
    'bandstand': ((3.3, 3.5), 0.20, None),
    'bandstand-3': ((4.0,), 0.2, None),
    'nursery': ((3.8, 4.0, 4.2), 0.17, ((716, 245), (690, 182, 756, 241))),
    # with two pictures: the first for level 1, the other for 2 and 3
    'inn': ((3.7,), 0.175, ((755, 198), (738, 98, 832, 189))),
    'inn-2': ((3.9, 4.15), 0.17, ((650, 162), (632, 70, 734, 155))),
    'forge': ((3.8,), 0.18, ((608, 205), (590, 78, 774, 195))),
    'forge-2': ((4.0, 4.25), 0.195, ((441, 222), (422, 82, 554, 212))),
    'market': ((3.6,), 0.17, None),
    'market-2': ((4.0, 4.25), 0.235, ((265, 220), (222, 150, 274, 215))),
    'curio': ((3.4,), 0.15, ((630, 142), (612, 62, 716, 136))),
    'curio-2': ((3.45, 3.7), 0.15, ((373, 163), (285, 66, 389, 156))),
    'wizards': ((2.7,), 0.17, ((407, 224), (326, 138, 424, 219))),
    'wizards-2': ((2.75, 2.95), 0.18, ((418, 240), (366, 178, 432, 236))),
    'apothecary': ((3.55,), 0.14, ((642, 126), (643, 76, 730, 140))),
    'apothecary-2': ((3.4, 3.65), 0.15, ((645, 150), (628, 55, 724, 146))),
    # one picture each
    'carpenter': ((3.6, 3.8, 4.0), 0.19, ((386, 160), (368, 82, 430, 157))),
    'potter': ((3.6, 3.8, 4.0), 0.19, ((236, 314), (203, 145, 346, 306), (346, 145, 412, 215))),
    'fishery': ((3.6, 3.8, 4.0), 0.19, ((586, 162), (572, 76, 630, 158))),
    'bakery': ((3.5, 3.7, 3.9), 0.18, ((648, 172), (630, 74, 697, 167))),
    'clock': ((2.3, 2.45, 2.6), 0.2, ((616, 252), (603, 183, 647, 248))),
    # first a garden, then a cottage in it
    'herbalist': ((3.7,), 0.22, None),
    'herbalist-2': ((3.7, 3.95), 0.18, ((349, 162), (322, 70, 364, 160))),
    # a windmill, and then a watermill
    'mill': ((3.8,), 0.2, ((683, 215), (664, 132, 724, 211))),
    'mill-2': ((4.0, 4.2), 0.2, ((632, 148), (616, 66, 670, 143))),
    'watch': ((2.4,), 0.17, None),
    'watch-2': ((2.75, 2.95), 0.165, ((718, 364), (710, 304, 775, 361))),
    'shipyard': ((3.9,), 0.25, ((207, 285), (148, 218, 224, 280))),
    'shipyard-2': ((4.1, 4.35), 0.185, None),
    'trophies': ((3.9,), 0.17, None),
    'trophies-2': ((4.0, 4.25), 0.15, None),
}
LATER = {'carpenter', 'potter', 'fishery', 'bakery', 'clock', 'herbalist', 'mill'}  # not seen till the town's grown a bit
# A roof to paint over, so that a shop keeps its colour as it grows: hues (0-180) from and to, how far to turn them, and the boxes it's in.
ROOFS = {'curio': (42, 100, 93, ((0, 0, 1024, 446), (222, 592, 362, 668))), 'apothecary': (134, 174, -106, ((0, 0, 1024, 482),))}
# How tall each foe is, and which sheet it's on: `core` ones are always loaded, `far` ones when they're needed.
FOES = {'goblin': (1.28, 'core'), 'slinger': (1.34, 'core'), 'ogre': (2.0, 'core'), 'imp': (1.2, 'core'), 'shaman': (1.34, 'core'), 'king': (2.75, 'far'),
        'thistle': (1.95, 'core'), 'golem': (2.85, 'far'), 'yeti': (2.9, 'far'), 'tome': (2.7, 'far'), 'hollow': (2.7, 'far'), 'topsy': (2.65, 'far'),
        'dragon': (4.0, 'far'), 'book': (1.2, 'far'), 'suit': (1.6, 'far'), 'ghost': (1.25, 'far'),
        'hut': (2.75, 'core'), 'tower': (3.7, 'core')}
PALE = {'king', 'yeti', 'tome', 'ghost', 'suit', 'golem'}   # white or grey themselves
ALONE = {'dragon', 'hut', 'tower'}                                   # one picture, not front and back
GROUND = {'dragon': 0.2, 'hut': 0.17, 'tower': 0.12}  # where they stand: this much of their height up from the bottom
# How much of them is feet, and how light the ground there is (see matte), for those in white, or lying down, or standing on their heads.
FEET = {'king': (0, 0), 'ghost': (0, 0), 'yeti': (0, 0), 'dragon': (0.36, 178), 'topsy': (0.075, 178), 'golem': (0.36, 186), 'suit': (0.2, 214)}
TURN = {'ghost'}                                           # its back is drawn facing the other way from everyone else's


def matte(im, holes=True, pale=False, low=(0, 0)):
    """What's object and what's paper. Paper (and shadow on it) is colourless and smooth, and joined to the picture's edge.
    `holes` are gaps you can see through; `pale` is for whoever wears white, so that it isn't taken for paper;
    `low` is how much of a figure, from the bottom, is feet, and how light the lit ground between them is."""
    f = cv2.GaussianBlur(im, (0, 0), 1.1).astype(np.float32)
    chroma, lum = f.max(-1) - f.min(-1), f.mean(-1)
    slope = np.hypot(cv2.Sobel(lum, cv2.CV_32F, 1, 0, scale=1 / 8), cv2.Sobel(lum, cv2.CV_32F, 0, 1, scale=1 / 8))
    paper = ((chroma < 8) & (slope < 2.6) & (lum > 120)) | (lum > 251)
    n, lab, stat, _ = cv2.connectedComponentsWithStats(paper.astype(np.uint8), connectivity=4)
    edge = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    ground = np.isin(lab, edge[edge > 0]) & paper
    if holes:
        gaps = cv2.connectedComponentsWithStats(((lum > 226) & (chroma < 7) & (slope < 3.4)).astype(np.uint8), connectivity=4)
        ground |= np.isin(gaps[1], [i for i in range(1, gaps[0]) if gaps[2][i, cv2.CC_STAT_AREA] > 36])
    else:
        gaps = cv2.connectedComponentsWithStats(((lum > 243) & (chroma < 4) & (slope < 1.2)).astype(np.uint8), connectivity=4)
        ground |= np.isin(gaps[1], [i for i in range(1, gaps[0]) if gaps[2][i, cv2.CC_STAT_AREA] > 150])
    if not pale:  # the dark shadow right beside it, and between its feet: colourless too, and it touches paper
        n, lab, stat, _ = cv2.connectedComponentsWithStats(((ground | ((chroma < 10) & (lum > 128) & (slope < 13)))).astype(np.uint8), connectivity=4)
        ground = np.isin(lab, np.unique(lab[ground])) & (lab > 0)
    if low[0]:
        ys = np.where((~ground).sum(1) > 12)[0]
        feet = (chroma < 24) & (lum > low[1])
        feet[:int(ys.max() - low[0] * np.ptp(ys))] = False
        n, lab, stat, _ = cv2.connectedComponentsWithStats((ground | feet).astype(np.uint8), connectivity=4)
        ground = np.isin(lab, [i for i in np.unique(lab[ground]) if i] + [i for i in range(1, n) if stat[i, cv2.CC_STAT_AREA] > 60])
    ground = cv2.dilate(ground.astype(np.uint8), E3)
    if not pale:  # scraps of paper along the edge that were too rough to count as smooth
        scrap = (chroma < 11) & (lum > 172)
        for _ in range(16):
            ground |= cv2.dilate(ground, E3) & scrap.astype(np.uint8)
    n, lab, stat, _ = cv2.connectedComponentsWithStats(1 - ground)
    keep = np.isin(lab, [i for i in range(1, n) if stat[i, cv2.CC_STAT_AREA] > 700]).astype(np.uint8)
    # settle the edge by colour
    gc = np.where(keep > 0, cv2.GC_PR_FGD, cv2.GC_BGD).astype(np.uint8)
    gc[cv2.erode(keep, E3, iterations=4) > 0] = cv2.GC_FGD
    gc[(cv2.dilate(keep, E3, iterations=2) > 0) & (keep == 0)] = cv2.GC_PR_BGD
    cv2.grabCut(im, gc, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK)
    fg = np.isin(gc, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.uint8)
    # (white things, such as fur, are easily taken for paper: only trust it to nibble the edge)
    fg |= cv2.erode(keep, E3, iterations=2)
    n, lab, stat, _ = cv2.connectedComponentsWithStats(fg)
    fg = np.isin(lab, [i for i in range(1, n) if stat[i, cv2.CC_STAT_AREA] > 700]).astype(np.float32)
    a = np.clip(cv2.GaussianBlur(fg, (0, 0), 1.3) * 1.9 - 0.62, 0, 1)
    core = (a > 0.97).astype(np.uint8)
    core = cv2.erode(core, E3)
    return cv2.inpaint(im, ((core == 0) & (cv2.dilate(core, E3, iterations=5) > 0)).astype(np.uint8), 3, cv2.INPAINT_TELEA), a, lum


def scraps(im, a, light=176, chroma=17, high=0.45, far=70):
    """Paper still clinging to the lower part of something: lit ground that wasn't smooth enough to be taken for paper. Nibbled away from outside."""
    f = cv2.GaussianBlur(im, (0, 0), 0.8).astype(np.float32)
    ys = np.where((a > 0.5).sum(1) > 4)[0]
    paper = ((f.max(-1) - f.min(-1) < chroma) & (f.mean(-1) > light)).astype(np.uint8)
    paper[:int(ys.max() - high * np.ptp(ys))] = 0
    out = (a < 0.5).astype(np.uint8)
    for _ in range(far):
        out |= cv2.dilate(out, E3) & paper
    keep = np.clip(cv2.GaussianBlur((cv2.dilate(out, E3) == 0).astype(np.float32), (0, 0), 0.9) * 1.6 - 0.3, 0, 1)
    return np.minimum(a, np.where(cv2.dilate(((out > 0) & (a > 0.5)).astype(np.uint8), np.ones((7, 7), np.uint8)) > 0, keep, 1)).astype(np.float32)


def sunlit(im):
    """The renders are lit like a studio; out on an isle, and small, they want more light and colour."""
    f = (im.astype(np.float32) / 255) ** 0.80
    grey = (f @ np.array([0.11, 0.59, 0.30], np.float32))[..., None]
    return np.clip((grey + (f - grey) * 1.22) * np.array([0.97, 1.0, 1.03], np.float32) * 255, 0, 255)


def shadowed(rgb, a, lum):
    """Keep the soft shadow it stood in, as shadow."""
    s = np.clip((247 - lum) / 247, 0, 0.55) * 1.25
    s = cv2.GaussianBlur(np.where(a > 0.02, 0, s).astype(np.float32), (0, 0), 2)
    s = np.maximum(s, 0.45 * cv2.GaussianBlur(a, (0, 0), 7) * (a < 1)) * (np.arange(a.shape[0])[:, None] > np.where(a > 0.5)[0].max() - 0.42 * np.ptp(np.where(a > 0.5)[0]))
    total = a + s * (1 - a)
    dark = np.array([26, 34, 38], np.float32)
    c = (rgb.astype(np.float32) * a[..., None] + dark * (s * (1 - a))[..., None]) / np.maximum(total, 1e-3)[..., None]
    return np.dstack([c, total * 255])


def dusk(px):
    """The same by evening: blue and dim, with whatever was lit still lit."""
    b, g, r = (px[..., i] for i in range(3))
    lit = np.maximum(np.clip(np.minimum(r - 218, g - 184) / 20, 0, 1) * np.clip((r - b - 62) / 40, 0, 1), np.clip((r - 215) / 20, 0, 1) * np.clip((88 - b) / 20, 0, 1) * np.clip((g - 118) / 20, 0, 1))
    lit = cv2.GaussianBlur(cv2.morphologyEx(lit.astype(np.float32), cv2.MORPH_OPEN, E3), (0, 0), 1.6)
    glow = cv2.GaussianBlur(lit, (0, 0), 15)
    dim = px[..., :3] * np.array([0.76, 0.50, 0.52], np.float32)
    bright = np.clip(px[..., :3] * np.array([0.70, 0.98, 1.08], np.float32), 0, 255)
    k = np.clip(lit * 1.5, 0, 1)[..., None]
    c = dim * (1 - k) + bright * k + glow[..., None] * np.array([30, 105, 175], np.float32) * 1.3 * (1 - k)
    return np.dstack([np.clip(c, 0, 255), px[..., 3]])


def repaint(im, low, high, turn, boxes):
    hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV).astype(np.float32)
    m = np.clip((hsv[..., 0] - low) / 4, 0, 1) * np.clip((high - hsv[..., 0]) / 4, 0, 1) * np.clip((hsv[..., 1] - 16) / 12, 0, 1)
    inside = np.zeros_like(m)
    for x0, y0, x1, y1 in boxes:
        inside[y0:y1, x0:x1] = 1
    m *= inside
    m = cv2.GaussianBlur(m, (0, 0), 0.8)[..., None]
    hsv[..., 0] = (hsv[..., 0] + turn) % 180
    return (im * (1 - m) + cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2BGR) * m).astype(np.uint8)


def shrink(px, k):
    """Resize without the see-through parts' colour getting in."""
    a = px[..., 3:] / 255
    size = (max(1, round(px.shape[1] * k)), max(1, round(px.shape[0] * k)))
    m = cv2.resize(np.dstack([px[..., :3] * a, a]).astype(np.float32), size, interpolation=cv2.INTER_AREA)
    return np.dstack([m[..., :3] / np.maximum(m[..., 3:], 1e-3), m[..., 3] * 255])


def crop(px, a=None):
    ys, xs = np.where(px[..., 3] > 2)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    return px[y0:y1, x0:x1], x0, y0


def pack(items, wide=1900, gap=4):
    x = y = shelf = 0
    for it in sorted(items, key=lambda i: -i['px'].shape[0]):
        h, w = it['px'].shape[:2]
        if x + w > wide:
            x, y, shelf = 0, y + shelf + gap, 0
        it['at'] = (x, y)
        x, shelf = x + w + gap, max(shelf, h)
    return max(i['at'][0] + i['px'].shape[1] for i in items), y + shelf


def plain_(name):
    return name[:-2] if name[-2:] in ('-2', '-3') else name


def main():
    os.makedirs(REF, exist_ok=True)
    for f in sys.argv[1:]:
        cv2.imwrite(REF + os.path.splitext(os.path.basename(f))[0] + '.webp', cv2.imread(f), [cv2.IMWRITE_WEBP_QUALITY, 95])
    sheets, smoke, prints = {}, {}, {}
    for f in sorted(os.listdir(REF)):
        kind, name = f.rsplit('.', 1)[0].split('-', 1)
        if kind not in ('building', 'foe'):
            continue  # (the isles are isles.py's)
        im = cv2.imread(REF + f)
        if kind == 'building':
            widths, foot, puff = BUILDINGS[name]
            if name in ROOFS:
                im = repaint(im, *ROOFS[name])
            if puff:
                for x0, y0, x1, y1 in puff[1:]:
                    im[y0:y1, x0:x1] = 255
            rgb, a, lum = matte(im, holes=name != 'nursery')
            if plain_(name) in LATER or name == 'bandstand-3':
                a = scraps(im, a)
            if name in ('hall', 'nursery'):
                a = scraps(im, a, 150 if name == 'hall' else 190, 14, 0.2, 90)
            ys, xs = np.where(a > 0.5)
            wide, low = np.ptp(xs) + 1, ys.max()
            base = xs[ys > low - 0.3 * np.ptp(ys)]
            cx, cy = (base.min() + base.max()) / 2, low - foot * wide
            widths = [SIZE * w for w in widths]
            px, x0, y0 = crop(planted(name, np.dstack([sunlit(rgb), a * 255]).astype(np.float32), a))
            k = min(1, 150 * widths[-1] / wide)
            plain, first = plain_(name), int(name[-1]) if name[-2:] in ('-2', '-3') else 1
            ids = {f'{plain}-{n}' if name == 'hall' or n > 1 else name: wide * k / w for n, w in enumerate(widths, first)}
            sheets.setdefault('core' if first == 1 and plain not in LATER else 'town', []).append({'px': shrink(px, k), 'ids': ids, 'ax': (cx - x0) * k, 'ay': (cy - y0) * k})
            for look, ppu in ids.items():
                prints[look] = footprint(name, a, cx, cy, ppu / k, np.sin(0.5))
            if puff:
                for look in ids:
                    smoke[look] = [round((puff[0][0] - cx) / wide, 3), round((cy - puff[0][1]) / wide, 3)]
        else:
            tall, group = FOES[name]
            rgb, a, _ = matte(im, holes=name not in PALE, pale=name in PALE, low=FEET.get(name, (0.0, 0) if name in ('hut', 'tower') else (0.2, 182)))
            mid = a.shape[1] if name in ALONE else a.shape[1] // 2 - 60 + int(np.argmin(a.sum(0)[a.shape[1] // 2 - 60:a.shape[1] // 2 + 60]))
            high = np.ptp(np.where(a[:, :mid] > 0.5)[0]) + 1
            k = min(1, 250 * tall / high, 560 / high)
            rgb = sunlit(rgb)
            for side, s in (('front', slice(0, mid)), ('back', slice(mid, None)))[:1 if name in ALONE else 2]:
                part = np.dstack([rgb[:, s], a[:, s] * 255]).astype(np.float32)
                if side == 'back' and name in TURN:
                    part = part[:, ::-1]
                ys, xs = np.where(part[..., 3] > 128)
                feet = xs[ys > ys.max() - 0.12 * np.ptp(ys)]
                px, x0, y0 = crop(part)
                sheets.setdefault(f'{group}-day', []).append({'px': shrink(px, k), 'ids': {name if name in ALONE else f'{name}-{side}': high * k / tall}, 'ax': ((feet.min() + feet.max()) / 2 - x0) * k, 'ay': (ys.max() - GROUND.get(name, 0.045) * high - y0) * k})
        print(f, flush=True)
    # (No sheet much taller than it's wide: some phones can't take them.)
    for sheet in list(sheets):
        group, rest = [], sorted(sheets.pop(sheet), key=lambda i: -i['px'].shape[0])
        while rest:
            group.append(rest.pop(0))
            if pack(group)[1] > 2700:
                rest.insert(0, group.pop())
                sheets[f'{sheet}+{len([s for s in sheets if s.split("+")[0] == sheet]) + 1}'], group = group, []
        n = len([s for s in sheets if s.split('+')[0] == sheet])
        sheets[f'{sheet}+{n + 1}' if n else sheet] = group
    places = {}
    for sheet, items in sheets.items():
        w, h = pack(items)
        for t in ('day',) if '-day' in sheet else ('day', 'night'):
            page = np.zeros((h, w, 4), np.float32)
            for it in items:
                x, y = it['at']
                page[y:y + it['px'].shape[0], x:x + it['px'].shape[1]] = it['px'] if t == 'day' else dusk(it['px'])
            cv2.imwrite(f'{PAGES}renders-{sheet.replace('+', '-')}-{t}.webp', np.clip(page + 0.5, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88])
        places[sheet] = {i: [*it['at'], it['px'].shape[1], it['px'].shape[0], round(float(it['ax']), 1), round(float(it['ay']), 1), round(float(ppu), 2)] for it in items for i, ppu in it['ids'].items()}
        print(sheet, (w, h), os.path.getsize(f'{PAGES}renders-{sheet.replace('+', '-')}-day.webp') // 1024, 'KB')
    write(prints)
    json.dump({'sheets': places, 'smoke': smoke}, open(PAGES + 'renders.json', 'w'), indent=1)


if __name__ == '__main__':
    main()
