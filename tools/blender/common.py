# -*- coding: utf-8 -*-
"""Общие шаги подготовки модели для игры: импорт, нормализация, упрощение, новая развёртка, перепекание текстуры, экспорт."""
import json
import math
import os
import tempfile

import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
# необязательные настройки в tools/blender/blender.json: "models_src" — папка скачанных моделей, "game" — папка игры
_cfg_path = os.path.join(HERE, 'blender.json')
CFG = json.load(open(_cfg_path, encoding='utf-8')) if os.path.exists(_cfg_path) else {}
SRC = os.path.join(ROOT, os.environ.get('GM_MODELS_SRC') or CFG.get('models_src', 'Модели'))
MODELS = os.path.join(ROOT, os.environ.get('GM_GAME') or CFG.get('game', 'game'), 'assets', 'models')
MANIFEST = os.path.join(MODELS, 'manifest.json')


def src_path(name):
    """Путь к скачанной модели по имени файла без расширения."""
    p = os.path.join(SRC, name + '.glb')
    if not os.path.exists(p):
        have = sorted(f[:-4] for f in os.listdir(SRC) if f.lower().endswith('.glb')) if os.path.isdir(SRC) else []
        raise SystemExit('## НЕТ МОДЕЛИ «%s.glb» в папке %s. Есть: %s' % (name, SRC, ', '.join(have) or 'ничего'))
    return p


def log(*a):
    print('## ' + ' '.join(str(x) for x in a), flush=True)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def only(o, *more):
    bpy.ops.object.select_all(action='DESELECT')
    for x in (o,) + more:
        x.select_set(True)
    bpy.context.view_layer.objects.active = o


def tri_count(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)


def import_glb(path):
    """Импортирует GLB и возвращает одну сетку с применёнными преобразованиями."""
    bpy.ops.import_scene.gltf(filepath=path)
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    only(meshes[0], *meshes[1:])
    if len(meshes) > 1:
        bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for x in list(bpy.context.scene.objects):
        if x != o:
            bpy.data.objects.remove(x, do_unlink=True)
    o.name = 'high'
    return o


def bounds(o, pred=None):
    mn, mx = Vector((1e9, 1e9, 1e9)), Vector((-1e9, -1e9, -1e9))
    for v in o.data.vertices:
        c = v.co
        if pred and not pred(c):
            continue
        for i in range(3):
            if c[i] < mn[i]: mn[i] = c[i]
            if c[i] > mx[i]: mx[i] = c[i]
    return mn, mx


def normalize(o, center_x=None, center_y=None):
    """Рост = 1, низ на z=0, центр по x/y. Возвращает (ширина x, глубина y)."""
    mn, mx = bounds(o)
    h = mx.z - mn.z
    cx = (mn.x + mx.x) / 2 if center_x is None else center_x
    cy = (mn.y + mx.y) / 2 if center_y is None else center_y
    o.data.transform(Matrix.Scale(1 / h, 4) @ Matrix.Translation((-cx, -cy, -mn.z)))
    o.data.update()
    return (mx.x - mn.x) / h, (mx.y - mn.y) / h


def make_low(high, tris):
    """Копия модели: вершины сварены, сетка упрощена до нужного числа треугольников, новая развёртка."""
    only(high)
    bpy.ops.object.duplicate()
    low = bpy.context.view_layer.objects.active
    low.name = 'low'
    try:
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
    except Exception:
        pass
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=1e-5)
    bpy.ops.mesh.delete_loose()
    bpy.ops.object.mode_set(mode='OBJECT')
    cur = tri_count(low)
    if cur > tris:
        m = low.modifiers.new('dec', 'DECIMATE')
        m.ratio = tris / cur
        bpy.ops.object.modifier_apply(modifier='dec')
    low.data.materials.clear()
    while low.data.uv_layers:
        low.data.uv_layers.remove(low.data.uv_layers[0])
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.004)
    bpy.ops.object.mode_set(mode='OBJECT')
    return low


