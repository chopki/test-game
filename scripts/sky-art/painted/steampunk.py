"""
The turn-based battles' pictures, from the steampunk paintings in docs/reference/steampunk/: the two battlefields, whoever's been painted, the
stormy sky and the controls off the mocked-up screen. Machines nobody has painted yet are modelled in scripts/sky-art/brass/brass.c.

  python3 scripts/sky-art/painted/steampunk.py        → public/sky/bt-*.webp, bt.json and src/assets/ui/sky/bt-*.webp
"""
import json
import pathlib
import subprocess

import cv2
import numpy as np

from renders import crop, matte, pack

ROOT = pathlib.Path(__file__).resolve().parents[3]
REF, OUT, UI = ROOT / 'docs/reference/steampunk', ROOT / 'public/sky', ROOT / 'src/assets/ui/sky'
TALL = 330  # how tall somebody's cut-out is, in pixels


def write(path, px, q=86):
    cv2.imwrite(str(path), px, [cv2.IMWRITE_WEBP_QUALITY, q])
    print(path.name, px.shape[1::-1], path.stat().st_size // 1024, 'KB')


def cut(im, **more):
    px, a, _ = matte(im, **more)
    return np.dstack([px, (a * 255).astype(np.uint8)])


def unpapered(px):
    """Specks of white paper seen through railings and elbows go, and whatever glows on paper glows on anything."""
    f = px[..., :3].astype(np.float32)
    low, chroma = f.min(-1), f.max(-1) - f.min(-1)
    a = px[..., 3].astype(np.float32) / 255
    # (A glint on metal is neither: paper is pure white somewhere, and a glow is right at the edge.)
    n, lab, stat, _ = cv2.connectedComponentsWithStats(((low > 234) & (chroma < 7)).astype(np.uint8))
    white = np.isin(lab, [i for i in range(1, n) if stat[i, 4] >= 9]).astype(np.uint8)
    paper = np.clip((low - 190) / 34, 0, 1) * (chroma < 14) * cv2.dilate(white, np.ones((7, 7), np.uint8))
    rim = cv2.dilate((a < 0.5).astype(np.uint8), np.ones((25, 25), np.uint8))
    pale = np.clip((low - 150) / 40, 0, 1) * (chroma >= 13) * rim
    see = np.clip((255 - low) / 255 * 1.5, 0.02, 1)
    lit = (f - 255 * (1 - see[..., None])) / see[..., None]
    f = f * (1 - pale[..., None]) + lit * pale[..., None]
    a = a * (1 - cv2.dilate(paper, np.ones((2, 2), np.uint8))) * (1 - pale * (1 - see))
    return np.dstack([np.clip(f, 0, 255), a * 255]).astype(np.uint8)


def scaled(px, tall):
    k = tall / px.shape[0]
    return cv2.resize(px, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)


# ---- who's fighting
def figures():
    units = {}
    for name in ('knight', 'mage', 'golem'):
        im = cv2.imread(str(REF / f'{name}.webp'))
        for i, side in enumerate(('front', 'back')):
            px = cut(im[:, i * 512:(i + 1) * 512])
            # (The steam off their backs is left behind: the game makes its own.)
            grey = px[..., :3].max(-1).astype(int) - px[..., :3].min(-1)
            faint = ((grey < 16) & (px[..., :3].mean(-1) > 176)).astype(np.uint8)
            faint[260:] = 0
            px[..., 3] = np.where(cv2.dilate(faint, np.ones((3, 3), np.uint8)) > 0, 0, px[..., 3])
            px = unpapered(px)
            solid = (px[..., 3] > 60).astype(np.uint8)
            n, lab, stat, _ = cv2.connectedComponentsWithStats(solid)
            px[..., 3] = np.where(np.isin(lab, [j for j in range(1, n) if stat[j, 4] > 500]), px[..., 3], 0)
            ys, xs = np.where(px[..., 3] > 30)
            units[f'{name}-{side}'] = px[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    subprocess.run(['gcc', '-O3', '-march=native', '-ffast-math', '-fopenmp', str(ROOT / 'scripts/sky-art/brass/brass.c'), '-o', '/tmp/brass', '-lm'], check=True, stderr=subprocess.DEVNULL)
    for name, (scene, half, mid) in {'scrap': (20, 1.95, 1.65), 'spider': (21, 1.75, 0.8), 'drone': (22, 1.5, 1.2), 'core': (23, 1.6, 1.35)}.items():
        for i, side in enumerate(('front', 'back')):
            if name == 'core' and i:
                continue
            subprocess.run(['/tmp/brass', str(scene), '460', '506', '40', '/tmp/x.rgba', str(-0.6 + i * np.pi), '0.42', str(half), str(mid)], check=True)
            px = np.fromfile('/tmp/x.rgba', np.uint8).reshape(506, 460, 4)[..., [2, 1, 0, 3]]
            px = px[:, ::-1] if i else px  # (everyone looks to the right)
            ys, xs = np.where(px[..., 3] > 30)
            units[f'{name}-{side}'] = px[ys.min():ys.max() + 1, xs.min():xs.max() + 1].copy()
    return units


def sheet(units):
    items, x, y, row, wide = {}, 2, 2, 0, 1500
    page = np.zeros((2400, wide, 4), np.uint8)
    for name, px in units.items():
        px = scaled(px, TALL * {'spider': 0.62, 'drone': 0.8, 'core': 0.95, 'golem': 1.12}.get(name.split('-')[0], 1))
        h, w = px.shape[:2]
        if x + w + 2 > wide:
            x, y, row = 2, y + row + 4, 0
        page[y:y + h, x:x + w] = px
        # Where they stand: the middle of whatever touches the ground.
        foot = np.where(px[int(h * 0.9):, :, 3] > 80)[1]
        items[name] = [x, y, w, h, int((foot.min() + foot.max()) / 2)]
        x, row = x + w + 4, max(row, h)
    write(OUT / 'bt-units.webp', page[:y + row + 2], 88)
    return items


# ---- where
def fields():
    for name in ('dock', 'foundry', 'hall'):
        im = cv2.imread(str(REF / f'isle-{name}.webp'))
        px, a, _ = matte(im)
        f = im.astype(np.float32)
        # Smoke is grey on white paper: keep it as see-through dark.
        chroma, lum = f.max(-1) - f.min(-1), f.mean(-1)
        smoke = np.clip((246 - lum) / 150, 0, 0.85) * (chroma < 16) * (a < 0.5)
        smoke = cv2.GaussianBlur(smoke.astype(np.float32), (0, 0), 1.6)
        smoke[470:] = 0
        smoke[:70] *= np.linspace(0, 1, 70, dtype=np.float32)[:, None]  # (it thins out before the edge of the picture)
        body = px.astype(np.float32) * 0.93
        body[..., 2] *= 0.98
        alpha = np.maximum(a, smoke)
        clear = unpapered(np.dstack([im, (a * 255).astype(np.uint8)]))
        a = clear[..., 3].astype(np.float32) / 255
        alpha = np.maximum(a, smoke)
        k = np.where(a >= smoke, 1, 0)[..., None]
        px = np.dstack([body * k + np.float32([96, 92, 90]) * (1 - k), alpha * 255]).clip(0, 255).astype(np.uint8)
        # Whatever paper's still showing, through gratings and under the pier.
        low, span = px[..., :3].min(-1).astype(int), px[..., :3].max(-1).astype(int) - px[..., :3].min(-1)
        scrap = cv2.dilate(((low > 196) & (span < 16)).astype(np.uint8), np.ones((3, 3), np.uint8))
        px[..., 3] = np.where((scrap > 0) & (low > 128) & (span < 26), 0, px[..., 3])
        if name == 'hall':
            # Thin railings against the paper: dark lines on something pale, put back whole.
            hat = cv2.morphologyEx(lum.astype(np.uint8), cv2.MORPH_BLACKHAT, np.ones((9, 9), np.uint8)).astype(np.float32)
            line = np.clip((hat - 18) / 90, 0, 1) * (cv2.dilate(lum.astype(np.uint8), np.ones((9, 9), np.uint8)) > 236)
            more = line * 255 > px[..., 3]
            px[..., :3] = np.where(more[..., None], np.clip((f - 248 * (1 - line[..., None])) / np.maximum(line[..., None], 0.2), 28, 150), px[..., :3]).astype(np.uint8)
            px[..., 3] = np.where(more, line * 255, px[..., 3]).astype(np.uint8)
        write(OUT / f'bt-{name}.webp', px, 88)


def sky():
    """The storm behind it all."""
    day = cv2.imread(str(UI / 'sky-day.webp'))
    h, w = day.shape[:2]
    # (The fine day's clouds, over and over at different sizes, with the light gone out of them.)
    sheet = np.vstack([day, day[::-1], day, day[::-1]]).astype(np.float32).mean(-1)
    def at(k, x, y):
        big = cv2.resize(sheet, None, fx=k, fy=k * 0.8, interpolation=cv2.INTER_CUBIC)
        big = np.hstack([big, big[:, ::-1]])
        q = big[y:y + 1700, x:x + 900]
        q = q - cv2.GaussianBlur(q, (0, 0), 130)
        return cv2.GaussianBlur((q - q.mean()) / q.std(), (0, 0), 1.2)
    far, near = at(1000 / w, 60, 40), at(1700 / w, 500, 300)
    mix = np.clip(0.36 + 0.085 * far + 0.1 * near, 0.04, 1)[..., None]
    base = np.float32([52, 42, 33]) * (1 - mix) + np.float32([176, 164, 150]) * mix
    yy = np.linspace(0, 1, 1700)[:, None, None]
    write(OUT / 'bt-sky.webp', np.clip(base * (0.86 + 0.2 * np.sin(yy * np.pi)), 0, 255).astype(np.uint8), 80)


# ---- the controls
def controls():
    im = cv2.imread(str(REF / 'ui.webp'))
    H, W = im.shape[:2]
    S = 4

    def shape(parts):
        m = np.zeros((H * S, W * S), np.uint8)
        for p in parts:
            if len(p) == 3:
                cv2.circle(m, (int(p[0] * S), int(p[1] * S)), int(p[2] * S), 255, -1, cv2.LINE_AA)
            else:
                cv2.fillPoly(m, [np.int32(np.float32(p) * S)], 255, cv2.LINE_AA)
        return cv2.resize(m, (W, H), interpolation=cv2.INTER_AREA)

    def piece(name, box, parts, k=2, edit=None):
        x0, y0, x1, y1 = box
        px = np.dstack([im, shape(parts)])[y0:y1, x0:x1]
        if edit:
            edit(px, x0, y0)
        px = cv2.resize(px, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC)
        rgb = px[..., :3].astype(np.float32)
        px[..., :3] = np.clip(rgb + 0.55 * (rgb - cv2.GaussianBlur(rgb, (0, 0), 2)), 0, 255)
        write(UI / f'bt-{name}.webp', px, 88)

    def bar(px, x0, y0):
        # The gauge emptied and the four buttons blanked: the game fills them in.
        cv2.rectangle(px, (241 - x0, 1213 - y0), (518 - x0, 1229 - y0), (14, 18, 24, 255), -1)
        yy, xx = np.mgrid[0:px.shape[0], 0:px.shape[1]]
        for cx in (236, 329, 425, 520):
            d = np.hypot(xx - (cx - x0), yy - (1283 - y0))
            dark = np.dstack([np.full_like(d, c) * np.clip(1.35 - d / 60, 0.5, 1.3) for c in (40, 34, 28)])
            px[..., :3] = np.where((d < 34)[..., None], dark, px[..., :3])

    panel = [(176, 1344), (176, 1240), (186, 1222), (204, 1212), (232, 1206), (528, 1206), (556, 1212), (574, 1222), (584, 1240), (586, 1262), (620, 1262), (620, 1344)]
    piece('bar', (46, 1160, 756, 1344), [panel, (128, 1235, 33), (128, 1307, 33), [(56, 1344), (56, 1262), (66, 1236), (98, 1226), (110, 1240), (100, 1344)], [(100, 1262), (180, 1262), (180, 1344), (100, 1344)],
                                         (676, 1265, 77), [(690, 1204), (722, 1166), (736, 1164), (742, 1176), (716, 1216)], [(586, 1286), (756, 1300), (756, 1344), (586, 1344)]], edit=bar)
    piece('radar', (545, 10, 756, 194), [(659, 99, 87), (590, 47, 22), (567, 101, 20), (587, 153, 19)])
    piece('gear', (10, 8, 66, 64), [[(12, 10), (64, 10), (64, 62), (12, 62)]])
    for name, x, y, r in (('sk-gear', 236, 1283, 36), ('sk-beam', 329, 1283, 36), ('sk-turn', 425, 1283, 36), ('sk-shield', 520, 1283, 36)):
        piece(name, (x - r, y - r, x + r, y + r), [(x, y, r - 1)], 2)
    for name, x, y in (('heart', 87, 22), ('spark', 87, 50), ('gold', 170, 22), ('ore', 170, 50)):
        piece(name, (x - 11, y - 11, x + 11, y + 11), [(x, y, 11)], 3)
    # Faces for the cards: from the paintings, on something dark.
    for name, (x, y, s, warm) in {'knight': (222, 88, 200, (30, 74, 128)), 'mage': (206, 78, 210, (96, 34, 74)), 'golem': (180, 160, 250, (28, 62, 110))}.items():
        src = cv2.imread(str(REF / f'{name}.webp'))
        px, a, _ = matte(src[:, :512])
        px, a = px[y:y + int(s * 1.2), x:x + s].astype(np.float32), a[y:y + int(s * 1.2), x:x + s, None]
        h, w = px.shape[:2]
        yy, xx = np.mgrid[0:h, 0:w]
        glow = np.exp(-(((xx - w * 0.5) / (w * 0.5)) ** 2 + ((yy - h * 0.4) / (h * 0.5)) ** 2))[..., None]
        back = np.float32([18, 20, 24]) + np.float32(warm) * glow
        write(UI / f'bt-face-{name}.webp', cv2.resize(np.clip(px * a * 1.04 + back * (1 - a), 0, 255).astype(np.uint8), (200, 240), interpolation=cv2.INTER_AREA), 86)


if __name__ == '__main__':
    fields()
    sky()
    controls()
    (OUT / 'bt.json').write_text(json.dumps({'units': sheet(figures())}, separators=(',', ':')))
