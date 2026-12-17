# -*- coding: utf-8 -*-
"""Собирает новый атлас Кота-Баюна из двух листов Gemini.

Лист 1 — покой/ходьба: 6 кадров × 4 направления (вниз, вверх, влево, вправо).
Лист 2 — атака: 5 кадров × 4 направления в том же порядке.

Кадры на листах нарисованы на светлой клетчатой бумаге. Скрипт вырезает фон
(бумага + линии сетки), удаляет обрывки соседних кадров по краям ячейки и
собирает атлас 6×8 ячеек 96×130, сохраняя выравнивание кадров по ногам.
"""
import os
import shutil

import cv2
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHARS = os.path.join(ROOT, "game", "assets", "chars")
OUT = os.path.join(ROOT, "_tools", "out")
SRC1 = r"C:\Users\serge\Downloads\Gemini_Generated_Image_4n2b2g4n2b2g4n2b.jpeg"
SRC2 = r"C:\Users\serge\Downloads\Gemini_Generated_Image_4n3qfl4n3qfl4n3q.jpeg"

CW, CH = 96, 130          # ячейка атласа
COLS, ROWS = 6, 8
BG = np.array([242, 243, 245])
BG_TOL = 26               # насколько цвет может отличаться от бумаги
EDGE_SPEC = 400           # мусор у края ячейки меньше этого — выкидываем

# границы ячеек на исходном листе (подобраны по просветам между кадрами)
X0, DX, Y0, DY, SRC_W, SRC_H = 338, 133, 35, 179, 133, 179


def cut_cell(sheet, col, row):
    x = X0 + col * DX
    y = Y0 + row * DY
    return sheet[y:y + SRC_H, x:x + SRC_W].copy()


def background_mask(rgb):
    dist = np.abs(rgb - BG).max(axis=2)
    cand = (dist < BG_TOL).astype(np.uint8)
    n, lbl = cv2.connectedComponents(cand, 8)
    h, w = cand.shape
    ids = np.unique(np.concatenate([lbl[0], lbl[-1], lbl[:, 0], lbl[:, -1]]))
    ids = ids[ids != 0]          # 0 — не бумага (сам рисунок), его не трогаем
    border = np.zeros(n, bool)
    border[ids] = True
    bg = border[lbl]
    return bg


