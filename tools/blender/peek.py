# -*- coding: utf-8 -*-
"""Быстрый осмотр нескольких моделей: для каждой снимок спереди и сверху-сбоку.

    python -X utf8 tools/blender/run.py tools/blender/peek.py <папка для картинок> <модель.glb> [ещё...]
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
from common import bounds, import_glb, log, normalize, render_setup, reset, shoot, tri_count  # noqa: E402

args = sys.argv[sys.argv.index('--') + 1:]
out, files = os.path.abspath(args[0]), [os.path.abspath(f) for f in args[1:]]
os.makedirs(out, exist_ok=True)
for i, f in enumerate(files):
    reset()
    o = import_glb(f)
    w, d = normalize(o)
    cam = render_setup(448)
    span = max(1.0, w, d) * 1.12
    shoot(cam, os.path.join(out, '%02d_a.png' % i), (0, 0, 0.5), span, (0, -1, 0))
    shoot(cam, os.path.join(out, '%02d_b.png' % i), (0, 0, 0.5), span * 1.1, (0.55, -0.6, 0.6))
    log(i, os.path.basename(f), 'tris', tri_count(o), 'w %.2f d %.2f' % (w, d))
