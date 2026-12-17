# -*- coding: utf-8 -*-
"""Облегчает 3D-модель из сервиса Image-to-3D БЕЗ Blender: уменьшает картинку цвета и выбрасывает лишние карты.

    python -X utf8 tools/glb_shrink.py "Модели/Дерево.glb" world/tree [--tex 1024] [--src Модели] [--game game]
    python -X utf8 tools/glb_shrink.py "Герой.glb" chars/hero

Скачанная модель весит десятки мегабайт, почти всё это — три большие картинки. Игре нужна одна (цвет),
и поменьше. Сетка (число треугольников) остаётся прежней: упрощать её умеет только путь через Blender.
Результат: <game>/assets/models/<ключ>.glb и запись в manifest.json:
  ключ chars/<имя>  -> персонаж без скелета (в игре двигается как фигурка);
  любой другой ключ -> объект мира (для пометки в манифесте: размеры при росте 1).
Нужен только Pillow (pip install pillow).
"""
import argparse
import io
import json
import os
import struct

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def read_glb(path):
    b = open(path, 'rb').read()
    magic, ver, _ = struct.unpack_from('<III', b, 0)
    if magic != 0x46546C67 or ver != 2:
        raise SystemExit(f'{path}: это не файл GLB версии 2')
    at, js, bin_ = 12, None, b''
    while at < len(b):
        n, kind = struct.unpack_from('<II', b, at)
        data = b[at + 8: at + 8 + n]
        if kind == 0x4E4F534A:
            js = json.loads(data.decode('utf-8'))
        elif kind == 0x004E4942:
            bin_ = data
        at += 8 + n + (-n % 4)
    return js, bin_


def write_glb(path, js, bin_):
    j = json.dumps(js, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
    j += b' ' * (-len(j) % 4)
    bin_ += b'\0' * (-len(bin_) % 4)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(j) + 8 + len(bin_)))
        f.write(struct.pack('<II', len(j), 0x4E4F534A) + j)
        f.write(struct.pack('<II', len(bin_), 0x004E4942) + bin_)
    return os.path.getsize(path)


def mat_mul(a, b):
    return [[sum(a[i][k] * b[k][j] for k in range(4)) for j in range(4)] for i in range(4)]


