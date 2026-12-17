# -*- coding: utf-8 -*-
"""Персонаж для игры: упрощение, скелет, веса, анимации (idle, walk, attack, death), экспорт GLB.

    python -X utf8 tools/blender/run.py tools/blender/rig_character.py <имя> grid  <папка>   — вид спереди для разметки суставов
    python -X utf8 tools/blender/run.py tools/blender/rig_character.py <имя> build <папка>   — полная сборка и проверочные кадры

Годится для двуногих персонажей (человек, орк, робот, скелет): 19 костей. Модель должна стоять лицом к зрителю, руки в стороны.
Настройки персонажа: tools/blender/rigs/<имя>.json (образец — rigs/_example.json). Координаты суставов там заданы в «сетке»:
x — вправо на виде спереди (это ЛЕВАЯ рука персонажа), z — вверх, рост всей модели = 1, центр между ступнями.
Значения по умолчанию — словарь DEF ниже; в файле персонажа пишется только то, что отличается.
  src        имя файла скачанной модели без .glb (обязательно)
  attack     вид удара: chop (рубит сверху), slam (двумя руками), cast (колдует), shoot (лук), sweep (широкий мах)
  weapon     в какой руке оружие: R или L
  pin        области, которые целиком едут за одной костью (оружие, щит): [{"bone": "hand.R", "poly": [[x, z], ...]}]
  skirt      0..1: какая доля движения ног уходит в таз (юбка, мантия, длинный плащ — чтобы ткань не рвалась)
  body_top   высота макушки в сетке, если над головой что-то торчит (знамя, рога, посох выше головы)
  *_R, *_L   свой сустав для одной стороны, если персонаж несимметричен (например "wrist_R")
Результат: game/assets/models/chars/<имя>.glb с клипами idle, walk, attack, death и запись в manifest.json.
"""
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy  # noqa: E402
from mathutils import Euler, Matrix, Vector  # noqa: E402
from common import (MODELS, bake, bounds, export_glb, import_glb, log, make_low, normalize, only,  # noqa: E402
                    render_setup, reset, shoot, src_path, tri_count, update_manifest)

args = sys.argv[sys.argv.index('--') + 1:]
NAME, STAGE, OUT = args[0], args[1], os.path.abspath(args[2])
os.makedirs(OUT, exist_ok=True)

DEF = {
    'tris': 13000, 'tex': 1024, 'body_top': 1.0, 'shift_x': 0.0,
    'hips': 0.40, 'spine': 0.50, 'chest': 0.62, 'neck': 0.76,
    'shoulder': [0.17, 0.72], 'elbow': [0.31, 0.58], 'wrist': [0.43, 0.46], 'hand': [0.50, 0.39],
    'hip': [0.10, 0.40], 'knee': [0.11, 0.22], 'ankle': [0.11, 0.06],
    'pin': [], 'skirt': 0.0, 'attack': 'chop', 'weapon': 'R',
    'stride': 30, 'knee_bend': 50, 'arm_swing': 22, 'arm_drop': 22, 'bob': 0.03, 'lean': 6, 'twist': 6,
    'walk_frames': 24, 'bake_extrusion': 0.01, 'idle_amp': 1.8, 'raise': 172,
}
cfg = dict(DEF)
_rig = os.path.join(HERE, 'rigs', NAME + '.json')
if not os.path.exists(_rig):
    raise SystemExit('## НЕТ ФАЙЛА НАСТРОЕК ' + _rig + ' — скопируй rigs/_example.json и впиши "src"')
cfg.update({k: v for k, v in json.load(open(_rig, encoding='utf-8')).items() if not k.startswith('_')})
K = 1.0 / cfg['body_top']          # сетка -> итоговые координаты (рост тела = 1)


def side_pt(key, s):
    """Точка сустава в сетке для стороны s ('L' = +x, 'R' = -x)."""
    p = cfg.get(key + '_' + s, cfg[key])
    return (p[0] if s == 'L' else -p[0], p[1])


