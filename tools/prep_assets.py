# -*- coding: utf-8 -*-
"""Готовит картинки из ChatGPT (или другого генератора) для игры.

Убирает ровный фон, если прозрачности нет, режет листы на отдельные кадры, выравнивает кадры
персонажей по ногам, складывает всё в папку ассетов игры и пишет meta.json с размерами.

    python -X utf8 tools/prep_assets.py [--config tools/assets.json] [--debug папка] [--only имя ...]

--debug  папка для проверочных листов (кадры на ярко-розовом фоне: сразу видно огрехи вырезания)
--only   обработать только названные персонажи / листы / объекты (остальное в meta.json сохраняется)

Что резать, описано в tools/assets.json. Все разделы необязательные:
  "src": "Картинки", "out": "game/assets"
  "chars":     {"hero": ["кусок имени файла", 300]}       лист персонажа, сетка 3x2, смотрит вправо:
                                                           стоит, шаг A, шаг B, замах, удар, повержен; 300 — высота стоячей позы
               {"boss": ["кусок", 340, 4, 2]}             своя сетка: столбцы, строки
  "sheets":    {"world": ["кусок", 0.8, ["tree", "rock", "..."], 3, 2]}   лист объектов: масштаб, имена слева направо
                                                           сверху вниз, сетка (по умолчанию 3x2)
  "singles":   {"world/house": ["кусок", 0.8]}            одна картинка — один объект
  "icons":     ["кусок", ["fire", "ice", "..."], 4, 4, 128]   лист иконок: имена, сетка, сторона квадрата
  "portraits": ["кусок", ["hero", "boss", "..."], 3, 2, 300]  лист портретов: имена, сетка, высота
  "images":    {"title.jpg": "кусок"}                     картинка целиком (фон заставки), без вырезания
«Кусок имени файла» — любая часть названия, по которой файл находится однозначно (регистр не важен).
"""
import argparse
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EXTS = ('.png', '.webp', '.jpg', '.jpeg')
SRC = OUT = DEBUG = None


def fill(given, defaults):
    """Необязательные хвостовые параметры: чего не дали, берётся из defaults."""
    return [given[i] if i < len(given) else d for i, d in enumerate(defaults)]


def find(part, src=None):
    src = src or SRC
    hits = [f for f in sorted(os.listdir(src)) if part.lower() in f.lower() and f.lower().endswith(EXTS)]
    if len(hits) != 1:
        raise SystemExit(f'Нужен ровно один файл с «{part}» в папке {src}, найдено: {hits or "ничего"}')
    return os.path.join(src, hits[0])


def load_rgba(path):
    """Картинка как RGBA. Если прозрачности нет, вырезает ровный фон (серый, белый, любой однотонный)."""
    im = Image.open(path)
    arr = np.array(im.convert('RGBA'))
    if im.mode == 'RGBA' and (arr[..., 3] < 10).mean() > 0.05:
        return arr
    rgb = arr[..., :3].astype(np.int16)
    edge = np.concatenate([rgb[:6].reshape(-1, 3), rgb[-6:].reshape(-1, 3),
                           rgb[:, :6].reshape(-1, 3), rgb[:, -6:].reshape(-1, 3)])
    bg = np.median(edge, axis=0)
    dist = np.abs(rgb - bg).max(axis=2)
    # фон ровный: в окне 5x5 почти нет перепадов
    gray = rgb.mean(axis=2)
    local_range = ndimage.maximum_filter(gray, 5) - ndimage.minimum_filter(gray, 5)
    cand = (dist <= 16) & (local_range <= 14)
    lab, _ = ndimage.label(cand)
    border = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    bgmask = np.isin(lab, border[border > 0])
    # замкнутые «окна» фона (между рукой и телом, внутри лука)
    tight = (dist <= 9) & (local_range <= 8) & ~bgmask
    lab2, n2 = ndimage.label(tight)
    if n2:
        areas = ndimage.sum(tight, lab2, np.arange(1, n2 + 1))
        bgmask |= np.isin(lab2, np.nonzero(areas >= 150)[0] + 1)
    # фон чуть расширяем: съедает кайму сглаживания
    bgmask = ndimage.binary_dilation(bgmask, iterations=2)
    fg = ~bgmask
    lab3, n3 = ndimage.label(fg)
    if n3:
        areas = ndimage.sum(fg, lab3, np.arange(1, n3 + 1))
        fg = np.isin(lab3, np.nonzero(areas >= 40)[0] + 1)
    alpha = ndimage.gaussian_filter(fg.astype(np.float32), 0.7)
    alpha = np.clip((alpha - 0.25) / 0.5, 0, 1)
    arr[..., 3] = (alpha * 255).astype(np.uint8)
    return arr


