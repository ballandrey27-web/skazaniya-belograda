import json
import os
from collections import deque

import numpy as np
from PIL import Image, ImageDraw

BOSS = r"C:\Users\serge\Downloads\Gemini_Generated_Image_5ph3zj5ph3zj5ph3.jpeg"
MON = r"C:\Users\serge\Downloads\Gemini_Generated_Image_5ph3zj5ph3zj5ph3 (2).jpeg"
OUT = r"D:\My Game Ai\game\assets\chars"
TMP = r"D:\My Game Ai\_tools\out"
META = r"D:\My Game Ai\game\assets\meta.json"

CELL = 192
ART_H = 174
PAD = 6

BOSS_COLS = [282, 421, 564, 712, 860, 1006, 1160]
# (y0, y1, count)
LESHY_ROWS = [(14, 140, 6), (142, 262, 6), (264, 368, 5)]
MOROZ_ROWS = [(392, 508, 6), (510, 638, 6), (640, 748, 5)]

MON_COLS = [55, 312, 555, 800, 1042, 1290]
DRAGON_COLS = [80, 330, 560, 820, 1040, 1300]
MON_ROWS = [
    ("dragon", 30, 190),
    ("baba_yaga", 195, 378),
    ("demon", 382, 572),
    ("knight", 570, 742),
]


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


def drop_specks(rgba, min_px=60):
    h, w = rgba.shape[:2]
    seen = np.zeros((h, w), dtype=bool)
    for y in range(h):
        for x in range(w):
            if rgba[y, x, 3] == 0 or seen[y, x]:
                continue
            q = deque([(y, x)])
            seen[y, x] = True
            comp = []
            while q:
                cy, cx = q.popleft()
                comp.append((cy, cx))
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    ny, nx = cy + dy, cx + dx
                    if 0 <= ny < h and 0 <= nx < w and rgba[ny, nx, 3] > 0 and not seen[ny, nx]:
                        seen[ny, nx] = True
                        q.append((ny, nx))
            if len(comp) < min_px:
                for cy, cx in comp:
                    rgba[cy, cx, 3] = 0
    return rgba


def cut_frame(arr, x0, x1, y0, y1, clean_pale=False, clean_shadow=False):
    sub = arr[y0:y1, x0:x1].astype(np.int16)
    mx = sub.max(2)
    mn = sub.min(2)
    cand = (mn >= 172) & ((mx - mn) <= 48)
    bg = flood_bg(cand)
    rgba = np.dstack([sub.astype(np.uint8), np.where(bg, 0, 255).astype(np.uint8)])
    # Замкнутые куски бумаги между лапами/полами плаща — того же цвета, что фон
    paper = np.array([240, 242, 246])
    dist = np.sqrt(((rgba[..., :3].astype(np.int16) - paper) ** 2).sum(2))
    holes = (rgba[..., 3] > 0) & (dist < 26)
    h, w = holes.shape
    seen = np.zeros((h, w), dtype=bool)
    for y in range(h):
        for x in range(w):
            if not holes[y, x] or seen[y, x]:
                continue
            q = deque([(y, x)])
            seen[y, x] = True
            comp = []
            while q:
                cy, cx = q.popleft()
                comp.append((cy, cx))
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    ny, nx = cy + dy, cx + dx
                    if 0 <= ny < h and 0 <= nx < w and holes[ny, nx] and not seen[ny, nx]:
                        seen[ny, nx] = True
                        q.append((ny, nx))
            if len(comp) >= 120:
                for cy, cx in comp:
                    rgba[cy, cx, 3] = 0
    if clean_pale:
        # Белёсые клубы/обрывки бумаги под драконом — не часть существа
        pale = (rgba[..., 3] > 0) & (mn >= 188) & ((mx - mn) <= 52)
        rgba[pale, 3] = 0
    if clean_shadow:
        # Серая нарисованная тень под ногами: в игре её заменяет живой блоб
        hh = rgba.shape[0]
        low = np.arange(hh)[:, None] > hh * 0.8
        sh = low & (rgba[..., 3] > 0) & (mn >= 160) & ((mx - mn) <= 26)
        rgba[sh, 3] = 0
    rgba = drop_specks(rgba)
    ink = rgba[..., 3] > 0
    ys, xs = np.where(ink)
    if len(xs) == 0:
        return None
    return Image.fromarray(rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1], "RGBA")


