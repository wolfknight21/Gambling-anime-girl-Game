"""Construye a Mirra en Blender con código y la exporta a public/mirra.glb.

Uso:  python -m pip install bpy   (o con Blender: blender -b -P blender/mirra.py)
      python blender/mirra.py

Las coordenadas se escriben como en three.js (x derecha, y arriba, z hacia el frente)
y se convierten a Blender (z arriba) con B().
"""
import math, os, sys
import bpy, bmesh
from mathutils import Vector

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'mirra.glb')
HEAD_Y = 2.05

def B(x, y, z):
    return Vector((x, -z, y))

# ---------- escena limpia ----------
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
col = scene.collection

COLORS = {
    'skin': (1.0, 0.86, 0.82), 'hair': (0.6, 0.38, 0.85), 'hairD': (0.46, 0.27, 0.7), 'hairL': (0.8, 0.64, 0.96), 'blouse': (0.6, 0.58, 0.64),
    'dress': (0.17, 0.10, 0.2), 'dress2': (0.24, 0.15, 0.28), 'white': (0.96, 0.93, 0.96), 'red': (0.85, 0.16, 0.25),
    'gold': (0.95, 0.71, 0.19), 'horn': (0.35, 0.27, 0.44),
}
MATS = {}
for name, c in COLORS.items():
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*c, 1)
    try:
        m.use_nodes = True
        bsdf = m.node_tree.nodes.get('Principled BSDF')
        if bsdf:
            bsdf.inputs['Base Color'].default_value = (*c, 1)
            bsdf.inputs['Roughness'].default_value = 0.8
    except Exception:
        pass
    MATS[name] = m

def link(obj, parent=None):
    col.objects.link(obj)
    if parent is not None:
        obj.parent = parent
    return obj

def mesh_obj(name, bm, mats, parent=None, loc=(0, 0, 0), subsurf=2, smooth=True):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    for m in mats:
        me.materials.append(MATS[m])
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    o = bpy.data.objects.new(name, me)
    o.location = loc
    link(o, parent)
    if subsurf:
        mod = o.modifiers.new('sub', 'SUBSURF'); mod.levels = subsurf; mod.render_levels = subsurf
    return o

def empty(name, loc, parent=None):
    e = bpy.data.objects.new(name, None)
    e.location = loc
    return link(e, parent)

def uv_sphere(r=1.0, seg=32, rings=16, scale=(1, 1, 1)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r)
    for v in bm.verts:
        v.co = Vector((v.co.x * scale[0], v.co.y * scale[1], v.co.z * scale[2]))
    return bm

def skin_obj(name, pts, radii, edges, mat_fn, parent=None, loc=(0, 0, 0), sub=2):
    """Malla orgánica a partir de un 'esqueleto' de puntos con radios (modificador Skin)."""
    me = bpy.data.meshes.new(name + '_sk')
    me.from_pydata([tuple(p) for p in pts], edges, [])
    o = bpy.data.objects.new(name, me)
    link(o, parent); o.location = loc
    o.modifiers.new('skin', 'SKIN')
    for i, r in enumerate(radii):
        me.skin_vertices[0].data[i].radius = r
    me.skin_vertices[0].data[0].use_root = True
    s = o.modifiers.new('sub', 'SUBSURF'); s.levels = sub
    # aplicar para poder asignar materiales por cara
    dg = bpy.context.evaluated_depsgraph_get()
    new = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear(); o.data = new
    names = []
    for p in new.polygons:
        c = p.center
        n = mat_fn(c)
        if n not in names:
            names.append(n)
            new.materials.append(MATS[n])
        p.material_index = names.index(n)
        p.use_smooth = True
    return o

def strand(name, pts, r0, r1, mat, parent, res=3):
    """Mechón/cuerno: curva NURBS con grosor que se adelgaza hacia la punta."""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = 1.0
    cu.bevel_resolution = res
    cu.use_fill_caps = True
    sp = cu.splines.new('NURBS')
    sp.points.add(len(pts) - 1)
    n = len(pts)
    for i, p in enumerate(pts):
        sp.points[i].co = (*B(*p), 1)
        t = i / (n - 1)
        sp.points[i].radius = r0 + (r1 - r0) * t ** 1.1
    sp.order_u = 4
    sp.use_endpoint_u = True
    sp.resolution_u = 10
    o = bpy.data.objects.new(name + '_c', cu)
    link(o)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    bpy.data.objects.remove(o)
    me.materials.append(MATS[mat])
    for p in me.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    link(ob, parent)
    return ob

# ---------- raíz ----------
root = empty('Mirra', (0, 0, 0))

