"""Cut Priyansh's real portrait out of the social card for the hero.

The face is never regenerated: this only separates the photo from its plain
backdrop. GrabCut finds the person, the cream tee is filled back in, and the
hair edge gets a soft alpha from local foreground and backdrop colours, with
backdrop spill removed. It also draws the line art the hero scan reveals.

Run from the repo root (needs opencv-python and numpy):
  python -I scripts/portrait-cutout.py
Then `node scripts/optimize-site-images.mjs` writes the served sizes to public/hero.
"""
import os
import cv2
import numpy as np

SOURCE = 'public/social/portfolio-portrait.jpg'
OUT = 'output/hero'
os.makedirs(OUT, exist_ok=True)

src = cv2.imread(SOURCE)
H, W = src.shape[:2]
X0 = 520  # the photo half of the card; the name text sits left of it
img = src.astype(np.float32)
cols = np.arange(W)[None, :]

# 1. Hard mask with GrabCut, seeded by distance from the backdrop colour.
patches = np.concatenate([src[20:120, 1120:1190].reshape(-1, 3), src[20:120, 560:640].reshape(-1, 3)])
backdrop = np.median(patches, axis=0)
lab = cv2.cvtColor(src, cv2.COLOR_BGR2LAB).astype(np.float32)
backdrop_lab = cv2.cvtColor(np.uint8([[backdrop]]), cv2.COLOR_BGR2LAB).astype(np.float32)[0, 0]
distance = np.linalg.norm(lab - backdrop_lab, axis=2)
mask = np.full((H, W), cv2.GC_BGD, np.uint8)
mask[:, X0:] = cv2.GC_PR_BGD
mask[(distance > 18) & (cols >= X0)] = cv2.GC_PR_FGD
mask[(distance > 45) & (cols >= X0)] = cv2.GC_FGD
cv2.grabCut(src, mask, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
hard = np.where((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD), 1, 0).astype(np.uint8)
count, labels, stats, _ = cv2.connectedComponentsWithStats(hard)
hard = (labels == 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])).astype(np.uint8)

# 2. The tee matches the backdrop, so close the shape along the bottom edge and fill holes.
padded = np.pad(hard, ((0, 2), (0, 0)))
xs = np.where(hard[-1] > 0)[0]
padded[H:H + 2, xs.min():xs.max() + 1] = 1
outside = (1 - padded).astype(np.uint8)
cv2.floodFill(outside, np.zeros((outside.shape[0] + 2, outside.shape[1] + 2), np.uint8), (0, 0), 2)
padded[outside == 1] = 1
hard = cv2.morphologyEx(padded[:H], cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))

# 3. Soft edge: project each edge pixel between its local person and backdrop colours.
disc = lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))
inner = cv2.erode(hard, disc(3)).astype(np.float32)
outer = (1 - cv2.dilate(hard, disc(4))).astype(np.float32)
outer[:, :X0] = 0
band = (inner == 0) & (outer == 0)

def local_mean(weight, size):
    total = cv2.GaussianBlur(img * weight[..., None], (size, size), 0)
    share = cv2.GaussianBlur(weight, (size, size), 0)[..., None]
    return total / np.maximum(share, 1e-4), share[..., 0]

fore, fore_w = local_mean(inner, 31)
back, back_w = local_mean(outer, 31)
fore = np.where((fore_w < .02)[..., None], local_mean(inner, 61)[0], fore)
back = np.where((back_w < .02)[..., None], local_mean(outer, 61)[0], back)
span = fore - back
soft = np.clip(((img - back) * span).sum(2) / np.maximum((span * span).sum(2), 25.0), 0, 1)
alpha = hard.astype(np.float32)
alpha[band] = soft[band]
alpha[inner == 1] = 1
alpha[H - 3:, :] = hard[H - 3:, :]
a3 = alpha[..., None]
unmixed = np.clip((img - (1 - a3) * back) / np.maximum(a3, .05), 0, 255)
weight = np.clip((a3 - .25) / .5, 0, 1)
colour = np.where(band[..., None], weight * unmixed + (1 - weight) * fore, img)
rgba = np.dstack([colour, alpha * 255]).round().clip(0, 255).astype(np.uint8)
rgba[rgba[..., 3] < 3] = 0

# 4. A centred bust: face centre sits on the vertical midline.
portrait = rgba[15:630, X0 + 40:X0 + 680]
cv2.imwrite(f'{OUT}/portrait-cutout.png', portrait)

# 5. Line art for the scan: soft edges of the features plus the silhouette, as an alpha mask.
a = portrait[..., 3].astype(np.float32) / 255
grey = cv2.cvtColor(portrait[..., :3], cv2.COLOR_BGR2GRAY).astype(np.float32) * a + 255 * (1 - a)
smooth = cv2.bilateralFilter(grey.astype(np.uint8), 9, 40, 7).astype(np.float32)
dog = cv2.GaussianBlur(smooth, (0, 0), 1.0) - .985 * cv2.GaussianBlur(smooth, (0, 0), 1.6)
features = np.clip((-dog - 1.1) / 5, 0, 1) * (a > .3)
silhouette = cv2.morphologyEx((a > .5).astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((3, 3), np.uint8)).astype(np.float32)
line = (np.maximum(features, silhouette) * 255).astype(np.uint8)
cv2.imwrite(f'{OUT}/portrait-lines.png', np.dstack([np.full_like(line, 255)] * 3 + [line]))
print('wrote', portrait.shape[1], 'x', portrait.shape[0])
