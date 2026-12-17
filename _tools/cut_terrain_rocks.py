# -*- coding: utf-8 -*-
"""Нарезка валунов и каменных россыпей с листа художника terrain_00.jpeg.

Ряд «BOULDERS & ROCK FORMATIONS • Валуны & Каменные россыпи» — 6 картинок:
  0. большой замшелый валун с папоротником
  1. группа из трёх камней
  2. слоистые плиты
  3. куча угловатых обломков (осыпь)
  4. камни с кустиком
  5. округлый валун с травинками

Фон — бумага в клетку: flood fill по светлым малонасыщенным пикселям от края
листа (как в cut_enemies.py). Результат — 6 прозрачных PNG в game/assets/world/
(boulder_0.png … boulder_5.png) + записи в meta.json["world"].
"""
import json
import os
import sys

import cv2
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHEET = os.path.join(ROOT, "_tools", "out", "sheets_2026-12-16", "terrain_00.jpeg")
OUT = os.path.join(ROOT, "_tools", "out")
WORLD = os.path.join(ROOT, "game", "assets", "world")
META = os.path.join(ROOT, "game", "assets", "meta.json")

NAMES = ["boulder_0", "boulder_1", "boulder_2", "boulder_3", "boulder_4", "boulder_5"]
BAND = (462, 578)   # полоса ряда валунов (без заголовков)


def fg_mask(sheet):
    rgb = sheet.astype(np.int16)
    lum = rgb.mean(axis=2)
    spread = rgb.max(axis=2) - rgb.min(axis=2)
    ink = ((spread > 38) | (lum < 168)).astype(np.uint8)
    ink = cv2.dilate(ink, cv2.getStructuringElement(cv2.MORPH_RECT, (3, 3)))
    paper = (1 - ink).astype(np.uint8)
    h, w = paper.shape
    ff = cv2.copyMakeBorder(paper, 1, 1, 1, 1, cv2.BORDER_CONSTANT, value=1)
    cv2.floodFill(ff, np.zeros((h + 4, w + 4), np.uint8), (0, 0), 2)
    bg = ff[1:-1, 1:-1] == 2
    halo = (~bg) & cv2.dilate(bg.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool) \
        & (spread <= 14) & (lum >= 225)
    return ~bg & ~halo


def drop_specks(rgba, min_px=18):
    alpha = (rgba[..., 3] > 0).astype(np.uint8)
    n, lbl, st, _ = cv2.connectedComponentsWithStats(alpha, 8)
    for i in range(1, n):
        if st[i, 4] < min_px:
            rgba[lbl == i, 3] = 0
    return rgba


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    sheet = np.asarray(Image.open(SHEET).convert("RGB"))
    H, W = sheet.shape[:2]
    fg = fg_mask(sheet)
    y0, y1 = BAND
    sub = fg[y0:y1]
    cols = sub.sum(axis=0)
    segs, on, st = [], False, 0
    for x in range(W):
        if cols[x] > 0 and not on:
            st = x
            on = True
        if cols[x] == 0 and on:
            if x - st > 3:
                segs.append((st, x))
            on = False
    if len(segs) != 6:
        raise RuntimeError("ожидалось 6 валунов в ряду, найдено %d: %s" % (len(segs), segs))

    meta = json.load(open(META, encoding="utf-8"))
    meta.setdefault("world", {})
    previews = []
    for i, (x0, x1) in enumerate(segs):
        band = fg[y0:y1, x0:x1]
        ys, xs = np.where(band)
        if len(xs) == 0:
            raise RuntimeError("пустой сегмент %d" % i)
        ax0, ax1 = x0 + xs.min(), x0 + xs.max() + 1
        ay0, ay1 = y0 + ys.min(), y0 + ys.max() + 1
        crop = sheet[ay0:ay1, ax0:ax1].copy()
        alpha = (fg[ay0:ay1, ax0:ax1].astype(np.uint8)) * 255
        rgba = np.dstack([crop, alpha])
        rgba = drop_specks(rgba)
        ink = rgba[..., 3] > 0
        ys2, xs2 = np.where(ink)
        rgba = rgba[ys2.min():ys2.max() + 1, xs2.min():xs2.max() + 1]
        im = Image.fromarray(rgba, "RGBA")
        name = NAMES[i]
        dst = os.path.join(WORLD, name + ".png")
        im.save(dst, optimize=True)
        meta["world"][name] = {"ext": "png", "w": im.width, "h": im.height}
        previews.append(im)
        print("%-10s %4dx%-4d  x=%d..%d y=%d..%d" % (name, im.width, im.height, ax0, ax1, ay0, ay1))

    json.dump(meta, open(META, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))

    # Контрольный лист на траве
    pad = 14
    pw = sum(p.width for p in previews) + pad * (len(previews) + 1)
    ph = max(p.height for p in previews) + pad * 2 + 16
    bg = Image.new("RGBA", (pw, ph), (94, 132, 62, 255))
    cx = pad
    for p in previews:
        bg.alpha_composite(p, (cx, ph - pad - p.height))
        cx += p.width + pad
    bg.convert("RGB").save(os.path.join(OUT, "rocks_sheet_cut.png"))
    print("meta обновлён, сохранено 6 спрайтов")


if __name__ == "__main__":
    main()
