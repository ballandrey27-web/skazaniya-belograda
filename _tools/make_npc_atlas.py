# -*- coding: utf-8 -*-
"""Сборка NPC-атласа из листа художника 6x4 на клетчатой бумаге.

Использование:
  python _tools/make_npc_atlas.py --src <sheet.jpeg> --name <atlas>

Результат: _tools/out/atlas_<name>.png (182x182 кадры), превью на траве
и полосы рядов для проверки. В игру ничего не пишет — копирование вручную.
"""
import argparse
import os

import cv2
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "_tools", "out")
COLS, ROWS = 6, 4
CELL = 182
BASE_Y = 175
CENTER_X = CELL // 2
MARGIN = 4


def is_name_plate(x, y, w, h, W, H):
    """Пергаментная плашка с именем: широкая, низкая и прижата к верху листа.
    Кадры персонажей всегда вытянуты вверх (h > w), поэтому плашку выдаёт
    горизонтальная пропорция w > h * 1.2 (у новых листов она бывает уже
    0.1 ширины листа, поэтому порог по W не используем)."""
    return y < H * 0.2 and h < H * 0.15 and w > h * 1.2


def segment(sheet):
    """Фон убираем в два прохода, чтобы не продырявить седые волосы:
    1) заливка от края по светло-серым пикселям (бумага + линии сетки);
    2) точечно только чистая бумага (lum >= 236), не трогая блики волос.
    Остаются 24 крупнейших объекта — по одному на кадр."""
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

    # Нарисованная тень под ногами — светлая нейтральная, в нижней четверти
    # кадра. Обувь и посох тёплые/тёмные, их не задеваем.
    n0, lbl0, st0, _ = cv2.connectedComponentsWithStats(fg.astype(np.uint8), 8)
    for i in range(1, n0):
        x, y, w, h, area = st0[i]
        if area < 2000:
            continue
        yy = y + int(h * 0.74)
        sub = (spread[yy:y + h, x:x + w] <= 14) & (lum[yy:y + h, x:x + w] >= 190)
        fg[yy:y + h, x:x + w] &= ~sub

    n, lbl, stats, _ = cv2.connectedComponentsWithStats(fg.astype(np.uint8), 8)
    keep = set()
    big = []
    for i in range(1, n):
        x, y, w, h, area = stats[i]
        if area < 800:
            continue
        # Плашка с именем обгоняет кадры по площади — иначе она вытеснит
        # одного персонажа из 24.
        if is_name_plate(x, y, w, h, fg.shape[1], fg.shape[0]):
            continue
        big.append(i)
    big.sort(key=lambda i: -stats[i][4])
    keep.update(big[:COLS * ROWS])
    out = np.zeros_like(fg)
    for i in keep:
        out[lbl == i] = True
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", required=True)
    ap.add_argument("--name", required=True)
    ap.add_argument("--side-row", type=int, default=3, help="ряд, смотрящий влево")
    ap.add_argument("--mirror-side", action="store_true")
    args = ap.parse_args()

    os.makedirs(OUT, exist_ok=True)
    sheet = np.array(Image.open(args.src).convert("RGB"))
    H, W = sheet.shape[:2]
    fg = segment(sheet)

    n, lbl, stats, _ = cv2.connectedComponentsWithStats(fg.astype(np.uint8), 8)
    comps = []
    for i in range(1, n):
        x, y, w, h, area = stats[i]
        if area < 2000:
            continue
        # Пергаментная плашка с именем — широкая и низкая полоса у верха
        # листа. Она крупнее иных кадров и иначе вытесняет одного из них
        # из общего списка 24 объектов — выбрасываем её до отбора.
        if is_name_plate(x, y, w, h, W, H):
            continue
        comps.append((int(x), int(y), int(w), int(h), int(area)))

    rows = [[] for _ in range(ROWS)]
    for b in comps:
        cy = b[1] + b[3] / 2
        r = min(ROWS - 1, max(0, int(cy / (H / ROWS))))
        rows[r].append(b)

    atlas = Image.new("RGBA", (COLS * CELL, ROWS * CELL), (0, 0, 0, 0))
    heights = {r: [] for r in range(ROWS)}
    for r in range(ROWS):
        # В ряд могут попасть тени/мусор — берём 6 крупнейших по площади.
        frames = sorted(rows[r], key=lambda b: -b[4])[:COLS]
        frames.sort(key=lambda b: b[0] + b[2] / 2)
        if len(frames) != COLS:
            raise SystemExit("ряд %d: найдено %d кадров" % (r, len(frames)))
        print("row", r, "bboxes", [(b[0], b[2], b[3]) for b in frames])
        for c, (x, y, w, h, area) in enumerate(frames):
            heights[r].append(h)
            x0, y0 = max(0, x - MARGIN), max(0, y - MARGIN)
            x1, y1 = min(W, x + w + MARGIN), min(H, y + h + MARGIN)
            crop = fg[y0:y1, x0:x1]
            rgb = sheet[y0:y1, x0:x1]
            if r == args.side_row and args.mirror_side:
                crop = crop[:, ::-1]
                rgb = rgb[:, ::-1]
            # Опора — ступни/низ посоха в нижней части кадра, а не центр
            # bbox: посох торчит вбок и иначе качает тело между кадрами.
            k = max(10, int(h * 0.16))
            sub = crop[-k:]
            ys, xs = np.nonzero(sub)
            anchor = float(np.median(xs)) + 0.5 if len(xs) else (x - x0 + w / 2)
            rgba = np.dstack([rgb, crop.astype(np.uint8) * 255])
            frame = Image.fromarray(rgba)
            px = int(round(CENTER_X - anchor))
            py = BASE_Y - h - MARGIN
            atlas.alpha_composite(frame, (c * CELL + px, r * CELL + py))

    idle = int(heights[0][0])
    print("idle (row0 frame0)", idle, "atlas", atlas.size)

    atlas_path = os.path.join(OUT, "atlas_%s.png" % args.name)
    atlas.save(atlas_path, optimize=True)
    print("saved", atlas_path)

    # Превью на траве.
    bg = Image.new("RGBA", atlas.size, (58, 104, 58, 255))
    bg.alpha_composite(atlas)
    bg.convert("RGB").resize((atlas.width * 2, atlas.height * 2), Image.LANCZOS).save(
        os.path.join(OUT, "%s_atlas_preview.png" % args.name))

    # Каждый ряд отдельной полосой, кадры вплотную.
    for r in range(ROWS):
        strip = Image.new("RGBA", (COLS * CELL, CELL), (58, 104, 58, 255))
        strip.alpha_composite(atlas.crop((0, r * CELL, COLS * CELL, (r + 1) * CELL)))
        strip.convert("RGB").save(os.path.join(OUT, "%s_row%d.png" % (args.name, r)))


if __name__ == "__main__":
    main()
