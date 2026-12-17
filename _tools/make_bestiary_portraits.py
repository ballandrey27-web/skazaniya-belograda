# -*- coding: utf-8 -*-
"""Портреты нечисти для бестиария: берём idle-кадр (ячейка 0,0) из атласа chars.

Для каждого вида из FOES (data.js) кладём PNG 128x128 в game/assets/portraits/<kind>.png.
Если атлас врага обновили (например, новый Упырь), достаточно перезапустить скрипт.
"""
import json
import os
import sys

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHARS = os.path.join(ROOT, "game", "assets", "chars")
META = os.path.join(ROOT, "game", "assets", "meta.json")
OUT_DIR = os.path.join(ROOT, "game", "assets", "portraits")
OUT = os.path.join(ROOT, "_tools", "out")

SIZE = 128
PAD = 8

# вид (ключ FOES) -> имя атласа (FOE_ATLAS в gfx3d.js)
ATLAS = {
    "shishiga": "shishiga",
    "mushroom": "mushroom",
    "stump": "stump",
    "upyr": "upyr",
    "volkolak": "volkolak",
    "spirit": "spirit",
    "leshy_boss": "leshy",
    "moroz_boss": "moroz",
    "dragon": "dragon",
    "baba_yaga": "baba_yaga",
    "demon": "demon",
    "knight": "knight",
}


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    os.makedirs(OUT_DIR, exist_ok=True)
    meta = json.load(open(META, encoding="utf-8"))
    previews = []
    for kind, atlas in ATLAS.items():
        path = os.path.join(CHARS, atlas + ".png")
        im = Image.open(path).convert("RGBA")
        cell = (meta["chars"].get(atlas) or {}).get("cell", 192)
        frame = im.crop((0, 0, cell, cell))
        bbox = frame.getchannel("A").getbbox()
        if not bbox:
            raise RuntimeError("пустой idle-кадр у " + atlas)
        frame = frame.crop(bbox)
        box = SIZE - PAD * 2
        sc = min(box / frame.width, box / frame.height)
        nw, nh = max(1, round(frame.width * sc)), max(1, round(frame.height * sc))
        frame = frame.resize((nw, nh), Image.LANCZOS)
        canvas = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
        ox = (SIZE - nw) // 2
        oy = SIZE - PAD - nh
        canvas.alpha_composite(frame, (ox, oy))
        canvas.save(os.path.join(OUT_DIR, kind + ".png"), optimize=True)
        previews.append((kind, canvas))
        print("%-12s <- chars/%-10s кадр %dx%d -> %dx%d" % (kind, atlas + ".png", bbox[2] - bbox[0], bbox[3] - bbox[1], nw, nh))

    pad = 10
    cols = 4
    rows = (len(previews) + cols - 1) // cols
    sheet = Image.new("RGBA", (cols * (SIZE + pad) + pad, rows * (SIZE + pad) + pad), (24, 32, 22, 255))
    for i, (kind, pic) in enumerate(previews):
        x = pad + (i % cols) * (SIZE + pad)
        y = pad + (i // cols) * (SIZE + pad)
        sheet.alpha_composite(pic, (x, y))
    sheet.convert("RGB").save(os.path.join(OUT, "bestiary_portraits.png"))
    print("готово:", len(previews), "портретов")


if __name__ == "__main__":
    main()
