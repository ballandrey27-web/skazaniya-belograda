import json
import os
from collections import deque

import numpy as np
from PIL import Image

SHEET = r"C:\Users\serge\Downloads\Gemini_Generated_Image_5ph3zj5ph3zj5ph3 (1).jpeg"
OUT = r"D:\My Game Ai\game\assets\chars"
TMP = r"D:\My Game Ai\_tools\out"
META = r"D:\My Game Ai\game\assets\meta.json"

# 4 ряда по 6 поз: староста, травница, кузнец, вдова
ROWS = [
    ("elder", 24, 200),
    ("herbalist", 216, 374),
    ("smith", 380, 566),
    ("widow", 582, 740),
]
COLS = [212, 362, 535, 708, 883, 1065, 1250]
ART_H = 168
CELL = 182
PAD = 6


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


meta = json.load(open(META, encoding="utf-8"))
arr = np.asarray(Image.open(SHEET).convert("RGB"))

for name, y0, y1 in ROWS:
    cells = []
    for ci in range(6):
        x0, x1 = COLS[ci], COLS[ci + 1]
        sub = arr[y0:y1, x0:x1].astype(np.int16)
        mx = sub.max(2)
        mn = sub.min(2)
        # Бумага и мягкая тень под ногами: светлое и почти безцветное
        cand = (mn >= 168) & ((mx - mn) <= 46)
        bg = flood_bg(cand)
        rgba = np.dstack([sub.astype(np.uint8), np.where(bg, 0, 255).astype(np.uint8)])
        ink = rgba[..., 3] > 0
        ys, xs = np.where(ink)
        crop = rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        cells.append(Image.fromarray(crop, "RGBA"))

    strip = Image.new("RGBA", (CELL * 6, CELL), (0, 0, 0, 0))
    for ci, im in enumerate(cells):
        sc = ART_H / im.height
        nw, nh = max(1, round(im.width * sc)), ART_H
        im = im.resize((nw, nh), Image.LANCZOS)
        if nw > CELL - PAD * 2:
            sc2 = (CELL - PAD * 2) / nw
            nw, nh = CELL - PAD * 2, max(1, round(nh * sc2))
            im = im.resize((nw, nh), Image.LANCZOS)
        ox = ci * CELL + (CELL - nw) // 2
        oy = CELL - PAD - nh
        strip.paste(im, (ox, oy), im)
    strip.save(os.path.join(OUT, name + ".png"))
    meta["chars"][name] = {
        "ext": "png", "file": name + ".png",
        "cols": 6, "rows": 1, "cell": CELL, "idle": ART_H,
        "cw": CELL, "ch": CELL, "pad": PAD,
        "anims": {
            "idle": {"row": 0, "count": 6, "fps": 4, "loop": True},
            "walkDown": {"row": 0, "count": 6, "fps": 8, "loop": True},
            "walkUp": {"row": 0, "count": 6, "fps": 8, "loop": True},
            "walkSide": {"row": 0, "count": 6, "fps": 8, "loop": True},
            "run": {"row": 0, "count": 6, "fps": 10, "loop": True},
        },
    }

    big = Image.new("RGB", (CELL * 6, CELL), (46, 52, 60))
    big.paste(strip, (0, 0), strip)
    big.save(os.path.join(TMP, "npc_" + name + ".png"))

json.dump(meta, open(META, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print("done", [r[0] for r in ROWS])
