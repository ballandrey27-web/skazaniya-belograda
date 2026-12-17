# -*- coding: utf-8 -*-
"""Готовит нарисованные плитки земли (трава, дорога, камень): квадрат нужного размера, без видимого шва.

    python -X utf8 tools/prep_ground.py [--config tools/assets.json]

Берёт раздел "ground" из tools/assets.json:  {"grass": "кусок имени файла", "dirt": "..."}
и кладёт результат в <папка ассетов>/ground/<имя>.jpg. Проверяет, сходятся ли края плитки;
если шов заметен, сглаживает его. Печатает средний цвет каждой плитки: по нему удобно
подбирать цвет травинок, тумана и подсветки.
"""
import argparse
import json
import os
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from prep_assets import ROOT, find  # noqa: E402


def seam(a):
    """Во сколько раз перепад на стыке краёв больше обычного перепада между соседними столбцами и строками."""
    inner_x = np.abs(a[:, 1:] - a[:, :-1]).mean() + 1e-6
    inner_y = np.abs(a[1:] - a[:-1]).mean() + 1e-6
    return np.abs(a[:, 0] - a[:, -1]).mean() / inner_x, np.abs(a[0] - a[-1]).mean() / inner_y


def heal(a, band):
    """Сдвигает плитку на полразмера и закрашивает шов в центре смесью с несдвинутой копией."""
    h, w, _ = a.shape
    s = np.roll(a, (h // 2, w // 2), axis=(0, 1))          # швы теперь крестом по центру
    yy, xx = np.mgrid[0:h, 0:w]
    d = np.minimum(np.abs(xx - w / 2), np.abs(yy - h / 2)) / band
    m = np.clip(d, 0, 1)[..., None]
    m = m * m * (3 - 2 * m)
    return s * m + a * (1 - m)


def main():
    ap = argparse.ArgumentParser(description='Плитки земли для игры')
    ap.add_argument('--config', default=os.path.join(ROOT, 'tools', 'assets.json'))
    a = ap.parse_args()
    cfg = json.load(open(a.config, encoding='utf-8'))
    src = os.path.join(ROOT, cfg.get('src', 'Картинки'))
    out = os.path.join(ROOT, cfg.get('out', 'game/assets'), 'ground')
    size = int(cfg.get('ground_size', 1024))
    tiles = {k: v for k, v in cfg.get('ground', {}).items() if not k.startswith('_')}
    if not tiles:
        raise SystemExit('В tools/assets.json нет раздела "ground" с плитками')
    os.makedirs(out, exist_ok=True)
    for key, part in tiles.items():
        im = Image.open(find(part, src)).convert('RGB').resize((size, size), Image.LANCZOS)
        arr = np.asarray(im).astype(np.float32)
        sx, sy = seam(arr)
        fixed = ''
        if max(sx, sy) > 1.6:
            arr = heal(arr, size * 0.07)
            fixed = ' -> шов сглажен, стало %.2f / %.2f' % seam(arr)
        dst = os.path.join(out, key + '.jpg')
        Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).save(dst, quality=86, optimize=True, subsampling=1)
        avg = arr.reshape(-1, 3).mean(0) / 255
        print('%-8s шов %.2f / %.2f%s  средний цвет [%.3f, %.3f, %.3f]  %d КБ'
              % (key, sx, sy, fixed, avg[0], avg[1], avg[2], os.path.getsize(dst) // 1024))


if __name__ == '__main__':
    main()