def joints2d():
    j = {'hips': (0, cfg['hips']), 'spine': (0, cfg['spine']), 'chest': (0, cfg['chest']), 'neck': (0, cfg['neck'])}
    for s in 'LR':
        for k in ('shoulder', 'elbow', 'wrist', 'hand', 'hip', 'knee', 'ankle'):
            j[k + '.' + s] = side_pt(k, s)
    return j


# ---------- загрузка и нормализация ----------
reset()
high = import_glb(src_path(cfg['src']))
mn, mx = bounds(high)
h = mx.z - mn.z
fmn, fmx = bounds(high, lambda c: c.z < mn.z + 0.08 * h)
normalize(high, (fmn.x + fmx.x) / 2, (fmn.y + fmx.y) / 2)
if cfg['shift_x']:
    high.data.transform(Matrix.Translation((-cfg['shift_x'], 0, 0)))

if STAGE == 'grid':
    cam = render_setup(1000)
    shoot(cam, os.path.join(OUT, NAME + '_front.png'), (0, 0, 0.5), 1.7, (0, -1, 0))
    shoot(cam, os.path.join(OUT, NAME + '_side.png'), (0, 0, 0.5), 1.7, (1, 0, 0))
    gmn, gmx = bounds(high)
    json.dump({'joints': joints2d(), 'pin': cfg['pin'], 'body_top': cfg['body_top'],
               'bbox': [round(gmn.x, 3), round(gmx.x, 3), round(gmn.y, 3), round(gmx.y, 3)]},
              open(os.path.join(OUT, NAME + '_joints.json'), 'w'))
    log('GRID_OK', NAME, 'x %.2f..%.2f y %.2f..%.2f' % (gmn.x, gmx.x, gmn.y, gmx.y))
    sys.exit(0)

# ---------- упрощение и текстура ----------
high.data.transform(Matrix.Scale(K, 4))
low = make_low(high, cfg['tris'])
bake(high, low, cfg['tex'], extrusion=cfg['bake_extrusion'])
bpy.data.objects.remove(high, do_unlink=True)
only(low)
bpy.ops.object.shade_smooth()
low.name = NAME
VERTS = [v.co.copy() for v in low.data.vertices]


def y_at(x, z, r=0.045):
    ys = [c.y for c in VERTS if (c.x - x) ** 2 + (c.z - z) ** 2 < r * r]
    if not ys and r < 0.2:
        return y_at(x, z, r * 1.6)
    return (min(ys) + max(ys)) / 2 if ys else 0.0


J = {k: Vector((p[0] * K, y_at(p[0] * K, p[1] * K), p[1] * K)) for k, p in joints2d().items()}
top = max(c.z for c in VERTS)

# ---------- скелет ----------
arm_data = bpy.data.armatures.new('rig')
arm = bpy.data.objects.new('rig', arm_data)
bpy.context.scene.collection.objects.link(arm)
only(arm)
bpy.ops.object.mode_set(mode='EDIT')


def bone(name, head, tail, parent=None, deform=True):
    eb = arm_data.edit_bones.new(name)
    eb.head, eb.tail = Vector(head), Vector(tail)
    if (eb.tail - eb.head).length < 0.02:
        eb.tail = eb.head + Vector((0, 0, 0.03))
    if parent:
        eb.parent = arm_data.edit_bones[parent]
    eb.use_deform = deform
    return eb


hy = J['hips'].y
bone('root', (0, hy, 0), (0, hy, 0.08), deform=False)
bone('hips', J['hips'], J['spine'], 'root')
bone('spine', J['spine'], J['chest'], 'hips')
bone('chest', J['chest'], J['neck'], 'spine')
bone('head', J['neck'], (0, J['neck'].y, max(1.0, J['neck'].z + 0.12)), 'chest')
for s in 'LR':
    sg = 1 if s == 'L' else -1
    sh, el, wr, hd = J['shoulder.' + s], J['elbow.' + s], J['wrist.' + s], J['hand.' + s]
    bone('shoulder.' + s, (sg * 0.035, J['chest'].y, sh.z), sh, 'chest')
    bone('upper_arm.' + s, sh, el, 'shoulder.' + s)
    bone('forearm.' + s, el, wr, 'upper_arm.' + s)
    bone('hand.' + s, wr, hd, 'forearm.' + s)
    hp, kn, an = J['hip.' + s], J['knee.' + s], J['ankle.' + s]
    bone('thigh.' + s, hp, kn, 'hips')
    bone('shin.' + s, kn, an, 'thigh.' + s)
    bone('foot.' + s, an, (an.x, an.y - 0.13, 0.012), 'shin.' + s)