def clean_cell(rgb):
    lum = rgb.mean(axis=2)
    spread = rgb.max(axis=2).astype(int) - rgb.min(axis=2).astype(int)
    # Нарисованная тень-эллипс под лапами: игра рисует свою, а на траве эта
    # светлая клякса выглядит как снег. Убираем только ниже подошв и сразу
    # заливаем бумагой, чтобы вторым проходом ушла и бумага между ног.
    ys = np.arange(rgb.shape[0])[:, None]
    shadow = (ys >= 143) & (lum >= 165) & (spread <= 45)
    work = rgb.copy()
    work[shadow] = BG.astype(np.uint8)
    bg = background_mask(work)
    fg = (~bg).astype(np.uint8)
    # Бумага, зажатая между ног: фон не может до неё дотянуться, но в игре она
    # читается как белая полоска. Убираем только участки ровно цвета бумаги.
    paper = (np.abs(work.astype(int) - BG).max(axis=2) < BG_TOL) & (~bg)
    n, lbl, stats, _ = cv2.connectedComponentsWithStats(paper.astype(np.uint8), 8)
    for i in range(1, n):
        x, y, w, h, area = stats[i]
        if area < 6 or area > 300:
            continue
        m = work[lbl == i].mean(axis=0)
        if np.abs(m - BG).max() <= 16:
            fg[lbl == i] = 0
    # Светлые просветы между лапами (бумага с лёгким жёлтым оттенком JPEG).
    pl = ((lum >= 205) & (spread <= 30)).astype(np.uint8)
    pl[bg] = 0
    n, lbl, stats, _ = cv2.connectedComponentsWithStats(pl, 8)
    for i in range(1, n):
        x, y, w, h, area = stats[i]
        if area < 8 or area > 500 or y < 90:
            continue
        ml = lum[lbl == i].mean()
        if 225 <= ml <= 245:
            fg[lbl == i] = 0
    # Тонкие серые линии бумажной сетки над головой и под лапами: целые
    # компоненты, чтобы в игре не оставалось светлых чёрточек и крестиков.
    neutral = ((lum >= 155) & (spread <= 18) & (rgb[:, :, 2] >= rgb[:, :, 0] + 2)).astype(np.uint8)
    neutral[bg] = 0
    n, lbl, stats, _ = cv2.connectedComponentsWithStats(neutral, 8)
    for i in range(1, n):
        x, y, w, h, area = stats[i]
        if area < 6 or area > 900:
            continue
        if y <= 45 or y >= 112:
            fg[lbl == i] = 0
    # Обрывки чужого оружия у краёв и светлые обрезки бумажной сетки.
    n, lbl, stats, _ = cv2.connectedComponentsWithStats(fg, 8)
    h, w = fg.shape
    kill = np.zeros_like(fg)
    for i in range(1, n):
        x, y, cw, ch, area = stats[i]
        touches = x == 0 or y == 0 or x + cw >= w or y + ch >= h
        m = lum[lbl == i].mean()
        sp = spread[lbl == i].mean()
        if area < 60 and m >= 200 and sp <= 25:
            kill |= (lbl == i).astype(np.uint8)      # искры JPEG и точки сетки
        elif area < 40 and m >= 180 and y >= 100:
            kill |= (lbl == i).astype(np.uint8)      # светлые чёрточки у лап
        elif area < 250 and 190 <= m <= 242 and sp <= 20:
            kill |= (lbl == i).astype(np.uint8)      # обрезки бумажной сетки
        elif touches and area < EDGE_SPEC:
            kill |= (lbl == i).astype(np.uint8)      # чужое оружие у края
    fg[kill > 0] = 0
    rgba = np.dstack([rgb, (fg * 255).astype(np.uint8)])
    return rgba


def main():
    os.makedirs(OUT, exist_ok=True)
    sheets = [np.array(Image.open(p).convert("RGB")) for p in (SRC1, SRC2)]
    atlas = Image.new("RGBA", (CW * COLS, CH * ROWS), (0, 0, 0, 0))

    for row in range(ROWS):
        sheet = sheets[0] if row < 4 else sheets[1]
        src_row = row % 4
        for col in range(COLS):
            cell = Image.fromarray(clean_cell(cut_cell(sheet, col, src_row)))
            cell = cell.resize((CW, CH), Image.LANCZOS)
            atlas.alpha_composite(cell, (col * CW, row * CH))

    target = os.path.join(CHARS, "cat_bayun.png")
    backup = os.path.join(OUT, "cat_bayun_old.png")
    if os.path.isfile(target) and not os.path.isfile(backup):
        shutil.copy2(target, backup)
    atlas.save(target, optimize=True)
    print("atlas:", target, atlas.size)

    # Превью на тёмно-зелёном фоне: видно прозрачность и чистоту краёв.
    bg = Image.new("RGBA", atlas.size, (58, 104, 58, 255))
    bg.alpha_composite(atlas)
    bg.convert("RGB").resize((atlas.width * 2, atlas.height * 2), Image.NEAREST).save(
        os.path.join(OUT, "cat_atlas_preview.png"))
    for r in range(ROWS):
        row_img = atlas.crop((0, r * CH, atlas.width, (r + 1) * CH))
        row_bg = Image.new("RGBA", row_img.size, (58, 104, 58, 255))
        row_bg.alpha_composite(row_img)
        row_bg.convert("RGB").resize((row_img.width * 3, row_img.height * 3), Image.NEAREST).save(
            os.path.join(OUT, "cat_row%d.png" % r))
    print("preview:", os.path.join(OUT, "cat_atlas_preview.png"))


if __name__ == "__main__":
    main()
