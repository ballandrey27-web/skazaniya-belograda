import glob
import os
import shutil
from collections import deque

import numpy as np
from PIL import Image, ImageDraw

SRC = r"D:\My Game Ai\game\assets\world"
BACK = r"D:\My Game Ai\_tools\backup_world_bg"
OUT = r"D:\My Game Ai\_tools\out"
os.makedirs(BACK, exist_ok=True)

PATTERNS = ["house_*", "big_house_*", "altar*", "idol_*", "obelisk_*"]


def flood_bg(cand):
    h, w = cand.shape
    bg = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if cand[y, x]:
                bg[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if cand[y, x] and not bg[y, x]:
                bg[y, x] = True
                q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and cand[ny, nx] and not bg[ny, nx]:
                bg[ny, nx] = True
                q.append((ny, nx))
    return bg


def remove_components(mask, min_px):
    h, w = mask.shape
    seen = np.zeros((h, w), dtype=bool)
    for y in range(h):
        for x in range(w):
            if not mask[y, x] or seen[y, x]:
                continue
            q = deque([(y, x)])
            seen[y, x] = True
            comp = []
            while q:
                cy, cx = q.popleft()
                comp.append((cy, cx))
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    ny, nx = cy + dy, cx + dx
                    if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not seen[ny, nx]:
                        seen[ny, nx] = True
                        q.append((ny, nx))
            if len(comp) >= min_px:
                for cy, cx in comp:
                    mask[cy, cx] = False
    return mask


def drop_text_band(rgba):
    """Отрезает подпись состояния дома и мусорные полоски под рисунком."""
    al = rgba[..., 3] > 8
    h, w = al.shape
    rows = al.sum(1)
    bands = []
    on = False
    for y, v in enumerate(rows):
        if v > 0 and not on:
            st = y
            on = True
        if v == 0 and on:
            bands.append((st, y))
            on = False
    if on:
        bands.append((st, h))
    cut = None
    while bands:
        a, b = bands[-1]
        small = (b - a) <= 48
        if a > h * 0.9 and small:
            cut = a - 2
            bands.pop()
        else:
            break
    if cut is not None:
        rgba[cut:, :, 3] = 0
    return rgba


files = []
for pat in PATTERNS:
    files.extend(glob.glob(os.path.join(SRC, pat + ".png")))
files = sorted(set(files))

for p in files:
    name = os.path.basename(p)
    im = Image.open(p).convert("RGBA")
    a = np.asarray(im).copy()
    # Подпись под рисунком убираем до чистки фона, пока она отделена зазором
    a = drop_text_band(a)
    rgb = a[..., :3].astype(np.int16)
    mx = rgb.max(2)
    mn = rgb.min(2)
    # Бумага, сетка и мягкая нарисованная тень
    cand = (mn >= 140) & ((mx - mn) <= 65)
    bg = flood_bg(cand)
    a[bg, 3] = 0

    # Замкнутые куски бумаги/сетки внутри окон и между деталями
    paper = np.array([rgb[0, 0, 0], rgb[0, 0, 1], rgb[0, 0, 2]])
    d = rgb.astype(np.int32) - paper.astype(np.int32)
    dist = np.sqrt((d * d).sum(2))
    # Замкнутая бумага чуть холоднее/светлее тёплых белых стен — её и убираем
    paperish = (dist < 42) & (rgb[..., 2] >= rgb[..., 0] - 2)
    holes = (a[..., 3] > 0) & paperish
    a[holes, 3] = 0

    if not os.path.exists(os.path.join(BACK, name)):
        shutil.copy2(p, os.path.join(BACK, name))
    out = Image.fromarray(a, "RGBA")
    out.save(p)

    # Контроль на тёмном фоне
    bgim = Image.new("RGBA", out.size, (43, 71, 40, 255))
    bgim.alpha_composite(out)
    sc = min(1.0, 300 / max(out.width, out.height))
    bgim.resize((max(1, int(out.width * sc)), max(1, int(out.height * sc))), Image.LANCZOS).save(os.path.join(OUT, "clean_" + name))

print("cleaned", len(files))
