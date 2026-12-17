# -*- coding: utf-8 -*-
"""Убирает замкнутые белые «бумажные» вырезы в атласах животных.

Исходные листы нарисованы на белой бумаге. Фоновый flood-fill снимает бумагу,
которая связана с краем, но не трогает белую бумагу, зажатую между ногами и
под брюхом — в игре она выглядит как белая дыра вокруг/внутри зверя.

Скрипт работает по ячейкам атласа: удаляет только небольшие замкнутые
белые компоненты (площадь 6..900 px), не касающиеся края ячейки. Крупные
светлые участки шерсти (например, у белой козы или курицы) остаются.
"""
import glob
import os
import shutil

import cv2
import numpy as np
from PIL import Image

CHARS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "game", "assets", "chars")
BACKUP = os.path.join(os.path.dirname(os.path.abspath(__file__)), "out", "chars_backup_animals")

ANIMALS = [
    "goat_spotted.png", "goat_white.png", "goat_shaggy.png",
    "hen_brown.png", "hen_white.png", "rooster.png",
    "hare_grey.png", "hedgehog.png",
    "cow_brown.png", "cow_pale.png", "cow_red.png",
]

CELL = 128
COW_CELL = 208

# Порог «бумаги»: почти белый и нейтральный по цвету.
WHITE_MIN = 232
WHITE_SPREAD = 24
AREA_MIN, AREA_MAX = 6, 900


def clean_cell(cell):
    """Возвращает число удалённых пикселей в одной ячейке."""
    r, g, b, a = cell[:, :, 0], cell[:, :, 1], cell[:, :, 2], cell[:, :, 3]
    mx = np.maximum(np.maximum(r, g), b)
    mn = np.minimum(np.minimum(r, g), b)
    white = ((mn >= WHITE_MIN) & ((mx.astype(np.int16) - mn.astype(np.int16)) <= WHITE_SPREAD) &
             (a > 180)).astype(np.uint8)
    if not white.any():
        return 0
    n, lbl, stats, _ = cv2.connectedComponentsWithStats(white, 8)
    h, w = white.shape
    kill = np.zeros_like(white)
    for i in range(1, n):
        x, y, cw, ch, area = stats[i]
        if area < AREA_MIN or area > AREA_MAX:
            continue
        # бумага с края ячейки — это обычный фон, его уже снял flood-fill
        if x == 0 or y == 0 or x + cw >= w or y + ch >= h:
            continue
        kill |= (lbl == i).astype(np.uint8)
    if not kill.any():
        return 0
    # Захватываем 1 px антиалиасинга по краю выреза, иначе остаётся светлая кромка.
    kill = cv2.dilate(kill, np.ones((3, 3), np.uint8), iterations=1)
    cell[kill > 0] = (0, 0, 0, 0)
    return int(kill.sum())


def process(path):
    im = Image.open(path).convert("RGBA")
    arr = np.array(im)
    h, w = arr.shape[:2]
    cell = COW_CELL if os.path.basename(path).startswith("cow_") else CELL
    if w % cell or h % cell:
        print("skip (bad grid):", os.path.basename(path), im.size)
        return 0
    total = 0
    for ry in range(h // cell):
        for cx in range(w // cell):
            sub = arr[ry * cell:(ry + 1) * cell, cx * cell:(cx + 1) * cell]
            total += clean_cell(sub)
    if total:
        Image.fromarray(arr).save(path, optimize=True)
    return total


def main():
    os.makedirs(BACKUP, exist_ok=True)
    fixed = 0
    for name in ANIMALS:
        path = os.path.join(CHARS, name)
        if not os.path.isfile(path):
            print("missing:", name)
            continue
        bak = os.path.join(BACKUP, name)
        if not os.path.isfile(bak):
            shutil.copy2(path, bak)
        px = process(path)
        if px:
            fixed += 1
            print("fixed %-20s removed %d px" % (name, px))
        else:
            print("clean %-20s" % name)
    print("done: %d atlas(es) updated; backup in %s" % (fixed, BACKUP))


if __name__ == "__main__":
    main()
