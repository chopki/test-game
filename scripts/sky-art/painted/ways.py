"""The quiet isles (SKY.wayside) out of paintings: python3 scripts/sky-art/painted/ways.py [new pictures…], then
`node scripts/sky-art/traced/heroes.mjs`.

Each is way-<id>.webp in docs/reference/sky-renders/, used just as it was painted: only its size, where the party steps ashore and the places
with something to gather are marked here, in the picture's own dots. Those are written to src/sim/sky/ways.js in the
game's units, measured from the landing's middle, for the rules to use."""
import json
import os
import sys

import cv2
import numpy as np
from folk import alone, windows
from renders import PAGES, REF, crop, shrink

ST = np.sin(0.5)
ASHORE = (-0.9, 2.45)  # (LANDING in src/sim/sky/ship.js)
# width in the game, where they come ashore, the places to gather at, where whoever lives there stands
WAYS = {
    'shrine': (9.6, (655, 722), ((560, 660), (270, 722), (745, 665)), (440, 748)),
    'dock': (11.0, (225, 590), ((330, 560), (640, 655), (800, 562)), (500, 655)),
    'outpost': (10.6, (225, 640), ((300, 625), (540, 690), (700, 625)), (610, 650)),
    'quarry': (10.6, (500, 640), ((290, 622), (700, 635), (860, 590)), (420, 640)),
    'beacon': (9.4, (775, 735), ((700, 725), (560, 785), (385, 800)), (640, 760)),
    'spire': (8.6, (610, 690), ((560, 640), (745, 665), (700, 600)), (640, 640)),
    'meadow': (10.8, (330, 570), ((330, 445), (510, 575), (640, 440)), (430, 520)),
    'lavender': (10.8, (415, 600), ((400, 520), (555, 480), (710, 625)), (480, 500)),
    'mushroom': (10.6, (570, 655), ((495, 585), (300, 640), (690, 640)), (560, 560)),
    'orchard': (11.0, (395, 640), ((205, 570), (430, 470), (745, 620)), (480, 590)),
    'starfall': (10.2, (455, 632), ((300, 610), (560, 590), (770, 580)), (480, 600)),
}
WHITE = {'beacon', 'meadow'}  # partly cloud


def main():
    for f in sys.argv[1:]:
        cv2.imwrite(REF + os.path.splitext(os.path.basename(f))[0] + '.webp', cv2.imread(f), [cv2.IMWRITE_WEBP_QUALITY, 95])
    out, rules = {}, {}
    for i, (wide, shore, spots, host) in WAYS.items():
        im = cv2.imread(f'{REF}way-{i}.webp')
        whole = alone(im, (0, 0, 1024, 1024), pale=i in WHITE, low=(0, 0))
        if i not in WHITE:
            whole[..., 3] = windows(im, whole[..., 3])
        px, x0, y0 = crop(whole)
        ppu = px.shape[1] / wide
        # the landing's middle, so that they come ashore where the ship sets them down
        ox, oy = shore[0] - ASHORE[0] * ppu, shore[1] - ASHORE[1] * ppu * ST
        at = lambda q: [round(float(v), 2) for v in ((q[0] - ox) / ppu, (q[1] - oy) / (ppu * ST))]
        rules[i] = {'spots': [at(q) for q in spots], 'host': at(host)}
        h, w = px.shape[:2]
        page = np.zeros((h + 4, w + 4, 4), np.float32)
        page[2:h + 2, 2:w + 2] = px
        cv2.imwrite(f'{PAGES}way-{i}-day.webp', np.clip(page + 0.5, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 86])
        out[f'way-{i}'] = {'group': f'way-{i}', 'dayOnly': True, 'sprites': {f'way-{i}': [2, 2, w, h, round(float(ox - x0), 1), round(float(oy - y0), 1), round(float(ppu), 2)]}}
        small = crop(whole)[0]
        small = shrink(small, 230 / max(small.shape[:2]))
        cv2.imwrite(os.path.join(os.path.dirname(os.path.abspath(__file__)), f'../../../src/assets/ui/sky/chart-way-{i}.webp'), np.clip(small, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90])
        print(i, (w, h), os.path.getsize(f'{PAGES}way-{i}-day.webp') // 1024, 'KB', rules[i], flush=True)
    json.dump(out, open(PAGES + 'ways.json', 'w'), indent=1)
    here = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../src/sim/sky/ways.js')
    open(here, 'w').write('/** Where things are on each quiet isle, in its painting. Written by scripts/sky-art/painted/ways.py: change it there. */\nexport const WAYS = {\n' + ''.join(f"  {i}: {{ spots: {json.dumps(r['spots'])}, host: {json.dumps(r['host'])} }},\n" for i, r in rules.items()) + '};\n')


if __name__ == '__main__':
    main()