def make_low_keepuv(high, tris, size):
    """Запасной способ для моделей из тонких пластинок (листва): упрощение со старой развёрткой и старой текстурой."""
    only(high)
    bpy.ops.object.duplicate()
    low = bpy.context.view_layer.objects.active
    low.name = 'low'
    try:
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
    except Exception:
        pass
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=1e-5)
    bpy.ops.object.mode_set(mode='OBJECT')
    cur = tri_count(low)
    if cur > tris:
        m = low.modifiers.new('dec', 'DECIMATE')
        m.ratio = tris / cur
        bpy.ops.object.modifier_apply(modifier='dec')
    src = None
    for hm in high.data.materials:
        b2 = next((n for n in hm.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if hm and hm.use_nodes else None
        if b2 and b2.inputs['Base Color'].links:
            src = b2.inputs['Base Color'].links[0].from_node.image
    img = src.copy()
    img.scale(size, size)
    path = os.path.join(tempfile.gettempdir(), 'gm_keep_%d.png' % os.getpid())
    img.filepath_raw = path
    img.file_format = 'PNG'
    img.save()
    mat = bpy.data.materials.new('mat')
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = img
    nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 1.0
    bsdf.inputs['Metallic'].default_value = 0.0
    low.data.materials.clear()
    low.data.materials.append(mat)
    return low


def make_low_remesh(high, tris, voxel):
    """Для моделей-«губок» (дерево, у которого листья и ствол слиты в одну сетку с сотнями сквозных дыр).

    Такую сетку нельзя упростить ниже нескольких тысяч треугольников, а при сильном упрощении гладкий ствол
    схлопывается в шип. Поэтому сначала строится новая сплошная оболочка (воксели размера voxel при росте 1),
    она упрощается, получает новую развёртку, а цвет потом переносится с исходной модели (bake).
    """
    only(high)
    bpy.ops.object.duplicate()
    low = bpy.context.view_layer.objects.active
    low.name = 'low'
    try:
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
    except Exception:
        pass
    m = low.modifiers.new('remesh', 'REMESH')
    m.mode = 'VOXEL'
    m.voxel_size = voxel
    m.adaptivity = 0.0
    bpy.ops.object.modifier_apply(modifier='remesh')
    cur = tri_count(low)
    if cur > tris:
        m = low.modifiers.new('dec', 'DECIMATE')
        m.ratio = tris / cur
        bpy.ops.object.modifier_apply(modifier='dec')
    low.data.materials.clear()
    while low.data.uv_layers:
        low.data.uv_layers.remove(low.data.uv_layers[0])
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.004)
    bpy.ops.object.mode_set(mode='OBJECT')
    return low


def bake(high, low, size, extrusion=0.012, max_dist=0.06):
    """Переносит цвет с исходной модели на упрощённую (новая текстура size x size)."""
    img = bpy.data.images.new('baked', size, size, alpha=False)
    mat = bpy.data.materials.new('mat')
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = img
    nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 1.0
    bsdf.inputs['Metallic'].default_value = 0.0
    nt.nodes.active = tex
    low.data.materials.append(mat)
    for hm in high.data.materials:
        if not hm or not hm.use_nodes:
            continue
        n2 = hm.node_tree
        b2 = next((n for n in n2.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        out = next((n for n in n2.nodes if n.type == 'OUTPUT_MATERIAL'), None)
        if not b2 or not out:
            continue
        em = n2.nodes.new('ShaderNodeEmission')
        links = b2.inputs['Base Color'].links
        if links:
            n2.links.new(links[0].from_socket, em.inputs['Color'])
        else:
            em.inputs['Color'].default_value = b2.inputs['Base Color'].default_value
        n2.links.new(em.outputs['Emission'], out.inputs['Surface'])
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = 1
    sc.render.bake.use_selected_to_active = True
    sc.render.bake.cage_extrusion = extrusion
    sc.render.bake.max_ray_distance = max(max_dist, extrusion * 3)
    sc.render.bake.margin = 8
    only(low, high)
    bpy.context.view_layer.objects.active = low
    bpy.ops.object.bake(type='EMIT')
    path = os.path.join(tempfile.gettempdir(), 'gm_bake_%d.png' % os.getpid())
    img.filepath_raw = path
    img.file_format = 'PNG'
    img.save()
    return mat, img


def export_glb(path, objs, anim=False):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    only(objs[0], *objs[1:])
    kw = dict(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_image_format='JPEG',
              export_jpeg_quality=84, export_tangents=False, export_animations=anim, export_skins=anim,
              export_morph=False, export_cameras=False, export_lights=False, export_extras=False, export_apply=not anim)
    if anim:
        kw.update(export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_anim_slide_to_zero=True,
                  export_optimize_animation_size=True, export_frame_range=False)
    bpy.ops.export_scene.gltf(**kw)
    return os.path.getsize(path)


def update_manifest(section, key, entry):
    os.makedirs(MODELS, exist_ok=True)
    data = {'chars': {}, 'props': {}}
    if os.path.exists(MANIFEST):
        data = json.load(open(MANIFEST, encoding='utf-8'))
    data.setdefault(section, {})[key] = entry
    json.dump(data, open(MANIFEST, 'w', encoding='utf-8'), ensure_ascii=False, indent=1, sort_keys=True)


def render_setup(res=512, color=(0.33, 0.33, 0.36)):
    sc = bpy.context.scene
    world = bpy.data.worlds.new('w')
    world.color = color
    sc.world = world
    sc.render.engine = 'BLENDER_WORKBENCH'
    sh = sc.display.shading
    sh.light = 'STUDIO'
    sh.color_type = 'TEXTURE'
    sh.show_shadows = False
    sc.render.resolution_x = sc.render.resolution_y = res
    cam_data = bpy.data.cameras.new('cam')
    cam_data.type = 'ORTHO'
    cam = bpy.data.objects.new('cam', cam_data)
    sc.collection.objects.link(cam)
    sc.camera = cam
    return cam


def shoot(cam, path, center, span, direction):
    """Снимок: камера смотрит на center из стороны direction (вектор от центра к камере)."""
    c = Vector(center)
    d = Vector(direction).normalized()
    cam.data.ortho_scale = span
    cam.location = c + d * 6
    cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.render.filepath = os.path.abspath(path)      # относительный путь Blender понял бы по-своему
    bpy.ops.render.render(write_still=True)
