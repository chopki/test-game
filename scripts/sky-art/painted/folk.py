"""Everyone who walks about in Sky Isles, and the things they find, out of paintings: python3 scripts/sky-art/painted/folk.py [new pictures…]
then `node scripts/sky-art/traced/heroes.mjs` (or `npm run sky-art`, which also drops the models they replace).

The ten heroes are the painted ones in docs/reference/sky-heroes/, one picture each; the other poses are made here, by bending it: a lifted
foot, a lean back and a lunge. Two have a painted back (hero-<id>.webp in docs/reference/sky-renders/, front and back side by side); the
others are seen from the front whichever way they go. Visitors are folk-<id>.webp, front and back. set-*.webp have several things on one
picture: SETS says where each is. rooms-<shop>.webp are the insides of a shop at three sizes, parts-<shop>.webp its furniture."""
import json
import os
import sys

import cv2
import numpy as np
from renders import PAGES, REF, crop, dusk, matte, pack, repaint, scraps, shrink, sunlit

HEROES = os.path.join(os.path.dirname(REF.rstrip('/')), 'sky-heroes/')
# How tall each hero is; where their legs begin (a part of their height; robes only show their feet); and whether there's a painted back.
CAST = {'gwen': (1.42, 0.24), 'osric': (1.28, 0.2), 'merrick': (1.5, 0.1), 'pip': (1.26, 0.24), 'amity': (1.36, 0.12), 'bjorn': (1.56, 0.26),
        'rowan': (1.44, 0.12), 'caspian': (1.62, 0.3), 'vexa': (1.42, 0.22), 'nib': (1.16, 0.2)}
BACKS = ('gwen', 'vexa')
# Visitors: whose picture, how tall, and any colour to turn into another (hues 0-180: from, to, by how much).
FOLK = {'villager': ('villager', 1.16, None), 'porter': ('traveller', 1.24, None), 'pedlar': ('porter', 1.5, None), 'scholar': ('scholar', 1.24, None),
        'captain': ('captain', 1.3, None), 'trader': ('captain', 1.3, (92, 128, 74)), 'royal': ('steward', 1.34, None), 'noble': ('steward', 1.28, (150, 179, -62)),
        'herbalist': ('herbalist', 1.28, None), 'smith': ('smith', 1.38, None), 'baker': ('baker', 1.34, None), 'guard': ('guard', 1.44, None), 'engineer': ('engineer', 1.26, None),
        'viking': ('viking', 1.42, None), 'knight': ('knight', 1.52, None), 'lad': ('lad', 1.2, None), 'lamplighter': ('lamplighter', 1.4, None)}
