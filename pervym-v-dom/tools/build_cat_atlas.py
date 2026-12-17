# -*- coding: utf-8 -*-
"""Собирает рантайм-атласы кота из прототипа 256 px.

Мастера: assets-src/cat/<form>-<anim>.png (2048x2048, 8x8 ячеек 256).
Результат: assets/chars/<form>/<anim>.png (1024x1024, 8x8 ячеек 128)
и assets/chars/manifest.json.

Запуск из корня проекта:
  python tools/build_cat_atlas.py
"""
import json
import os

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "assets-src", "cat")
OUT = os.path.join(ROOT, "assets", "chars")

FORMS = ["cat", "ember", "traveller", "threshold"]
ANIMS = ["idle", "walk", "run", "jump", "swipe", "sneak"]
DIRS = ["S", "SE", "E", "NE", "N", "NW", "W", "SW"]
SRC_CELL = 256
DST_CELL = 128
COLS = ROWS = 8


def premultiplied_resize(cell, size):
    """Уменьшает RGBA без тёмной каймы вокруг прозрачных пикселей."""
    arr = np.asarray(cell, dtype=np.float32)
    alpha = arr[..., 3:4] / 255.0
    pm = arr.copy()
    pm[..., :3] *= alpha
    small = np.asarray(
        Image.fromarray(np.clip(pm, 0, 255).astype(np.uint8)).resize(
            (size, size), Image.LANCZOS
        ),
        dtype=np.float32,
    )
    a = small[..., 3:4] / 255.0
    rgb = np.divide(small[..., :3], np.maximum(a, 1e-4))
    out = np.concatenate([np.clip(rgb, 0, 255), small[..., 3:4]], axis=2)
    out[small[..., 3] == 0] = 0
    return Image.fromarray(out.astype(np.uint8))


def build_form(form):
    sheets = {}
    fps = {}
    origin = {"x": 0.5, "y": 0.75390625}
    for anim in ANIMS:
        src_png = os.path.join(SRC, f"{form}-{anim}.png")
        if not os.path.exists(src_png):
            raise SystemExit(f"нет файла {src_png}")
        master = Image.open(src_png).convert("RGBA")
        if master.size != (2048, 2048):
            raise SystemExit(f"{src_png}: ожидался 2048x2048, получен {master.size}")
        atlas = Image.new("RGBA", (COLS * DST_CELL, ROWS * DST_CELL), (0, 0, 0, 0))
        for row in range(ROWS):
            for col in range(COLS):
                cell = master.crop(
                    (col * SRC_CELL, row * SRC_CELL,
                     (col + 1) * SRC_CELL, (row + 1) * SRC_CELL)
                )
                atlas.alpha_composite(premultiplied_resize(cell, DST_CELL),
                                      (col * DST_CELL, row * DST_CELL))
        dst_dir = os.path.join(OUT, form)
        os.makedirs(dst_dir, exist_ok=True)
        dst = os.path.join(dst_dir, f"{anim}.png")
        atlas.save(dst, optimize=True)
        sheets[anim] = {"file": f"chars/{form}/{anim}.png", "frames": COLS * ROWS}
        meta_path = os.path.join(SRC, f"{form}-{anim}.json")
        if os.path.exists(meta_path):
            with open(meta_path, encoding="utf-8") as f:
                meta = json.load(f)
            fps[anim] = int(meta.get("animations", [{}])[0].get("frameRate", 8))
            origin = meta.get("origin", origin)
        else:
            fps[anim] = 8
        print(f"  {form}/{anim}: {os.path.getsize(dst) // 1024} КБ")
    for spec in sheets.values():
        spec["fps"] = fps[spec["file"].split("/")[-1].split(".")[0]]
    return {"label": form, "origin": origin, "anims": sheets}


def main():
    os.makedirs(OUT, exist_ok=True)
    manifest = {
        "cell": DST_CELL,
        "sourceCell": SRC_CELL,
        "cols": COLS,
        "rows": ROWS,
        "directions": DIRS,
        "framesPerDir": COLS,
        "forms": {},
    }
    for form in FORMS:
        print(form)
        manifest["forms"][form] = build_form(form)
    path = os.path.join(OUT, "manifest.json")
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
    print("saved", path)


if __name__ == "__main__":
    main()
