"""Turns a traced picture (raw light, see trace.c) into a see-through PNG: tone, a little denoising, and a soft dark edge so it reads against grass.
finish.py in.raw out.png W H edge(px) [warm]: `warm` is lamplight, for the interface"""
import sys

import cv2
import numpy as np

src, out, w, h, edge = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), float(sys.argv[5])
a = np.fromfile(src, np.float32).reshape(h, w, 4)
al = np.clip(a[..., 3], 0, 1)
c = a[..., :3] * 0.72
if len(sys.argv) > 6:
    c = c * np.array([1.05, 0.93, 0.76], np.float32)
c = np.clip((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), 0, 1)
lum = (c @ np.array([0.3, 0.59, 0.11], np.float32))[..., None]
c = np.clip(lum + (c - lum) * 1.1, 0, 1) ** (1 / 2.2)
# colours run on past the outline, so neither denoising nor scaling drags in black
c8 = (c * 255 + 0.5).astype(np.uint8)
hole = (al < 0.98).astype(np.uint8)
near = cv2.dilate(1 - hole, np.ones((9, 9), np.uint8)) & hole
c8 = cv2.inpaint(c8, near, 3, cv2.INPAINT_TELEA)
c8 = cv2.fastNlMeansDenoisingColored(c8, None, 2.6, 5, 3, 13)
c = c8.astype(np.float32)
if edge:
    # a thin soft line in dark umber, behind her
    line = np.clip(cv2.GaussianBlur(cv2.dilate(al, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)), iterations=max(1, round(edge))), (0, 0), 0.7), 0, 1) * 0.8
    total = al + line * (1 - al)
    c = (c * al[..., None] + np.array([44, 30, 26], np.float32) * (line * (1 - al))[..., None]) / np.maximum(total, 1e-4)[..., None]
    al = total
rgba = np.dstack([c[..., ::-1], al * 255])
cv2.imwrite(out, np.clip(rgba + 0.5, 0, 255).astype(np.uint8))
