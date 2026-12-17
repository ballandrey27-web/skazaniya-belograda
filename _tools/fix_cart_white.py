# -*- coding: utf-8 -*-
"""Убирает белые «бумажные» контуры у спрайтов телеги.

Листы нарисованы на белой бумаге. Фоновый вырез снял бумагу по краю, но между
оглоблями и тенью остались замкнутые белые полосы — в игре они читаются как
белый контур вокруг телеги.

Скрипт удаляет только замкнутые почти-белые компоненты (площадь 4..900 px),
не касающиеся края картинки. Крупные светлые участки дерева и серая тень
остаются нетронутыми.
"""
import os
import shutil

import cv2
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORLD = os.path.join(ROOT, "game", "assets", "world")
BACKUP = os.path.join(ROOT, "_tools", "out", "cart_backup")
PREVIEW = os.path.join(ROOT, "_tools", "out")

CARTS = ["cart_intact.png", "cart_aged.png", "cart_damaged.png", "cart_ruined.png"]

WHITE_MIN = 226       # «бумага» — почти белая
WHITE_SPREAD = 30     # и нейтральная по цвету
AREA_MIN, AREA_MAX = 4, 900


def clean(path):
    im = Image.open(path).convert("RGBA")
    a = np.array(im)
    rgb = a[:, :, :3].astype(int)
    al = a[:, :, 3]
    mx = rgb.max(axis=2)
    mn = rgb.min(axis=2)
    white = ((mn >= WHITE_MIN) & ((mx - mn) <= WHITE_SPREAD) & (al > 0)).astype(np.uint8)
    if not white.any():
        return 0
    n, lbl, stats, _ = cv2.connectedComponentsWithStats(white, 8)
    h, w = white.shape
    kill = np.zeros_like(white)
    for i in range(1, n):
        x, y, cw, ch, area = stats[i]
        if area < AREA_MIN or area > AREA_MAX:
            continue
        # белое, касающееся края картинки, — обычный фон, его уже сняли
        if x == 0 or y == 0 or x + cw >= w or y + ch >= h:
            continue
        kill |= (lbl == i).astype(np.uint8)
    if not kill.any():
        return 0
    a[kill > 0] = (0, 0, 0, 0)
    Image.fromarray(a).save(path, optimize=True)
    return int(kill.sum())


def preview(name):
    src = Image.open(os.path.join(WORLD, name)).convert("RGBA")
    bak = Image.open(os.path.join(BACKUP, name)).convert("RGBA")
    bg = Image.new("RGBA", (src.width * 2 + 12, src.height), (58, 104, 58, 255))
    bg.alpha_composite(bak, (0, 0))
    bg.alpha_composite(src, (src.width + 12, 0))
    bg.convert("RGB").resize((bg.width * 3, bg.height * 3), Image.NEAREST).save(
        os.path.join(PREVIEW, "cart_%s.png" % name.replace(".png", "")))


def main():
    os.makedirs(BACKUP, exist_ok=True)
    for name in CARTS:
        path = os.path.join(WORLD, name)
        if not os.path.isfile(path):
            print("missing:", name)
            continue
        bak = os.path.join(BACKUP, name)
        if not os.path.isfile(bak):
            shutil.copy2(path, bak)
        px = clean(path)
        print("%-20s removed %d px" % (name, px))
        preview(name)
    print("backup:", BACKUP)


if __name__ == "__main__":
    main()
