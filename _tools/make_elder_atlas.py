# -*- coding: utf-8 -*-
"""Сборка атласа Старосты из листа художника (6 кадров x 4 направления).

Источник — клетчатая бумага Gemini 1344x756: 6 колонок x 4 ряда.
  ряд 0 — лицом вниз, ряд 1 — спиной, ряд 2 — вбок (зеркалим, чтобы
  движок сам разворачивал вправо), ряд 3 — запасной боковой проход.
Фон, бумажная сетка, нарисованная тень и мелкий мусор удаляются.
Кадры ставятся на общий baseline, как у остальных NPC (182x182, футы на y=175).
"""
import os
import shutil

import cv2
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = r"C:\Users\serge\Downloads\Gemini_Generated_Image_vaka10vaka10vaka.jpeg"
DST = os.path.join(ROOT, "game", "assets", "chars", "elder.png")
OUT = os.path.join(ROOT, "_tools", "out")
COLS, ROWS = 6, 4
CELL = 182
BASE_Y = 175
CENTER_X = CELL // 2
MARGIN = 4


def paper_mask(rgb):
    lum = rgb.mean(axis=2)
    spread = rgb.max(axis=2) - rgb.min(axis=2)
    # Бумага и светлая сетка (214–246): пропускаем их заливкой от края.
    return (spread <= 12) & (lum >= 205)


def segment(sheet):
    rgb = sheet.astype(np.int16)
    mask = paper_mask(rgb).astype(np.uint8)
    h, w = mask.shape
    ff = mask.copy()
    cv2.floodFill(ff, np.zeros((h + 2, w + 2), np.uint8), (0, 0), 2)
    bg = ff == 2
    fg = ~bg
    lum = rgb.mean(axis=2)
    spread = rgb.max(axis=2) - rgb.min(axis=2)
    warm = rgb[:, :, 0] - rgb[:, :, 2]
    # Нарисованная тень под ногами: тёпло-серая и светлая. Убираем её
    # только в нижней части каждого персонажа, одежда и обувь теплее.
    n, lbl, stats, _ = cv2.connectedComponentsWithStats((fg).astype(np.uint8), 8)
    for i in range(1, n):
        x, y, w, h, area = stats[i]
        if area < 2000:
            continue
        y0 = y + int(h * 0.70)
        sub_fg = fg[y0:y + h, x:x + w]
        sub = (spread[y0:y + h, x:x + w] <= 26) & (lum[y0:y + h, x:x + w] >= 172) & (warm[y0:y + h, x:x + w] <= 24)
        fg[y0:y + h, x:x + w] &= ~sub
    # Мелкие точки JPEG/сетки.
    n, lbl, stats, _ = cv2.connectedComponentsWithStats(fg.astype(np.uint8), 8)
    for i in range(1, n):
        if stats[i][4] < 120:
            fg[lbl == i] = False
    return fg


def main():
    os.makedirs(OUT, exist_ok=True)
    sheet = np.array(Image.open(SRC).convert("RGB"))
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
    atlas = Image.new("RGBA", (COLS * CELL, ROWS * CELL), (0, 0, 0, 0))
    idle_h = []
    for r in range(ROWS):
        rows[r].sort(key=lambda b: b[0] + b[2] / 2)
        # Иногда в ряд попадает лишний тонкий артефакт — берём 6 крупнейших.
        frames = sorted(rows[r], key=lambda b: -b[4])[:COLS]
        frames.sort(key=lambda b: b[0] + b[2] / 2)
        if len(frames) != COLS:
            raise SystemExit("ряд %d: найдено %d кадров" % (r, len(frames)))
        row_center = float(np.median([b[0] + b[2] / 2 for b in frames]))
        print("row", r, "center", round(row_center, 1), "heights", [b[3] for b in frames])
        for c, (x, y, w, h, area) in enumerate(frames):
            idle_h.append(h)
            x0, y0 = x - MARGIN, y - MARGIN
            x1, y1 = x + w + MARGIN, y + h + MARGIN
            crop = fg[y0:y1, x0:x1]
            if r == 2:
                crop = crop[:, ::-1]
            rgb = sheet[y0:y1, x0:x1]
            if r == 2:
                rgb = rgb[:, ::-1]
            rgba = np.dstack([rgb, crop.astype(np.uint8) * 255])
            frame = Image.fromarray(rgba)
            px = int(round(CENTER_X + (x + w / 2 - row_center) - frame.width / 2))
            py = BASE_Y - h - MARGIN
            atlas.alpha_composite(frame, (c * CELL + px, r * CELL + py))
    shutil.copy2(DST, os.path.join(OUT, "elder_old.png")) if os.path.isfile(DST) else None
    atlas.save(DST, optimize=True)
    print("idle height", int(np.median(idle_h)), "atlas", atlas.size)
    print("saved", DST)

    # Превью на траве + проверка прозрачности.
    bg = Image.new("RGBA", atlas.size, (58, 104, 58, 255))
    bg.alpha_composite(atlas)
    bg.convert("RGB").resize((atlas.width * 2, atlas.height * 2), Image.LANCZOS).save(
        os.path.join(OUT, "elder_atlas_preview.png"))
    # Кадры в ряд для быстрой проверки направления.
    strip = Image.new("RGBA", (6 * 140, 2 * 200), (58, 104, 58, 255))
    for r in range(2):
        for c in range(6):
            cell = atlas.crop((c * CELL, r * CELL, (c + 1) * CELL, (r + 1) * CELL))
            strip.alpha_composite(cell, (c * 140, r * 200))
    strip.convert("RGB").save(os.path.join(OUT, "elder_walk_preview.png"))


if __name__ == "__main__":
    main()