NEW = {'herbalist', 'smith', 'baker', 'guard', 'engineer', 'viking', 'knight', 'lad', 'lamplighter'}
TURNED = {'captain'}  # painted with its back turned the other way
# Several things on one picture: a box or an outline round each, how wide it is in the game, where its middle stands (a part of its width up from
# the bottom), and the sheet it goes on (`lit` things are seen of an evening too).
SETS = {
    'pets': {
        'pet-owlet': ([(110, 130), (278, 128), (290, 200), (290, 330), (262, 372), (264, 400), (166, 402), (150, 385), (100, 380), (90, 280)], 0.5, 0.06, 'lit'),
        'pet-piglet': ([(386, 345), (396, 310), (430, 240), (408, 190), (480, 165), (640, 155), (630, 230), (615, 300), (583, 358), (607, 370), (604, 394), (578, 396), (556, 384), (548, 402), (535, 420), (512, 420), (500, 403), (488, 412), (470, 418), (452, 406), (452, 388), (424, 362)], 0.62, 0.1, 'lit'),
        'pet-drake': ([(722, 250), (760, 120), (905, 130), (905, 235), (980, 285), (965, 320), (905, 320), (948, 370), (946, 410), (915, 432), (830, 456), (820, 435), (846, 412), (832, 404), (792, 418), (755, 402), (742, 385), (762, 340), (755, 280)], 0.82, 0.12, 'lit'),
        'pet-puff': ([(68, 740), (105, 700), (100, 680), (170, 595), (280, 605), (325, 670), (270, 722), (276, 790), (254, 812), (258, 834), (240, 848), (222, 848), (215, 860), (198, 858), (182, 834), (178, 848), (160, 855), (142, 838), (90, 820), (76, 780)], 0.6, 0.08, 'lit'),
        'pet-mole': ((355, 655, 670, 915), 0.66, 0.16, 'lit'),
        'pet-snapper': ([(720, 700), (730, 590), (770, 560), (895, 570), (922, 640), (890, 700), (978, 712), (940, 750), (895, 762), (948, 800), (952, 830), (905, 868), (880, 893), (845, 888), (848, 858), (800, 858), (755, 846), (764, 780), (722, 725)], 0.72, 0.1, 'lit')},
    'props': {'chest': ((105, 185, 475, 520), 1.1, 0.2, 'day'), 'chest-open': ((550, 125, 930, 520), 1.15, 0.2, 'day'), 'cage': ((60, 590, 335, 895), 1.55, 0.19, 'day'),
              'ice': ((385, 620, 645, 885), 1.5, 0.12, 'day'), 'shrine': ((690, 570, 965, 895), 1.6, 0.2, 'day')},
    'traps': {'egg': ((50, 205, 330, 460), 0.72, 0.2, 'lit'), 'campfire': ((370, 185, 655, 465), 1.3, 0.2, 'lit'), 
              'trap-net': ((50, 590, 335, 830), 1.7, 0.2, 'day'), 'trap-butter': ((370, 608, 655, 820), 1.7, 0.2, 'day'), 'trap-itch': ((690, 590, 975, 820), 1.7, 0.12, 'day')},
    'pets2': {'pet-griffin': ([(35, 140), (330, 140), (330, 360), (315, 392), (290, 412), (282, 422), (260, 427), (235, 431), (205, 432), (180, 427), (145, 426), (125, 410), (80, 392), (60, 345), (35, 320)], 0.72, 0.1, 'lit'), 'pet-squirrel': ([(380, 140), (670, 140), (670, 330), (595, 362), (568, 380), (541, 407), (518, 407), (514, 382), (475, 376), (430, 376), (425, 355), (440, 320), (380, 270)], 0.7, 0.08, 'lit'), 'pet-turtle': ([(705, 205), (985, 205), (985, 395), (960, 402), (910, 392), (906, 430), (870, 432), (835, 392), (790, 375), (758, 380), (732, 408), (708, 392)], 0.8, 0.08, 'lit'),
              'pet-spirit': ([(70, 570), (248, 570), (300, 650), (300, 720), (260, 770), (220, 805), (150, 820), (105, 820), (105, 750), (70, 710)], 0.62, -0.1, 'lit'), 'pet-golem': ([(370, 560), (620, 560), (660, 770), (630, 830), (585, 852), (528, 855), (520, 836), (490, 836), (482, 852), (440, 852), (435, 820), (405, 822), (370, 770)], 0.66, 0.1, 'lit'), 'pet-whale': ([(688, 590), (990, 590), (990, 710), (905, 820), (870, 822), (835, 785), (790, 802), (745, 802), (725, 812), (710, 800), (720, 770), (688, 730)], 0.85, -0.2, 'lit')},
    'animals': {'bear-front': ((95, 55, 435, 490), 1.25, 0.08, 'day'), 'bear-back': ((590, 55, 925, 490), 1.25, 0.08, 'day'), 'sheep': ((110, 560, 415, 975), 0.72, 0.08, 'day')},
    'nodes': {'node-ore': ((40, 210, 350, 475), 1.15, 0.2, 'day'), 'node-crystal': ((370, 180, 652, 475), 1.05, 0.2, 'day'), 'node-herbs': ((680, 205, 985, 475), 1.1, 0.2, 'day'),
              'node-timber': ((40, 595, 345, 850), 1.15, 0.2, 'day'), 'node-gold': ((355, 570, 670, 850), 1.15, 0.2, 'day'), 'node-mushrooms': ((685, 560, 980, 850), 1.1, 0.2, 'day')},
    'nodes+': {f'mark-crystal-{n}': ((370, 180, 652, 475), w, 0.24, 'lit') for n, w in ((1, 2.1), (2, 2.6), (3, 3.1))},
    'flora': {'pine': ((60, 130, 318, 515), 1.25, 0.14, 'lit'), 'glowcaps': ((695, 185, 970, 510), 0.95, 0.18, 'lit'), 'berries': ((42, 620, 335, 888), 0.95, 0.18, 'lit')},
    'garden': {'bench': ((58, 232, 355, 500), 1.25, 0.2, 'lit'), 'well': ((390, 160, 645, 500), 1.2, 0.2, 'lit'), 'keg': ((720, 212, 932, 497), 0.7, 0.2, 'lit'),
               'daisies': ((58, 592, 355, 850), 0.8, 0.2, 'lit'), 'picnic': ((385, 580, 640, 842), 0.62, 0.2, 'lit'), 'hay': ((678, 608, 975, 845), 0.95, 0.2, 'lit')},
    'pottery': {'amphora': ((75, 128, 302, 475), 0.5, 0.2, 'lit'), 'wheel': ((688, 535, 980, 908), 0.85, 0.2, 'lit')},
    'lamps': {'lamp': ((105, 60, 278, 525), 0.62, 0.17, 'lit'), 'lantern': ((412, 90, 628, 522), 0.8, 0.1, 'lit'), 'brazier': ((728, 145, 932, 525), 0.8, 0.2, 'lit'),
              'signpost': ((70, 568, 312, 955), 0.95, 0.06, 'lit'), 'noticeboard': ((368, 582, 658, 955), 1.3, 0.09, 'lit'), 'bollard': ((675, 698, 985, 958), 0.9, 0.25, 'lit')},
    'bridges': {'post': ([(309, 226), (322, 222), (338, 227), (338, 346), (322, 350), (309, 346)], 0.19, 0.3, 'lit')},
    'food': {'apples': ((680, 205, 970, 452), 0.6, 0.2, 'lit'), 'pumpkins': ((680, 570, 980, 842), 0.8, 0.2, 'lit')},
    'crafting': {'loom': ((28, 160, 354, 488), 1.05, 0.15, 'lit'), 'woodbench': ((352, 230, 678, 488), 1.15, 0.2, 'lit'), 'hearth': ((28, 600, 352, 880), 1.05, 0.2, 'lit'),
                 'grindstone': ((355, 590, 678, 880), 1.05, 0.2, 'lit'), 'dryrack': ((680, 558, 1000, 880), 1.0, 0.15, 'lit')},
}
# The boats: picture, box, how wide, whether to turn it round (they all face right in the game), and where it's held: a dot of the picture.
BOATS = {'ship': ('ship-ours', (70, 90, 975, 955), 6.9, True, (500, 749)), 'raft': ('set-boats', (50, 45, 492, 486), 3.1, False, (232, 372)),
         'merchant': ('set-boats', (632, 22, 904, 492), 2.5, False, (764, 452)), 'guest': ('set-boats', (45, 592, 495, 952), 6.4, False, (260, 850)), 'barge': ('set-boats', (532, 604, 1000, 944), 6.6, True, (770, 850))}
