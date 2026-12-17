import json
import os
from collections import deque

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance

ROOT = r"D:\My Game Ai"
ASSETS = os.path.join(ROOT, "game", "assets")
WORLD = os.path.join(ASSETS, "world")
CHARS = os.path.join(ASSETS, "chars")
TMP = os.path.join(ROOT, "_tools", "out", "new_assets")
META_PATH = os.path.join(ASSETS, "meta.json")
os.makedirs(TMP, exist_ok=True)

ATTACH = os.path.join(ROOT, "_tools", "out", "attach")
SHEETS = {
    "houses": os.path.join(ATTACH, "36_d5c26dad.jpg"),
    "merchant": os.path.join(ATTACH, "34_d0bf69bb.jpg"),
    "girl": os.path.join(ATTACH, "33_3c56eca8.jpg"),
    "veg": os.path.join(ATTACH, "35_79bbbb2b.jpg"),
    "chicken": os.path.join(ATTACH, "18_b45ecab9.jpg"),
    "rabbit": os.path.join(ATTACH, "19_10a8c556.jpg"),
}

meta = json.load(open(META_PATH, encoding="utf-8"))
cache = {}


def sheet(name):
    if name not in cache:
        cache[name] = np.asarray(Image.open(SHEETS[name]).convert("RGB")).astype(np.int16)
    return cache[name]


def paper_mask(sub):
    mx = sub.max(2)
    mn = sub.min(2)
    return (mn >= 172) & ((mx - mn) <= 42)


