# -*- coding: utf-8 -*-
"""Готовит объекты мира для игры: рост 1, упрощённая сетка, одна цветная текстура.

    python -X utf8 tools/blender/run.py tools/blender/props_batch.py [папка для проверочных картинок] [ключ ...]

Без ключей обрабатывает все объекты из tools/blender/props.json (первый параметр можно дать пустым: "").
Запись в props.json:   "world/tree": ["Имя файла модели без .glb", 3600, 1024]
  ключ <группа>/<имя> — куда модель ляжет в игре; дальше число треугольников и сторона текстуры.
  Необязательный 4-й параметр:
    число, например 0.03 — отступ лучей при переносе цвета (для очень упрощённых «дальних» копий, ключ с _lod);
    "keepuv"             — для моделей из тонких пластинок (куст, листва): старая развёртка и старая текстура;
    "remesh:0.016"       — для «губок» с сотнями дыр: новая сплошная оболочка (число — размер вокселя при росте 1).
Результат: game/assets/models/<группа>/<имя>.glb (рост 1, низ на нуле) и запись в manifest.json.
"""
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy  # noqa: E402
from common import (MODELS, SRC, bake, export_glb, import_glb, log, make_low, make_low_keepuv, make_low_remesh, normalize, only, render_setup, reset,  # noqa: E402
                    shoot, tri_count, update_manifest)

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
check = os.path.abspath(args[0]) if args and args[0] else ''
table = json.load(open(os.path.join(HERE, 'props.json'), encoding='utf-8'))
keys = [k for k in args[1:] if k] or [k for k in table if not k.startswith('_')]
missing = [k for k in keys if k not in table]
if missing:
    raise SystemExit('## НЕТ ТАКИХ КЛЮЧЕЙ в props.json: ' + ', '.join(missing))

done = 0
for key in keys:
    name, tris, tex, *rest = table[key]
    if not os.path.exists(os.path.join(SRC, name + '.glb')):
        log('ПРОПУСК', key, '— нет файла', name + '.glb', 'в папке', SRC)
        continue
    ext = rest[0] if rest else 0.012      # необязательный 4-й параметр: отступ лучей при переносе цвета, 'keepuv' или 'remesh:воксель'
    src = os.path.join(SRC, name + '.glb')
    reset()
    high = import_glb(src)
    w, d = normalize(high)
    if ext == 'keepuv':
        low = make_low_keepuv(high, tris, tex)
    elif isinstance(ext, str) and ext.startswith('remesh'):    # 'remesh:размер вокселя' — новая сплошная оболочка, потом перенос цвета
        low = make_low_remesh(high, tris, float(ext.split(':')[1]))
        bake(high, low, tex, extrusion=0.03, max_dist=0.12)
    else:
        low = make_low(high, tris)
        bake(high, low, tex, extrusion=ext)
    only(low)
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(50))
    bpy.data.objects.remove(high, do_unlink=True)
    low.name = key.replace('/', '_')
    out = os.path.join(MODELS, key + '.glb')
    size = export_glb(out, [low])
    n = tri_count(low)
    update_manifest('props', key, {'file': key + '.glb', 'tris': n, 'size': [round(w, 3), 1.0, round(d, 3)]})
    if check:
        os.makedirs(check, exist_ok=True)
        cam = render_setup(448)
        span = max(1.0, w, d) * 1.12
        base = os.path.join(check, key.replace('/', '_'))
        shoot(cam, base + '_a.png', (0, 0, 0.5), span, (0, -1, 0))
        shoot(cam, base + '_b.png', (0, 0, 0.5), span * 1.1, (0.55, -0.6, 0.6))
    done += 1
    log(key, 'tris', n, 'kb', size // 1024)
log('PROPS_DONE', done, 'из', len(keys))
