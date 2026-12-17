# -*- coding: utf-8 -*-
"""Нарезка новых листов противников (17.12.2026): Волколдак и Упырь.

Листы лежат в персы/ и скопированы в _tools/out/sheets_2026-12-16/:
  enemy_10.jpeg -> volkolak (Волколдак-оборотень, HP 120, урон 14)
  enemy_11.jpeg -> upyr     (Упырь, HP 54, урон 13) — заменяет старого «Зомби-мертвеца»

Формат тот же, что в cut_enemies.py (8 полос, 6 кадров ходьбы, 5 — атаки),
отличие только в ширине шапки с именем: у Волколдака она уже (до x≈335),
у Упыря шире (до x≈487), поэтому head_x задаётся отдельно.
"""
import importlib.util
import json
import os
import sys

import cv2
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location("cut_enemies", os.path.join(ROOT, "_tools", "cut_enemies.py"))
ce = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ce)

OUT = ce.OUT
CHARS = ce.CHARS
META = ce.META
CELL, ART_H, PAD, COLS, ROWS = ce.CELL, ce.ART_H, ce.PAD, ce.COLS, ce.ROWS

# лист -> (имя атласа, ширина шапки слева)
JOBS = {
    "enemy_10": ("volkolak", 350),
    "enemy_11": ("upyr", 500),
}


def fg_mask(sheet):
    """Бумага в клетку без наращивания контура: так заливка проходит в узкие
    щели между лапами и телом и enclosed-куски бумаги не остаются белыми."""
    rgb = sheet.astype(np.int16)
    lum = rgb.mean(axis=2)
    spread = rgb.max(axis=2) - rgb.min(axis=2)
    ink = ((spread > 38) | (lum < 168)).astype(np.uint8)
    paper = (1 - ink).astype(np.uint8)
    h, w = paper.shape
    ff = cv2.copyMakeBorder(paper, 1, 1, 1, 1, cv2.BORDER_CONSTANT, value=1)
    cv2.floodFill(ff, np.zeros((h + 4, w + 4), np.uint8), (0, 0), 2)
    bg = ff[1:-1, 1:-1] == 2
    halo = (~bg) & cv2.dilate(bg.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool) \
        & (spread <= 14) & (lum >= 225)
    return ~bg & ~halo


def cut_sheet(path, name, head_x):
    sheet = np.asarray(Image.open(path).convert("RGB"))
    H, W = sheet.shape[:2]
    fg = fg_mask(sheet)
    fg[:95, :head_x] = False
    fg8 = fg.astype(np.uint8)
    dil = cv2.dilate(fg8, cv2.getStructuringElement(cv2.MORPH_RECT, (7, 3)))
    n, lbl, st, _ = cv2.connectedComponentsWithStats(dil, 8)

    blobs = []
    for i in range(1, n):
        x, y, w, h, area = st[i]
        if area < 400 or h < 40 or w < 30:
            continue
        blobs.append((i, int(x), int(y), int(w), int(h), int(area)))

    rows = ce.split_rows(blobs)
    if len(rows) != ROWS:
        raise RuntimeError("%s: найдено %d полос вместо 8" % (name, len(rows)))

    frames, counts = [], []
    for row in rows:
        row.sort(key=lambda b: b[1])
        if len(row) > COLS:
            row = sorted(row, key=lambda b: -b[5])[:COLS]
            row.sort(key=lambda b: b[1])
        counts.append(len(row))
        line = []
        for i, x, y, w, h, area in row:
            x0, y0 = max(0, x - 3), max(0, y - 3)
            x1, y1 = min(W, x + w + 3), min(H, y + h + 3)
            sub = sheet[y0:y1, x0:x1]
            a = (fg[y0:y1, x0:x1] & (lbl[y0:y1, x0:x1] == i)).astype(np.uint8) * 255
            rgba = np.dstack([sub, a])
            rgba = ce.drop_specks(rgba)
            ink = rgba[..., 3] > 0
            ys, xs = np.where(ink)
            if len(xs) == 0:
                line.append(None)
                continue
            crop = rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
            line.append(Image.fromarray(crop, "RGBA"))
        frames.append(line)

    all_frames = [f for row in frames for f in row if f is not None]
    max_h = max(f.height for f in all_frames)
    max_w = max(f.width for f in all_frames)
    MAXW = CELL - PAD * 2
    sc = min(ART_H / max_h, MAXW / max_w)

    atlas = Image.new("RGBA", (CELL * COLS, CELL * ROWS), (0, 0, 0, 0))
    max_nh = 0
    for r, row in enumerate(frames):
        for c, im in enumerate(row):
            if im is None:
                continue
            nw, nh = max(1, round(im.width * sc)), max(1, round(im.height * sc))
            im2 = im.resize((nw, nh), Image.LANCZOS)
            ox = c * CELL + (CELL - nw) // 2
            oy = r * CELL + CELL - PAD - nh
            atlas.paste(im2, (ox, oy), im2)
            max_nh = max(max_nh, nh)
    return atlas, counts, max_nh


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    meta = json.load(open(META, encoding="utf-8"))
    for stem, (name, head_x) in JOBS.items():
        path = os.path.join(ce.SHEETS, stem + ".jpeg")
        atlas, counts, idle = cut_sheet(path, name, head_x)
        dst = os.path.join(CHARS, name + ".png")
        atlas.save(dst)
        meta["chars"][name] = {
            "ext": "png", "file": name + ".png",
            "cols": COLS, "rows": ROWS, "cell": CELL, "idle": idle,
            "cw": CELL, "ch": CELL, "pad": PAD,
            "anims": ce.anims(counts, idle),
        }
        bg = Image.new("RGBA", atlas.size, (58, 104, 58, 255))
        bg.alpha_composite(atlas)
        bg.convert("RGB").save(os.path.join(OUT, "enemy_atlas_" + name + ".png"))
        print("%-10s кадры %-22s idle %d" % (name, counts, idle))
    json.dump(meta, open(META, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("meta обновлён:", len(JOBS), "записей")


if __name__ == "__main__":
    main()
