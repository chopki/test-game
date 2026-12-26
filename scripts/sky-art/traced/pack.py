"""Trims a hero's finished pictures and packs them on a sheet for each group: pack.py work-folder pages-folder hero shots-as-json"""
import json
import os
import sys

from PIL import Image

work, out, who, shots = sys.argv[1], sys.argv[2], sys.argv[3], json.loads(sys.argv[4])
os.makedirs(out, exist_ok=True)
GAP, WIDE = 3, 1900
sheets = {}
for group in ('core', 'gear', 'book'):
    ids = {}
    for s in (s for s in shots if s['group'] == group):
        ids.setdefault(s['id'], {**s, 'im': {}})['im'][s['t']] = Image.open(f"{work}/{s['id']}-{s['t']}.png")
    for s in ids.values():
        boxes = [im.getchannel('A').point(lambda v: 255 if v > 3 else 0).getbbox() for im in s['im'].values()]
        s['box'] = [min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes)]
    x = y = shelf = wide = 0
    at = {}
    for i, s in sorted(ids.items(), key=lambda q: q[1]['box'][1] - q[1]['box'][3]):
        l, t, r, b = s['box']
        if x + r - l > WIDE:
            x, y, shelf = 0, y + shelf + GAP, 0
        at[i] = [x, y, r - l, b - t, round(s['ox'] - l, 1), round(s['oy'] - t, 1), s['ppu']]
        x, shelf, wide = x + r - l + GAP, max(shelf, b - t), max(wide, x + r - l)
    for t in {t for s in ids.values() for t in s['im']}:
        page = Image.new('RGBA', (wide, y + shelf))
        for i, s in ids.items():
            page.paste(s['im'][t].crop(s['box']), at[i][:2])
        page.save(f'{out}{who}-{group}-{t}.webp', quality=90, method=5)
    sheets[group] = at
json.dump({'sheets': sheets}, open(f'{out}{who}.json', 'w'), indent=1)
print({g: len(a) for g, a in sheets.items()})