def bleed(arr):
    """Красит прозрачные пиксели цветом ближайшего непрозрачного: без тёмной каймы в игре."""
    solid = arr[..., 3] >= 200
    if not solid.any():
        return arr
    idx = ndimage.distance_transform_edt(~solid, return_distances=False, return_indices=True)
    out = arr.copy()
    weak = arr[..., 3] < 200
    out[..., :3][weak] = arr[..., :3][idx[0][weak], idx[1][weak]]
    return out


def resize(arr, scale):
    """Уменьшение с учётом прозрачности (без ореолов)."""
    if abs(scale - 1) < 1e-3:
        return arr
    h, w = arr.shape[:2]
    nw, nh = max(1, round(w * scale)), max(1, round(h * scale))
    f = arr.astype(np.float32) / 255
    f[..., :3] *= f[..., 3:4]
    pm = Image.fromarray((f * 255).astype(np.uint8), 'RGBA').resize((nw, nh), Image.LANCZOS)
    g = np.array(pm).astype(np.float32) / 255
    a = np.maximum(g[..., 3:4], 1e-4)
    g[..., :3] = np.clip(g[..., :3] / a, 0, 1)
    return (g * 255).astype(np.uint8)


def crop(arr):
    ys, xs = np.nonzero(arr[..., 3] > 20)
    if len(ys) == 0:
        raise SystemExit('На картинке ничего не осталось после вырезания фона')
    return arr[ys.min(): ys.max() + 1, xs.min(): xs.max() + 1]


def split(arr, cols, rows):
    """Режет лист на cols*rows кусков. Мелкие отдельные детали (упавшее оружие)
    уходят к ближайшему крупному куску."""
    h, w = arr.shape[:2]
    mask = arr[..., 3] > 50
    lab, n = ndimage.label(ndimage.binary_dilation(mask, iterations=3))
    idxs = np.arange(1, n + 1)
    areas = ndimage.sum(mask, lab, idxs)
    cents = ndimage.center_of_mass(mask, lab, idxs)
    boxes = ndimage.find_objects(lab)
    seeds = {}
    for i in np.argsort(-areas):
        if areas[i] < 400:
            continue
        cy, cx = cents[i]
        cell = (min(rows - 1, int(cy / (h / rows))), min(cols - 1, int(cx / (w / cols))))
        if cell not in seeds:
            seeds[cell] = i
    if len(seeds) != cols * rows:
        raise SystemExit(f'Не нашёл все {cols * rows} кусков (сетка {cols}x{rows}), нашёл клетки {sorted(seeds)}. '
                         'Обычно это значит, что фигуры на листе слиплись или сетка другая.')
    groups = {c: [i] for c, i in seeds.items()}
    seed_ids = set(seeds.values())

    def gap(a, b):
        dy = max(0, max(a[0].start, b[0].start) - min(a[0].stop, b[0].stop))
        dx = max(0, max(a[1].start, b[1].start) - min(a[1].stop, b[1].stop))
        return np.hypot(dx, dy)

    for i in range(n):
        if i in seed_ids or areas[i] < 60:
            continue
        best = min(seeds, key=lambda c: gap(boxes[i], boxes[seeds[c]]))
        groups[best].append(i)
    parts = []
    for r in range(rows):
        for c in range(cols):
            ids = [i + 1 for i in groups[(r, c)]]
            m = np.isin(lab, ids)
            ys, xs = np.nonzero(m & mask)
            y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
            part = arr[y0:y1, x0:x1].copy()
            part[..., 3] = np.where(m[y0:y1, x0:x1], part[..., 3], 0)
            parts.append(part)
    return parts


def save(arr, path, quality=90):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    Image.fromarray(bleed(arr), 'RGBA').save(path, 'WEBP', quality=quality, method=6, exact=True)


def feet_x(frame):
    """Где стоят ноги: середина нижней полоски кадра."""
    a = frame[..., 3] > 80
    h = a.shape[0]
    band = a[int(h * 0.9):]
    xs = np.nonzero(band.any(axis=0))[0]
    if len(xs) == 0:
        return a.shape[1] / 2
    cols = band.sum(axis=0)
    return float((np.arange(band.shape[1]) * cols).sum() / cols.sum())


