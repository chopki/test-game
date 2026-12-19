#!/usr/bin/env python3
"""Lays out the Town Hall art reference sheets (Hold the Hall) from the reference renders.

    python3 scripts/ref-sheets.py art-preview/ref docs/reference/town-hall

(Python 3 with Pillow and numpy; uses Roboto Condensed and Fira Sans if installed, else falls back.)

<input_dir> is what scripts/art-ref.mjs writes (art-preview/ref/ on the art branch): <key>.png (RGBA render,
transparent background), <key>-shadow.png (its ground shadow at half resolution, same frame) and manifest.json =
{ key: { ppu, w, h, anchorX, anchorY, shadow } } (anchorX from the left edge, anchorY up from the bottom edge, in
world units; 1 world unit = 1 tile). Writes five 2400 x 1800 JPEG sheets in the look of docs/reference/art-style.jpg:

    town-hall-ref-1-stages.jpg       the five upgrade stages in the game view
    town-hall-ref-2-keep.jpg         stage 1: four iso views, front and side elevations with a height ruler
    town-hall-ref-3-citadel.jpg      stage 5: the same
    town-hall-ref-4-elevations.jpg   every stage's front elevation on one ground line, at one scale
    town-hall-ref-5-materials.jpg    material and detail close-ups, the palette, lighting notes

Renders are only ever scaled down (LANCZOS). Each is trimmed to what it draws (the frames have generous margins);
ground lines and rulers still come from anchorY and ppu. It prints layout warnings (overlaps, anything outside the
page) and render warnings (empty renders, models touching their frame).
"""
import glob
import json
import math
import os
import sys
from functools import lru_cache

import numpy as np
from PIL import Image, ImageDraw, ImageFont

W, H = 2400, 1800
M = 80  # page margin
SS = 2  # supersampling of the line-art layers

# Colours (from docs/reference/art-style.jpg: cream parchment, dark-brown ink).
BG = (237, 229, 208)
INK = (50, 36, 26)
TEXT = (72, 55, 41)
MUTED = (124, 104, 84)
RULE = (150, 128, 102)
ACCENT = (150, 62, 40)  # measurements
GRID = (128, 104, 72, 34)
TILE_FILL = (150, 120, 80, 26)
TILE_EDGE = (118, 92, 62, 120)
TILE_INNER = (118, 92, 62, 62)
SHADOW_RGB = (66, 50, 38)  # warm shadow tint (the renders' shadows are black with alpha)

ELEV = math.radians(38)  # the game camera's elevation (azimuth 45°)
SIN_E = math.sin(ELEV)
R2 = math.sqrt(2)
DIA_X = 1.5 * R2  # half-width of the 3 x 3 footprint diamond, in tiles
DIA_Y = 1.5 * R2 * SIN_E  # its half-height

SHEETS = 5
warnings = []


def warn(msg):
    warnings.append(msg)
    print('WARNING:', msg)


# ---------------------------------------------------------------------------------------------------------- fonts

def _find(patterns):
    roots = ['/usr/share/fonts', '/usr/local/share/fonts', os.path.expanduser('~/.fonts'),
             os.path.expanduser('~/.local/share/fonts')]
    for pat in patterns:
        for root in roots:
            hits = sorted(glob.glob(os.path.join(root, '**', pat), recursive=True))
            if hits:
                return hits[0]
    return None


ROBOTO_VAR = _find(['Roboto[[]wdth,wght[]].ttf'])
FIRA = {w: _find([f'FiraSans-{w}.ttf']) for w in ('Regular', 'Medium', 'SemiBold', 'Bold', 'Italic')}
DEJAVU_COND = _find(['DejaVuSansCondensed.ttf'])
DEJAVU_COND_BOLD = _find(['DejaVuSansCondensed-Bold.ttf'])


@lru_cache(maxsize=None)
def cond(size, weight=600):
    """Condensed sans for headings and labels (Roboto's variable width axis at 75 = Roboto Condensed)."""
    if ROBOTO_VAR:
        f = ImageFont.truetype(ROBOTO_VAR, size)
        try:
            axes = f.get_variation_axes()
            f.set_variation_by_axes([weight if a['name'] in (b'Weight', 'Weight') else 75 for a in axes])
            return f
        except Exception:  # FreeType without variation support
            pass
    path = FIRA['SemiBold' if weight >= 600 else 'Medium' if weight >= 500 else 'Regular'] or (
        DEJAVU_COND_BOLD if weight >= 600 else DEJAVU_COND)
    return ImageFont.truetype(path, size) if path else ImageFont.load_default(size)


@lru_cache(maxsize=None)
def body(size, weight='Regular'):
    """Text face for captions and notes."""
    path = FIRA.get(weight) or DEJAVU_COND
    return ImageFont.truetype(path, size) if path else ImageFont.load_default(size)


def wrap(text, font, width):
    lines, line = [], ''
    for word in text.split():
        trial = f'{line} {word}'.strip()
        if line and font.getlength(trial) > width:
            lines.append(line)
            line = word
        else:
            line = trial
    if line:
        lines.append(line)
    return lines


# ------------------------------------------------------------------------------------------------------- vectors

