import json
import os
from collections import deque

import numpy as np
from PIL import Image, ImageDraw

ROOT = r"D:\My Game Ai"
ASSETS = os.path.join(ROOT, "game", "assets")
CHARS = os.path.join(ASSETS, "chars")
TMP = os.path.join(ROOT, "_tools", "out", "new_assets")
META_PATH = os.path.join(ASSETS, "meta.json")
os.makedirs(TMP, exist_ok=True)

DOWNLOADS = r"C:\Users\serge\Downloads"
SHEETS = {
    # имя листа: (файл, колонок, строк)
    "miller": (os.path.join(DOWNLOADS, "Gemini_Generated_Image_rmeg9zrmeg9zrmeg.jpeg"), 5, 4),
    "auka": (os.path.join(DOWNLOADS, "Gemini_Generated_Image_my3nadmy3nadmy3n.jpeg"), 5, 1),
    "mermaid": (os.path.join(DOWNLOADS, "Gemini_Generated_Image_my3nadmy3nadmy3n (1).jpeg"), 5, 1),
    "beekeeper": (os.path.join(DOWNLOADS, "Gemini_Generated_Image_fn1okufn1okufn1o.jpeg"), 5, 1),
    "hunter": (os.path.join(DOWNLOADS, "Gemini_Generated_Image_fn1okufn1okufn1o (1).jpeg"), 6, 1),
}

meta = json.load(open(META_PATH, encoding="utf-8"))
cache = {}


def sheet(name):
    if name not in cache:
        cache[name] = np.asarray(Image.open(SHEETS[name][0]).convert("RGB")).astype(np.int16)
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


def drop_shadow(im):
    """Убирает мягкую серую тень-эллипс под ногами: низконасыщенные серые пятна у нижней кромки."""
    if im is None:
        return None
    a = np.asarray(im).astype(np.int16)
    rgb, alpha = a[..., :3], a[..., 3]
    mx = rgb.max(2)
    mn = rgb.min(2)
    h, w = alpha.shape
    # тень: серый, светлый, малая насыщенность; ищем только в нижней трети спрайта
    shadow = (alpha > 0) & (mx - mn <= 22) & (mn > 150) & (mn < 232)
    ys = np.arange(h)[:, None]
    shadow &= ys > h * 0.62
    # остатки бумаги между ног и у кромки: почти белые/нейтральные пятна в самом низу
    paper = (alpha > 0) & (mn >= 188) & (mx - mn <= 34)
    paper &= ys > h * 0.76
    shadow |= paper
    # если «тень» слишком большая — не трогаем (это может быть светлая одежда)
    if shadow.mean() > 0.42:
        return im
    a[..., 3] = np.where(shadow, 0, alpha)
    m = a[..., 3] > 0
    ys, xs = np.where(m)
    if not len(xs):
        return im
    return Image.fromarray(a[ys.min():ys.max() + 1, xs.min():xs.max() + 1].astype(np.uint8), "RGBA")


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


def save_char(name, im, m):
    im.save(os.path.join(CHARS, name + ".png"))
    meta.setdefault("chars", {})[name] = m
    preview(im, "char_" + name)


NPC_CELL = 182
NPC_ART_H = 168
NPC_PAD = 6


def anims_single(count):
    return {
        "idle": {"row": 0, "count": 1, "fps": 1, "loop": True},
        "walkDown": {"row": 0, "count": count, "fps": 5, "loop": True},
        "walkUp": {"row": 0, "count": count, "fps": 5, "loop": True},
        "walkSide": {"row": 0, "count": count, "fps": 5, "loop": True},
        "run": {"row": 0, "count": count, "fps": 7, "loop": True},
    }


# ---------- Однорядные листы: Аука, Русалка, Пасечник, Ловчий ----------
SINGLE = {
    "auka": ("auka", 5),
    "mermaid": ("mermaid", 5),
    "beekeeper": ("beekeeper", 5),
    "hunter": ("hunter", 6),
}
for name, (sheet_name, cols) in SINGLE.items():
    boxes = row_boxes(sheet_name, cols, 1)[0]
    frames = [drop_shadow(extract(sheet_name, b)) for b in boxes]
    im = strip(frames, cols, NPC_CELL, NPC_ART_H, NPC_PAD, 1)
    save_char(name, im, {
        "ext": "png", "file": name + ".png", "cols": cols, "rows": 1,
        "cell": NPC_CELL, "idle": NPC_ART_H, "cw": NPC_CELL, "ch": NPC_CELL, "pad": NPC_PAD,
        "anims": anims_single(cols),
    })

# ---------- Мельник: 4 направления, по 5 кадров ----------
miller_boxes = row_boxes("miller", 5, 4)
miller_frames = []
for r in range(4):
    miller_frames.append([drop_shadow(extract("miller", b)) for b in miller_boxes[r]])

flat_frames = [f for row in miller_frames for f in row if f is not None]
maxh = max(f.height for f in flat_frames)
sc = min(NPC_ART_H / maxh, min((NPC_CELL - 2 * NPC_PAD) / f.width for f in flat_frames))
canvas = Image.new("RGBA", (NPC_CELL * 5, NPC_CELL * 4), (0, 0, 0, 0))
for r, row in enumerate(miller_frames):
    for c, im in enumerate(row):
        if im is None:
            continue
        nw, nh = max(1, round(im.width * sc)), max(1, round(im.height * sc))
        im2 = im.resize((nw, nh), Image.LANCZOS)
        ox = c * NPC_CELL + (NPC_CELL - nw) // 2
        oy = r * NPC_CELL + NPC_CELL - NPC_PAD - nh
        canvas.paste(im2, (ox, oy), im2)
save_char("miller", canvas, {
    "ext": "png", "file": "miller.png", "cols": 5, "rows": 4,
    "cell": NPC_CELL, "idle": NPC_ART_H, "cw": NPC_CELL, "ch": NPC_CELL, "pad": NPC_PAD,
    "anims": {
        "idle": {"row": 0, "count": 1, "fps": 1, "loop": True},
        "walkDown": {"row": 0, "count": 5, "fps": 6, "loop": True},
        "walkUp": {"row": 1, "count": 5, "fps": 6, "loop": True},
        "walkSide": {"row": 2, "count": 5, "fps": 6, "loop": True},
        "run": {"row": 2, "count": 5, "fps": 8, "loop": True},
    },
})

json.dump(meta, open(META_PATH, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print("done")
