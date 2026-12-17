# -*- coding: utf-8 -*-
"""Сборка атласов жителей Бережков из листов художника 6x4 на клетчатой бумаге.

Использование:
  python _tools/make_home_atlases.py

Читает листы из _tools/out/attach, пишет game/assets/chars/<name>.png,
обновляет game/assets/meta.json и складывает превью в _tools/out/home_atlas/.
"""
import json
import os

import cv2
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ATT = os.path.join(ROOT, "_tools", "out", "attach")
OUT = os.path.join(ROOT, "_tools", "out", "home_atlas")
CHARS = os.path.join(ROOT, "game", "assets", "chars")
META_PATH = os.path.join(ROOT, "game", "assets", "meta.json")

COLS, ROWS = 6, 4
CELL = 182
ART_H = 168
PAD = 6
MARGIN = 3

SHEETS = {
    "barin": "33_621635d9.jpg",
    "prokhor": "34_78561d8c.jpg",
    "krupinka": "35_8f832f25.jpg",
    "susedko": "36_177bfa9c.jpg",
    "gordey": "37_4a905467.jpg",
    "clerk": "38_709b872c.jpg",
    "travnitsa": "39_babefc55.jpg",
    "frosya": "40_42c1a2df.jpg",
}


def segment(sheet):
    rgb = sheet.astype(np.int16)
    lum = rgb.mean(axis=2)
    spread = rgb.max(axis=2) - rgb.min(axis=2)

    passable = ((spread <= 10) & (lum >= 205)).astype(np.uint8)
    h, w = passable.shape
    ff = cv2.copyMakeBorder(passable, 1, 1, 1, 1, cv2.BORDER_CONSTANT, value=1)
    cv2.floodFill(ff, np.zeros((h + 4, w + 4), np.uint8), (0, 0), 2)
    bg = ff[1:-1, 1:-1] == 2

    core_paper = (spread <= 6) & (lum >= 236)
    fg = ~bg & ~core_paper

    n0, lbl0, st0, _ = cv2.connectedComponentsWithStats(fg.astype(np.uint8), 8)
    for i in range(1, n0):
        x, y, w, h, area = st0[i]
        if area < 2000:
            continue
        yy = y + int(h * 0.74)
        sub = (spread[yy:y + h, x:x + w] <= 14) & (lum[yy:y + h, x:x + w] >= 190)
        fg[yy:y + h, x:x + w] &= ~sub

    n, lbl, stats, _ = cv2.connectedComponentsWithStats(fg.astype(np.uint8), 8)
    big = [i for i in range(1, n) if stats[i][4] >= 800]
    big.sort(key=lambda i: -stats[i][4])
    keep = set(big[:COLS * ROWS])
    out = np.zeros_like(fg)
    for i in keep:
        out[lbl == i] = True
    return out


def frames_of(path):
    sheet = np.array(Image.open(os.path.join(ATT, path)).convert("RGB"))
    H, W = sheet.shape[:2]
    fg = segment(sheet)
    n, lbl, stats, _ = cv2.connectedComponentsWithStats(fg.astype(np.uint8), 8)
    comps = []
    for i in range(1, n):
        x, y, w, h, area = stats[i]
        if area < 2000:
            continue
        comps.append((int(x), int(y), int(w), int(h), int(area)))

    rows = [[] for _ in range(ROWS)]
    for b in comps:
        cy = b[1] + b[3] / 2
        r = min(ROWS - 1, max(0, int(cy / (H / ROWS))))
        rows[r].append(b)
    for r in range(ROWS):
        rows[r] = sorted(rows[r], key=lambda b: -b[4])[:COLS]
        rows[r].sort(key=lambda b: b[0] + b[2] / 2)
        if len(rows[r]) != COLS:
            raise SystemExit("%s: row %d has %d frames" % (path, r, len(rows[r])))
    return sheet, fg, rows


def cut_rgba(sheet, fg, b):
    x, y, w, h, _ = b
    x0, y0 = max(0, x - MARGIN), max(0, y - MARGIN)
    x1, y1 = min(sheet.shape[1], x + w + MARGIN), min(sheet.shape[0], y + h + MARGIN)
    crop = fg[y0:y1, x0:x1]
    rgb = sheet[y0:y1, x0:x1]
    rgba = np.dstack([rgb, crop.astype(np.uint8) * 255])
    return Image.fromarray(rgba, "RGBA")


def main():
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(CHARS, exist_ok=True)
    meta = json.load(open(META_PATH, encoding="utf-8"))

    for name, src in SHEETS.items():
        sheet, fg, rows = frames_of(src)
        frames = [[cut_rgba(sheet, fg, b) for b in rows[r]] for r in range(ROWS)]

        flat = [im for row in frames for im in row]
        maxh = max(im.height for im in flat)
        maxw = max(im.width for im in flat)
        sc = min(ART_H / maxh, (CELL - 2 * PAD) / maxw)

        canvas = Image.new("RGBA", (COLS * CELL, ROWS * CELL), (0, 0, 0, 0))
        for r in range(ROWS):
            for c, im in enumerate(frames[r]):
                nw, nh = max(1, round(im.width * sc)), max(1, round(im.height * sc))
                im2 = im.resize((nw, nh), Image.LANCZOS)
                ox = c * CELL + (CELL - nw) // 2
                oy = r * CELL + CELL - PAD - nh
                canvas.paste(im2, (ox, oy), im2)

        canvas.save(os.path.join(CHARS, name + ".png"), optimize=True)
        meta.setdefault("chars", {})[name] = {
            "ext": "png", "file": name + ".png", "cols": COLS, "rows": ROWS,
            "cell": CELL, "idle": ART_H, "cw": CELL, "ch": CELL, "pad": PAD,
            "anims": {
                "idle": {"row": 0, "count": 1, "fps": 1, "loop": True},
                "walkDown": {"row": 0, "count": 6, "fps": 6, "loop": True},
                "walkUp": {"row": 1, "count": 6, "fps": 6, "loop": True},
                "walkSide": {"row": 3, "count": 6, "fps": 6, "loop": True},
                "run": {"row": 3, "count": 6, "fps": 8, "loop": True},
            },
        }

        bg = Image.new("RGBA", canvas.size, (58, 104, 58, 255))
        bg.alpha_composite(canvas)
        bg.convert("RGB").resize((canvas.width * 2, canvas.height * 2), Image.LANCZOS).save(
            os.path.join(OUT, name + "_preview.png"))
        stack = Image.new("RGBA", (COLS * CELL, ROWS * (CELL + 4)), (30, 34, 30, 255))
        for r in range(ROWS):
            stack.alpha_composite(canvas.crop((0, r * CELL, COLS * CELL, (r + 1) * CELL)),
                                  (0, r * (CELL + 4)))
        stack.convert("RGB").save(os.path.join(OUT, name + "_rows.png"))
        print(name, "ok, scale %.3f" % sc)

    json.dump(meta, open(META_PATH, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("meta updated:", META_PATH)


if __name__ == "__main__":
    main()
