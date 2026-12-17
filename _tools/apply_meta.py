# -*- coding: utf-8 -*-
"""Прописывает NPC-атласы в game/assets/meta.json.

Атласы Белограда, Берёзовой околицы и Бережков собраны make_npc_atlas.py из
листов художника 6x4: ряды вниз / вверх / вбок-вправо / вбок-влево. В игре
используется row 3 (смотрит влево), а для движения вправо спрайт зеркалится.

Сюда же — Рыбак Савва (`fisher`) и собственный атлас Агафьи (раньше она
ходила на атласе вдовы), а также починка походки однорядных NPC Янтарной
дубравы (auka, mermaid, beekeeper, hunter): в их полосах 5-6 кадров — это
разные позы (стояние, шаг, действия), поэтому ходьба берёт только первые два
кадра (стойка + шаг), а не перебирает все позы подряд.
"""
import json
import shutil
import datetime
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
META = os.path.join(ROOT, "game", "assets", "meta.json")
OUT = os.path.join(ROOT, "_tools", "out")


def entry(file, idle):
    return {
        "ext": "png", "file": file, "cols": 6, "rows": 4, "cell": 182,
        "idle": idle, "cw": 182, "ch": 182, "pad": 6,
        "anims": {
            "idle": {"row": 0, "count": 1, "fps": 1, "loop": True},
            "walkDown": {"row": 0, "count": 6, "fps": 8, "loop": True},
            "walkUp": {"row": 1, "count": 6, "fps": 8, "loop": True},
            "walkSide": {"row": 3, "count": 6, "fps": 8, "loop": True},
            "run": {"row": 3, "count": 6, "fps": 10, "loop": True},
        },
    }


with open(META, encoding="utf-8") as f:
    meta = json.load(f)

stamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
shutil.copy2(META, os.path.join(OUT, "meta_%s.json" % stamp))

# idle — высота первого кадра ряда 0 в пикселях (меряется make_npc_atlas.py).
meta["chars"]["elder"] = entry("elder.png", 154)
meta["chars"]["widow"] = entry("widow.png", 147)
meta["chars"]["storyteller"] = entry("storyteller.png", 159)
meta["chars"]["herbalist"] = entry("herbalist.png", 157)
meta["chars"]["girl"] = entry("girl.png", 158)
meta["chars"]["smith"] = entry("smith.png", 145)
# Берёзовая околица
meta["chars"]["miller"] = entry("miller.png", 162)
meta["chars"]["bellringer"] = entry("bellringer.png", 158)
meta["chars"]["merchant"] = entry("merchant.png", 161)
# Бережки: новые листы 16.12.2026 (у Агафьи теперь свой атлас вместо widow)
meta["chars"]["agafya"] = entry("agafya.png", 143)
meta["chars"]["frosya"] = entry("frosya.png", 148)
meta["chars"]["travnitsa"] = entry("travnitsa.png", 145)
meta["chars"]["clerk"] = entry("clerk.png", 155)
meta["chars"]["gordey"] = entry("gordey.png", 153)
meta["chars"]["susedko"] = entry("susedko.png", 135)
meta["chars"]["krupinka"] = entry("krupinka.png", 133)
# Янтарная дубрава: Рыбак Савва получил собственный лист
meta["chars"]["fisher"] = entry("fisher.png", 154)

# Янтарная дубрава: однорядные полосы 11.12.2026 (5-6 поз в ряд).
# Ходьба/бег — только кадры 0-1 (стойка + шаг), иначе персонаж перебирает
# позы действий (Русалка «плывёт» боком, Ловчий целится из лука и т.п.).
for name in ("auka", "mermaid", "beekeeper", "hunter"):
    ch = meta["chars"].get(name)
    if not ch:
        print("amber: нет записи в meta:", name)
        continue
    for key, fps in (("walkDown", 8), ("walkUp", 8), ("walkSide", 8), ("run", 10)):
        ch["anims"][key] = {"row": 0, "count": 2, "fps": fps, "loop": True}

with open(META, "w", encoding="utf-8", newline="\n") as f:
    json.dump(meta, f, ensure_ascii=False, separators=(",", ":"))
print("meta updated:", META)
