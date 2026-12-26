"""Packs the painted heroes for Sky Isles: python3 scripts/sky-art/painted/heroes.py
Whole figures go on a sheet for the big pictures (the book, the tavern, the games), in ./pages/; faces go to src/assets/ui/sky/."""
import json
import os

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..', '..')
# a square round each face: left, top, size (of 1024)
FACE = {'gwen': (386, 96, 272), 'osric': (374, 118, 300), 'merrick': (366, 196, 292), 'pip': (384, 96, 262), 'amity': (372, 96, 274), 'bjorn': (398, 84, 238),
        'rowan': (402, 176, 232), 'caspian': (404, 132, 238), 'vexa': (366, 90, 286), 'nib': (392, 176, 262)}
TALL = 640            # dots from the top of the tallest to its foot
UNITS = 1.3           # how tall that is in the game's own measure

os.makedirs(os.path.join(HERE, 'pages'), exist_ok=True)
places, ims, x, y, shelf = {}, [], 0, 0, 0
for h, (l, t, s) in FACE.items():
    im = Image.open(os.path.join(ROOT, f'docs/reference/sky-heroes/{h}.webp')).convert('RGBA')
    im.crop((l, t, l + s, t + s)).resize((176, 176), Image.LANCZOS).save(os.path.join(ROOT, f'src/assets/ui/sky/face-{h}.webp'), quality=88, method=6)
    im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 10 else 0).getbbox())
    k = TALL / 860
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    if x + im.width > 2048:
        x, y, shelf = 0, y + shelf + 4, 0
    ims.append((im, x, y))
    places[h] = [x, y, im.width, im.height, round(im.width * 0.48, 1), round(im.height * 0.955, 1), round(TALL / UNITS)]
    x, shelf = x + im.width + 4, max(shelf, im.height)
page = Image.new('RGBA', (2048, y + shelf))
for im, a, b in ims:
    page.paste(im, (a, b))
page.save(os.path.join(HERE, 'pages', 'heroes-day.webp'), quality=88, method=6)
json.dump(places, open(os.path.join(HERE, 'pages', 'heroes.json'), 'w'), indent=1)
print(page.size, os.path.getsize(os.path.join(HERE, 'pages', 'heroes-day.webp')) // 1024, 'KB')