SOLID = {'guest': ((448, 780, 495, 850),)}  # (its figurehead is white itself)
# Our own ship's near side, from the rail down: drawn again over the crew, so that they stand on her deck.
SIDE = [(60, 640), (228, 655), (262, 678), (300, 686), (350, 693), (422, 702), (434, 712), (446, 742), (500, 750), (560, 750), (630, 745), (648, 727), (672, 724), (688, 692), (720, 652), (862, 588), (1000, 560), (1000, 980), (60, 980)]
# Small signs for the interface: which picture, and the box it's in.
ICONS = {'pot-mend': ('potions', (68, 88, 338, 482)), 'pot-bang': ('potions', (390, 74, 630, 482)), 'pot-leaf': ('potions', (705, 72, 940, 484)), 'pot-zest': ('potions', (108, 586, 296, 958)),
         'pot-sneeze': ('potions', (382, 552, 642, 958)), 'pot-pearl': ('potions', (727, 524, 918, 958)),
         'arm-sword': ('gear', [(300, 168), (340, 168), (340, 220), (225, 400), (215, 408), (190, 372), (170, 420), (130, 475), (68, 475), (68, 350)]), 'arm-shield': ('gear', (382, 192, 646, 466)), 'arm-bow': ('gear', (694, 153, 960, 478)), 'arm-wand': ('gear', (74, 546, 344, 870)),
         'arm-boots': ('gear', (362, 612, 650, 870)), 'arm-helmet': ('gear', (720, 554, 946, 876)),
         'game-rod': ('evening', (58, 178, 307, 476)), 'game-cups': ('evening', (356, 282, 668, 430)), 'game-target': ('evening', (722, 183, 970, 477)), 'game-pot': ('evening', (68, 564, 312, 852)),
         'game-table': ('evening', (351, 584, 674, 852)), 'game-horn': ('evening', (692, 611, 984, 839)),
         'food-cheese': ('food', (56, 228, 340, 458)), 'food-bread': ('food', (368, 240, 655, 445)), 'food-apples': ('food', (678, 204, 972, 454)), 'food-pie': ('food', (46, 606, 344, 822)), 'food-honey': ('food', (406, 566, 660, 856)),
         'food-teapot': ('pottery', (331, 188, 692, 475))}
BADGES2 = {'badges': ((122, 317.5, 512, 707, 903), (399, 629), ('logs', 'iron', 'gold', 'crystal', 'herbs', 'potion', 'bread', 'cog', 'leather', 'key')),
           'badges2': ((114, 314, 516, 711, 910), (407, 619), ('hammer', 'flag', 'book', 'helm', 'compass', 'pouch', 'hourglass', 'bell', 'wheel', 'cup'))}
