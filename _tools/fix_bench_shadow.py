# -*- coding: utf-8 -*-
"""Убирает нарисованную светло-серую тень и бумажные обрезки у скамеек.

Скамейки нарисованы на клетчатой бумаге с серой тенью под сиденьем. В игре
эта тень читается как белые пятна на траве, поэтому удаляем нейтральные
светлые пиксели, оставляя тёплую древесину, камни и тёмные опоры.
"""
import os
import shutil

import cv2
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORLD = os.path.join(ROOT, "game", "assets", "world")
OUT = os.path.join(ROOT, "_tools", "out")
NAMES = ["bench_intact", "bench_aged", "bench_damaged", "bench_ruined"]


def main():
    os.makedirs(OUT, exist_ok=True)
    for name in NAMES:
        path = os.path.join(WORLD, name + ".png")
        backup = os.path.join(OUT, name + "_old.png")
        if not os.path.isfile(backup):
            shutil.copy2(path, backup)
        im = Image.open(path).convert("RGBA")
        a = np.array(im)
        rgb = a[:, :, :3].astype(int)
        al = a[:, :, 3]
        lum = rgb.mean(axis=2)
        spread = rgb.max(axis=2) - rgb.min(axis=2)
        # Серая тень и светлая бумага: нейтральный цвет без тёплого оттенка.
        shadow = (al > 0) & (lum >= 165) & (spread <= 11)
        # Совсем светлые обрезки бумаги (иногда с лёгким синим оттенком).
        paper = (al > 0) & (lum >= 205) & (spread <= 24)
        a[:, :, 3][shadow | paper] = 0
        removed = int((shadow | paper).sum())
        # Тонкие синевато-серые линии бумажной сетки: удаляем их целыми
        # компонентами, дерево и камни тёплые и под фильтр не попадают.
        grid = ((a[:, :, 3] > 0) & (lum >= 155) & (spread <= 16) & (rgb[:, :, 2] >= rgb[:, :, 0] + 3)).astype(np.uint8)
        n, lbl, stats, _ = cv2.connectedComponentsWithStats(grid, 8)
        for i in range(1, n):
            x, y, w, h, area = stats[i]
            if area <= 400 and max(w, h) <= 80:
                a[:, :, 3][lbl == i] = 0
                removed += int(area)
        Image.fromarray(a).save(path, optimize=True)
        print(name, "removed", removed)
        bg = Image.new("RGBA", im.size, (58, 104, 58, 255))
        bg.alpha_composite(Image.fromarray(a))
        bg.convert("RGB").resize((im.width * 2, im.height * 2), Image.NEAREST).save(
            os.path.join(OUT, name + "_preview.png"))


if __name__ == "__main__":
    main()
