# -*- coding: utf-8 -*-
"""Рисует поверх вида спереди координатную сетку и суставы (для разметки скелета), либо собирает проверочный лист кадров.

    python -X utf8 tools/blender/rig_overlay.py grid  <папка> <имя>   -> <папка>/<имя>_grid.jpg
    python -X utf8 tools/blender/rig_overlay.py sheet <папка> <имя>   -> <папка>/<имя>_sheet.jpg
"""
import glob
import json
import os
import sys

from PIL import Image, ImageDraw

mode, d, name = sys.argv[1:4]
if mode == 'grid':
    im = Image.open(os.path.join(d, name + '_front.png')).convert('RGB')
    S = im.width
    SPAN, CZ = 1.7, 0.5

    def px(x, z):
        return ((x + SPAN / 2) / SPAN * S, (CZ + SPAN / 2 - z) / SPAN * S)
    g = ImageDraw.Draw(im)
    for i in range(-8, 9):
        x = i / 10
        c = (255, 255, 0) if i == 0 else (90, 90, 90) if i % 2 else (150, 150, 150)
        g.line([px(x, -0.05), px(x, 1.12)], fill=c, width=1)
        if i % 2 == 0:
            g.text((px(x, 1.13)[0] - 8, px(x, 1.13)[1] - 12), '%.1f' % x, fill=(255, 255, 255))
    for i in range(0, 12):
        z = i / 10
        c = (90, 90, 90) if i % 2 else (150, 150, 150)
        g.line([px(-0.85, z), px(0.85, z)], fill=c, width=1)
        g.text((px(-0.85, z)[0] + 2, px(-0.85, z)[1] - 11), '%.1f' % z, fill=(255, 255, 255))
    info = json.load(open(os.path.join(d, name + '_joints.json')))
    J = info['joints']
    bt = info.get('body_top', 1)
    g.line([px(-0.85, bt), px(0.85, bt)], fill=(0, 255, 255), width=1)
    chain = [('hips', 'spine'), ('spine', 'chest'), ('chest', 'neck')]
    for s in 'LR':
        chain += [('chest', 'shoulder.' + s), ('shoulder.' + s, 'elbow.' + s), ('elbow.' + s, 'wrist.' + s), ('wrist.' + s, 'hand.' + s),
                  ('hips', 'hip.' + s), ('hip.' + s, 'knee.' + s), ('knee.' + s, 'ankle.' + s)]
    for a, b in chain:
        g.line([px(*J[a]), px(*J[b])], fill=(255, 60, 60), width=2)
    for k, p in J.items():
        x, y = px(*p)
        g.ellipse([x - 4, y - 4, x + 4, y + 4], fill=(255, 255, 255), outline=(255, 0, 0))
    for p in info.get('pin', []):
        pts = [px(*q) for q in p['poly']]
        g.line(pts + [pts[0]], fill=(0, 255, 0), width=2)
    top, bot = int(px(0, 1.16)[1]), int(px(0, -0.06)[1])
    im = im.crop((0, top, S, bot))
    im.save(os.path.join(d, name + '_grid.jpg'), quality=88)
    print(im.size)
else:
    fs = sorted(glob.glob(os.path.join(d, name + '_[0-9][0-9]_*.png')))
    T = 400
    cols = 5
    rows = (len(fs) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * T, rows * T))
    for i, f in enumerate(fs):
        sheet.paste(Image.open(f).convert('RGB').resize((T, T), Image.LANCZOS), ((i % cols) * T, (i // cols) * T))
    sheet.save(os.path.join(d, name + '_sheet.jpg'), quality=86)
    print(len(fs), sheet.size)