ERASE = {'traps': [(528, 185, 590, 274)]}  # smoke (the game has its own)
GROUPS = {'painted-plays': 'book', 'painted-tavern': 'bar', 'painted-boats': 'town'}
PALE = {'villager', 'scholar', 'steward', 'pet-puff', 'pet-owlet', 'egg', 'pet-spirit', 'sheep', 'baker', 'lamplighter', 'pot-pearl', 'daisies', 'arm-helmet', 'food-teapot', 'guard', 'knight'}
GAPS = ('garden', 'crafting', 'pottery', 'lamps')  # these have legs and rungs to see through  # partly white themselves
PARTS = {'works': (0, 0), 'counter': (1, 0), 'window': (2, 0), 'bench': (0, 1), 'store': (1, 1), 'sign': (2, 1)}
# The insides of the shops: for each size a box round it and how wide it is in the game; then, in the picture's own dots, where the labels of
# its parts go, and where somebody at work (host), whoever keeps it (keeper) and a customer stand.
ROOMS = {
    'forge': (((25, 435, 320, 695), 4.9, {'works': (118, 505), 'store': (238, 500), 'bench': (172, 590), 'counter': (262, 555), 'host': (222, 655), 'keeper': (276, 632)}),
              ((322, 405, 652, 695), 5.0, {'works': (418, 480), 'store': (590, 500), 'bench': (485, 580), 'counter': (560, 548), 'host': (530, 668), 'keeper': (598, 640)}),
              ((655, 340, 1005, 695), 5.1, {'works': (765, 500), 'store': (905, 400), 'bench': (815, 575), 'counter': (920, 565), 'host': (868, 660), 'keeper': (936, 640)})),
    'kitchen': (((20, 460, 283, 705), 4.7, {'works': (92, 535), 'store': (222, 520), 'bench': (212, 578), 'counter': (110, 625), 'host': (150, 672), 'keeper': (222, 655)}),
                ((295, 370, 620, 715), 5.0, {'works': (375, 495), 'store': (490, 445), 'bench': (500, 590), 'counter': (385, 635), 'host': (548, 668), 'keeper': (492, 695)}),
                ((625, 320, 1005, 725), 5.4, {'works': (730, 505), 'store': (880, 450), 'bench': (855, 588), 'counter': (765, 650), 'host': (925, 668), 'keeper': (868, 700)})),
    'curio': (((32, 480, 310, 730), 4.7, {'works': (88, 585), 'store': (225, 550), 'bench': (258, 625), 'counter': (150, 640), 'host': (215, 690), 'keeper': (158, 705)}),
              ((325, 370, 645, 735), 4.9, {'works': (395, 470), 'store': (462, 552), 'bench': (548, 595), 'counter': (415, 650), 'host': (552, 672), 'keeper': (455, 712)}),
              ((660, 300, 1000, 735), 5.0, {'works': (888, 440), 'store': (735, 545), 'bench': (890, 590), 'counter': (775, 650), 'host': (880, 698), 'keeper': (795, 705)})),
    'apothecary': (((32, 485, 340, 745), 4.8, {'works': (145, 595), 'store': (110, 550), 'bench': (205, 650), 'counter': (275, 610), 'host': (150, 705), 'keeper': (250, 700)}),
                   ((355, 390, 668, 745), 4.9, {'works': (608, 585), 'store': (418, 565), 'bench': (590, 470), 'counter': (505, 650), 'host': (595, 705), 'keeper': (445, 705)}),
                   ((685, 295, 1003, 745), 5.0, {'works': (760, 600), 'store': (905, 545), 'bench': (775, 455), 'counter': (865, 650), 'host': (775, 702), 'keeper': (918, 705)})),
}
# The badges: which hero's trick or which spell each is, by column and row.
BADGES = {'trick-osric': (0, 0), 'trick-amity': (1, 0), 'trick-bjorn': (2, 0), 'spell-storm': (3, 0), 'trick-rowan': (4, 0), 'trick-pip': (0, 1), 'trick-merrick': (1, 1),
          'trick-vexa': (3, 1), 'trick-caspian': (4, 1), 'spell-heal': (1, 0)}
UI = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../src/assets/ui/sky/')


def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def poses(px, hip):
    """From one picture (straight alpha) to six. Each is bent about the feet; all come out the same size."""
    H, W = px.shape[:2]
    side, over = int(H * 0.26), int(H * 0.08)
    a = px[..., 3:] / 255
    pre = np.dstack([px[..., :3] * a, a]).astype(np.float32)
    X, Y = np.meshgrid(np.arange(-side, W + side, dtype=np.float32), np.arange(-over, H, dtype=np.float32))
    h = (H - 1 - Y) / H
    # between the feet: the emptiest column in the middle of them
    row = pre[int(H * 0.93):int(H * 0.985), :, 3].sum(0)
    on = np.where(row > row.max() * 0.1)[0]
    lo, hi = on.min(), on.max()
    mid = slice(int(lo + (hi - lo) * 0.3), int(lo + (hi - lo) * 0.7))
    split = mid.start + int(np.argmin(cv2.GaussianBlur(row[None], (0, 0), 3)[0][mid]))
    out = {}
    for name in ('idle', 'walk1', 'walk2', 'hit1', 'hit2', 'cheer'):
        sx, sh = X.copy(), h.copy()
        if name.startswith('walk'):
            left = 1 - smooth(split - H * 0.012, split + H * 0.012, X)
            up, down = (left, 1 - left) if name == 'walk1' else (1 - left, left)
            leg = np.clip(1 - h / hip, 0, 1)
            lift = 0.05
            sh = np.where(h < hip, h * (1 - up) + up * (h - lift) / (1 - lift / hip), h)
            sx = X - H * leg * (0.045 * up - 0.035 * down) - H * 0.02 * h * (1 if name == 'walk1' else -1)
        elif name == 'hit1':
            sx, sh = X + H * 0.15 * np.clip(h, 0, None) ** 1.3, h / 0.975
        elif name == 'hit2':
            sx, sh = X - H * 0.21 * np.clip(h, 0, None) ** 1.25, h / 0.955
        elif name == 'cheer':
            sx, sh = X - H * 0.035 * np.sin(np.clip(h, 0, 1) * np.pi), h / 1.05
        sy = H - 1 - sh * H
        q = cv2.remap(pre, sx.astype(np.float32), sy.astype(np.float32), cv2.INTER_CUBIC, borderValue=0)
        al = np.clip(q[..., 3:], 0, 1)
        out[name] = np.dstack([np.clip(q[..., :3] / np.maximum(al, 1e-3), 0, 255), al * 255])
    return out, side, over