# ---------- torso (Skin) ----------
P = [B(0, -.1, 0), B(0, .3, 0), B(0, .72, .02), B(0, 1.0, 0), B(0, 1.32, 0)]
R = [(.42, .32), (.3, .24), (.5, .32), (.2, .18), (.15, .15)]
torso = skin_obj('Body', P, R, [(0, 1), (1, 2), (2, 3), (3, 4)], lambda c: 'skin' if c.z > 1.02 else 'blouse' if c.z > .52 else 'dress', root)
# cordones del corsé en zigzag
zz = [(((-1) ** k) * .09, .5 - k * .055, .3 + .02 * math.sin(k)) for k in range(8)]
strand('Laces', zz, .016, .016, 'white', root)

# ---------- falda con pliegues ----------
bm = bmesh.new()
RING, SEG = 14, 72
rings = []
for k in range(RING + 1):
    t = k / RING
    y = .22 - t * 1.25
    r = .44 + (1.15 - .44) * (1 - (1 - t) ** 1.6)
    ring = []
    for j in range(SEG):
        a = j / SEG * math.tau
        pr = r * (1 + .06 * t * math.sin(a * 16))
        ring.append(bm.verts.new(B(math.cos(a) * pr, y, math.sin(a) * pr * .92)))
    rings.append(ring)
for k in range(RING):
    for j in range(SEG):
        a, b2 = rings[k][j], rings[k][(j + 1) % SEG]
        c, d = rings[k + 1][(j + 1) % SEG], rings[k + 1][j]
        bm.faces.new((a, b2, c, d))
skirt = mesh_obj('Skirt', bm, ['dress'], root, subsurf=1)
# volante blanco
bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=False, segments=72, radius1=1.2, radius2=1.14, depth=.12)
for v in bm.verts:
    v.co = Vector((v.co.x, v.co.y * .92, v.co.z - 1.02))
mesh_obj('Frill', bm, ['white'], root, subsurf=1)

# cinturón y broche
bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=False, segments=48, radius1=.47, radius2=.45, depth=.14)
for v in bm.verts:
    v.co = Vector((v.co.x, v.co.y * .85, v.co.z + .12))
mesh_obj('Belt', bm, ['dress2'], root, subsurf=1)
for sd in (-1, 1):  # piernas con medias oscuras
    skin_obj('Leg', [B(sd * .25, -.8, 0), B(sd * .24, -1.6, 0), B(sd * .22, -2.4, .02)], [(.17, .17), (.13, .13), (.11, .12)],
             [(0, 1), (1, 2)], lambda c: 'dress', root, sub=1)
mesh_obj('Brooch', uv_sphere(.07, 20, 10, (1, .5, 1)), ['gold'], root, loc=B(0, .13, .4), subsurf=1)
mesh_obj('BroochGem', uv_sphere(.04, 16, 8), ['red'], root, loc=B(0, .13, .44), subsurf=1)

# cuello blanco (dos solapas) y moño rojo
for sd in (-1, 1):
    bm = bmesh.new()
    pts = [B(sd * .08, 1.1, .2), B(sd * .38, 1.02, .2), B(sd * .3, .86, .34), B(sd * .06, .9, .4)]
    vs = [bm.verts.new(p) for p in pts]
    f = bm.faces.new(vs)
    bmesh.ops.solidify(bm, geom=[f], thickness=.03)
    mesh_obj('Collar' + ('L' if sd < 0 else 'R'), bm, ['white'], root, subsurf=2)
bow = empty('Bow', B(0, .95, .42), root)
for sd in (-1, 1):
    mesh_obj('BowLoop', uv_sphere(.13, 16, 10, (1.2, .45, .8)), ['red'], bow, loc=B(sd * .14, 0, 0), subsurf=1)
    mesh_obj('BowTail', uv_sphere(.06, 12, 8, (.7, .3, 2.2)), ['red'], bow, loc=B(sd * .07, -.17, -.02), subsurf=1)
mesh_obj('BowKnot', uv_sphere(.06, 12, 8), ['gold'], bow, subsurf=1)

# ---------- brazos (objetos con origen en el hombro para animarlos) ----------
for sd, nm in ((-1, 'ArmL'), (1, 'ArmR')):
    arm = empty(nm, B(sd * .64, .9, 0), root)
    pts = [B(0, 0, 0), B(0, -.18, 0), B(0, -.5, 0), B(0, -.86, 0), B(0, -.96, 0)]
    rad = [(.17, .17), (.21, .2), (.13, .13), (.12, .12), (.17, .17)]
    skin_obj(nm + 'Sleeve', pts, rad, [(0, 1), (1, 2), (2, 3), (3, 4)], lambda c: 'white' if c.z < -.84 else 'blouse', arm, sub=2)
    mesh_obj(nm + 'Hand', uv_sphere(.11, 20, 12, (.9, .7, 1.2)), ['skin'], arm, loc=B(0, -1.06, .02), subsurf=1)

