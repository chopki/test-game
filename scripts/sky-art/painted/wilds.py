"""The Wilds, where heroes hunt: one big isle, quilted from the painted grass and rock of Goblin Isle. Writes src/assets/ui/sky/wilds.webp.

    python3 scripts/sky-art/painted/wilds.py

The ground is round in the game's units (SKY.hunt.r), so it's an oval here: PPU dots a unit across, and TILT of that up the picture.
What stands on it (trees, rocks, flowers, the camp) is drawn by the game, from SKY.hunt.scenery. Keep R, PPU and the middle in step with WILDS in src/sky/SkyView.js.
"""
import math, random
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[3]
R, PPU, TILT = 20.5, 50, math.sin(0.5)
W, H = int(2 * R * PPU + 120), int(2 * R * PPU * TILT + 520)
CX, CY = W / 2, R * PPU * TILT + 60
rng = random.Random(11)
src = Image.open(ROOT / 'public/sky/isle-goblin-day.webp').convert('RGBA')
half = src.resize((src.width // 2, src.height // 2), Image.LANCZOS)  # (it was painted at 100 dots a unit)


def edge(a):
    """How far out the shore is at angle `a`: not quite round."""
    return 1 + 0.022 * math.sin(3 * a + 1) + 0.016 * math.sin(7 * a + 2.2) + 0.008 * math.sin(13 * a)


def oval(k=1.0, dy=0):
    return [(CX + math.cos(a) * R * PPU * k * edge(a), CY + dy + math.sin(a) * R * PPU * TILT * k * edge(a)) for a in (i / 360 * math.tau for i in range(360))]


# Grass: many soft-edged patches, taken from the clear parts of the painting.
PATCH = [(162, 268, 84, 72), (372, 268, 92, 80), (186, 296, 62, 100), (380, 318, 78, 78)]
grass = Image.new('RGB', (W, H), (128, 140, 78))
for _ in range(5200):
    x, y, w, h = rng.choice(PATCH)
    w2, h2 = min(w, rng.randint(58, 92)), min(h, rng.randint(50, 76))
    x += rng.randint(0, w - w2); y += rng.randint(0, h - h2)
    bit = half.crop((x, y, x + w2, y + h2)).convert('RGB')
    if rng.random() < 0.5: bit = bit.transpose(Image.FLIP_LEFT_RIGHT)
    m = Image.new('L', (w2, h2), 0)
    ImageDraw.Draw(m).ellipse((9, 9, w2 - 9, h2 - 9), fill=255)
    grass.paste(bit, (rng.randint(-40, W), rng.randint(-40, int(CY + R * PPU * TILT + 40))), m.filter(ImageFilter.GaussianBlur(8)))
g = np.asarray(grass).astype(float)
# Broad light and shade, so that it isn't all one green: sunlit rises and mossy dips, and darker towards the shore.
yy, xx = np.mgrid[0:H, 0:W]
noise = np.zeros((H, W))
for s, k in ((7, .5), (13, .32), (25, .18)):
    small = Image.fromarray((np.random.default_rng(s).random((s, s * 2)) * 255).astype('uint8')).resize((W, H), Image.BICUBIC)
    noise += np.asarray(small).astype(float) / 255 * k
d = np.hypot((xx - CX) / (R * PPU), (yy - CY) / (R * PPU * TILT))
light = 0.90 + 0.26 * noise - 0.16 * np.clip((d - 0.82) / 0.18, 0, 1)
g *= light[..., None]
g[..., 0] += (noise - .5) * 26
g[..., 2] -= (noise - .5) * 14

# Trodden earth: a clearing round the camp, and tracks out of it.
track = Image.new('L', (W, H), 0)
dr = ImageDraw.Draw(track)
at = lambda x, z: (CX + x * PPU, CY + z * PPU * TILT)
def blob(x, z, r, v=255):
    px, py = at(x, z); dr.ellipse((px - r * PPU, py - r * PPU * TILT, px + r * PPU, py + r * PPU * TILT), fill=v)
blob(0, 0, 2.7)
for i in range(6):
    a = i / 6 * math.tau + 0.35
    for t in range(0, 130):
        r = 2 + t * 0.1
        q = a + 0.28 * math.sin(r * 0.42 + i * 2)
        blob(math.cos(q) * r, math.sin(q) * r, 0.5 * (1 - t / 190))
for _ in range(26):
    a, r = rng.random() * math.tau, rng.uniform(5, 17.5)
    blob(math.cos(a) * r, math.sin(a) * r, rng.uniform(.5, 1.3), rng.randint(110, 200))
rough = np.asarray(Image.fromarray((np.random.default_rng(4).random((H // 5, W // 5)) * 255).astype('uint8')).resize((W, H), Image.BICUBIC)).astype(float) / 255
t = np.asarray(track.filter(ImageFilter.GaussianBlur(11))).astype(float) / 255
t = np.clip((t + (rough - .5) * .5 - .32) / .36, 0, 1) * .66
grey = g.mean(axis=2, keepdims=True) / 125
g = g * (1 - t[..., None]) + np.array([171, 137, 94]) * grey * t[..., None]
ground = Image.fromarray(np.clip(g, 0, 255).astype('uint8')).convert('RGBA')
m = Image.new('L', (W * 2, H * 2), 0)
ImageDraw.Draw(m).polygon([(x * 2, y * 2) for x, y in oval()], fill=255)
ground.putalpha(m.resize((W, H), Image.LANCZOS))

# Rock: the painting's own underside, column by column round the near shore, shallower towards the sides and never quite even.
rock = np.asarray(half).astype('uint8')
col0, col1 = 150, 470
tops = {}
for x in range(col0, col1):
    a = rock[:, x, 3]
    tops[x] = 446 + int(4 * math.sin(x * .05))
out = np.zeros((H, W, 4), 'uint8')
span = col1 - col0
for px in range(W):
    u = (px - CX) / (R * PPU)
    if abs(u) >= 0.985: continue
    # the near shore, at this column
    lo = CY + R * PPU * TILT * math.sqrt(max(0, 1 - min(1, abs(u)) ** 2)) * edge(math.atan2(math.sqrt(max(0, 1 - u * u)), u))
    k = (px * 0.94 + 57) % (2 * span)
    sx = int(col0 + (k if k < span else 2 * span - 1 - k))
    sx = max(col0, min(col1 - 1, sx))
    sy = tops[sx]
    strip = rock[sy:sy + 170, sx]
    deep = (0.3 + 0.7 * (1 - u * u) ** 0.4) * min(1, (0.985 - abs(u)) / 0.05 + 0.12) * (1.55 + 0.32 * math.sin(px * .011) + .2 * math.sin(px * .027 + 1) + .1 * math.sin(px * .071))
    n = max(2, int(170 * deep))
    ys = (np.arange(n) / deep).astype(int).clip(0, len(strip) - 1)
    y0 = int(lo) - 14
    seg = strip[ys].copy()
    seg = seg[: max(0, H - y0)]
    shade = np.linspace(1.03, .62, len(seg))[:, None]
    seg[:, :3] = np.clip(seg[:, :3] * shade, 0, 255)
    out[y0:y0 + len(seg), px] = seg
under = Image.fromarray(out)

# Turf hanging over the edge.
turf = Image.new('RGBA', (W, H), (0, 0, 0, 0))
td = ImageDraw.Draw(turf)
for i in range(1500):
    a = rng.uniform(.03, math.pi - .03)
    x, y = CX + math.cos(a) * R * PPU * edge(a), CY + math.sin(a) * R * PPU * TILT * edge(a)
    w, h = rng.uniform(5, 15), rng.uniform(6, 17) * (0.45 + 0.55 * max(0, math.sin(a)))
    c = rng.choice([(98, 112, 48), (118, 130, 58), (84, 98, 42), (136, 144, 70)])
    td.ellipse((x - w, y - 6, x + w, y + h), fill=(*c, 235))
turf = turf.filter(ImageFilter.GaussianBlur(1.1))

pic = Image.new('RGBA', (W, H), (0, 0, 0, 0))
pic.alpha_composite(under); pic.alpha_composite(turf); pic.alpha_composite(ground)
pic.save(ROOT / 'src/assets/ui/sky/wilds.webp', quality=82, method=6)
print(W, H, 'middle', CX, CY)
