#!/usr/bin/env python3
"""Turns images made from the Gemini prompt pack (art/gemini/) into game-ready files.

    python3 scripts/import-gemini-art.py <source dir> [--skip id,id,...]

<source dir> holds the images as saved from Gemini, in any sub-folders, each named by its entry ID
(`hp-ranger-2.png`, …; the extension doesn't matter, and Gemini's ".png" files are often JPEGs). Each ID's prefix
says what it is and where it goes:

  hp-*                       hero portraits       src/assets/ui/portraits/<id>.webp, 256 px, background cut out
  ui-btn-* in-* bk-* seal-*  interface icons      src/assets/ui/icons/<id>.webp, 128 px, cut out and trimmed
  res-*
  sp-*                       spell icons          src/assets/ui/spells/<id>.webp, 128 px, cut out and trimmed
  ui-crest                   menu crest           src/assets/ui/ui-crest.webp, 640 px wide, cut out and trimmed
  art-realm-menu             menu background      src/assets/ui/art-realm-menu.webp, 1080 × 1920
  art-*-banner               wide banners         src/assets/ui/<id>.webp, 2048 × 512
  ui-parchment-tile          panel texture        src/assets/ui/ui-parchment-tile.webp, 512 px, evened out and made seamless
  app-icon                   app and tab icons    src/assets/ui/app-icon-{512,192,180}.png
  cs-* cf-*                  concept sheets       docs/reference/concepts/<id>.jpg, 1600 px wide (references only)
  ui-top-* ui-dock-* ui-tray-* the Realm phone HUD  src/assets/ui/hud/<id>.webp, sized per piece (HUD_* below); the
  ui-cat-* ui-chip-* ui-badge-*                    dial's pointer is centred on its pivot
  ui-filter-* ui-icon-* ui-herald-* ui-sheet-*
  ui-btn-{confirm-check,cancel-cross,pause,play,wax-primary,leather-secondary}
  ui-card-*                  build-tray pictures  src/assets/ui/cards/<id>.webp, 256 px, cut out and trimmed

The icons, spells and HUD pieces now in the game are drawn in code instead (scripts/ui-art/): importing those IDs would
overwrite them. The hero portraits, crest, landscapes and app icon are still the ones from here.

Cut-outs: Gemini paints them on flat magenta (#FF00FF). The background is the magenta region joined to the image's
edge (plus large, clean enclosed pockets, such as the gap under an arm); its edge pixels get partial alpha from how
magenta they are, and the magenta is taken back out of their colour so no pink fringe is left.

Needs Python 3 with Pillow (with WebP), NumPy and SciPy.
"""
import argparse
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UI = os.path.join(ROOT, 'src', 'assets', 'ui')
CONCEPTS = os.path.join(ROOT, 'docs', 'reference', 'concepts')
MAGENTA = np.array([255.0, 0.0, 255.0])


def load(path):
    return np.asarray(Image.open(path).convert('RGB')).astype(np.float32)


def cut_out(rgb):
    """RGBA float array with the magenta background removed and de-spilled."""
    d = np.sqrt(((rgb - MAGENTA) ** 2).sum(-1))
    near = d < 90
    lab, n = ndimage.label(near)
    edge_ids = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    sizes = ndimage.sum(near, lab, range(n + 1))
    means = ndimage.mean(d, lab, range(n + 1))
    keep = [i for i in range(1, n + 1) if i in edge_ids or (sizes[i] > 400 and means[i] < 30)]
    bg = np.isin(lab, keep)
    fringe = ndimage.binary_dilation(bg, iterations=4) & ~bg
    alpha = np.ones(d.shape, np.float32)
    alpha[bg] = 0
    alpha[fringe] = np.clip((d[fringe] - 30) / 130, 0, 1)
    # Un-mix the magenta: observed = a * colour + (1 - a) * magenta.
    a = np.maximum(alpha, 1e-3)[..., None]
    clean = np.clip((rgb - (1 - a) * MAGENTA) / a, 0, 255)
    out = np.where(fringe[..., None], clean, rgb)
    out[bg] = 0
    return np.dstack([out, alpha * 255])


def to_image(rgba):
    return Image.fromarray(np.clip(rgba, 0, 255).astype(np.uint8), 'RGBA')