def feet(px):
    ys, xs = np.where(px[..., 3] > 128)
    f = xs[ys > ys.max() - 0.12 * np.ptp(ys)]
    return (f.min() + f.max()) / 2, ys.max()


def halves(name, turn=None, im=None):
    """Front and back of somebody, cut out."""
    im = cv2.imread(f'{REF}{name}.webp') if im is None else im
    if turn:
        im = repaint(im, *turn, ((0, 0, 1024, 1024),))
    pale = name.split('-')[1] in PALE
    rgb, a, _ = matte(im, holes=not pale, pale=pale, low=(0.16, 196))
    if name.split('-')[1] in NEW:
        a = scraps(im, a, 172, 16, 0.12, 40)
    mid = 452 + int(np.argmin(a.sum(0)[452:572]))
    rgb = sunlit(rgb)
    return [crop(np.dstack([rgb[:, s], a[:, s] * 255]).astype(np.float32))[0] for s in (slice(0, mid), slice(mid, None))]


def add(sheets, sheet, px, ids, ax, ay, ppu):
    c, x0, y0 = crop(px)
    sheets.setdefault(sheet, []).append({'px': c, 'ids': ids if isinstance(ids, list) else [ids], 'ax': ax - x0, 'ay': ay - y0, 'ppu': ppu})


def outline(where, wide=1024):
    m = np.zeros((1024, 1024), np.uint8)
    if isinstance(where, tuple):
        m[where[1]:where[3], where[0]:where[2]] = 255
    else:
        cv2.fillPoly(m, [np.array(where, np.int32)], 255, cv2.LINE_AA)
    return m


def alone(im, where, pale=False, low=(0.4, 190), solid=0):
    """One thing off a picture of several, cut out. `solid`: it has no gaps, nor hollows narrower than this (ice, which is as pale as paper)."""
    m = outline(where)
    one = np.where(m[..., None] > 0, im, 255).astype(np.uint8)
    rgb, a, _ = matte(one, holes=not pale and not solid, pale=pale or solid, low=(0, 0) if solid else low)
    if solid:
        a = cv2.morphologyEx(a, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (solid, solid)))
        rgb = np.where(cv2.erode((a > 0.9).astype(np.uint8), np.ones((9, 9), np.uint8))[..., None] > 0, im, rgb)
    return np.dstack([sunlit(rgb), a * m]).astype(np.float32)


def badges():
    """Round clay badges for tricks and spells. Two that weren't painted are made: a bow and a flag, on a bare one."""
    im = cv2.imread(f'{REF}set-icons.webp')

    def disc(col, row):
        c, r = (123 + col * 194.7, 409 + row * 208), 91
        x0, y0, n = int(c[0] - r), int(c[1] - r), 2 * r
        px = im[y0:y0 + n, x0:x0 + n].astype(np.float32)
        Y, X = np.mgrid[0:n, 0:n] - r + 0.5
        return px, np.clip(82.5 - np.hypot(X, Y), 0, 1)

    def write(name, px, a):
        q = shrink(np.dstack([sunlit(np.clip(px, 0, 255).astype(np.uint8)), a * 255]).astype(np.float32), 144 / px.shape[0])
        cv2.imwrite(f'{UI}{name}.webp', np.clip(q, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90])
    for name, at in BADGES.items():
        write(name, *disc(*at))
    for name, at, who, box, turn in (('trick-gwen', (4, 0), 'gwen', (470, 160, 760, 860), 28), ('trick-nib', (1, 1), 'nib', (690, 160, 960, 860), 0)):
        px, a = disc(*at)
        n = px.shape[0]
        Y, X = np.mgrid[0:n, 0:n] - n / 2 + 0.5
        inner = (np.hypot(X, Y) < 70)
        bare = cv2.inpaint(px.astype(np.uint8), inner.astype(np.uint8), 5, cv2.INPAINT_TELEA).astype(np.float32)
        bare = np.where(inner[..., None], cv2.GaussianBlur(bare, (0, 0), 7), bare)
        fig = cv2.imread(f'{HEROES}{who}.webp', cv2.IMREAD_UNCHANGED).astype(np.float32)
        prop = PROP[who](fig)
        prop = crop(prop)[0]
        k = 128 / max(prop.shape[:2])
        prop = shrink(prop, k)
        if turn:
            s = 200
            M = cv2.getRotationMatrix2D((prop.shape[1] / 2, prop.shape[0] / 2), turn, 1)
            M[:, 2] += (s / 2 - prop.shape[1] / 2, s / 2 - prop.shape[0] / 2)
            al = prop[..., 3:] / 255
            q = cv2.warpAffine(np.dstack([prop[..., :3] * al, prop[..., 3]]), M, (s, s), flags=cv2.INTER_CUBIC)
            prop = crop(np.dstack([q[..., :3] / np.maximum(q[..., 3:] / 255, 1e-3), np.clip(q[..., 3], 0, 255)]))[0]
        h, w = prop.shape[:2]
        y, x = (n - h) // 2, (n - w) // 2
        al = np.zeros((n, n), np.float32)
        al[y:y + h, x:x + w] = prop[..., 3] / 255
        shade = cv2.GaussianBlur(np.roll(al, (4, 3), (0, 1)), (0, 0), 3)[..., None] * 0.45
        bare = bare * (1 - shade)
        bare[y:y + h, x:x + w] = bare[y:y + h, x:x + w] * (1 - prop[..., 3:] / 255) + prop[..., :3] * prop[..., 3:] / 255
        write(name, bare, a)