def node_matrix(n):
    if 'matrix' in n:
        m = n['matrix']
        return [[m[c * 4 + r] for c in range(4)] for r in range(4)]
    t = n.get('translation', [0, 0, 0])
    x, y, z, w = n.get('rotation', [0, 0, 0, 1])
    s = n.get('scale', [1, 1, 1])
    r = [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
         [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
         [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]
    return [[r[i][0] * s[0], r[i][1] * s[1], r[i][2] * s[2], t[i]] for i in range(3)] + [[0, 0, 0, 1]]


def world_bounds(js):
    """Габариты модели в мире (ось Y вверх) с учётом поворотов и сдвигов узлов."""
    lo, hi = [1e30] * 3, [-1e30] * 3
    acc = js.get('accessors', [])

    def walk(i, parent):
        n = js['nodes'][i]
        m = mat_mul(parent, node_matrix(n))
        if 'mesh' in n:
            for p in js['meshes'][n['mesh']]['primitives']:
                a = acc[p['attributes']['POSITION']]
                if 'min' not in a:
                    continue
                for cx in (a['min'][0], a['max'][0]):
                    for cy in (a['min'][1], a['max'][1]):
                        for cz in (a['min'][2], a['max'][2]):
                            for k in range(3):
                                v = m[k][0] * cx + m[k][1] * cy + m[k][2] * cz + m[k][3]
                                lo[k] = min(lo[k], v)
                                hi[k] = max(hi[k], v)
        for c in n.get('children', []):
            walk(c, m)

    ident = [[1 if i == j else 0 for j in range(4)] for i in range(4)]
    scenes = js.get('scenes') or [{'nodes': list(range(len(js.get('nodes', []))))}]
    for i in scenes[js.get('scene', 0)].get('nodes', []):
        walk(i, ident)
    return lo, hi


def shrink(js, bin_, tex):
    views = js.get('bufferViews', [])
    textures, images = js.get('textures', []), js.get('images', [])
    keep_tex = set()
    for m in js.get('materials', []):
        pbr = m.setdefault('pbrMetallicRoughness', {})
        pbr.pop('metallicRoughnessTexture', None)
        pbr['metallicFactor'], pbr['roughnessFactor'] = 0.0, 1.0
        for k in ('normalTexture', 'occlusionTexture', 'emissiveTexture', 'extensions'):
            m.pop(k, None)
        m.pop('emissiveFactor', None)
        if 'baseColorTexture' in pbr:
            keep_tex.add(pbr['baseColorTexture']['index'])
    keep_img = sorted({textures[t]['source'] for t in keep_tex if 'source' in textures[t]})
    # новые картинки
    new_img = {}
    for i in keep_img:
        im = images[i]
        if 'bufferView' not in im:
            raise SystemExit('Картинка модели лежит отдельным файлом, а не внутри GLB: скачай модель одним файлом .glb')
        v = views[im['bufferView']]
        raw = bin_[v.get('byteOffset', 0): v.get('byteOffset', 0) + v['byteLength']]
        pic = Image.open(io.BytesIO(raw)).convert('RGB')
        if max(pic.size) > tex:
            k = tex / max(pic.size)
            pic = pic.resize((max(1, round(pic.width * k)), max(1, round(pic.height * k))), Image.LANCZOS)
        out = io.BytesIO()
        pic.save(out, 'JPEG', quality=86, optimize=True)
        new_img[i] = out.getvalue()
    # какие куски данных остаются: всё, на что ссылается геометрия и анимация
    used = set()
    for a in js.get('accessors', []):
        if 'bufferView' in a:
            used.add(a['bufferView'])
        for part in ('indices', 'values'):
            if 'sparse' in a and 'bufferView' in a['sparse'].get(part, {}):
                used.add(a['sparse'][part]['bufferView'])
    out_bin, remap, new_views = bytearray(), {}, []
    for i, v in enumerate(views):
        if i not in used:
            continue
        out_bin += b'\0' * (-len(out_bin) % 4)
        nv = dict(v)
        nv['buffer'], nv['byteOffset'] = 0, len(out_bin)
        out_bin += bin_[v.get('byteOffset', 0): v.get('byteOffset', 0) + v['byteLength']]
        remap[i] = len(new_views)
        new_views.append(nv)
    for a in js.get('accessors', []):
        if 'bufferView' in a:
            a['bufferView'] = remap[a['bufferView']]
        for part in ('indices', 'values'):
            if 'sparse' in a and 'bufferView' in a['sparse'].get(part, {}):
                a['sparse'][part]['bufferView'] = remap[a['sparse'][part]['bufferView']]
    img_map, out_images = {}, []
    for i in keep_img:
        out_bin += b'\0' * (-len(out_bin) % 4)
        new_views.append({'buffer': 0, 'byteOffset': len(out_bin), 'byteLength': len(new_img[i])})
        out_bin += new_img[i]
        img_map[i] = len(out_images)
        out_images.append({'bufferView': len(new_views) - 1, 'mimeType': 'image/jpeg'})
    tex_map, out_tex = {}, []
    for t in sorted(keep_tex):
        nt = {k: v for k, v in textures[t].items() if k in ('sampler', 'name')}
        nt['source'] = img_map[textures[t]['source']]
        tex_map[t] = len(out_tex)
        out_tex.append(nt)
    for m in js.get('materials', []):
        bc = m['pbrMetallicRoughness'].get('baseColorTexture')
        if bc:
            bc['index'] = tex_map[bc['index']]
            bc.pop('extensions', None)
    js['bufferViews'], js['images'], js['textures'] = new_views, out_images, out_tex
    js['buffers'] = [{'byteLength': len(out_bin)}]
    for k in ('extensionsUsed', 'extensionsRequired'):
        left = [e for e in js.get(k, []) if not e.startswith(('KHR_materials', 'KHR_texture'))]
        if left:
            js[k] = left
        else:
            js.pop(k, None)
    for k in ('images', 'textures'):
        if not js[k]:
            js.pop(k)
    return bytes(out_bin)


def main():
    ap = argparse.ArgumentParser(description='Облегчение GLB без Blender')
    ap.add_argument('model', help='файл модели (.glb) или его имя в папке --src')
    ap.add_argument('key', help='куда в игре: chars/<имя> или <группа>/<имя>, например world/tree')
    ap.add_argument('--tex', type=int, default=1024, help='сторона картинки цвета (512 для мелочи, 1024 для главного)')
    ap.add_argument('--src', default='Модели')
    ap.add_argument('--game', default='game')
    a = ap.parse_args()
    path = a.model if os.path.exists(a.model) else os.path.join(ROOT, a.src, a.model)
    if not os.path.exists(path) and os.path.exists(path + '.glb'):
        path += '.glb'
    if not os.path.exists(path):
        raise SystemExit(f'Не найден файл модели: {a.model}')
    before = os.path.getsize(path)
    js, bin_ = read_glb(path)
    bin_ = shrink(js, bin_, a.tex)
    models = os.path.join(ROOT, a.game, 'assets', 'models')
    size = write_glb(os.path.join(models, a.key + '.glb'), js, bin_)
    acc = js.get('accessors', [])
    tris = sum(acc[p['indices']]['count'] // 3 if 'indices' in p else acc[p['attributes']['POSITION']]['count'] // 3
               for m in js.get('meshes', []) for p in m['primitives'])
    lo, hi = world_bounds(js)
    h = max(1e-6, hi[1] - lo[1])
    man_path = os.path.join(models, 'manifest.json')
    man = json.load(open(man_path, encoding='utf-8')) if os.path.exists(man_path) else {}
    man.setdefault('chars', {})
    man.setdefault('props', {})
    if a.key.startswith('chars/'):
        man['chars'][a.key.split('/', 1)[1]] = {'file': a.key + '.glb', 'tris': tris, 'rigid': True}
    else:
        man['props'][a.key] = {'file': a.key + '.glb', 'tris': tris,
                               'size': [round((hi[0] - lo[0]) / h, 3), 1.0, round((hi[2] - lo[2]) / h, 3)]}
    json.dump(man, open(man_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1, sort_keys=True)
    print(f'{a.key}: {before / 1e6:.1f} МБ -> {size / 1e6:.2f} МБ, треугольников {tris}'
          + ('  (тяжёлая сетка: таких моделей в кадре должно быть немного)' if tris > 30000 else ''))


if __name__ == '__main__':
    main()