def build_char(name, part, idle_px, meta, cols=3, rows=2):
    frames = split(load_rgba(find(part)), cols, rows)
    scale = idle_px / frames[0].shape[0]
    frames = [resize(f, scale) for f in frames]
    anchors = []
    for k, f in enumerate(frames):
        w = f.shape[1]
        if k == 4:
            # удар: тело завалено вперёд, якорь по ногам, но не дальше середины кадра
            ax = min(feet_x(f), w * 0.5)
        elif k == 5:
            ax = w / 2                      # лежит
        else:
            ax = feet_x(f)
        anchors.append(ax)
    pad = 6
    half = max(max(ax, f.shape[1] - ax) for ax, f in zip(anchors, frames))
    cw = int(np.ceil(half)) * 2 + pad * 2
    ch = max(f.shape[0] for f in frames) + pad * 2
    atlas = np.zeros((ch * rows, cw * cols, 4), np.uint8)
    for k, (f, ax) in enumerate(zip(frames, anchors)):
        cx, cy = (k % cols) * cw, (k // cols) * ch
        x = cx + cw // 2 - int(round(ax))
        y = cy + ch - pad - f.shape[0]
        atlas[y:y + f.shape[0], x:x + f.shape[1]] = f
    save(atlas, os.path.join(OUT, 'chars', name + '.webp'))
    meta.setdefault('chars', {})[name] = {'cw': cw, 'ch': ch, 'idle': idle_px, 'pad': pad, 'cols': cols, 'rows': rows}
    return atlas


def build_sheet(key, part, scale, names, meta, cols=3, rows=2):
    parts = split(load_rgba(find(part)), cols, rows)
    out = []
    for nm, p in zip(names, parts):
        p = resize(p, scale)
        save(p, os.path.join(OUT, key, nm + '.webp'))
        meta.setdefault(key, {})[nm] = {'w': int(p.shape[1]), 'h': int(p.shape[0])}
        out.append(p)
    return out


def debug_sheet(name, images, per_row=6):
    if not DEBUG:
        return
    th = 300
    tiles = []
    for im in images:
        bg = Image.new('RGBA', (im.shape[1], im.shape[0]), (255, 0, 255, 255))
        bg.alpha_composite(Image.fromarray(im, 'RGBA'))
        t = bg.convert('RGB')
        t.thumbnail((640, th))
        tiles.append(t)
    rows = [tiles[i:i + per_row] for i in range(0, len(tiles), per_row)]
    w = max(sum(t.width + 6 for t in r) for r in rows)
    sheet = Image.new('RGB', (w, (th + 6) * len(rows)), (30, 30, 30))
    for ri, r in enumerate(rows):
        x = 0
        for t in r:
            sheet.paste(t, (x, ri * (th + 6)))
            x += t.width + 6
    sheet.save(os.path.join(DEBUG, f'dbg_{name}.jpg'), quality=88)


def debug_char(name, atlas, m):
    """Лист персонажа с сеткой: голубая линия — середина кадра (ноги), жёлтая — земля."""
    if not DEBUG:
        return
    im = Image.fromarray(atlas, 'RGBA')
    bg = Image.new('RGBA', im.size, (255, 0, 255, 255))
    bg.alpha_composite(im)
    d = ImageDraw.Draw(bg)
    for c in range(m['cols']):
        for r in range(m['rows']):
            x = c * m['cw'] + m['cw'] // 2
            y = (r + 1) * m['ch'] - m['pad']
            d.line([x, r * m['ch'], x, y], fill=(0, 255, 255, 255))
            d.line([c * m['cw'], y, (c + 1) * m['cw'], y], fill=(255, 255, 0, 255))
    t = bg.convert('RGB')
    t.thumbnail((1500, 760))
    t.save(os.path.join(DEBUG, f'dbg_char_{name}.jpg'), quality=86)


def main():
    global SRC, OUT, DEBUG
    ap = argparse.ArgumentParser(description='Нарезка картинок для игры')
    ap.add_argument('--config', default=os.path.join(ROOT, 'tools', 'assets.json'))
    ap.add_argument('--debug', default=None)
    ap.add_argument('--only', nargs='*', default=None)
    a = ap.parse_args()
    cfg = json.load(open(a.config, encoding='utf-8'))
    SRC = os.path.join(ROOT, cfg.get('src', 'Картинки'))
    OUT = os.path.join(ROOT, cfg.get('out', 'game/assets'))
    DEBUG = a.debug
    if DEBUG:
        os.makedirs(DEBUG, exist_ok=True)
    os.makedirs(OUT, exist_ok=True)
    meta_path = os.path.join(OUT, 'meta.json')
    meta = json.load(open(meta_path, encoding='utf-8')) if os.path.exists(meta_path) else {}
    want = lambda n: a.only is None or n in a.only   # noqa: E731

    for name, spec in cfg.get('chars', {}).items():
        if name.startswith('_') or not want(name):
            continue
        part, px, *grid = spec
        cols, rows = fill(grid, [3, 2])
        atlas = build_char(name, part, px, meta, cols, rows)
        m = meta['chars'][name]
        debug_char(name, atlas, m)
        print(f'{name:10s} кадр {m["cw"]}x{m["ch"]}  лист {atlas.shape[1]}x{atlas.shape[0]}')
    for key, spec in cfg.get('sheets', {}).items():
        if key.startswith('_') or not want(key):
            continue
        part, scale, names, *grid = spec
        cols, rows = fill(grid, [3, 2])
        parts = build_sheet(key, part, scale, names, meta, cols, rows)
        debug_sheet(key, parts)
        print(f'{key:10s}', ', '.join(f'{n} {meta[key][n]["w"]}x{meta[key][n]["h"]}' for n in names))
    singles = []
    for key, spec in cfg.get('singles', {}).items():
        if key.startswith('_') or not want(key):
            continue
        part, scale = spec[0], (spec[1] if len(spec) > 1 else 1.0)
        sheet, nm = key.split('/')
        p = resize(crop(load_rgba(find(part))), scale)
        save(p, os.path.join(OUT, sheet, nm + '.webp'))
        meta.setdefault(sheet, {})[nm] = {'w': int(p.shape[1]), 'h': int(p.shape[0])}
        singles.append(p)
        print(f'{key:10s} {p.shape[1]}x{p.shape[0]}')
    if singles:
        debug_sheet('singles', singles)
    if cfg.get('icons') and want('icons'):
        part, names, *rest = cfg['icons']
        cols, rows, side_px = fill(rest, [4, 4, 128])
        outs = []
        for nm, p in zip(names, split(load_rgba(find(part)), cols, rows)):
            side = max(p.shape[:2])
            sq = np.zeros((side, side, 4), np.uint8)
            y, x = (side - p.shape[0]) // 2, (side - p.shape[1]) // 2
            sq[y:y + p.shape[0], x:x + p.shape[1]] = p
            sq = resize(sq, side_px / side)
            save(sq, os.path.join(OUT, 'icons', nm + '.webp'), 92)
            meta.setdefault('icons', {})[nm] = {'w': side_px, 'h': side_px}
            outs.append(sq)
        debug_sheet('icons', outs, 8)
        print('icons     ', len(outs))
    if cfg.get('portraits') and want('portraits'):
        part, names, *rest = cfg['portraits']
        cols, rows, hpx = fill(rest, [3, 2, 300])
        outs = []
        for nm, p in zip(names, split(load_rgba(find(part)), cols, rows)):
            p = resize(p, hpx / p.shape[0])
            save(p, os.path.join(OUT, 'portraits', nm + '.webp'), 92)
            meta.setdefault('portraits', {})[nm] = {'w': int(p.shape[1]), 'h': int(p.shape[0])}
            outs.append(p)
        debug_sheet('portraits', outs)
        print('portraits ', len(outs))
    for dst, part in cfg.get('images', {}).items():
        if dst.startswith('_') or not want(dst):
            continue
        im = Image.open(find(part))
        os.makedirs(os.path.dirname(os.path.join(OUT, dst)) or OUT, exist_ok=True)
        if dst.lower().endswith(('.jpg', '.jpeg')):
            im.convert('RGB').save(os.path.join(OUT, dst), quality=88)
        else:
            im.save(os.path.join(OUT, dst))
        print(f'{dst:10s} {im.width}x{im.height}')
    with open(meta_path, 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)
    total = sum(os.path.getsize(os.path.join(dp, fn)) for dp, _, fns in os.walk(OUT) for fn in fns)
    print(f'Готово. Всего в папке ассетов: {total / 1e6:.1f} МБ')
    if DEBUG:
        print('Проверочные листы:', DEBUG)


if __name__ == '__main__':
    if sys.version_info < (3, 8):
        raise SystemExit('Нужен Python 3.8 или новее')
    main()