def flood_bg(cand):
    h, w = cand.shape
    bg = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if cand[y, x]:
                bg[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if cand[y, x] and not bg[y, x]:
                bg[y, x] = True
                q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and cand[ny, nx] and not bg[ny, nx]:
                bg[ny, nx] = True
                q.append((ny, nx))
    return bg


def extract(name, box, pad=3):
    arr = sheet(name)
    H, W = arr.shape[:2]
    x0, y0, x1, y1 = box
    x0, y0 = max(0, x0), max(0, y0)
    x1, y1 = min(W - 1, x1), min(H - 1, y1)
    sub = arr[y0:y1 + 1, x0:x1 + 1]
    h, w = sub.shape[:2]
    # рамка бумаги вокруг точного bbox: по ней заливка находит весь внешний фон,
    # не задевая соседние спрайты с листа
    canvas = np.full((h + pad * 2, w + pad * 2, 3), 243, dtype=np.int16)
    canvas[pad:pad + h, pad:pad + w] = sub
    bg = flood_bg(paper_mask(canvas))
    alpha = np.where(bg, 0, 255).astype(np.uint8)
    rgba = np.dstack([canvas.astype(np.uint8), alpha])
    ink = rgba[..., 3] > 0
    ys, xs = np.where(ink)
    if not len(xs):
        return None
    crop = rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    return Image.fromarray(crop, "RGBA")


def spans(v, gap=3, min_len=8):
    idx = np.where(v)[0]
    if not len(idx):
        return []
    out = []
    a = b = idx[0]
    for i in idx[1:]:
        if i - b <= gap:
            b = i
        else:
            out.append((int(a), int(b)))
            a = b = i
    out.append((int(a), int(b)))
    return [s for s in out if s[1] - s[0] + 1 >= min_len]


def merge_to(sp, cols, W):
    sp = list(sp)
    while len(sp) > cols:
        gaps = [sp[i + 1][0] - sp[i][1] for i in range(len(sp) - 1)]
        i = int(np.argmin(gaps))
        sp[i] = (sp[i][0], sp[i + 1][1])
        del sp[i + 1]
    if len(sp) < cols:
        sp = [(int(i * W / cols), int((i + 1) * W / cols) - 1) for i in range(cols)]
    return sp


def main_run(band):
    rows = band.any(1)
    runs = []
    a = None
    for i, v in enumerate(rows):
        if v and a is None:
            a = i
        elif not v and a is not None:
            runs.append([a, i - 1])
            a = None
    if a is not None:
        runs.append([a, len(rows) - 1])
    # склеиваем близкие полосы (стебли, лапы, тени), затем берём самую массивную
    merged = []
    for r in runs:
        if merged and r[0] - merged[-1][1] <= 3:
            merged[-1][1] = r[1]
        else:
            merged.append(r)
    if not merged:
        return 0, band.shape[0] - 1
    best = max(merged, key=lambda r: int(band[r[0]:r[1] + 1].sum()))
    return best[0], best[1]


def drop_inner_paper(im, cell=128, cols=8, rows=2):
    """Снимает белую бумагу, зажатую между ногами/под брюхом (не крупные белые участки шерсти)."""
    arr = np.array(im)
    for ry in range(rows):
        for cx in range(cols):
            c = arr[ry * cell:(ry + 1) * cell, cx * cell:(cx + 1) * cell]
            r, g, b, a = c[:, :, 0], c[:, :, 1], c[:, :, 2], c[:, :, 3]
            mx = np.maximum(np.maximum(r, g), b)
            mn = np.minimum(np.minimum(r, g), b)
            white = ((mn >= 232) & ((mx.astype(np.int16) - mn.astype(np.int16)) <= 24) &
                     (a > 180)).astype(np.uint8)
            if not white.any():
                continue
            n, lbl, stats, _ = cv2.connectedComponentsWithStats(white, 8)
            kill = np.zeros_like(white)
            for i in range(1, n):
                x, y, w, h, area = stats[i]
                if area < 6 or area > 900:
                    continue
                if x == 0 or y == 0 or x + w >= cell or y + h >= cell:
                    continue
                kill |= (lbl == i).astype(np.uint8)
            if not kill.any():
                continue
            kill = cv2.dilate(kill, np.ones((3, 3), np.uint8), iterations=1)
            c[kill > 0] = (0, 0, 0, 0)
    return Image.fromarray(arr)


def row_boxes(name, cols, rows):
    arr = sheet(name)
    H, W = arr.shape[:2]
    fg = ~flood_bg(paper_mask(arr))
    hh = H / rows
    out = []
    for r in range(rows):
        y0, y1 = int(r * hh), int((r + 1) * hh)
        sp = merge_to(spans(fg[y0:y1].any(0)), cols, W)
        boxes = []
        for x0, x1 in sp:
            band = fg[y0:y1, x0:x1 + 1]
            ry0, ry1 = main_run(band)
            inner = band[ry0:ry1 + 1]
            xs = np.where(inner.any(0))[0]
            if not len(xs):
                boxes.append(None)
                continue
            boxes.append((x0 + int(xs.min()), y0 + int(ry0), x0 + int(xs.max()), y0 + int(ry1)))
        out.append(boxes)
    return out


def strip(frames, cols, cell, art_h, pad, rows=1):
    frames = [f for f in frames if f is not None]
    maxh = max(f.height for f in frames)
    sc = min(art_h / maxh, min((cell - 2 * pad) / f.width for f in frames))
    canvas = Image.new("RGBA", (cell * cols, cell * rows), (0, 0, 0, 0))
    for i, im in enumerate(frames):
        nw, nh = max(1, round(im.width * sc)), max(1, round(im.height * sc))
        im = im.resize((nw, nh), Image.LANCZOS)
        ox = (i % cols) * cell + (cell - nw) // 2
        oy = (i // cols) * cell + cell - pad - nh
        canvas.paste(im, (ox, oy), im)
    return canvas


def preview(im, name, bg=(46, 52, 60)):
    out = Image.new("RGB", im.size, bg)
    out.paste(im, (0, 0), im)
    out.save(os.path.join(TMP, name + ".png"))


def save_world(key, im):
    im.save(os.path.join(WORLD, key + ".png"))
    meta.setdefault("world", {})[key] = {"ext": "png", "w": im.width, "h": im.height}
    preview(im, "world_" + key)


def save_char(name, im, m):
    im.save(os.path.join(CHARS, name + ".png"))
    meta.setdefault("chars", {})[name] = m
    preview(im, "char_" + name)


def faded(im, sat, bright, tint=None):
    rgb = im.convert("RGB")
    rgb = ImageEnhance.Color(rgb).enhance(sat)
    rgb = ImageEnhance.Brightness(rgb).enhance(bright)
    if tint:
        ov = Image.new("RGB", rgb.size, tint)
        rgb = Image.blend(rgb, ov, 0.12)
    out = rgb.convert("RGBA")
    out.putalpha(im.getchannel("A"))
    return out


# ---------- NPC: Ясна и купец ----------
NPC_ART_H = 168
NPC_CELL = 182
NPC_PAD = 6
for name in ("girl", "merchant"):
    boxes = row_boxes(name, 6, 1)[0]
    frames = [extract(name, b) for b in boxes]
    im = strip(frames, 6, NPC_CELL, NPC_ART_H, NPC_PAD, 1)
    save_char(name, im, {
        "ext": "png", "file": name + ".png", "cols": 6, "rows": 1,
        "cell": NPC_CELL, "idle": NPC_ART_H, "cw": NPC_CELL, "ch": NPC_CELL, "pad": NPC_PAD,
        "anims": {
            "idle": {"row": 0, "count": 1, "fps": 1, "loop": True},
            "walkDown": {"row": 0, "count": 6, "fps": 8, "loop": True},
            "walkUp": {"row": 0, "count": 6, "fps": 8, "loop": True},
            "walkSide": {"row": 0, "count": 6, "fps": 8, "loop": True},
        },
    })

# ---------- Растительность: 9 хвойных, 9 лиственных, 9 кустов, 9 камышей ----------
VEG = [("conifer", 0), ("deciduous", 1), ("bush", 2), ("reeds", 3)]
veg_boxes = row_boxes("veg", 9, 4)
veg_heights = {}
for prefix, r in VEG:
    for i, box in enumerate(veg_boxes[r]):
        if not box:
            continue
        im = extract("veg", box)
        if im is None:
            continue
        key = f"{prefix}_{i}"
        save_world(key, im)
        veg_heights[key] = im.height

# Базовые ключи (на них ссылаются старые сцены) берём из новых листов
BASE_WORLD = {
    "conifer_intact": ("conifer_2", 1.0),
    "conifer_aged": ("conifer_6", 0.93),
    "conifer_damaged": ("conifer_7", 0.82),
    "conifer_ruined": ("conifer_8", 0.68),
    "deciduous_intact": ("deciduous_6", 1.0),
    "deciduous_aged": ("deciduous_1", 0.93),
    "deciduous_damaged": ("deciduous_7", 0.82),
    "deciduous_ruined": ("deciduous_8", 0.68),
    "bush_intact": ("bush_0", 1.0),
    "bush_aged": ("bush_1", 0.95),
    "bush_damaged": ("bush_3", 0.85),
    "bush_ruined": ("bush_7", 0.7),
    "reeds_intact": ("reeds_0", 1.0),
    "reeds_aged": ("reeds_4", 0.95),
    "reeds_damaged": ("reeds_5", 0.85),
    "reeds_ruined": ("reeds_6", 0.72),
}
for base, (src, mul) in BASE_WORLD.items():
    im = Image.open(os.path.join(WORLD, src + ".png")).convert("RGBA")
    if mul != 1.0:
        im = faded(im, 0.8, mul)
    save_world(base, im)

# ---------- Дома: 9 построек ----------
house_boxes = row_boxes("houses", 3, 3)
buildings = {}
for r in range(3):
    for c in range(3):
        im = extract("houses", house_boxes[r][c])
        buildings[(r, c)] = im

HOUSE_MAP = {
    # ключ: (ряд, колонка, оттенок)
    "big_house_a_intact": (0, 0, None),          # резной терем — дом старосты
    "house_log_intact": (0, 1, None),            # бревенчатая изба
    "house_white_thatch_intact": (0, 2, None),   # белая хата с крыльцом
    "house_farm_intact": (1, 0, None),           # амбар с сеном
    "mill_intact": (1, 1, None),                 # мельница
    "well_intact": (1, 2, None),                 # колодец
    "house_log_porch_intact": (2, 0, None),      # изба с плетнём
    "house_porch_intact": (2, 1, None),          # маленькая избушка
    "smithy_intact": (2, 2, None),               # каменная кузница
    "house_sod_intact": (2, 1, (96, 112, 64)),   # та же избушка, но мшистая
    "house_big_thatch_intact": (0, 2, (150, 116, 66)),  # белая хата в тёплом тоне
    "big_house_b_intact": (0, 2, None),          # пасека — белая хата
    "barn_intact": (1, 0, None),
    "elderhouse_intact": (0, 0, None),
}
for key, (r, c, tint) in HOUSE_MAP.items():
    im = buildings[(r, c)]
    if tint:
        im = faded(im, 0.9, 0.93, tint)
    save_world(key, im)

# Старые состояния домов: бережно тонируем новые постройки
HOUSE_KEYS = [k for k in HOUSE_MAP if k.endswith("_intact")]
for key in HOUSE_KEYS:
    base = key[:-len("_intact")]
    im = Image.open(os.path.join(WORLD, key + ".png")).convert("RGBA")
    save_world(base + "_aged", faded(im, 0.78, 0.9))
    save_world(base + "_damaged", faded(im, 0.6, 0.78))
    save_world(base + "_ruined", faded(im, 0.42, 0.63))

# ---------- Животные: 8 кадров + ряд ходьбы ----------
ANIM_CELL = 128
ANIM_ART_H = 96
ANIM_PAD = 6
chicken_boxes = row_boxes("chicken", 8, 6)
rabbit_boxes = row_boxes("rabbit", 8, 3)

ANIMALS = {
    # имя: (лист, ряд, кадр покоя, кадры ходьбы, высота в мире)
    "hen_brown": ("chicken", 0, 0, [0, 1], 0.8),
    "hen_white": ("chicken", 0, 2, [2], 0.82),
    "rooster": ("chicken", 1, 0, [0, 1], 0.98),
    "hare_grey": ("rabbit", 0, 0, [3, 4, 7], 0.62),
    "goat_white": ("rabbit", 1, 2, [3, 4], 1.34),
    "goat_spotted": ("rabbit", 1, 0, [0, 1], 1.3),
    "goat_shaggy": ("rabbit", 1, 5, [5, 1], 1.3),
    "hedgehog": ("chicken", 3, 0, [0, 1, 2], 0.48),
}
animal_heights = {}
for name, (sheet_name, row, idle_f, walk, h) in ANIMALS.items():
    boxes = (chicken_boxes if sheet_name == "chicken" else rabbit_boxes)[row]
    frames = [extract(sheet_name, b) for b in boxes]
    frames = [f for f in frames if f is not None]
    # ряд 0 — все кадры листа, ряд 1 — выбранные кадры ходьбы
    row1 = [frames[i] if i < len(frames) else None for i in walk]
    # общая шкала по всем кадрам, чтобы зверь не «дышал» размером
    maxh = max(f.height for f in frames)
    sc = min(ANIM_ART_H / maxh, min((ANIM_CELL - 2 * ANIM_PAD) / f.width for f in frames))
    canvas = Image.new("RGBA", (ANIM_CELL * 8, ANIM_CELL * 2), (0, 0, 0, 0))

    def place(im, col, rowi):
        nw, nh = max(1, round(im.width * sc)), max(1, round(im.height * sc))
        im2 = im.resize((nw, nh), Image.LANCZOS)
        ox = col * ANIM_CELL + (ANIM_CELL - nw) // 2
        oy = rowi * ANIM_CELL + ANIM_CELL - ANIM_PAD - nh
        canvas.paste(im2, (ox, oy), im2)

    # кадр покоя — первым, чтобы idle всегда брал frame 0
    ordered = [frames[idle_f]] + [f for i, f in enumerate(frames) if i != idle_f]
    for i, f in enumerate(ordered[:8]):
        place(f, i, 0)
    for i, f in enumerate(row1):
        if f is not None:
            place(f, i, 1)
    # кадр покоя ставим первым в ряду 1? Нет: idle берёт row 0 + нужный кадр.
    canvas = drop_inner_paper(canvas, ANIM_CELL, 8, 2)
    save_char(name, canvas, {
        "ext": "png", "file": name + ".png", "cols": 8, "rows": 2,
        "cell": ANIM_CELL, "idle": ANIM_ART_H, "cw": ANIM_CELL, "ch": ANIM_CELL, "pad": ANIM_PAD,
        "anims": {
            "idle": {"row": 0, "count": 1, "fps": 1, "loop": True},
            "walkDown": {"row": 1, "count": max(1, len(row1)), "fps": 9, "loop": True},
            "walkUp": {"row": 1, "count": max(1, len(row1)), "fps": 9, "loop": True},
            "walkSide": {"row": 1, "count": max(1, len(row1)), "fps": 9, "loop": True},
            "run": {"row": 1, "count": max(1, len(row1)), "fps": 11, "loop": True},
        },
    })
    animal_heights[name] = h

# ---------- Коровы: один кадр из старых спрайтов, но теперь они ходят ----------
COW_CELL = 208
COW_ART_H = 150
COW_PAD = 4
for name in ("cow_brown", "cow_red", "cow_pale"):
    src = Image.open(os.path.join(WORLD, name + ".png")).convert("RGBA")
    canvas = Image.new("RGBA", (COW_CELL, COW_CELL), (0, 0, 0, 0))
    sc = min(COW_ART_H / src.height, (COW_CELL - 2 * COW_PAD) / src.width)
    im2 = src.resize((round(src.width * sc), round(src.height * sc)), Image.LANCZOS)
    canvas.paste(im2, ((COW_CELL - im2.width) // 2, COW_CELL - COW_PAD - im2.height), im2)
    save_char(name, canvas, {
        "ext": "png", "file": name + ".png", "cols": 1, "rows": 1,
        "cell": COW_CELL, "idle": COW_ART_H, "cw": COW_CELL, "ch": COW_CELL, "pad": COW_PAD,
        "anims": {
            "idle": {"row": 0, "count": 1, "fps": 1, "loop": True},
            "walkDown": {"row": 0, "count": 1, "fps": 1, "loop": True},
            "walkUp": {"row": 0, "count": 1, "fps": 1, "loop": True},
            "walkSide": {"row": 0, "count": 1, "fps": 1, "loop": True},
        },
    })

# ---------- записываем meta и вспомогательные данные ----------
json.dump(meta, open(META_PATH, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
json.dump({"veg": veg_heights, "animals": animal_heights}, open(os.path.join(TMP, "heights.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)
print("done")
print("veg heights:", veg_heights)
print("animal heights:", animal_heights)