def trim_square(img, pad=0.06):
    """Crops to the opaque content, padded and squared, centred."""
    a = np.asarray(img)[..., 3]
    ys, xs = np.nonzero(a > 12)
    if not len(xs):
        return img
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    side = int(max(x1 - x0, y1 - y0) * (1 + 2 * pad))
    cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
    canvas = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    canvas.paste(img.crop((cx - side // 2, cy - side // 2, cx - side // 2 + side, cy - side // 2 + side)), (0, 0))
    return canvas


def trim(img, pad=0.03):
    a = np.asarray(img)[..., 3]
    ys, xs = np.nonzero(a > 12)
    p = int(max(img.size) * pad)
    return img.crop((max(0, xs.min() - p), max(0, ys.min() - p), min(img.width, xs.max() + 1 + p), min(img.height, ys.max() + 1 + p)))


def save_webp(img, path, quality=88):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path, 'WEBP', quality=quality, method=6)


def fit(img, w, h):
    """Scales to cover w × h and crops the middle."""
    s = max(w / img.width, h / img.height)
    img = img.resize((round(img.width * s), round(img.height * s)), Image.LANCZOS)
    x, y = (img.width - w) // 2, (img.height - h) // 2
    return img.crop((x, y, x + w, y + h))


def seamless_parchment(rgb, size=512):
    """Evens out the light (the tile is darker round its edges), sets it to the house parchment colour (STYLE.md,
    #E6CDA9) and blends its edges so it repeats without seams."""
    blur = ndimage.gaussian_filter(rgb, sigma=(rgb.shape[0] / 8, rgb.shape[1] / 8, 0))
    flat = rgb / np.maximum(blur, 1) * np.array([230.0, 205.0, 169.0])
    h, w, _ = flat.shape
    rolled = np.roll(np.roll(flat, h // 2, 0), w // 2, 1)
    # Weight: 1 in the middle of the tile, 0 at its edges, where the half-shifted copy (seamless there) takes over.
    ry = 1 - np.abs(np.linspace(-1, 1, h))[:, None]
    rx = 1 - np.abs(np.linspace(-1, 1, w))[None, :]
    wgt = np.clip(np.minimum(ry, rx) * 3, 0, 1)[..., None]
    tile = flat * wgt + rolled * (1 - wgt)
    return Image.fromarray(np.clip(tile, 0, 255).astype(np.uint8)).resize((size, size), Image.LANCZOS)


# The Realm phone HUD (Gemini's "Option 2" plan, in the Drive folder "Mobile UI Redesign – Assets & Plan"): each
# piece's largest side in px. Square pieces are trimmed and padded square; wide or tall ones (the 3- and 9-slice
# frames, the drawer handle, the scroll end) keep their shape. All go to src/assets/ui/hud/, except the build cards'
# pictures (ui-card-*), which go to src/assets/ui/cards/.
HUD_SQUARE = {
    'ui-top-day-dial': 256, 'ui-top-crest-shield': 160, 'ui-top-wave-wedge': 96, 'ui-btn-confirm-check': 160,
    'ui-btn-cancel-cross': 160, 'ui-btn-pause': 128, 'ui-btn-play': 128, 'ui-chip-gold-blank': 128,
}
HUD_FRAMES = {
    'ui-dock-slot-frame': 192, 'ui-dock-slot-active': 192, 'ui-top-bar-rivet': 96, 'ui-tray-card-frame': 320,
    'ui-btn-wax-primary': 512, 'ui-btn-leather-secondary': 512, 'ui-tray-tab-pill': 384, 'ui-sheet-handle': 192,
    'ui-herald-scroll-end': 128,
}
HUD_SMALL = ('ui-cat-', 'ui-badge-', 'ui-filter-', 'ui-icon-')  # 96 px


def fit_side(img, side):
    s = side / max(img.size)
    return img.resize((max(1, round(img.width * s)), max(1, round(img.height * s))), Image.LANCZOS)


def hand_on_pivot(img, side=256):
    """The dial's pointer, on a square with its pivot (the round boss at its foot) in the middle, so the HUD turns it
    about its centre. The boss's centre is where the bottom of the pointer is widest."""
    a = np.asarray(img)[..., 3] > 12
    ys, xs = np.nonzero(a)
    y0, y1 = ys.min(), ys.max()
    foot = range(y1 - (y1 - y0) // 6, y1 + 1)
    widths = [(a[y].sum(), y) for y in foot]
    _, py = max(widths)
    row = np.nonzero(a[py])[0]
    px = (row.min() + row.max()) / 2
    reach = int(np.ceil(np.sqrt(((xs - px) ** 2 + (ys - py) ** 2).max()))) + 2
    canvas = Image.new('RGBA', (2 * reach, 2 * reach), (0, 0, 0, 0))
    canvas.paste(img, (int(round(reach - px)), int(round(reach - py))))
    return canvas.resize((side, side), Image.LANCZOS)


def handle(id_, path):
    rgb = load(path)
    hud = os.path.join(UI, 'hud', id_ + '.webp')
    if id_ in HUD_SQUARE:
        save_webp(trim_square(to_image(cut_out(rgb)), pad=0.02).resize((HUD_SQUARE[id_],) * 2, Image.LANCZOS), hud)
        return [hud]
    if id_ in HUD_FRAMES:
        save_webp(fit_side(trim(to_image(cut_out(rgb)), pad=0), HUD_FRAMES[id_]), hud)
        return [hud]
    if id_ == 'ui-top-dial-hand':
        save_webp(hand_on_pivot(trim(to_image(cut_out(rgb)), pad=0)), hud)
        return [hud]
    if id_.startswith(HUD_SMALL):
        save_webp(trim_square(to_image(cut_out(rgb))).resize((96, 96), Image.LANCZOS), hud)
        return [hud]
    if id_.startswith('ui-card-'):
        out = os.path.join(UI, 'cards', id_ + '.webp')
        save_webp(trim_square(to_image(cut_out(rgb)), pad=0.02).resize((256, 256), Image.LANCZOS), out, 85)
        return [out]
    if id_.startswith('hp-'):
        img = to_image(cut_out(rgb)).resize((256, 256), Image.LANCZOS)
        out = os.path.join(UI, 'portraits', id_ + '.webp')
        save_webp(img, out)
    elif id_.startswith(('ui-btn-', 'in-', 'bk-', 'seal-', 'res-', 'sp-')):
        img = trim_square(to_image(cut_out(rgb))).resize((128, 128), Image.LANCZOS)
        out = os.path.join(UI, 'spells' if id_.startswith('sp-') else 'icons', id_ + '.webp')
        save_webp(img, out)
    elif id_ == 'ui-crest':
        img = trim(to_image(cut_out(rgb)))
        img = img.resize((640, round(img.height * 640 / img.width)), Image.LANCZOS)
        out = os.path.join(UI, id_ + '.webp')
        save_webp(img, out)
    elif id_ == 'art-realm-menu':
        out = os.path.join(UI, id_ + '.webp')
        save_webp(fit(Image.fromarray(rgb.astype(np.uint8)), 1080, 1920), out, 80)
    elif id_.startswith('art-') and id_.endswith('-banner'):
        out = os.path.join(UI, id_ + '.webp')
        save_webp(fit(Image.fromarray(rgb.astype(np.uint8)), 2048, 512), out, 80)
    elif id_ == 'ui-parchment-tile':
        out = os.path.join(UI, id_ + '.webp')
        save_webp(seamless_parchment(rgb), out, 85)
    elif id_ == 'app-icon':
        src = Image.fromarray(rgb.astype(np.uint8))
        os.makedirs(UI, exist_ok=True)
        out = []
        for s in (512, 192, 180):
            p = os.path.join(UI, f'app-icon-{s}.png')
            src.resize((s, s), Image.LANCZOS).save(p, optimize=True)
            out.append(p)
        return out
    elif id_.startswith(('cs-', 'cf-')):
        img = Image.fromarray(rgb.astype(np.uint8))
        img = img.resize((1600, round(img.height * 1600 / img.width)), Image.LANCZOS)
        os.makedirs(CONCEPTS, exist_ok=True)
        out = os.path.join(CONCEPTS, id_ + '.jpg')
        img.save(out, quality=82, optimize=True, progressive=True)
    else:
        return None
    return [out]


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    ap.add_argument('source')
    ap.add_argument('--skip', default='', help='comma-separated IDs to leave out (e.g. ones waiting to be redone)')
    args = ap.parse_args()
    skip = {s for s in args.skip.split(',') if s}
    done, unknown = 0, []
    for dirpath, _, files in os.walk(args.source):
        for f in sorted(files):
            id_ = os.path.splitext(f)[0]
            if id_ in skip:
                continue
            outs = handle(id_, os.path.join(dirpath, f))
            if outs is None:
                unknown.append(f)
                continue
            done += 1
            for o in outs:
                print(f'{f} -> {os.path.relpath(o, ROOT)} ({os.path.getsize(o) // 1024} KB)')
    print(f'{done} image(s) imported')
    if unknown:
        print('not an entry ID, left out: ' + ', '.join(unknown), file=sys.stderr)


if __name__ == '__main__':
    main()