bpy.ops.object.mode_set(mode='OBJECT')


# ---------- веса ----------
def weighted_share(o):
    n = sum(1 for v in o.data.vertices if any(g.weight > 1e-4 for g in v.groups))
    return n / max(1, len(o.data.vertices))


only(low, arm)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
share = weighted_share(low)
method = 'auto'
if share < 0.97:
    # автоматика не справилась с сеткой: считаем веса на «слитой» копии и переносим на модель
    method = 'proxy'
    for g in list(low.vertex_groups):
        low.vertex_groups.remove(g)
    for m in list(low.modifiers):
        low.modifiers.remove(m)
    only(low)
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    bpy.ops.object.duplicate()
    proxy = bpy.context.view_layer.objects.active
    rm = proxy.modifiers.new('rm', 'REMESH')
    rm.mode = 'VOXEL'
    rm.voxel_size = 0.014
    bpy.ops.object.modifier_apply(modifier='rm')
    only(proxy, arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    pshare = weighted_share(proxy)
    only(low)
    dt = low.modifiers.new('dt', 'DATA_TRANSFER')
    dt.object = proxy
    dt.use_vert_data = True
    dt.data_types_verts = {'VGROUP_WEIGHTS'}
    dt.vert_mapping = 'POLYINTERP_NEAREST'
    bpy.ops.object.datalayout_transfer(modifier='dt')
    bpy.ops.object.modifier_apply(modifier='dt')
    bpy.data.objects.remove(proxy, do_unlink=True)
    only(low, arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.parent_set(type='ARMATURE')
    share = weighted_share(low)
    log('proxy weights', 'proxy %.3f' % pshare, 'final %.3f' % share)

G = {g.name: g for g in low.vertex_groups}
IDX = {g.index: g.name for g in low.vertex_groups}


def in_poly(x, z, poly):
    inside = False
    n = len(poly)
    for i in range(n):
        x1, z1 = poly[i]
        x2, z2 = poly[(i + 1) % n]
        if (z1 > z) != (z2 > z) and x < (x2 - x1) * (z - z1) / (z2 - z1) + x1:
            inside = not inside
    return inside


LEGS = ('thigh', 'shin', 'foot')
pinned = 0
for v in low.data.vertices:
    c = v.co
    gx, gz = c.x / K, c.z / K
    w = {IDX[g.group]: g.weight for g in v.groups if g.weight > 1e-4}
    target = None
    for p in cfg['pin']:
        if in_poly(gx, gz, p['poly']) and p.get('ymin', -9) <= c.y / K <= p.get('ymax', 9):
            target = p['bone']
    if target:
        w = {target: 1.0}
        pinned += 1
    else:
        # левая сторона тела не должна тянуться за правыми костями и наоборот
        for nme in list(w):
            if (nme.endswith('.L') and c.x < -0.02) or (nme.endswith('.R') and c.x > 0.02):
                del w[nme]
        if cfg['skirt'] > 0:
            moved = 0.0
            for nme in list(w):
                if nme.split('.')[0] in LEGS:
                    moved += w[nme] * cfg['skirt']
                    w[nme] *= 1 - cfg['skirt']
            w['hips'] = w.get('hips', 0) + moved
        if not w:
            w = {'chest' if c.z > J['chest'].z else 'hips': 1.0}
        best = sorted(w.items(), key=lambda t: -t[1])[:4]
        tot = sum(x for _, x in best)
        w = {a: b / tot for a, b in best}
    for g in v.groups:
        low.vertex_groups[g.group].remove([v.index])
    for nme, val in w.items():
        G[nme].add([v.index], val, 'REPLACE')
log('weights', method, 'share %.3f' % share, 'pinned', pinned, 'tris', tri_count(low))

# ---------- анимации ----------
SG = {'L': 1, 'R': -1}
D = cfg['arm_drop']
W = cfg['weapon']
O = 'L' if W == 'R' else 'R'
FPS = 30


def base():
    p = {'upper_arm.L': (0, D, 0), 'upper_arm.R': (0, -D, 0), 'forearm.L': (-12, 0, 0), 'forearm.R': (-12, 0, 0)}
    p['upper_arm.' + W] = (-8, SG[W] * D, 0)
    p['forearm.' + W] = (-26, 0, 0)
    return p


def arm_(s, fwd, rise=0, tw=0):
    """Рука: fwd — вперёд (градусы), rise — подъём в сторону от опущенного положения."""
    return (-fwd, SG[s] * (D - rise), tw)


def clip_idle():
    b, keys = base(), []
    for f, k, sw in ((0, 0, 0), (15, 0.7, 1), (30, 1, 0), (45, 0.7, -1), (60, 0, 0)):
        p = dict(b)
        m = cfg['idle_amp']
        p['hips'] = (0, 1.6 * sw * m, 0)
        p['spine'] = (2.5 * k * m, -0.6 * sw * m, 0)
        p['chest'] = (3.5 * k * m, -1.0 * sw * m, 0)
        p['head'] = (-4.5 * k * m, 0, 2.5 * sw * m)
        for s in 'LR':
            rx, ry, rz = b['upper_arm.' + s]
            p['upper_arm.' + s] = (rx + 2 * k * m, ry - SG[s] * 5 * k * m, 0)
            p['forearm.' + s] = (b['forearm.' + s][0] - 4 * k * m, 0, 0)
        p['_loc'] = (0.007 * sw * m, 0, 0.010 * k * m)
        keys.append((f, p))
    return keys


def clip_walk():
    n, b, keys = cfg['walk_frames'], base(), []
    A, KB, S, B, T, lean = cfg['stride'], cfg['knee_bend'], cfg['arm_swing'], cfg['bob'], cfg['twist'], cfg['lean']
    for f in range(0, n + 1, 2):
        th = 2 * math.pi * f / n
        s, co = math.sin(th), math.cos(th)
        p = dict(b)
        p['thigh.L'] = (-A * s, 0, 0)
        p['thigh.R'] = (A * s, 0, 0)
        p['shin.L'] = (4 + KB * max(0, co), 0, 0)
        p['shin.R'] = (4 + KB * max(0, -co), 0, 0)
        p['foot.L'] = (-14 * max(0, s), 0, 0)
        p['foot.R'] = (-14 * max(0, -s), 0, 0)
        p['hips'] = (0, 2.5 * co, -T * s)
        p['spine'] = (lean, 0, T * 0.8 * s)
        p['chest'] = (0, 0, T * s)
        p['head'] = (-lean * 0.6, 0, -T * 0.6 * s)
        for sd in 'LR':
            rx, ry, rz = b['upper_arm.' + sd]
            k = 0.45 if sd == W else 1.0
            p['upper_arm.' + sd] = (rx + S * s * SG[sd] * k, ry, 0)
            p['forearm.' + sd] = (b['forearm.' + sd][0] - 12 * max(0, -s * SG[sd]) * k, 0, 0)
        p['_loc'] = (0, 0, B * 0.5 * math.cos(2 * th) - B * 0.5)
        keys.append((f, p))
    return keys


def clip_attack():
    st, b = cfg['attack'], base()
    tw = 16 * SG[W]                     # разворот корпуса в сторону руки с оружием

    def P(**kw):
        p = dict(b)
        for k, v in kw.items():
            p[k.replace('__W', '.' + W).replace('__O', '.' + O)] = v
        return p

    if st in ('chop', 'slam'):
        p3 = P(spine=(-6, 0, tw * 0.5), chest=(-4, 0, tw * 0.5), upper_arm__W=arm_(W, min(95, cfg['raise'] * 0.6), 10), forearm__W=(-40, 0, 0),
               upper_arm__O=arm_(O, -15), _loc=(0, 0, -0.01))
        p7 = P(spine=(-14, 0, tw), chest=(-8, 0, tw), head=(10, 0, -tw), upper_arm__W=arm_(W, cfg['raise'], 12),
               forearm__W=(-55, 0, 0), upper_arm__O=arm_(O, -25), thigh__W=(-6, 0, 0), thigh__O=(-6, 0, 0), _loc=(0, 0.015, 0))
        p10 = P(spine=(24, 0, -tw * 0.8), chest=(12, 0, -tw * 0.7), head=(-22, 0, tw * 0.6), upper_arm__W=arm_(W, 62, 6),
                forearm__W=(-8, 0, 0), hand__W=(-15, 0, 0), upper_arm__O=arm_(O, -35, -5), thigh__O=(-30, 0, 0),
                shin__O=(38, 0, 0), thigh__W=(12, 0, 0), shin__W=(16, 0, 0), _loc=(0, -0.02, -0.045))
        p13 = dict(p10)
        p13.update({'spine': (27, 0, -tw * 0.9), 'upper_arm.' + W: arm_(W, 50, 4)})
        if st == 'slam':                 # вторая рука повторяет удар
            for p in (p3, p7, p10, p13):
                rx, ry, rz = p['upper_arm.' + W]
                p['upper_arm.' + O] = (rx, -ry, 0)
                p['forearm.' + O] = p['forearm.' + W]
                for k in ('spine', 'chest', 'head'):
                    if k in p:
                        p[k] = (p[k][0] * 1.15, 0, 0)
        return [(0, b), (3, p3), (7, p7), (10, p10), (13, p13), (20, b)], 10
    if st == 'cast':
        p5 = P(spine=(-8, 0, tw), chest=(-4, 0, tw * 0.6), head=(4, 0, -tw), upper_arm__W=arm_(W, -30, 20),
               forearm__W=(-80, 0, 0), upper_arm__O=arm_(O, 40, 10), forearm__O=(-20, 0, 0))
        p10 = P(spine=(14, 0, -tw * 0.7), chest=(6, 0, -tw * 0.5), head=(-12, 0, tw * 0.6), upper_arm__W=arm_(W, 88, 25),
                forearm__W=(-5, 0, 0), upper_arm__O=arm_(O, -20, 10), thigh__O=(-18, 0, 0), shin__O=(22, 0, 0),
                _loc=(0, -0.015, -0.02))
        p13 = dict(p10)
        p13['upper_arm.' + W] = arm_(W, 80, 28)
        return [(0, b), (5, p5), (7, p5), (10, p10), (13, p13), (20, b)], 10
    if st == 'shoot':                    # W — рука с луком, O — рука, которая тянет тетиву
        zr = -90 * SG[W]                 # лук разворачивается плоскостью вперёд и остаётся вертикальным
        p4 = P(upper_arm__W=arm_(W, 82, -20), forearm__W=(-4, 0, 0), hand__W=('W', 0, 0, zr), upper_arm__O=arm_(O, 75, -10),
               forearm__O=(-35, 0, 0), spine=(-3, 0, 0))
        p9 = P(upper_arm__W=arm_(W, 84, -20), forearm__W=(-2, 0, 0), hand__W=('W', 0, 0, zr), upper_arm__O=arm_(O, 40, 5),
               forearm__O=(-120, 0, 0), spine=(-8, 0, 0), chest=(-4, 0, 0), head=(8, 0, 0))
        p10 = P(upper_arm__W=arm_(W, 88, -18), forearm__W=(-2, 0, 0), hand__W=('W', 0, 0, zr), upper_arm__O=arm_(O, -12, 15),
                forearm__O=(-50, 0, 0), spine=(3, 0, 0))
        p14 = P(upper_arm__W=arm_(W, 60, -5), forearm__W=(-10, 0, 0), hand__W=('W', 0, 0, zr * 0.5), upper_arm__O=arm_(O, -10, 10),
                forearm__O=(-30, 0, 0))
        return [(0, b), (4, p4), (9, p9), (10, p10), (14, p14), (20, b)], 10
    if st == 'sweep':
        p6 = P(spine=(-4, 0, tw * 0.8), chest=(0, 0, tw * 2.2), head=(0, 0, -tw * 1.8), upper_arm__W=arm_(W, 15, 60),
               forearm__W=(-30, 0, 0), upper_arm__O=arm_(O, 20, 10))
        p10 = P(spine=(8, 0, -tw * 0.8), chest=(6, 0, -tw * 2.2), head=(-6, 0, tw * 1.6), upper_arm__W=arm_(W, 80, 45),
                forearm__W=(-8, 0, 0), upper_arm__O=arm_(O, -30, 15), thigh__O=(-20, 0, 0), shin__O=(26, 0, 0),
                _loc=(0, -0.015, -0.025))
        p13 = dict(p10)
        p13['chest'] = (6, 0, -tw * 2.6)
        return [(0, b), (6, p6), (10, p10), (13, p13), (20, b)], 10
    raise SystemExit('unknown attack ' + st)


def clip_death(hipz, lie_h):
    b = base()

    def P(a, arms, knee, head=0, spine=0):
        p = dict(b)
        p['hips'] = (-a, 0, 0)
        p['spine'] = (spine, 0, 0)
        p['head'] = (head, 0, 0)
        p['upper_arm.L'] = (-arms * 0.3, D - arms, 0)
        p['upper_arm.R'] = (-arms * 0.3, -(D - arms), 0)
        p['forearm.L'] = (-20, 0, 0)
        p['forearm.R'] = (-20, 0, 0)
        p['thigh.L'] = (-knee, 0, 0)
        p['thigh.R'] = (-knee * 0.7, 0, 0)
        p['shin.L'] = (knee * 1.3, 0, 0)
        p['shin.R'] = (knee, 0, 0)
        ra = math.radians(a)
        p['_loc'] = (0, (hipz - 0.5) * math.sin(ra), -(hipz - lie_h) * (1 - math.cos(ra)))
        return p
    return [(0, b), (4, P(12, 25, 8, -12, -8)), (9, P(50, 60, 30, -6, -4)), (14, P(92, 75, 15, -10, 0)),
            (17, P(85, 70, 22, 4, 0)), (20, P(90, 70, 0, -4, 0)), (26, P(90, 70, 0, -4, 0))]


def rot(r):
    return Euler((math.radians(r[0]), math.radians(r[1]), math.radians(r[2])), 'YXZ').to_matrix()


def apply_pose(pose, frame=None, prev=None):
    acc = {}
    for pb in arm.pose.bones:
        B = pb.bone.matrix_local.to_3x3()
        r = pose.get(pb.name)
        pacc = acc[pb.parent.name] if pb.parent else Matrix.Identity(3)
        if r and r[0] == 'W':            # поворот задан в мире: кисть держит оружие в нужном положении, куда бы ни ушла рука
            R = pacc.inverted() @ rot(r[1:])
        elif r:
            R = rot(r)
        else:
            R = Matrix.Identity(3)
        acc[pb.name] = pacc @ R
        q = (B.inverted() @ R @ B).to_quaternion()
        if prev is not None:
            pq = prev.get(pb.name)
            if pq is not None and pq.dot(q) < 0:
                q.negate()
            prev[pb.name] = q.copy()
        pb.rotation_mode = 'QUATERNION'
        pb.rotation_quaternion = q
        pb.location = (0, 0, 0)
        if pb.name == 'hips':
            pb.location = B.inverted() @ Vector(pose.get('_loc', (0, 0, 0)))
        if frame is not None:
            pb.keyframe_insert('rotation_quaternion', frame=frame)
            if pb.name == 'hips':
                pb.keyframe_insert('location', frame=frame)


arm.animation_data_create()
torso_back = max((c.y for c in VERTS if abs(c.x) < 0.15 and J['hips'].z < c.z < J['chest'].z + 0.1), default=0.1)
lie_h = max(0.05, torso_back - J['hips'].y)
atk_keys, hit_frame = clip_attack()
CLIPS = {'idle': clip_idle(), 'walk': clip_walk(), 'attack': atk_keys, 'death': clip_death(J['hips'].z, lie_h)}
ACTS = {}
for cname, keys in CLIPS.items():
    act = bpy.data.actions.new(cname)
    arm.animation_data.action = act
    prev = {}
    for f, pose in keys:
        apply_pose(pose, f, prev)
    ACTS[cname] = act
arm.animation_data.action = None

# ---------- проверочные кадры ----------
cam = render_setup(448)
bpy.ops.mesh.primitive_plane_add(size=4, location=(0, 0, 0))
floor = bpy.context.object
fm = bpy.data.materials.new('floor')
fm.diffuse_color = (0.22, 0.24, 0.22, 1)
floor.data.materials.append(fm)
SHOTS = [('rest', None, 0, (0.45, -0.8, 0.3)), ('idle', 'idle', 30, (0.45, -0.8, 0.3)), ('walk6', 'walk', cfg['walk_frames'] // 4, (0.9, -0.35, 0.2)),
         ('walk18', 'walk', cfg['walk_frames'] * 3 // 4, (0.45, -0.8, 0.3)), ('wind', 'attack', 7, (0.9, -0.4, 0.25)),
         ('hit', 'attack', hit_frame, (0.9, -0.4, 0.25)), ('fall', 'death', 9, (0.9, -0.35, 0.3)), ('dead', 'death', 26, (0.9, -0.3, 0.25)),
         ('back', 'walk', 0, (-0.3, 0.9, 0.3)), ('hit2', 'attack', hit_frame, (-0.5, -0.8, 0.3))]
for i, (tag, cname, frame, d) in enumerate(SHOTS):
    if cname:
        arm.animation_data.action = ACTS[cname]
        if hasattr(arm.animation_data, 'action_slot') and ACTS[cname].slots:
            arm.animation_data.action_slot = ACTS[cname].slots[0]
        bpy.context.scene.frame_set(frame)
    else:
        arm.animation_data.action = None
        apply_pose({})
    bpy.context.view_layer.update()
    shoot(cam, os.path.join(OUT, '%s_%02d_%s.png' % (NAME, i, tag)), (0, 0.1 if tag in ('dead', 'fall') else 0, 0.5), 1.55, d)
bpy.data.objects.remove(floor, do_unlink=True)

# ---------- дорожки и экспорт ----------
arm.animation_data.action = None
apply_pose({})
for cname, act in ACTS.items():
    tr = arm.animation_data.nla_tracks.new()
    tr.name = cname
    st = tr.strips.new(cname, 0, act)
    if hasattr(st, 'action_slot') and act.slots:
        st.action_slot = act.slots[0]
bpy.context.scene.render.fps = FPS
bpy.context.scene.frame_set(0)
out = os.path.join(MODELS, 'chars', NAME + '.glb')
size = export_glb(out, [low, arm], anim=True)
durs = {c: round(keys[-1][0] / FPS, 3) for c, keys in CLIPS.items()}
update_manifest('chars', NAME, {'file': 'chars/' + NAME + '.glb', 'tris': tri_count(low), 'hit': round(hit_frame / atk_keys[-1][0], 3),
                                'anims': durs, 'top': round(top, 3),
                                'stride': round(4 * J['hip.L'].z * math.sin(math.radians(cfg['stride'])), 3)})
json.dump({'joints': joints2d(), 'pin': cfg['pin'], 'body_top': cfg['body_top']}, open(os.path.join(OUT, NAME + '_joints.json'), 'w'))
log('BUILD_OK', NAME, 'tris', tri_count(low), 'kb', size // 1024, 'top %.3f' % top, 'lie %.3f' % lie_h)
