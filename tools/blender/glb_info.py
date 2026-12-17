# -*- coding: utf-8 -*-
"""Печатает состав GLB: сетки, материалы, скелет, анимации с длительностью, габариты. Blender для этого не нужен.

    python -X utf8 tools/blender/glb_info.py <файл.glb> [ещё файлы...]
"""
import json
import os
import struct
import sys

for path in sys.argv[1:]:
    b = open(path, 'rb').read()
    n = struct.unpack_from('<I', b, 12)[0]
    g = json.loads(b[20:20 + n])
    acc = g.get('accessors', [])
    out = {'kb': len(b) // 1024, 'meshes': len(g.get('meshes', [])), 'materials': len(g.get('materials', [])),
           'images': [i.get('mimeType') for i in g.get('images', [])], 'joints': [len(s['joints']) for s in g.get('skins', [])],
           'ext': g.get('extensionsUsed', [])}
    tris = 0
    for m in g.get('meshes', []):
        for p in m['primitives']:
            tris += acc[p['indices']]['count'] // 3
            pa = acc[p['attributes']['POSITION']]
            out['min'] = [round(v, 3) for v in pa['min']]
            out['max'] = [round(v, 3) for v in pa['max']]
            out['attrs'] = sorted(p['attributes'])
    out['tris'] = tris
    out['anims'] = {a.get('name'): round(max(acc[s['input']]['max'][0] for s in a['samplers']), 3) for a in g.get('animations', [])}
    out['nodes'] = [x.get('name') for x in g['nodes']][:6]
    print(os.path.basename(path), json.dumps(out, ensure_ascii=False))