def make_atlas(frames, cols, rows, out_name, meta):
    atlas = Image.new("RGBA", (CELL * cols, CELL * rows), (0, 0, 0, 0))
    max_h = 0
    for r, row in enumerate(frames):
        for c, im in enumerate(row):
            if im is None:
                continue
            sc = ART_H / im.height
            nw, nh = max(1, round(im.width * sc)), ART_H
            im2 = im.resize((nw, nh), Image.LANCZOS)
            if nw > CELL - PAD * 2:
                sc2 = (CELL - PAD * 2) / nw
                nw, nh = CELL - PAD * 2, max(1, round(nh * sc2))
                im2 = im2.resize((nw, nh), Image.LANCZOS)
            ox = c * CELL + (CELL - nw) // 2
            oy = r * CELL + CELL - PAD - nh
            atlas.paste(im2, (ox, oy), im2)
            max_h = max(max_h, nh)
    atlas.save(os.path.join(OUT, out_name + ".png"))
    meta["chars"][out_name] = {
        "ext": "png", "file": out_name + ".png",
        "cols": cols, "rows": rows, "cell": CELL, "idle": max_h,
        "cw": CELL, "ch": CELL, "pad": PAD,
        "anims": {
            "idle": {"row": 0, "count": 6, "fps": 4, "loop": True},
            "walkDown": {"row": 0, "count": 6, "fps": 8, "loop": True},
            "walkUp": {"row": 0, "count": 6, "fps": 8, "loop": True},
            "walkSide": {"row": 0, "count": 6, "fps": 8, "loop": True},
            "run": {"row": 0, "count": 6, "fps": 10, "loop": True},
            "attack": {"row": 1, "count": 6, "fps": 10, "loop": False},
            "death": {"row": 2, "count": 5, "fps": 6, "loop": False},
        },
    }
    # Контроль
    Image.new("RGB", (CELL * cols, CELL * rows), (46, 52, 60)).save(os.path.join(TMP, "tmp.png"))
    bg = Image.open(os.path.join(TMP, "tmp.png"))
    bg.paste(atlas, (0, 0), atlas)
    bg.save(os.path.join(TMP, "atlas_" + out_name + ".png"))


meta = json.load(open(META, encoding="utf-8"))
boss = np.asarray(Image.open(BOSS).convert("RGB"))
mon = np.asarray(Image.open(MON).convert("RGB"))

# Новый Леший: покой / сокрушающий удар / поражение
leshy = []
for r, (y0, y1, cnt) in enumerate(LESHY_ROWS):
    row = []
    for c in range(6):
        if c < cnt:
            row.append(cut_frame(boss, BOSS_COLS[c], BOSS_COLS[c + 1], y0, y1))
        else:
            row.append(None)
    leshy.append(row)
make_atlas(leshy, 6, 3, "leshy", meta)

# Морозко: покой / ледяной удар / поражение
moroz = []
for r, (y0, y1, cnt) in enumerate(MOROZ_ROWS):
    row = []
    for c in range(6):
        if c < cnt:
            row.append(cut_frame(boss, BOSS_COLS[c], BOSS_COLS[c + 1], y0, y1))
        else:
            row.append(None)
    moroz.append(row)
make_atlas(moroz, 6, 3, "moroz", meta)

# Монстры: 5 исходных поз -> 3 ряда (покой / удар / падение)
for name, y0, y1 in MON_ROWS:
    cols = DRAGON_COLS if name == "dragon" else MON_COLS
    src = [cut_frame(mon, cols[c], cols[c + 1], y0, y1, clean_pale=True, clean_shadow=True) for c in range(5)]
    seq_idle = [src[0]] * 6
    seq_atk = [src[1], src[2], src[2], src[2], src[3], src[3]]
    seq_death = [src[4]] * 6
    make_atlas([seq_idle, seq_atk, seq_death], 6, 3, name, meta)

json.dump(meta, open(META, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print("done", list(meta["chars"].keys()))