class Vec:
    """Line art collected in sheet coordinates and drawn supersampled, so slanted grid lines are smooth."""

    def __init__(self):
        self.ops = []

    def line(self, pts, fill, width=2):
        self.ops.append(('line', pts, fill, width))

    def polygon(self, pts, fill=None, outline=None, width=2):
        self.ops.append(('polygon', pts, fill, outline, width))

    def ellipse(self, box, fill=None, outline=None, width=2):
        self.ops.append(('ellipse', box, fill, outline, width))

    def rect(self, box, fill=None, outline=None, width=2):
        self.ops.append(('rect', box, fill, outline, width))

    def dashed(self, p0, p1, fill, width=2, dash=10, gap=7):
        (x0, y0), (x1, y1) = p0, p1
        length = math.hypot(x1 - x0, y1 - y0)
        ux, uy = (x1 - x0) / length, (y1 - y0) / length
        t = 0.0
        while t < length:
            e = min(t + dash, length)
            self.line([(x0 + ux * t, y0 + uy * t), (x0 + ux * e, y0 + uy * e)], fill, width)
            t = e + gap

    def draw_onto(self, img):
        if not self.ops:
            return
        layer = Image.new('RGBA', (W * SS, H * SS), (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        sc = lambda pts: [(x * SS, y * SS) for x, y in pts]
        for op in self.ops:
            kind = op[0]
            if kind == 'line':
                d.line(sc(op[1]), fill=op[2], width=max(1, round(op[3] * SS)), joint='curve')
            elif kind == 'polygon':
                d.polygon(sc(op[1]), fill=op[2], outline=op[3], width=max(1, round(op[4] * SS)))
            elif kind in ('ellipse', 'rect'):
                box = [v * SS for v in op[1]]
                fn = d.ellipse if kind == 'ellipse' else d.rectangle
                fn(box, fill=op[2], outline=op[3], width=max(1, round(op[4] * SS)))
        layer = layer.resize((W, H), Image.LANCZOS)
        img.paste(layer, (0, 0), layer)
        self.ops = []


# --------------------------------------------------------------------------------------------------------- renders

def _bbox(mask):
    ys, xs = np.nonzero(mask)
    if len(xs) == 0:
        return None
    return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1


class Render:
    """One reference render (with its shadow under it), trimmed to what it draws, with its origin in pixels."""

    def __init__(self, src, key):
        m = src.manifest[key]
        self.key = key
        self.ppu = float(m['ppu'])
        img = Image.open(os.path.join(src.dir, key + '.png')).convert('RGBA')
        ox, oy = m['anchorX'] * self.ppu, img.height - m['anchorY'] * self.ppu
        alpha = np.asarray(img)[..., 3]
        mb = _bbox(alpha > 24)
        self.empty = mb is None
        if self.empty:
            warn(f'{key}: the render is empty (fully transparent)')
            mb = (0, 0, img.width, img.height)
        elif mb[0] <= 1 or mb[1] <= 1 or mb[2] >= img.width - 1 or mb[3] >= img.height - 1:
            warn(f'{key}: the model touches the edge of its frame (it may be clipped)')
        comp = img
        sp = os.path.join(src.dir, key + '-shadow.png')
        if m.get('shadow') and os.path.exists(sp):
            sh = Image.open(sp).convert('RGBA')
            if abs(sh.width * 2 - img.width) > 2 or abs(sh.height * 2 - img.height) > 2:
                warn(f'{key}: shadow is {sh.size}, expected half of {img.size}')
            a = sh.getchannel('A').resize(img.size, Image.BICUBIC)
            comp = Image.new('RGBA', img.size, SHADOW_RGB + (0,))
            comp.putalpha(a)
            comp.alpha_composite(img)
        elif m.get('shadow'):
            warn(f'{key}: manifest says it has a shadow but {key}-shadow.png is missing')
        fb = _bbox(np.asarray(comp)[..., 3] > 6) or mb
        pad = 3
        fb = (max(0, fb[0] - pad), max(0, fb[1] - pad), min(comp.width, fb[2] + pad), min(comp.height, fb[3] + pad))
        self.img = comp.crop(fb)
        self.ox, self.oy = ox - fb[0], oy - fb[1]
        u = self.ppu
        # Extents in tiles from the origin (left, right, up, down), with and without the shadow.
        self.L, self.R = self.ox / u, (self.img.width - self.ox) / u
        self.U, self.D = self.oy / u, (self.img.height - self.oy) / u
        self.mL, self.mR = (ox - mb[0]) / u, (mb[2] - ox) / u
        self.mU, self.mD = (oy - mb[1]) / u, (mb[3] - oy) / u
        # For an elevation (a square-on view, 1 tile up = ppu px), the tallest point above the ground line.
        self.height = self.mU
        self.formula_height = m['h'] - m['anchorY'] - 0.06

    def place(self, sheet, k, x, y):
        """Draws the render with its origin at (x, y), at k px per tile; returns its box on the sheet."""
        s = k / self.ppu
        if s > 1.0001:
            warn(f'{self.key}: would need scaling up ({s:.2f}x); drawn at 1:1 instead')
            s = 1.0
        w, h = max(1, round(self.img.width * s)), max(1, round(self.img.height * s))
        im = self.img.resize((w, h), Image.LANCZOS) if (w, h) != self.img.size else self.img
        px, py = round(x - self.ox * s), round(y - self.oy * s)
        sheet.img.paste(im, (px, py), im)
        box = (px, py, px + w, py + h)
        sheet.note_box(box, f'render {self.key}')
        return box


class Source:
    def __init__(self, path):
        self.dir = path
        self.manifest = json.load(open(os.path.join(path, 'manifest.json')))
        self.placeholder = any(v.get('placeholder') for v in self.manifest.values())
        self._cache = {}

    def has(self, key):
        return key in self.manifest and os.path.exists(os.path.join(self.dir, key + '.png'))

    def render(self, key):
        if key not in self._cache:
            if not self.has(key):
                warn(f'{key}: missing from {self.dir}')
                self._cache[key] = None
            else:
                self._cache[key] = Render(self, key)
        return self._cache[key]


# ------------------------------------------------------------------------------------------------------------ sheet

def parchment(seed):
    rng = np.random.default_rng(seed)

    def noise(gw, gh, amp):
        small = Image.fromarray(rng.normal(0, 1, (gh, gw)).astype(np.float32), 'F')
        return np.asarray(small.resize((W, H), Image.BICUBIC)) * amp

    lum = noise(14, 10, 2.2) + noise(90, 68, 0.9) + rng.normal(0, 1.0, (H, W))
    yy, xx = np.mgrid[0:H, 0:W]
    r = np.sqrt(((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2) / R2
    vig = -9.0 * r ** 2.4
    shade = (lum + vig)[..., None] * np.array([0.9, 0.95, 1.12])
    arr = np.clip(np.array(BG, np.float32)[None, None, :] + shade, 0, 255).astype(np.uint8)
    return Image.fromarray(arr, 'RGB')


class Sheet:
    def __init__(self, no, title, subtitle):
        self.no = no
        self.img = parchment(1000 + no)
        self.d = ImageDraw.Draw(self.img)
        self.under = Vec()  # grid, tile diamonds: under the renders
        self.over = Vec()  # rules, rulers, measurements: over the renders
        self.boxes = []  # (box, name, group) for the overlap check
        self.iso_grid()
        self.header(title, subtitle)

    # layout bookkeeping
    def note_box(self, box, name, group=None):
        self.boxes.append((tuple(round(v) for v in box), name, group or name))

    def text(self, xy, s, font, fill=TEXT, anchor='ls', group=None):
        self.d.text(xy, s, font=font, fill=fill, anchor=anchor)
        self.note_box(self.d.textbbox(xy, s, font=font, anchor=anchor), f'text "{s[:28]}"', group)

    def tracked(self, xy, s, font, fill=MUTED, track=2.0, align='left', group=None):
        """Letter-spaced small caps-style label; xy is the left (or right) end of its baseline."""
        width = sum(font.getlength(c) for c in s) + track * (len(s) - 1)
        x = xy[0] - width if align == 'right' else xy[0]
        x0 = x
        for c in s:
            self.d.text((x, xy[1]), c, font=font, fill=fill, anchor='ls')
            x += font.getlength(c) + track
        asc = font.getbbox('H', anchor='ls')[1]
        self.note_box((x0, xy[1] + asc, x0 + width, xy[1] + 4), f'label "{s[:28]}"', group)
        return width

    def paragraph(self, x, y, s, font, width, lh, fill=TEXT, group=None):
        for i, line in enumerate(wrap(s, font, width)):
            self.text((x, y + i * lh), line, font, fill, group=group)
        return len(wrap(s, font, width))

    def iso_grid(self, cell=300):
        """Faint tile grid in the game camera's iso angle across the page."""
        s = SIN_E
        step = cell * s  # intercept step between neighbouring parallel lines
        span = W * s
        c = -span - step
        while c < H + span + step:
            self.under.line([(0, c), (W, c + s * W)], GRID, 1.6)
            self.under.line([(0, c), (W, c - s * W)], GRID, 1.6)
            c += step

    def header(self, title, subtitle):
        self.text((M, 116), title, cond(72, 700), INK)
        self.text((M, 170), subtitle, cond(34, 400), TEXT)
        self.tracked((W - M, 104), 'HOLD THE HALL · ART REFERENCE', cond(24, 600), MUTED, 2.2, 'right')
        self.tracked((W - M, 140), f'TOWN HALL · SHEET {self.no} OF {SHEETS}', cond(24, 600), MUTED, 2.2, 'right')
        self.over.line([(M, 204), (W - M, 204)], INK + (255,), 3)
        self.over.line([(M, 211), (W - M, 211)], INK + (200,), 1)

    def footer(self, left, right, placeholder=False):
        self.over.line([(M, H - 66), (W - M, H - 66)], RULE + (200,), 1)
        f = cond(23, 400)
        self.text((M, H - 34), left, f, MUTED)
        self.text((W - M, H - 34), right, f, MUTED, anchor='rs')
        if placeholder:
            self.tracked((W - M, 176), 'PLACEHOLDER RENDERS · CUT FROM THE GAME ATLAS', cond(24, 700), ACCENT, 2.2,
                         'right')

    # drawing helpers
    def vrule(self, x, y0, y1):
        self.over.line([(x, y0), (x, y1)], RULE + (170,), 1.5)

    def hrule(self, y, x0=M, x1=W - M):
        self.over.line([(x0, y), (x1, y)], RULE + (170,), 1.5)

    def section(self, xy, s):
        self.text(xy, s, cond(38, 700), INK)

    def badge(self, cx, cy, n, r=29):
        self.under.ellipse((cx - r, cy - r, cx + r, cy + r), fill=INK + (255,))
        self.note_box((cx - r, cy - r, cx + r, cy + r), f'badge {n}')
        # Numeral drawn after the line art is committed (see flush).
        self._numerals = getattr(self, '_numerals', []) + [(cx, cy, str(n), r)]

    def diamond(self, ox, oy, k, tiles=3):
        """The footprint (tiles x tiles) on the ground in the iso view, centred on the origin (ox, oy)."""
        h = tiles / 2

        def pt(wx, wz):
            return ox + (wx - wz) / R2 * k, oy + (wx + wz) / R2 * SIN_E * k

        corners = [pt(-h, -h), pt(h, -h), pt(h, h), pt(-h, h)]
        self.under.polygon(corners, fill=TILE_FILL)
        ext, steps = 0.4, 4  # the grid lines run on past the footprint, fading out
        for i in range(tiles + 1):
            t = -h + i
            edge = i in (0, tiles)
            col, width = (TILE_EDGE, 2) if edge else (TILE_INNER, 1.5)
            for along in (lambda u: pt(t, u), lambda u: pt(u, t)):
                self.under.line([along(-h), along(h)], col, width)
                for j in range(steps):
                    fade = col[:3] + (round(TILE_EDGE[3] * 0.55 * (1 - j / steps)),)
                    u0, u1 = h + ext * j / steps, h + ext * (j + 1) / steps
                    self.under.line([along(u0), along(u1)], fade, 1.5)
                    self.under.line([along(-u0), along(-u1)], fade, 1.5)

    def flush_under(self):
        self.under.draw_onto(self.img)
        for cx, cy, s, r in getattr(self, '_numerals', []):
            self.d.text((cx, cy + 1), s, font=cond(round(r * 1.25), 700), fill=BG, anchor='mm')
        self._numerals = []

    def ruler(self, x, ground, k, top, side='left'):
        """Vertical height ruler in tiles: ticks every 0.5, numbered at whole tiles; returns its box."""
        n = math.floor(top * 2 + 1e-6) / 2
        self.over.line([(x, ground), (x, ground - n * k)], INK + (255,), 2)
        f = cond(26, 500)
        sgn = -1 if side == 'left' else 1
        for i in range(int(n * 2) + 1):
            v = i / 2
            y = ground - v * k
            major = i % 2 == 0
            self.over.line([(x, y), (x + sgn * (16 if major else 9), y)], INK + (255,), 2 if major else 1.5)
            if major:
                self.text((x + sgn * 24, y), f'{int(v)}', f, TEXT, anchor='rm' if side == 'left' else 'lm',
                          group='ruler')
        self.text((x, ground - n * k - 22), 'TILES', cond(21, 600), MUTED, anchor='ms', group='ruler')

    def ground_line(self, x0, x1, y):
        self.over.line([(x0, y), (x1, y)], INK + (255,), 3)
        x = x0 + 8
        while x < x1:
            self.over.line([(x, y + 3), (x - 9, y + 13)], (118, 92, 62, 110), 1.4)
            x += 14

    def height_mark(self, x0, x1, y, label, label_x=None):
        self.over.dashed((x0, y), (x1, y), ACCENT + (230,), 2, 9, 6)
        lx = x1 if label_x is None else label_x
        self.text((lx, y - 10), label, cond(25, 600), ACCENT, anchor='rs')

    def save(self, path):
        self.over.draw_onto(self.img)
        self.check()
        if path.lower().endswith(('.jpg', '.jpeg')):
            self.img.convert('RGB').save(path, quality=92, optimize=True)
        else:
            self.img.save(path, optimize=True)
        print('wrote', path)

    def check(self):
        for i, (a, na, ga) in enumerate(self.boxes):
            if a[0] < 0 or a[1] < 0 or a[2] > W or a[3] > H:
                warn(f'sheet {self.no}: {na} runs off the page {a}')
            for b, nb, gb in self.boxes[i + 1:]:
                if ga == gb or (na.startswith('render') and nb.startswith('render')):
                    continue
                if a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]:
                    # Text over a render's transparent margin is common; only report real overlaps.
                    if na.startswith('render') or nb.startswith('render'):
                        r, t = (a, b) if na.startswith('render') else (b, a)
                        if not self._render_hits(r, t):
                            continue
                    warn(f'sheet {self.no}: {na} overlaps {nb}')

    def _render_hits(self, rbox, tbox):
        """Whether a text box covers visible pixels of a render (compares against the plain background)."""
        x0, y0 = max(rbox[0], tbox[0]), max(rbox[1], tbox[1])
        x1, y1 = min(rbox[2], tbox[2]), min(rbox[3], tbox[3])
        if x1 <= x0 or y1 <= y0:
            return False
        return False if not hasattr(self, 'render_mask') else bool(self.render_mask[y0:y1, x0:x1].any())


def mark_renders(sheet, renders_and_boxes):
    """Remembers where renders actually drew (alpha > 0) for the overlap check."""
    mask = getattr(sheet, 'render_mask', np.zeros((H, W), bool))
    for r, box, k in renders_and_boxes:
        s = min(1.0, k / r.ppu)
        w, h = box[2] - box[0], box[3] - box[1]
        a = np.asarray(r.img.getchannel('A').resize((w, h), Image.BILINEAR)) > 20
        x0, y0 = max(0, box[0]), max(0, box[1])
        x1, y1 = min(W, box[2]), min(H, box[3])
        mask[y0:y1, x0:x1] |= a[y0 - box[1]:y1 - box[1], x0 - box[0]:x1 - box[0]]
    sheet.render_mask = mask


def fmt(v):
    return f'{v:.2f}'


def scale_note(k, ppu):
    return f'{k:.0f} px per tile ({k / ppu * 100:.0f}% of the render)'


# ----------------------------------------------------------------------------------------------------- the sheets

STAGES = [
    (1, 'The Keep', 'A small square sandstone keep in a fenced yard; battlements, chimney, the side\'s pennant.'),
    (2, 'The Hall', 'A timber-framed hall under a red gable roof, with a bell tower on its ridge, in a crenellated '
                    'stone yard with square corner towers.'),
    (3, 'The Castle', 'The hall with a cross wing and a clock tower over the crossing, red-roofed corner towers and '
                      'a twin-towered gate.'),
    (4, 'The Keep Castle', 'A tall worn-stone keep crowned by a slate-roofed turret; round crenellated corner '
                           'towers.'),
    (5, 'The Citadel', 'Grey stone, bartizans and slate spires, gold trim and royal banners.'),
]

PALETTE_GROUPS = [
    ('Sandstone', ['#d2b688', '#c5a878', '#dbc398', '#bb9e6e', '#cdb07e']),
    ('Worn stone', ['#b08f72', '#a4856a', '#bb9a7c', '#9a7b61', '#ab8b6f', '#c2a283']),
    ('Citadel grey', ['#8d8f99', '#7f818c', '#9a9ca6', '#74767f']),
    ('Roof tiles', ['#b8452e', '#a83c28', '#c25236']),
    ('Slate', ['#5a5e72', '#4e5266', '#666a7e']),
]
PALETTE_SINGLES = [
    ('Plaster', '#ecdfc2'), ('Timber beams', '#4e321e'), ('Wood', '#8a5a34'), ('Capstone', '#e2cfa6'),
    ('Banner red', '#b02a22'), ('Gold trim', '#e0b84a'), ('Mortar', '#5e4c3a'), ('Ink lines', '#2c1e16'),
]
PALETTE = dict(PALETTE_SINGLES + [(n, c[0]) for n, c in PALETTE_GROUPS])
# The materials each stage is mostly built from (from the stage descriptions).
STAGE_MATERIALS = {
    1: ['Sandstone', 'Wood', 'Banner red'],
    2: ['Sandstone', 'Plaster', 'Timber beams', 'Roof tiles'],
    3: ['Sandstone', 'Roof tiles', 'Plaster', 'Timber beams'],
    4: ['Worn stone', 'Slate', 'Banner red'],
    5: ['Citadel grey', 'Slate', 'Gold trim', 'Banner red'],
}

DETAILS = [
    ('sandstone', 'Sandstone courses'), ('wornstone', 'Worn stone'), ('greystone', 'Citadel grey stone'),
    ('battlements', 'Battlements & merlons'), ('redTiles', 'Red clay roof tiles'), ('slateSpire', 'Slate spire'),
    ('timberFrame', 'Timber framing & plaster'), ('door', 'Arched door'), ('window', 'Deep-set window'),
    ('colours', 'Colours: banner & pennant'),
]

FOOT_LEFT = 'Renders: scripts/art-ref.mjs (refsheet.html), the sprite baker\'s lighting and ink · 1 world unit = 1 tile'


def hexrgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def fit_row(renders, width, height, diamond=False, model_only=False):
    """Common extents (tiles) of renders sharing one origin row, and the k (px per tile) that fits a cell."""
    get = (lambda r: (r.mL, r.mR, r.mU, r.mD)) if model_only else (lambda r: (r.L, r.R, r.U, r.D))
    L = max(get(r)[0] for r in renders)
    R = max(get(r)[1] for r in renders)
    U = max(get(r)[2] for r in renders)
    D = max(get(r)[3] for r in renders)
    if diamond:
        L, R, U, D = max(L, DIA_X), max(R, DIA_X), max(U, DIA_Y), max(D, DIA_Y)
    k = min(width / (L + R), height / (U + D), min(r.ppu for r in renders))
    return k, L, R, U, D


def elevation_height(src, key):
    r = src.render(key)
    return r.height if r else None


def sheet_stages(src, out):
    sh = Sheet(1, 'TOWN HALL · THE CENTRAL TOWER', 'Upgrade stages 1–5 · footprint 3 × 3 tiles')
    renders = [src.render(f'stage{n}') for n, _, _ in STAGES]
    cw = (W - 2 * M) / 5
    pad = 12
    top, bottom = 350, 960
    k, L, R, U, D = fit_row([r for r in renders if r], cw - 2 * pad, bottom - top, diamond=True)
    oy = top + (bottom - top - (U + D) * k) / 2 + U * k
    origins = [M + i * cw + pad + L * k + (cw - 2 * pad - (L + R) * k) / 2 for i in range(5)]
    for i, (n, name, caption) in enumerate(STAGES):
        x0 = M + i * cw
        sh.diamond(origins[i], oy, k)
        sh.badge(x0 + pad + 29, 285, n)
        sh.tracked((x0 + pad + 74, 274), f'STAGE {n}', cond(22, 600), MUTED, 2.4)
        sh.text((x0 + pad + 74, 314), name.upper(), cond(42, 700), INK)
        if i:
            sh.vrule(x0, 244, 1690)
    sh.flush_under()
    placed = [(r, r.place(sh, k, ox, oy), k) for r, ox in zip(renders, origins) if r]
    mark_renders(sh, placed)

    # Captions, then the measured height on one baseline, then the materials.
    cap_font, lh, cap_y = body(28), 39, 1030
    n_lines = max(len(wrap(c, cap_font, cw - 2 * pad)) for _, _, c in STAGES)
    stat_y = cap_y + (n_lines - 1) * lh + 62
    sh.hrule(stat_y + 52)
    mat_head = stat_y + 112
    for i, (n, name, caption) in enumerate(STAGES):
        x0 = M + i * cw + pad
        sh.paragraph(x0, cap_y, caption, cap_font, cw - 2 * pad, lh, TEXT)
        hgt = elevation_height(src, f'stage{n}-front')
        if hgt is not None:
            sh.text((x0, stat_y), f'Tallest point {hgt:.2f} tiles above ground', cond(26, 500), MUTED)
        sh.tracked((x0, mat_head), 'MAIN MATERIALS', cond(22, 600), MUTED, 2.4)
        y = mat_head + 26
        for mat in STAGE_MATERIALS[n]:
            hx = PALETTE[mat]
            sh.under.rect((x0, y, x0 + 46, y + 46), fill=hexrgb(hx) + (255,), outline=INK + (255,), width=1.5)
            sh.text((x0 + 62, y + 21), mat, cond(25, 600), INK)
            sh.text((x0 + 62, y + 45), hx, cond(22, 400), MUTED)
            y += 64
    sh.flush_under()
    sh.footer(FOOT_LEFT, f'Game camera: azimuth 45°, elevation 38° · shown at {scale_note(k, renders[0].ppu)}',
              src.placeholder)
    sh.save(os.path.join(out, 'town-hall-ref-1-stages.jpg'))
    return k


def sheet_turnaround(src, out, no, stage, name, filename):
    sh = Sheet(no, f'STAGE {stage} · {name.upper()} · TURNAROUND',
               'All four sides in the game camera · front and side elevations to scale, heights in tiles')
    views = [
        ('', 'GAME VIEW', 'Lower left: front (+z) · lower right: east (+x)'),
        ('-ne', 'TURNED 90°', 'Lower left: west · lower right: front'),
        ('-nw', 'BACK (180°)', 'Lower left: back · lower right: west'),
        ('-sw', 'TURNED 270°', 'Lower left: east · lower right: back'),
    ]
    renders = [src.render(f'stage{stage}{suffix}') for suffix, _, _ in views]
    cw = (W - 2 * M) / 4
    pad = 18
    top = 364
    have = [r for r in renders if r]
    k, L, R, U, D = fit_row(have, cw - 2 * pad, 640, diamond=True)
    oy = top + U * k
    row_end = round(top + (U + D) * k + 30)
    xs = []
    for i, (suffix, label, sub) in enumerate(views):
        x0 = M + i * cw
        ox = x0 + pad + L * k + (cw - 2 * pad - (L + R) * k) / 2
        xs.append(ox)
        sh.diamond(ox, oy, k)
        sh.text((x0 + pad, 280), label, cond(38, 700), INK)
        sh.text((x0 + pad, 316), sub, cond(25, 400), MUTED)
        if i:
            sh.vrule(x0, 244, row_end)
    sh.flush_under()
    placed = [(r, r.place(sh, k, ox, oy), k) for r, ox in zip(renders, xs) if r]
    rule_y = row_end + 22
    sh.hrule(rule_y)

    # Elevations.
    head_y = rule_y + 62
    sh.section((M, head_y), 'ELEVATIONS · TO SCALE')
    front, side = src.render(f'stage{stage}-front'), src.render(f'stage{stage}-side')
    elev = [(r, lab) for r, lab in [(front, 'FRONT · +Z FACE'), (side, 'SIDE · +X FACE')] if r]
    notes_x = 1700
    ground = 1622
    ruler_x = M + 64
    lab_y = head_y + 54
    e_top = lab_y + 64  # room for the height labels
    x_start, x_stop, gap = ruler_x + 70, notes_x - 90, 150
    top_units = max(r.height for r, _ in elev)
    width_units = sum(r.mL + r.mR for r, _ in elev)
    ke = min((ground - e_top) / (top_units + 0.12), (x_stop - x_start - gap * (len(elev) - 1) - 60) / width_units,
             min(r.ppu for r, _ in elev))
    sh.ruler(ruler_x, ground, ke, top_units + 0.2)
    half = (x_stop - x_start) / len(elev)
    boxes = []
    for i, (r, lab) in enumerate(elev):  # each centred in its share of the width
        cx = x_start + (i + 0.5) * half
        boxes.append((r, lab, cx + (r.mL - r.mR) / 2 * ke))
    x_end = boxes[-1][2] + boxes[-1][0].mR * ke
    for v in range(1, int(top_units + 0.2) + 1):  # faint whole-tile guides from the ruler
        sh.over.dashed((ruler_x + 4, ground - v * ke), (x_end + 20, ground - v * ke), RULE + (90,), 1, 4, 8)
    sh.ground_line(ruler_x, x_end + 40, ground)
    for r, lab, ox in boxes:
        placed.append((r, r.place(sh, ke, ox, ground), ke))
        left, right = ox - r.mL * ke, ox + r.mR * ke
        sh.text((left, lab_y), lab, cond(28, 700), INK)
        sh.height_mark(left - 10, right + 10, ground - r.height * ke, f'{r.height:.2f} tiles')
        for t in (-1.5, -0.5, 0.5, 1.5):
            sh.over.line([(ox + t * ke, ground + 3), (ox + t * ke, ground + 15)], INK + (255,), 2)
        sh.over.line([(ox - 1.5 * ke, ground + 30), (ox + 1.5 * ke, ground + 30)], MUTED + (255,), 1.5)
        for t in (-1.5, 1.5):
            sh.over.line([(ox + t * ke, ground + 23), (ox + t * ke, ground + 37)], MUTED + (255,), 1.5)
        sh.text((ox, ground + 62), 'footprint 3 tiles', cond(22, 500), MUTED, anchor='ms')
    mark_renders(sh, placed)

    # Notes on the right.
    sh.vrule(notes_x - 40, rule_y + 28, H - 84)
    nx = notes_x
    sh.text((nx, head_y), 'MEASUREMENTS', cond(38, 700), INK)
    rows = [('Tallest point above ground', ' · '.join(f'{lab.split(" ")[0].title()} {r.height:.2f} tiles'
                                                     for r, lab in elev)),
            ('Footprint', '3 × 3 tiles; the ticks on the ground line mark each tile.'),
            ('Scale on this sheet', f'Iso views {k:.0f} px per tile · elevations {ke:.0f} px per tile.'),
            ('Reading the elevations', 'Square on, so 1 tile up is 1 tile on the ruler; the ground line is the '
                                       'model\'s origin.')]
    y = lab_y
    for head, val in rows:
        sh.tracked((nx, y), head.upper(), cond(21, 600), MUTED, 2.0)
        n = sh.paragraph(nx, y + 34, val, body(25), W - M - nx, 34, TEXT)
        y += 34 + n * 34 + 32
    sh.footer(FOOT_LEFT, 'Iso: game camera, azimuth 45°, elevation 38° · elevations: the model tipped square on '
                         'to the camera', src.placeholder)
    sh.save(os.path.join(out, filename))


OVERLAY_COLOURS = [(196, 140, 40), (184, 69, 46), (92, 128, 60), (64, 110, 150), (60, 44, 72)]


def silhouette(r, k, colour):
    """The model's outline (and a faint fill) in one colour, at k px per tile; returns (image, ox, oy)."""
    s = min(1.0, k / r.ppu)
    w, h = round(r.img.width * s) + 8, round(r.img.height * s) + 8
    a = Image.new('L', (w, h), 0)
    a.paste(r.img.getchannel('A').resize((w - 8, h - 8), Image.LANCZOS), (4, 4))
    from PIL import ImageFilter
    solid = a.point(lambda v: 255 if v > 110 else 0)
    solid = solid.filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.MinFilter(7))  # close hairline gaps
    ImageDraw.floodfill(solid, (0, 0), 128)  # the outside; anything else (windows, gaps) is inside
    solid = solid.point(lambda v: 0 if v == 128 else 255)
    edge = np.asarray(solid.filter(ImageFilter.MaxFilter(7)), np.int16) - np.asarray(solid, np.int16)
    edge = Image.fromarray(np.clip(edge, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.5))
    alpha = Image.fromarray(np.maximum(np.asarray(solid.point(lambda v: 16 if v else 0)), np.asarray(edge)))
    img = Image.new('RGBA', (w, h), colour + (0,))
    img.putalpha(alpha)
    return img, r.ox * s + 4, r.oy * s + 4


def sheet_elevations(src, out):
    sh = Sheet(4, 'FRONT ELEVATIONS · ALL STAGES · TO SCALE',
               'The front (+z) face of every stage, square on · one ground line, one scale · heights in tiles')
    renders = [src.render(f'stage{n}-front') for n, _, _ in STAGES]
    have = [r for r in renders if r]
    ruler_x = M + 64
    x_start = ruler_x + 46
    cw = (W - M - x_start) / 5
    pad = 22
    top_units = max(r.height for r in have)
    k = min(min((cw - 2 * pad) / (r.mL + r.mR) for r in have), 560 / top_units, min(r.ppu for r in have))
    ground = round(250 + 66 + top_units * k + 10)
    sh.ruler(ruler_x, ground, k, top_units + 0.2)
    for v in range(1, int(top_units + 0.2) + 1):
        sh.over.dashed((ruler_x + 4, ground - v * k), (W - M, ground - v * k), RULE + (90,), 1, 4, 8)
    sh.ground_line(ruler_x, W - M, ground)
    placed = []
    for i, ((n, name, _), r) in enumerate(zip(STAGES, renders)):
        cx = x_start + (i + 0.5) * cw
        if not r:
            continue
        ox = cx + (r.mL - r.mR) / 2 * k  # what the model draws, centred in its column
        placed.append((r, r.place(sh, k, ox, ground), k))
        left, right = ox - r.mL * k, ox + r.mR * k
        sh.height_mark(left - 10, right + 10, ground - r.height * k, f'{r.height:.2f} tiles')
        for t in (-1.5, -0.5, 0.5, 1.5):
            sh.over.line([(ox + t * k, ground + 3), (ox + t * k, ground + 15)], INK + (255,), 2)
        bx = cx - 112
        sh.badge(bx, ground + 74, n, 25)
        sh.tracked((bx + 40, ground + 64), f'STAGE {n}', cond(21, 600), MUTED, 2.2)
        sh.text((bx + 40, ground + 98), name.upper(), cond(34, 700), INK)
    sh.flush_under()

    # Silhouettes of every stage on one origin (same scale), and the numbers.
    rule_y = ground + 140
    sh.hrule(rule_y)
    head_y = rule_y + 62
    sh.section((M, head_y), 'SILHOUETTES · ALL STAGES ON ONE ORIGIN')
    g2 = H - 128
    ko = min(k, (g2 - head_y - 70) / top_units)
    ox2 = M + 150 + max(r.mL for r in have) * ko
    sh.ruler(M + 64, g2, ko, top_units + 0.2)
    sh.ground_line(M + 64, ox2 + max(r.mR for r in have) * ko + 60, g2)
    for r, col in reversed(list(zip(renders, OVERLAY_COLOURS))):
        if r:
            img, sx, sy = silhouette(r, ko, col)
            sh.img.paste(img, (round(ox2 - sx), round(g2 - sy)), img)
    tx = 1000
    cols = [(tx, 'STAGE', 'l'), (tx + 470, 'HEIGHT', 'r'), (tx + 690, 'CHANGE', 'r'), (tx + 950, 'FRONT WIDTH', 'r'),
            (tx + 1240, 'PAST THE FOOTPRINT', 'r')]
    th = round(head_y + 20 + (g2 - head_y - 20 - (66 + 5 * 58 + 30)) / 2)
    for x, label, al in cols:
        sh.tracked((x, th), label, cond(21, 600), MUTED, 2.0, 'left' if al == 'l' else 'right')
    sh.over.line([(tx, th + 14), (W - M, th + 14)], RULE + (170,), 1.2)
    prev = None
    y = th + 66
    for (n, name, _), r, col in zip(STAGES, renders, OVERLAY_COLOURS):
        if not r:
            continue
        width = r.mL + r.mR
        sh.over.line([(tx, y - 11), (tx + 40, y - 11)], col + (255,), 5)
        sh.text((tx + 58, y), f'{n} · {name.upper()}', cond(29, 700), INK)
        sh.text((tx + 470, y), f'{r.height:.2f} tiles', cond(28, 500), TEXT, anchor='rs')
        sh.text((tx + 690, y), '—' if prev is None else f'{r.height - prev:+.2f}'.replace('-', '−'), cond(28, 500), TEXT, anchor='rs')
        sh.text((tx + 950, y), f'{width:.2f} tiles', cond(28, 500), TEXT, anchor='rs')
        sh.text((tx + 1240, y), f'{max(0.0, (width - 3) / 2):.2f} each side', cond(28, 500), TEXT, anchor='rs')
        prev = r.height
        y += 58
    sh.text((tx, y + 6), 'Heights to the tallest point (flag tips included); widths of the front elevation.',
            body(23), MUTED)
    mark_renders(sh, placed)
    sh.footer(FOOT_LEFT, f'Elevations: the model tipped square on to the camera · {scale_note(k, have[0].ppu)}',
              src.placeholder)
    sh.save(os.path.join(out, 'town-hall-ref-4-elevations.jpg'))


def light_diagram(sh, cx, cy, k):
    """A small block in the game view: which faces the camera sees, and where the sun is."""
    ce = math.cos(ELEV)

    def pt(x, y, z):
        return cx + (x - z) / R2 * k, cy + (x + z) / R2 * SIN_E * k - y * ce * k

    h = 0.5
    top = [pt(-h, 1, -h), pt(h, 1, -h), pt(h, 1, h), pt(-h, 1, h)]
    front = [pt(-h, 0, h), pt(h, 0, h), pt(h, 1, h), pt(-h, 1, h)]
    east = [pt(h, 0, h), pt(h, 0, -h), pt(h, 1, -h), pt(h, 1, h)]
    ink = INK + (255,)
    # Its shadow, away from the sun (down and to the right on screen).
    sx, sy = 0.566, 0.131
    shadow = [pt(h, 0, h), pt(h, 0, -h), (pt(h, 0, -h)[0] + sx * k, pt(h, 0, -h)[1] + sy * k),
              (pt(h, 0, h)[0] + sx * k, pt(h, 0, h)[1] + sy * k), (pt(-h, 0, h)[0] + sx * k, pt(-h, 0, h)[1] + sy * k)]
    sh.under.polygon(shadow, fill=SHADOW_RGB + (110,))
    sh.under.polygon(top, fill=hexrgb('#e2cfa6') + (255,), outline=ink, width=2)
    sh.under.polygon(front, fill=hexrgb('#d2b688') + (255,), outline=ink, width=2)
    sh.under.polygon(east, fill=hexrgb('#a8895c') + (255,), outline=ink, width=2)
    # The sun, up and to the left.
    sun = (cx - 1.25 * k, cy - 1.95 * k)
    r = 0.17 * k
    for i in range(8):
        a = i * math.pi / 4
        sh.under.line([(sun[0] + math.cos(a) * r * 1.4, sun[1] + math.sin(a) * r * 1.4),
                       (sun[0] + math.cos(a) * r * 2.0, sun[1] + math.sin(a) * r * 2.0)], hexrgb('#c79a2e') + (255,), 2.5)
    sh.under.ellipse((sun[0] - r, sun[1] - r, sun[0] + r, sun[1] + r), fill=hexrgb('#e0b84a') + (255,), outline=ink,
                     width=1.5)
    sh.under.dashed((sun[0] + r * 2.3 * 0.52, sun[1] + r * 2.3 * 0.85), (cx - 0.3 * k, cy - 1.05 * k),
                    hexrgb('#c79a2e') + (255,), 2, 8, 6)
    sh.flush_under()
    f = cond(22, 600)
    fc, ec = pt(0, 0.45, h), pt(h, 0.6, 0)
    fl, el = (cx - 1.15 * k, cy + 0.32 * k), (cx + 1.15 * k, cy - 0.66 * k)
    sh.over.line([fc, (fl[0] + 6, fl[1] - 8)], INK + (200,), 1.5)
    sh.over.line([ec, (el[0] - 6, el[1] - 8)], INK + (200,), 1.5)
    sh.over.ellipse((fc[0] - 3, fc[1] - 3, fc[0] + 3, fc[1] + 3), fill=INK + (255,))
    sh.over.ellipse((ec[0] - 3, ec[1] - 3, ec[0] + 3, ec[1] + 3), fill=INK + (255,))
    sh.text(fl, 'FRONT (+z) · LIT', f, INK, anchor='rs')
    sh.text(el, 'EAST (+x) · SHADE', f, INK, anchor='ls')
    sh.text((sun[0] + 0.42 * k, sun[1] + 7), 'WARM SUN', f, INK, anchor='ls')
    sh.text((cx + 0.75 * k, cy - 1.55 * k), 'COOL SKY FILL', f, (74, 96, 122), anchor='ls')


def sheet_materials(src, out):
    sh = Sheet(5, 'MATERIALS & DETAILS', 'Close-ups through the game\'s lighting and ink · palette with hex codes')
    cols = 5
    cw = (W - 2 * M) / cols
    row_top, rh = 232, 486
    pad = 16
    renders = [src.render(f'detail-{key}') for key, _ in DETAILS]
    placed = []
    img_top_off, img_bot_off = 100, 12
    cell_h = rh - img_top_off - img_bot_off
    ks = []
    for i, ((key, label), r) in enumerate(zip(DETAILS, renders)):
        c, rw = i % cols, i // cols
        x0, y0 = M + c * cw, row_top + rw * rh
        sh.text((x0 + pad, y0 + 50), label.upper(), cond(32, 700), INK)
        if c:
            sh.vrule(x0, y0 + 18, y0 + rh - 8)
        if r:
            # Each close-up as large as its panel allows (they are at different scales: see the captions).
            k = min((cw - 2 * pad) / (r.L + r.R), cell_h / (r.U + r.D), r.ppu)
            ks.append(k)
            cx = x0 + cw / 2 + (r.L - r.R) / 2 * k
            cy = y0 + img_top_off + cell_h / 2 + (r.U - r.D) / 2 * k
            placed.append((r, r.place(sh, k, cx, cy), k))
            sh.text((x0 + pad, y0 + 80), f'detail-{key} · {k:.0f} px per tile', cond(21, 400), MUTED)
    sh.hrule(row_top + rh)
    sh.flush_under()
    mark_renders(sh, placed)

    # Palette.
    py = row_top + 2 * rh + 62
    sh.hrule(row_top + 2 * rh)
    sh.section((M, py), 'PALETTE')
    sw, shh, gapx, pitch = 104, 40, 12, 76
    y = py + 28
    for name, codes in PALETTE_GROUPS:
        sh.text((M, y + 29), name.upper(), cond(25, 600), INK)
        x = M + 196
        for hx in codes:
            sh.under.rect((x, y, x + sw, y + shh), fill=hexrgb(hx) + (255,), outline=INK + (255,), width=1.5)
            sh.text((x, y + shh + 24), hx, cond(22, 400), MUTED)
            x += sw + gapx
        y += pitch
    sx0 = M + 196 + 6 * (sw + gapx) + 70
    scol = 300
    for i, (name, hx) in enumerate(PALETTE_SINGLES):
        x, yy = sx0 + (i // 4) * scol, py + 28 + (i % 4) * pitch
        sh.under.rect((x, yy, x + 62, yy + 52), fill=hexrgb(hx) + (255,), outline=INK + (255,), width=1.5)
        sh.text((x + 78, yy + 20), name.upper(), cond(25, 600), INK)
        sh.text((x + 78, yy + 48), hx, cond(22, 400), MUTED)
    sh.flush_under()

    # Notes, with a small diagram of the light and the faces the camera sees.
    nx = sx0 + 2 * scol + 40
    sh.vrule(nx - 36, row_top + 2 * rh + 20, H - 84)
    sh.section((nx, py), 'LIGHT & INK')
    notes = ('Lit from the upper left (warm sun, cool sky fill); ink outlines and inner lines, banded warm '
             'shading. The camera sees the front (+z, lower left) and east (+x, lower right) faces: detail goes '
             'there.')
    n = sh.paragraph(nx, py + 50, notes, body(27), W - M - nx, 38, TEXT)
    dy = py + 50 + (n - 1) * 38
    light_diagram(sh, nx + (W - M - nx) / 2 - 10, dy + 40 + 2.34 * 80, 80)
    sh.footer(FOOT_LEFT, f'Close-ups scaled to fit their panels ({min(ks):.0f}–{max(ks):.0f} px per tile)',
              src.placeholder)
    sh.save(os.path.join(out, 'town-hall-ref-5-materials.jpg'))


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    src = Source(sys.argv[1])
    out = sys.argv[2]
    os.makedirs(out, exist_ok=True)
    if not ROBOTO_VAR:
        warn('Roboto (variable) not found: headings fall back to Fira Sans')
    sheet_stages(src, out)
    sheet_turnaround(src, out, 2, 1, 'The Keep', 'town-hall-ref-2-keep.jpg')
    sheet_turnaround(src, out, 3, 5, 'The Citadel', 'town-hall-ref-3-citadel.jpg')
    sheet_elevations(src, out)
    sheet_materials(src, out)
    for key in sorted(src.manifest):
        if key.endswith('-front') or key.endswith('-side'):
            r = src.render(key)
            if r and abs(r.formula_height - r.height) > 0.15:
                print(f'note: {key}: measured height {r.height:.2f} tiles; h - anchorY - 0.06 gives '
                      f'{r.formula_height:.2f} (the frame is taller than the model)')
    print(f'{len(warnings)} warning(s)')


if __name__ == '__main__':
    main()