# ---------- cabeza ----------
head = empty('Head', B(0, HEAD_Y, 0), root)
bm = uv_sphere(1.0, 48, 32, (1, .96, 1))
for v in bm.verts:  # barbilla un poco más fina
    if v.co.z < -.45:
        t = min(1, (-.45 - v.co.z) / .55)
        v.co.x *= 1 - .18 * t
        v.co.z -= .08 * t
mesh_obj('HeadMesh', bm, ['skin'], head, subsurf=1)
for sd in (-1, 1):  # orejas puntiagudas de demonio
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=12, radius1=.14, radius2=.0, depth=.42)
    for v in bm.verts:
        v.co = Vector((v.co.x * .45, v.co.y, v.co.z))
    o = mesh_obj('Ear', bm, ['skin'], head, loc=B(sd * .98, -.05, -.05), subsurf=1)
    o.rotation_euler = (0, sd * 1.25, 0)

mesh_obj('HairCap', uv_sphere(1.06, 48, 32), ['hair'], head, loc=B(0, .1, -.2), subsurf=1)
bm = uv_sphere(1.045, 48, 24)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < .35], context='VERTS')
o = mesh_obj('HairTop', bm, ['hair'], head, loc=B(0, .12, .05), subsurf=1)
o.rotation_euler = (-.25, 0, 0)

# flequillo
for i, x in enumerate([-.8, -.6, -.4, -.2, 0, .2, .4, .6, .8]):
    tipY = .2 + abs(x) * .14 - (i % 2) * .09
    s = math.sqrt(max(0, 1 - x * x * .8))
    strand('Bang%d' % i, [(x * .55, 1.02, .2), (x * .85, .86, .76 * s + .1), (x * .95, tipY + .2, .99 * s + .03), (x * .98, tipY, .98 * s)],
           .17, .02, 'hairL' if i == 4 else 'hair', head)

# mechones largos (cada uno es un objeto para que se mezan en el juego)
locks = empty('Locks', (0, 0, 0), head)
n = 0
def wavy(name, a, ln, r0, flare, phase, mat, parent, z0=0):
    """Mechón ondulado: baja desde la cabeza abriéndose hacia afuera y ondulando a los lados."""
    sx, sz = math.cos(a), -math.sin(a)
    tx, tz = -sz, sx  # dirección tangente alrededor de la cabeza
    pts = []
    for k in range(9):
        t = k / 8
        y = .8 - t * (ln + .8)
        rad = .7 + (1.15 - .7) * min(1, t * 3) + flare * t ** 1.3
        wv = .13 * math.sin(t * 7 + phase) * t
        pts.append((sx * rad + tx * wv, y, sz * rad + tz * wv + z0 - .1 * t))
    pts[-1] = (pts[-1][0] + sx * .15, pts[-1][1] + .12, pts[-1][2] + sz * .15)  # punta que se curva hacia afuera
    return strand(name, pts, r0, .03, mat, parent)

n = 0
for i in range(40):
    a = math.pi * (.22 + 1.56 * i / 39)
    if -math.sin(a) > .3:
        continue
    wavy('Lock%d' % n, a, 2.8 + math.sin(i * 1.7) * .3, .34, .32, i * 1.3, 'hairD' if i % 3 == 0 else 'hair', locks)
    n += 1
for i in range(14):  # capa corta para dar volumen
    a = math.pi * (.3 + 1.4 * i / 13)
    if -math.sin(a) > .2:
        continue
    wavy('Lock%d' % n, a, 1.5 + math.sin(i) * .2, .4, .35, i * 2.1, 'hair', locks)
    n += 1
for sd in (-1, 1):  # mechones delanteros sobre los hombros
    wavy('Side%d' % (sd > 0), math.pi / 2 - sd * math.pi / 2 + sd * .25, 2.0, .22, .0, sd * 1.5, 'hair', locks, z0=.25)
strand('Ahoge', [(0, 1.05, .1), (.05, 1.38, .15), (.32, 1.52, 0), (.42, 1.3, -.1)], .06, .012, 'hair', head)

# cuernos curvos
for sd in (-1, 1):
    strand('Horn' + ('L' if sd < 0 else 'R'), [(sd * .5, .78, .08), (sd * .72, 1.14, 0), (sd * 1.03, 1.32, -.18), (sd * 1.27, 1.17, -.38), (sd * 1.24, .92, -.44)],
           .16, .012, 'horn', head, res=4)

# ---------- exportar ----------
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=True, export_yup=True, export_materials='EXPORT', export_normals=True)
print('OK', OUT, os.path.getsize(OUT))
