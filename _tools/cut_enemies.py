# -*- coding: utf-8 -*-
"""Нарезка листов противников 1344x756 (8 рядов) в атласы 6x8.

Лист художника: 8 полос сверху вниз — вниз, вверх, вправо, влево,
атака вниз, атака вверх, атака вправо, атака влево. В полосах ходьбы
5-6 кадров, в атаках 5. У Змея Горыныча по 5 кадров и нет подписей строк.

Фон — бумага в клетку, поэтому обычный segment() из make_npc_atlas.py
сливает кадры. Здесь фон = светлые малонасыщенные пиксели, связные с
краем листа (flood fill); внутренние светлые блики остаются. Подписи
строк — мелкий текст (h < 40), шапка с именем вырезается прямоугольником.

Атлас: cell 192, кадры масштабируются единым коэффициентом на существо
(чтобы пропорции поз не разъезжались), прижаты к низу ячейки.
"""
import glob
import json
import os
import shutil
import sys
from collections import deque

import cv2
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHEETS = os.path.join(ROOT, "_tools", "out", "sheets_2026-12-16")
OUT = os.path.join(ROOT, "_tools", "out")
CHARS = os.path.join(ROOT, "game", "assets", "chars")
META = os.path.join(ROOT, "game", "assets", "meta.json")
PREV = os.path.join(OUT, "prev_2026-12-16", "enemies")

CELL = 192
ART_H = 176
PAD = 6
COLS = 6
ROWS = 8

# файл листа -> имя атласа (лист 6 — дубль 5, пропускаем)
SHEET_MAP = {
    "enemy_00": "knight",
    "enemy_01": "leshy",
    "enemy_02": "upyr",
    "enemy_03": "mushroom",
    "enemy_04": "shishiga",
    "enemy_05": "stump",
    "enemy_07": "spirit",
    "enemy_08": "baba_yaga",
    "enemy_09": "dragon",
}

sys.stdout.reconfigure(encoding="utf-8")


def fg_mask(sheet):
    rgb = sheet.astype(np.int16)
    lum = rgb.mean(axis=2)
    spread = rgb.max(axis=2) - rgb.min(axis=2)
    ink = ((spread > 38) | (lum < 168)).astype(np.uint8)
    # Тонкий контур существа может быть разорван сглаживанием — наращиваем
    # «чернила» на 1 px, чтобы заливка фона не протекла внутрь (духи, бледные
    # тела). Заливка идёт по «бумаге», а не по контуру.
    ink = cv2.dilate(ink, cv2.getStructuringElement(cv2.MORPH_RECT, (3, 3)))
    paper = (1 - ink).astype(np.uint8)
    h, w = paper.shape
    ff = cv2.copyMakeBorder(paper, 1, 1, 1, 1, cv2.BORDER_CONSTANT, value=1)
    cv2.floodFill(ff, np.zeros((h + 4, w + 4), np.uint8), (0, 0), 2)
    bg = ff[1:-1, 1:-1] == 2
    # убираем светлую кайму бумаги, которую оставил нарост контура
    halo = (~bg) & cv2.dilate(bg.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool) \
        & (spread <= 14) & (lum >= 225)
    return ~bg & ~halo


def split_rows(blobs):
    """8 полос по разрывам в y-центрах кадров."""
    blobs = sorted(blobs, key=lambda b: b[2] + b[4] / 2.0)
    cys = [b[2] + b[4] / 2.0 for b in blobs]
    gaps = sorted(((cys[i + 1] - cys[i], i) for i in range(len(cys) - 1)), reverse=True)
    cuts = sorted(i for _, i in gaps[:ROWS - 1])
    rows, start = [], 0
    for c in cuts:
        rows.append(blobs[start:c + 1])
        start = c + 1
    rows.append(blobs[start:])
    return rows


def drop_specks(rgba, min_px=50):
    h, w = rgba.shape[:2]
    alpha = rgba[..., 3] > 0
    n, lbl, st, _ = cv2.connectedComponentsWithStats(alpha.astype(np.uint8), 8)
    for i in range(1, n):
        if st[i, 4] < min_px:
            rgba[lbl == i, 3] = 0
    return rgba


def cut_sheet(path, name):
    sheet = np.asarray(Image.open(path).convert("RGB"))
    H, W = sheet.shape[:2]
    fg = fg_mask(sheet)
    # шапка с именем/HP: её правый край заходит дальше всего у духа,
    # у мухомора первый кадр ближе к краю, у Змея шапка самая короткая
    if name == "dragon":
        head_x = 260
    elif name == "mushroom":
        head_x = 380
    else:
        head_x = 420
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

    rows = split_rows(blobs)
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
            # bbox расширяем на 3 px, но альфу берём только у своей компоненты
            x0, y0 = max(0, x - 3), max(0, y - 3)
            x1, y1 = min(W, x + w + 3), min(H, y + h + 3)
            sub = sheet[y0:y1, x0:x1]
            a = (fg[y0:y1, x0:x1] & (lbl[y0:y1, x0:x1] == i)).astype(np.uint8) * 255
            rgba = np.dstack([sub, a])
            rgba = drop_specks(rgba)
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


def anims(counts, idle):
    walk, atk = counts[0], counts[4]
    def walk_def(row, fps=8):
        return {"row": row, "count": counts[row], "fps": fps, "loop": True}
    def atk_def(row, fps=10):
        return {"row": row, "count": counts[row], "fps": fps, "loop": False}
    return {
        "idle": {"row": 0, "count": 1, "fps": 4, "loop": True},
        "walkDown": walk_def(0),
        "walkUp": walk_def(1),
        "walkSide": walk_def(3),
        "runDown": walk_def(0, 11),
        "runUp": walk_def(1, 11),
        "runSide": walk_def(3, 11),
        "run": walk_def(3, 11),
        "attackDown": atk_def(4),
        "attackUp": atk_def(5),
        "attackSide": atk_def(7),
        "attack": atk_def(4),
        "cast": atk_def(4, 8),
        "death": {"row": 0, "count": 1, "fps": 1, "loop": False},
    }


def main():
    os.makedirs(PREV, exist_ok=True)
    meta = json.load(open(META, encoding="utf-8"))
    report = []
    for stem, name in SHEET_MAP.items():
        path = os.path.join(SHEETS, stem + ".jpeg")
        atlas, counts, idle = cut_sheet(path, name)
        dst = os.path.join(CHARS, name + ".png")
        if os.path.exists(dst):
            bak = os.path.join(PREV, name + ".png")
            if not os.path.exists(bak):
                shutil.copy2(dst, bak)
        atlas.save(dst)
        prev = meta["chars"].get(name)
        meta["chars"][name] = {
            "ext": "png", "file": name + ".png",
            "cols": COLS, "rows": ROWS, "cell": CELL, "idle": idle,
            "cw": CELL, "ch": CELL, "pad": PAD,
            "anims": anims(counts, idle),
        }
        report.append((name, counts, idle, prev.get("cols") if prev else None,
                       prev.get("rows") if prev else None))
        # превью на зелёном фоне
        bg = Image.new("RGBA", atlas.size, (58, 104, 58, 255))
        bg.alpha_composite(atlas)
        bg.convert("RGB").save(os.path.join(OUT, "enemy_atlas_" + name + ".png"))
        print("%-10s кадры %-22s idle %d" % (name, counts, idle))

    json.dump(meta, open(META, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("meta обновлён:", len(SHEET_MAP), "записей")


if __name__ == "__main__":
    main()
