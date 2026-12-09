"""Turn the blueprint sheet behind the hero portrait into a line-art mask.

The sheet (output/hero/blueprint-plate-gpt.png) was drawn by ChatGPT image
generation: decorative drafting line art of a developer's toolkit, with no
person and no text. This keeps every object and drops the frame, the empty
centre circle and the dimension arrows around it, which would fight the
rotating rings. Ink darkness becomes alpha, so CSS can fill the lines with the
theme's accent colour through a mask.

Run from the repo root (needs opencv-python and numpy):
  python -I scripts/blueprint-plate.py
Then `node scripts/optimize-site-images.mjs` writes public/hero/portrait-plate.webp.
"""
import cv2
import numpy as np

SOURCE = 'output/hero/blueprint-plate-gpt.png'
OUT = 'output/hero/blueprint-plate.png'
SIZE = 1024

gray = cv2.imread(SOURCE, cv2.IMREAD_GRAYSCALE)
if gray is None:
    raise SystemExit(f'missing {SOURCE}')
H, W = gray.shape

# Each separate stroke group, found on the solid ink.
count, labels, stats, _ = cv2.connectedComponentsWithStats((gray < 170).astype(np.uint8), connectivity=8)

# The centre circle, its dimension arrows and their end ticks all sit inside
# this box; no object does. The frame is the only piece spanning the sheet.
cx0, cy0, cx1, cy1 = .235 * W, .18 * H, .78 * W, .845 * H
drop = np.zeros(count, bool)
for i in range(1, count):
    x, y, w, h, _ = stats[i]
    inside = x >= cx0 and y >= cy0 and x + w <= cx1 and y + h <= cy1
    frame = w > .95 * W or h > .95 * H
    drop[i] = inside or frame
removed = cv2.dilate(drop[labels].astype(np.uint8), np.ones((7, 7), np.uint8))

# Ink darkness to alpha, with the anti-aliased edges kept soft.
alpha = np.clip((235 - gray.astype(np.float32)) / 195, 0, 1)
alpha[removed > 0] = 0
alpha = cv2.resize(alpha, (SIZE, SIZE), interpolation=cv2.INTER_AREA)

rgba = np.zeros((SIZE, SIZE, 4), np.uint8)
rgba[..., 3] = np.round(alpha * 255).astype(np.uint8)
cv2.imwrite(OUT, rgba)
print(f'kept {count - 1 - int(drop[1:].sum())} of {count - 1} stroke groups -> {OUT}')