def windows(im, px_a, light=(226, 243), chroma=13):
    """Between ropes and rails, where paper shows through in gaps too small and too rough to be found otherwise."""
    f = im.astype(np.float32)
    white = np.clip((f.mean(-1) - light[0]) / (light[1] - light[0]), 0, 1) * np.clip((chroma + 5 - (f.max(-1) - f.min(-1))) / 5, 0, 1)
    return px_a * (1 - cv2.GaussianBlur(cv2.dilate(white, np.ones((3, 3), np.uint8)), (0, 0), 0.6))


def write_icon(name, px, size=144):
    k = min(1, size / max(px.shape[:2]))
    cv2.imwrite(f'{UI}{name}.webp', np.clip(shrink(px, k), 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90])


def icons():
    """Things on their own, and the two sheets of round badges, as small signs."""
    for name, (pic, box) in ICONS.items():
        im = cv2.imread(f'{REF}set-{pic}.webp')
        px = alone(im, box, name in PALE, low=(0, 0) if name in ('arm-helmet', 'arm-shield') else (0.4, 190))
        if name.startswith('food') or name in ('arm-boots', 'arm-wand', 'game-table', 'game-cups', 'game-horn'):  # (no grey in these, so any there is, is shadow)
            px[..., 3] = windows(im, px[..., 3], (160, 185) if name != 'arm-wand' else (215, 240), 22 if name != 'arm-wand' else 75)
        write_icon(name, crop(px)[0])
    for pic, (xs, ys, names) in BADGES2.items():
        im = cv2.imread(f'{REF}set-{pic}.webp')
        for i, name in enumerate(names):
            r, cx, cy = 89, int(xs[i % 5]), ys[i // 5]
            px = sunlit(im[cy - r:cy + r, cx - r:cx + r])
            Y, X = np.mgrid[0:2 * r, 0:2 * r] - r + 0.5
            write_icon(f'badge-{name}', np.dstack([px, np.clip(85 - np.hypot(X, Y), 0, 1) * 255]).astype(np.float32))


def boats(sheets):
    for i, (pic, box, wide, turn, at) in BOATS.items():
        im = cv2.imread(f'{REF}{pic}.webp')
        whole = alone(im, box, low=(0, 0))
        see = windows(im, whole[..., 3])
        for x0, y0, x1, y1 in SOLID.get(i, ()):
            see[y0:y1, x0:x1] = whole[y0:y1, x0:x1, 3]
        whole[..., 3] = see
        px, x0, y0 = crop(whole)
        ppu, sheet = px.shape[1] / wide, 'painted-ship' if i in ('ship', 'raft') else 'painted-boats'
        ax, ay = at[0] - x0, at[1] - y0
        full = px[:, ::-1] if turn else px
        add(sheets, sheet, full.copy(), i, px.shape[1] - 1 - ax if turn else ax, ay, ppu)
        if i == 'ship':
            m = outline(SIDE)[y0:y0 + px.shape[0], x0:x0 + px.shape[1]].astype(np.float32) / 255
            px = px.copy()
            px[..., 3] *= m
            add(sheets, sheet, px[:, ::-1].copy(), 'ship-side', px.shape[1] - 1 - ax, ay, ppu)


# Bigger pieces for the evening games, as large as they were painted.
PLAYS = {'play-cup': ('evening', (361, 285, 463, 426)), 'play-pot': ('evening', (68, 564, 312, 852)), 'play-target': ('evening', (722, 183, 970, 477)), 'play-cheese': ('food', (56, 228, 340, 458)),
         'play-bread': ('food', (368, 240, 655, 445)), 'play-apples': ('food', (678, 204, 972, 454)), 'play-honey': ('food', [(406, 566), (596, 566), (602, 740), (560, 800), (520, 808), (420, 808)]), 'play-boots': ('gear', (362, 612, 650, 870)),
         'play-helmet': ('gear', (720, 554, 946, 876)), 'play-table': ('evening', (351, 584, 674, 852)), 'play-whale': ('pets2', SETS['pets2']['pet-whale'][0]), 'play-turtle': ('pets2', SETS['pets2']['pet-turtle'][0]), 'play-mug': ('evening', (400, 590, 462, 668))}


def plays(sheets):
    for i, (pic, where) in PLAYS.items():
        im = cv2.imread(f'{REF}set-{pic}.webp')
        px = alone(im, where, i[5:] in ('helmet',), low=(0, 0) if pic in ('gear', 'evening', 'pets2') else (0.4, 190))
        if pic == 'food' or i in ('play-boots', 'play-cup', 'play-table'):
            px[..., 3] = windows(im, px[..., 3], (160, 185), 22)
        px = crop(px)[0]
        add(sheets, 'painted-plays', px, i, px.shape[1] / 2, px.shape[0] / 2, px.shape[1])


def tavern(sheets):
    im = cv2.imread(f'{REF}rooms-tavern.webp')
    rgb, a, _ = matte(im, holes=False)
    px, _, _ = crop(np.dstack([sunlit(rgb), a * 255]).astype(np.float32))
    add(sheets, 'painted-tavern', px, 'bar-room', px.shape[1] / 2, px.shape[0], px.shape[1] / 9)


def bow(_):
    """A bow and arrow in clay."""
    n = 1200
    out = np.zeros((n, n, 4), np.float32)

    def rope(pts, wide, col):
        m = np.zeros((n, n), np.uint8)
        cv2.polylines(m, [np.array(pts, np.int32)], False, 255, wide, cv2.LINE_AA)
        a = m.astype(np.float32) / 255
        round_ = cv2.GaussianBlur(a, (0, 0), wide / 4)
        lit = 1 + 0.55 * (cv2.GaussianBlur(np.roll(a, (wide // 4, wide // 4), (0, 1)), (0, 0), wide / 5) - round_) * -1
        out[..., :3] = out[..., :3] * (1 - a[..., None]) + np.array(col, np.float32) * np.clip(lit, 0.6, 1.4)[..., None] * a[..., None]
        out[..., 3] = np.maximum(out[..., 3], a * 255)
    t = np.linspace(-1, 1, 60)
    curve = [(560 + 330 * (1 - abs(v) ** 1.9) - 60 * (abs(v) > 0.86) * (0.86 - abs(v)) * 8, 600 + 500 * v) for v in t]
    rope([curve[0], (470, 600), curve[-1]], 16, (205, 228, 240))
    rope(curve, 84, (52, 92, 150))
    rope(curve[26:34], 100, (40, 60, 105))
    rope([(330, 600), (1010, 600)], 42, (70, 130, 190))
    for d in (-1, 1):
        rope([(330, 600), (250, 600 + d * 80)], 46, (60, 70, 205))
        rope([(410, 600), (330, 600 + d * 80)], 46, (60, 70, 205))
    head = np.zeros((n, n), np.uint8)
    cv2.fillPoly(head, [np.array([(1150, 600), (990, 510), (1025, 600), (990, 690)], np.int32)], 255, cv2.LINE_AA)
    a = head.astype(np.float32)[..., None] / 255
    out[..., :3] = out[..., :3] * (1 - a) + np.array((205, 200, 190), np.float32) * a
    out[..., 3] = np.maximum(out[..., 3], head)
    return out


def flag(fig):
    keep = np.zeros(fig.shape[:2], np.uint8)
    cv2.fillPoly(keep, [np.array(FLAG, np.int32)], 255, cv2.LINE_AA)
    fig = fig.copy()
    fig[..., 3] = np.minimum(fig[..., 3], keep)
    return fig


FLAG = [(720, 160), (775, 160), (950, 240), (950, 420), (770, 400), (762, 520), (715, 520), (715, 300)]
PROP = {'gwen': bow, 'nib': flag}


def main():
    global CAST, ROOMS
    if '+quick' in sys.argv:  # only have a look at the rest: leaves out the heroes and the shops, and writes nothing down
        CAST, ROOMS = {}, {}
    for f in (a for a in sys.argv[1:] if a != '+quick'):
        cv2.imwrite(REF + os.path.splitext(os.path.basename(f))[0] + '.webp', cv2.imread(f), [cv2.IMWRITE_WEBP_QUALITY, 95])
    sheets = {}
    for who, (tall, hip) in CAST.items():
        ppu = 175
        im = cv2.imread(f'{HEROES}{who}.webp', cv2.IMREAD_UNCHANGED).astype(np.float32)
        sides = {'front': crop(im)[0]}
        if who in BACKS:
            sides['back'] = halves(f'hero-{who}')[1]
        for side, px in sides.items():
            px = shrink(px, tall * ppu / px.shape[0])
            fx, _ = feet(px)
            made, dx, dy = poses(px, hip)
            for pose, q in made.items():
                if side == 'back' and pose == 'cheer':
                    continue
                names = [f'{who}-{side}-{pose}'] + ([f'{who}-back-{pose}'] if 'back' not in sides and pose != 'cheer' else [])
                add(sheets, 'painted-heroes', q, names, fx + dx, dy + px.shape[0] * 0.965, ppu)
    for who, (pic, tall, turn) in FOLK.items():
        ppu = 165
        for side, px in zip(('front', 'back'), halves(f'folk-{pic}', turn)):
            if side == 'back' and (pic in TURNED):
                px = px[:, ::-1]
            px = shrink(px, tall * ppu / px.shape[0])
            fx, _ = feet(px)
            add(sheets, 'painted-folk', px, [f'{who}-{side}'] + (['captain'] if who == 'captain' and side == 'front' else []), fx, px.shape[0] * 0.965, ppu)
    for name, things in SETS.items():
        im = cv2.imread(f'{REF}set-{name.rstrip('+')}.webp')
        for x0, y0, x1, y1 in ERASE.get(name, ()):
            im[y0:y1, x0:x1] = 255
        for i, (where, wide, up, light) in things.items():
            px = alone(im, where, i in PALE, low=(0, 0) if i in ('sheep', 'pet-spirit', 'pet-whale') else (0.4, 190), solid={'ice': 61, 'pet-spirit': 21}.get(i, 0))
            if name in GAPS and i not in PALE:
                px[..., 3] = windows(im, px[..., 3], (205, 228))
            px = crop(px)[0]
            ppu = min(170, px.shape[1] / wide)
            px = shrink(px, wide * ppu / px.shape[1])
            add(sheets, 'painted-folk' if light == 'lit' else 'painted-props', px, i, px.shape[1] / 2, px.shape[0] - up * px.shape[1], ppu)
    rooms = {}
    for shop, sizes in ROOMS.items():
        im = cv2.imread(f'{REF}rooms-{shop}.webp')
        for n, (box, wide, spots) in enumerate(sizes, 1):
            whole = alone(im, box, pale=True, low=(0.25, 205))
            px, x0, y0 = crop(whole)
            k = 1.8  # (they came small: a little bigger, and crisper)
            q = cv2.resize(px, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC)
            soft = cv2.GaussianBlur(q, (0, 0), 1.6)
            q[..., :3] = np.clip(q[..., :3] + 0.75 * (q[..., :3] - soft[..., :3]), 0, 255)
            q[..., 3] = np.clip(q[..., 3], 0, 255)
            u = wide / px.shape[1]  # units a dot
            cx, low = px.shape[1] / 2, px.shape[0]
            add(sheets, f'inside-{shop}', q, f'room-{shop}-{n}', cx * k, low * k, k / u)
            rooms[f'{shop}-{n}'] = {i: [round((x - x0 - cx) * u, 2), round((low - (y - y0)) * u, 2)] for i, (x, y) in spots.items()}
        im = cv2.imread(f'{REF}parts-{shop}.webp')
        if shop == 'kitchen':
            im[130:187, 225:300] = 255  # smoke
        for part, (col, row) in PARTS.items():
            box = (15 + col * 334, 130 if row == 0 else 515, 15 + (col + 1) * 334 - 6, 505 if row == 0 else 900)
            px = crop(alone(im, box, low=(0.3, 196)))[0]
            px = shrink(px, min(1, 250 / px.shape[1]))
            add(sheets, f'inside-{shop}', px, f'part-{shop}-{part}', px.shape[1] / 2, px.shape[0] * 0.94, px.shape[1] / 1.5)
    boats(sheets)
    tavern(sheets)
    plays(sheets)
    badges()
    icons()
    places = {}
    for sheet, items in sheets.items():
        w, h = pack(items, 2040)
        only = sheet in ('painted-props', 'painted-tavern', 'painted-plays') or sheet.startswith('inside')
        for t in ('day',) if only else ('day', 'night'):
            page = np.zeros((h, w, 4), np.float32)
            for it in items:
                x, y = it['at']
                page[y:y + it['px'].shape[0], x:x + it['px'].shape[1]] = it['px'] if t == 'day' else dusk(it['px'])
            cv2.imwrite(f'{PAGES}{sheet}-{t}.webp', np.clip(page + 0.5, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88])
        places[sheet] = {'group': sheet.replace('inside', 'shop') if sheet.startswith('inside') else GROUPS.get(sheet, 'core'), 'dayOnly': only, 'sprites': {i: [*it['at'], it['px'].shape[1], it['px'].shape[0], round(float(it['ax']), 1), round(float(it['ay']), 1), it['ppu']] for it in items for i in it['ids']}}
        print(sheet, (w, h), os.path.getsize(f'{PAGES}{sheet}-day.webp') // 1024, 'KB', flush=True)
    json.dump({'sheets': places, 'rooms': rooms}, open(PAGES + ('quick' if '+quick' in sys.argv else 'folk') + '.json', 'w'), indent=1)


if __name__ == '__main__':
    main()
