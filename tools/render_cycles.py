# Render fotorrealista con Blender/Cycles: el soporte de pared en una estantería de roble sobre un mueble
# bajo terracota, con los dos paquetes de incienso, varilla encendida y humo volumétrico.
# Requiere `pip install bpy pillow numpy` (Python 3.13 → bpy 5.x).
# Uso:
#   node tools/export_geo.mjs modelo.json geo.json && node tools/pack_textures.mjs carpeta
#   python tools/render_cycles.py geo.json carpeta_texturas carpeta_salida [muestras] [ancho] [planos]
#   planos: lista separada por comas (contexto,medio,paquetes,varilla); por defecto todos.
import sys, os, json, math, random
import bpy, bmesh
from mathutils import Vector, Euler
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

geo_path, tex_dir, out_dir = sys.argv[1:4]
SAMPLES = int(sys.argv[4]) if len(sys.argv) > 4 else 256
WIDTH = int(sys.argv[5]) if len(sys.argv) > 5 else 1800
ONLY = sys.argv[6].split(',') if len(sys.argv) > 6 else None
os.makedirs(out_dir, exist_ok=True)
geo = json.load(open(geo_path))
random.seed(7)
S = 0.001  # mm → m
WALL_Y = -21.3
FLOOR_Z = -1250

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
col = sc.collection

# ---------- utilidades
def node_mat(name):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    return m, nt, out

def principled(name, color, rough=.5, metal=0., coat=0., coat_rough=.3, aniso=0., sss=0.):
    m, nt, out = node_mat(name)
    b = nt.nodes.new('ShaderNodeBsdfPrincipled')
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Coat Roughness'].default_value = coat_rough
    b.inputs['Anisotropic'].default_value = aniso
    if sss: b.inputs['Subsurface Weight'].default_value = sss
    nt.links.new(b.outputs[0], out.inputs['Surface'])
    return m, nt, b

def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)

def obj_from(name, verts, faces, mats=(), smooth=False, uvs=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces]); me.update()
    for m in mats: me.materials.append(m)
    if uvs is not None:
        uv = me.uv_layers.new()
        for poly in me.polygons:
            for li in poly.loop_indices:
                uv.data[li].uv = uvs[me.loops[li].vertex_index]
    if smooth:
        for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new(name, me); col.objects.link(o); return o

def box(name, cx, cy, cz, sx, sy, sz, mat, bevel=0.0):
    """Caja en mm (centro y tamaños)."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector(((cx + v.co.x * sx) * S, (cy + v.co.y * sy) * S, (cz + v.co.z * sz) * S))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(mat)
    o = bpy.data.objects.new(name, me); col.objects.link(o)
    if bevel:
        md = o.modifiers.new('bv', 'BEVEL'); md.width = bevel * S; md.segments = 3; md.harden_normals = True
        for p in me.polygons: p.use_smooth = True
    return o

def lathe(name, prof, mat, cx, cy, cz, seg=96):
    """Sólido de revolución: perfil [(r,h)] en mm alrededor de Z."""
    verts, faces = [], []
    n = len(prof)
    for i in range(seg):
        a = 2 * math.pi * i / seg
        for r, h in prof: verts.append(((cx + r * math.cos(a)) * S, (cy + r * math.sin(a)) * S, (cz + h) * S))
    for i in range(seg):
        j = (i + 1) % seg
        for k in range(n - 1): faces.append((i * n + k, j * n + k, j * n + k + 1, i * n + k + 1))
    return obj_from(name, verts, faces, [mat], smooth=True)

def tube(name, pts, r, mat):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r * S; cu.bevel_resolution = 4
    sp = cu.splines.new('NURBS'); sp.points.add(len(pts) - 1); sp.use_endpoint_u = True; sp.order_u = 4
    for p, q in zip(sp.points, pts): p.co = (q[0] * S, q[1] * S, q[2] * S, 1)
    cu.materials.append(mat); o = bpy.data.objects.new(name, cu); col.objects.link(o); return o

def img_tex(nt, path, extension='REPEAT', non_color=False):
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(path); t.extension = extension
    if non_color: t.image.colorspace_settings.name = 'Non-Color'
    t.interpolation = 'Cubic'; return t

# ---------- soporte (malla del CAD)
steel_m, nt, b = principled('acero_satinado', srgb('#c9ccd0'), rough=.26, metal=1., aniso=.6)
an = nt.nodes.new('ShaderNodeTexNoise'); an.inputs['Scale'].default_value = 900; an.inputs['Detail'].default_value = 2
mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1, 40, 1)
tc = nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(tc.outputs['Object'], mp.inputs[0]); nt.links.new(mp.outputs[0], an.inputs['Vector'])
bm_ = nt.nodes.new('ShaderNodeBump'); bm_.inputs['Strength'].default_value = .08; nt.links.new(an.outputs['Fac'], bm_.inputs['Height']); nt.links.new(bm_.outputs[0], b.inputs['Normal'])
powder_m, nt, b = principled('chapa_pintura_polvo', srgb('#1f2124'), rough=.58, metal=0., coat=.12, coat_rough=.5)
pn = nt.nodes.new('ShaderNodeTexNoise'); pn.inputs['Scale'].default_value = 4000; pn.inputs['Detail'].default_value = 4
pb = nt.nodes.new('ShaderNodeBump'); pb.inputs['Strength'].default_value = .05; nt.links.new(pn.outputs['Fac'], pb.inputs['Height']); nt.links.new(pb.outputs[0], b.inputs['Normal'])

P = geo['pos']; tri = len(P) // 9
verts = [(P[i] * S, P[i + 1] * S, P[i + 2] * S) for i in range(0, len(P), 3)]
faces = [(3 * t, 3 * t + 1, 3 * t + 2) for t in range(tri)]
hold = obj_from('soporte', verts, faces, [steel_m, powder_m])
steel_idx = [i for i, c in enumerate(geo['mats']) if min(c[:3]) > .2]
mi = [0] * tri
for start, count, m in geo['groups']:
    for t in range(start // 3, (start + count) // 3): mi[t] = 0 if m in steel_idx else 1
hold.data.polygons.foreach_set('material_index', mi)
bm = bmesh.new(); bm.from_mesh(hold.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.00002)
bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(.5), verts=bm.verts, edges=bm.edges, delimit={'MATERIAL'})
bm.to_mesh(hold.data); bm.free()
md = hold.modifiers.new('bv', 'BEVEL'); md.width = .00035; md.segments = 2; md.limit_method = 'ANGLE'; md.angle_limit = math.radians(40); md.harden_normals = True
hold.modifiers.new('tri', 'TRIANGULATE')
for p in hold.data.polygons: p.use_smooth = True

# tornillos (cabeza alomada de zinc)
zinc, *_ = principled('zinc', srgb('#b9bdc2'), rough=.3, metal=1.)
for x, z in geo['screws']:
    o = lathe('tornillo', [(0, 3.2), (2.5, 2.8), (3.6, 1.6), (3.8, 0), (0.01, 0)], zinc, 0, 0, 0, seg=48)
    o.rotation_euler = (math.radians(-90), 0, 0); o.location = (x * S, (WALL_Y + 1.6) * S, z * S)
    # ^ el eje de revolución pasa a ser +Y (sale de la pared)

# ---------- paquetes
def packet(kind, y, lean, dz, side_hex):
    body_m, *_ = principled('paquete_' + kind, srgb(side_hex), rough=.45, coat=.35, coat_rough=.25)
    m, nt, b = principled('frente_' + kind, (1, 1, 1), rough=.42, coat=.4, coat_rough=.22)
    t = img_tex(nt, os.path.join(tex_dir, f'paquete_{kind}.png'), 'EXTEND'); nt.links.new(t.outputs[0], b.inputs['Base Color'])
    o = box('paquete_' + kind, 0, 0, 32.5, 230, 14, 65, body_m, bevel=.6)
    fv = [(115 * S, 7.06 * S, .4 * S), (-115 * S, 7.06 * S, .4 * S), (-115 * S, 7.06 * S, 64.6 * S), (115 * S, 7.06 * S, 64.6 * S)]
    f = obj_from('frente_' + kind, fv, [(0, 1, 2, 3)], [m], uvs=[(0, 0), (1, 0), (1, 1), (0, 1)])
    f.parent = o
    o.rotation_euler = (math.radians(-lean), 0, 0); o.location = (0, y * S, (1.5 + dz) * S)
    return o
packet('nag', -11.5, 0, 4, '#2d55a5')
packet('cin', 3.5, 13, 0, '#b04f2c')

# ---------- varilla encendida, brasa y humo volumétrico
st = geo['stick'] or {'pos': [-29.4, 0, 156.7], 'rot': [0, 42, 0], 'h': 220}
d = Vector((0, 0, 1)); d.rotate(Euler([math.radians(a) for a in st['rot']], 'XYZ'))
tip0 = Vector(st['pos']) - d * (st['h'] / 2 - .2)
def seg(a, b, r, mat):
    c = tip0 + d * ((a + b) / 2)
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=r * S, depth=(b - a) * S, location=c * S)
    o = bpy.context.object; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d)
    o.data.materials.append(mat); bpy.ops.object.shade_smooth(); return o
bamboo, *_ = principled('bambu', srgb('#c9a060'), rough=.6)
incense, nt, b = principled('masa_incienso', srgb('#7f4a2c'), rough=.95)
gn = nt.nodes.new('ShaderNodeTexNoise'); gn.inputs['Scale'].default_value = 3000; gb = nt.nodes.new('ShaderNodeBump'); gb.inputs['Strength'].default_value = .5
nt.links.new(gn.outputs['Fac'], gb.inputs['Height']); nt.links.new(gb.outputs[0], b.inputs['Normal'])
ash, *_ = principled('ceniza', srgb('#9b968e'), rough=1)
ember_m, nt, out = node_mat('brasa'); em = nt.nodes.new('ShaderNodeEmission'); em.inputs['Color'].default_value = (1, .28, .05, 1); em.inputs['Strength'].default_value = 18
nt.links.new(em.outputs[0], out.inputs['Surface'])
seg(0, 70, .75, bamboo); seg(70, 193, 1.2, incense); seg(193, 199.2, 1.22, ash); seg(199.2, 201, 1.1, ember_m)
tip = tip0 + d * 201
pl = bpy.data.lights.new('brasa', 'POINT'); pl.energy = .02; pl.color = (1, .45, .15); pl.shadow_soft_size = .001
o = bpy.data.objects.new('brasa', pl); o.location = tip * S; col.objects.link(o)

smoke_m, nt, out = node_mat('humo')
vol = nt.nodes.new('ShaderNodeVolumePrincipled'); vol.inputs['Color'].default_value = (.62, .64, .7, 1); vol.inputs['Absorption Color'].default_value = (.35, .36, .4, 1)
vol.inputs['Density Attribute'].default_value = ''; vol.inputs['Anisotropy'].default_value = .3
nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 160; nz.inputs['Detail'].default_value = 6; nz.inputs['Roughness'].default_value = .6
ramp = nt.nodes.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].position = .38; ramp.color_ramp.elements[1].position = .7
mul = nt.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; mul.inputs[1].default_value = 900
nt.links.new(nz.outputs['Fac'], ramp.inputs[0]); nt.links.new(ramp.outputs[0], mul.inputs[0]); nt.links.new(mul.outputs[0], vol.inputs['Density'])
nt.links.new(vol.outputs[0], out.inputs['Volume'])
random.seed(3)
for s in range(2):
    pts, p = [], tip.copy()
    for k in range(16):
        pts.append(p.copy())
        p += Vector((math.sin(k * .7 + s * 2.1) * (1.5 + k * 1.1), math.cos(k * .5 + s) * k * .6, 14 + k * 1.6))
    cu = bpy.data.curves.new('humo', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1 * S; cu.bevel_resolution = 6; cu.use_fill_caps = True
    sp = cu.splines.new('NURBS'); sp.points.add(len(pts) - 1); sp.use_endpoint_u = True; sp.order_u = 4
    for i, (pt, q) in enumerate(zip(sp.points, pts)): pt.co = (*(q * S), 1); pt.radius = (.9 + i * .55) * (1 if s == 0 else .7)
    cu.materials.append(smoke_m); o = bpy.data.objects.new('humo', cu); col.objects.link(o)
    bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.convert(target='MESH')

# ---------- pared de microcemento
wall_m, nt, b = principled('microcemento', srgb('#d8c9b3'), rough=.88)
tcw = nt.nodes.new('ShaderNodeTexCoord')
n1 = nt.nodes.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = 2.2; n1.inputs['Detail'].default_value = 8; n1.inputs['Roughness'].default_value = .62
n2 = nt.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 90; n2.inputs['Detail'].default_value = 10; n2.inputs['Roughness'].default_value = .7
nt.links.new(tcw.outputs['Object'], n1.inputs['Vector']); nt.links.new(tcw.outputs['Object'], n2.inputs['Vector'])
cr = nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color = (*srgb('#c4b199'), 1); cr.color_ramp.elements[1].color = (*srgb('#e3d7c5'), 1)
cr.color_ramp.elements[0].position = .3; cr.color_ramp.elements[1].position = .72
nt.links.new(n1.outputs['Fac'], cr.inputs[0]); nt.links.new(cr.outputs[0], b.inputs['Base Color'])
mixh = nt.nodes.new('ShaderNodeMath'); mixh.operation = 'MULTIPLY_ADD'; mixh.inputs[1].default_value = .35
nt.links.new(n2.outputs['Fac'], mixh.inputs[0]); nt.links.new(n1.outputs['Fac'], mixh.inputs[2])
wb = nt.nodes.new('ShaderNodeBump'); wb.inputs['Strength'].default_value = .3; wb.inputs['Distance'].default_value = .002
nt.links.new(mixh.outputs[0], wb.inputs['Height']); nt.links.new(wb.outputs[0], b.inputs['Normal'])
box('pared', 0, WALL_Y - 50, 600, 9000, 100, 5000, wall_m)
# pared lateral derecha (donde está la ventana no se ve; da rebote de luz)
box('pared_lat', 2600, 1500, 600, 100, 3200, 5000, wall_m)

# ---------- suelo: baldosa de barro claro 300x300
floor_m, nt, b = principled('baldosa', srgb('#cdb08c'), rough=.62)
br = nt.nodes.new('ShaderNodeTexBrick'); br.offset = 0; br.squash_frequency = 1
br.inputs['Scale'].default_value = 1 / .3; br.inputs['Mortar Size'].default_value = .006; br.inputs['Brick Width'].default_value = 1; br.inputs['Row Height'].default_value = 1
br.inputs['Bias'].default_value = 0; br.inputs['Color1'].default_value = (*srgb('#d2b593'), 1); br.inputs['Color2'].default_value = (*srgb('#c39e78'), 1)
br.inputs['Mortar'].default_value = (*srgb('#b9a184'), 1)
tcf = nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(tcf.outputs['Object'], br.inputs['Vector'])
fn = nt.nodes.new('ShaderNodeTexNoise'); fn.inputs['Scale'].default_value = 25; fn.inputs['Detail'].default_value = 8
mixc = nt.nodes.new('ShaderNodeMix'); mixc.data_type = 'RGBA'; mixc.blend_type = 'MULTIPLY'; mixc.inputs['Factor'].default_value = .25
nt.links.new(br.outputs['Color'], mixc.inputs['A']); nt.links.new(fn.outputs['Color'], mixc.inputs['B']); nt.links.new(mixc.outputs['Result'], b.inputs['Base Color'])
fb = nt.nodes.new('ShaderNodeBump'); fb.inputs['Strength'].default_value = .4; fb.invert = True
nt.links.new(br.outputs['Fac'], fb.inputs['Height']); nt.links.new(fb.outputs[0], b.inputs['Normal'])
fl = box('suelo', 0, 2000, FLOOR_Z - 10, 9000, 4400, 20, floor_m)

# ---------- mueble: base terracota + estantería abierta de roble
terra_m, nt, b = principled('terracota', srgb('#a0583d'), rough=.72, coat=.08)
tn = nt.nodes.new('ShaderNodeTexNoise'); tn.inputs['Scale'].default_value = 600; tb = nt.nodes.new('ShaderNodeBump'); tb.inputs['Strength'].default_value = .03
nt.links.new(tn.outputs['Fac'], tb.inputs['Height']); nt.links.new(tb.outputs[0], b.inputs['Normal'])
oak_m, nt, b = principled('roble', srgb('#b08a5f'), rough=.55, coat=.1, coat_rough=.4)
tco = nt.nodes.new('ShaderNodeTexCoord'); mpo = nt.nodes.new('ShaderNodeMapping'); mpo.inputs['Scale'].default_value = (1, 1, 14)
wv = nt.nodes.new('ShaderNodeTexWave'); wv.wave_type = 'RINGS'; wv.inputs['Scale'].default_value = 3; wv.inputs['Distortion'].default_value = 9; wv.inputs['Detail'].default_value = 6
nt.links.new(tco.outputs['Object'], mpo.inputs[0]); nt.links.new(mpo.outputs[0], wv.inputs['Vector'])
ocr = nt.nodes.new('ShaderNodeValToRGB'); ocr.color_ramp.elements[0].color = (*srgb('#9a754c'), 1); ocr.color_ramp.elements[1].color = (*srgb('#c39c6e'), 1)
nt.links.new(wv.outputs['Fac'], ocr.inputs[0]); nt.links.new(ocr.outputs[0], b.inputs['Base Color'])
ob = nt.nodes.new('ShaderNodeBump'); ob.inputs['Strength'].default_value = .05; nt.links.new(wv.outputs['Fac'], ob.inputs['Height']); nt.links.new(ob.outputs[0], b.inputs['Normal'])
stone_m, *_ = principled('piedra_blanca', srgb('#eeebe5'), rough=.32, coat=.25, coat_rough=.3)

D = 280                      # fondo de la estantería
Y0 = WALL_Y
BASE_TOP = -800               # encimera del mueble bajo
XS = [-1340, -670, 0, 670, 1340]   # ejes de los montantes... el central se omite (hueco del soporte)
CAB_W = 2680
# mueble bajo terracota (zócalo retranqueado) y encimera de piedra
box('zocalo', 0, Y0 + D / 2 + 10, FLOOR_Z + 40, CAB_W - 20, D - 60, 80, bpy.data.materials['roble'])
for i in range(4):
    w = CAB_W / 4
    box(f'puerta{i}', -CAB_W / 2 + w / 2 + i * w, Y0 + (D + 40) / 2, (FLOOR_Z + 80 + BASE_TOP - 20) / 2, w - 4, D + 40, BASE_TOP - 20 - FLOOR_Z - 80, terra_m, bevel=1.5)
box('encimera', 0, Y0 + (D + 50) / 2, BASE_TOP - 10, CAB_W + 10, D + 50, 20, stone_m, bevel=1.5)
# montantes y baldas de roble (30 mm)
TOP = 1400
for x in (-1340, -670, 670, 1340):
    box('montante', x, Y0 + D / 2, (BASE_TOP + TOP) / 2, 30, D, TOP - BASE_TOP, oak_m, bevel=1)
box('balda_sup', 0, Y0 + D / 2, TOP + 15, CAB_W + 30, D, 30, oak_m, bevel=1)
SH = [-340, 120, 580, 1000]
for z in SH:
    for xa, xb in ((-1340, -670), (670, 1340)):
        box('balda', (xa + xb) / 2, Y0 + D / 2, z, xb - xa - 30, D, 30, oak_m, bevel=1)
# hueco central: baldas a la misma altura que las laterales salvo la que ocuparía el soporte
for z in (SH[0], SH[2], SH[3]): box('balda_c', 0, Y0 + D / 2, z, 1340 - 30, D, 30, oak_m, bevel=1)

# ---------- objetos de la estantería
book_cols = ['#e8e1d4', '#56604f', '#c9b79a', '#8c5a3c', '#d9cfc0', '#3e4a52', '#b88d6a', '#efe9dd', '#7d8a74', '#a3694a']
book_mats = [principled('libro', srgb(c), rough=.8)[0] for c in book_cols]
def books_upright(xa, z, n, lean_last=True):
    x = xa
    for i in range(n):
        t = random.uniform(16, 38); h = random.uniform(200, 260); dpt = random.uniform(150, 190)
        box('libro', x + t / 2, Y0 + 20 + dpt / 2, z + 15 + h / 2, t, dpt, h, random.choice(book_mats), bevel=1.2); x += t + .5
    if lean_last:
        t, h, dpt = 24, 240, 170
        o = box('libro', 0, 0, 0, t, dpt, h, random.choice(book_mats), bevel=1.2)
        o.location = ((x + 4 + h * math.sin(.32) / 2 + t / 2) * S, (Y0 + 20 + dpt / 2) * S, (z + 15 + h * math.cos(.32) / 2) * S); o.rotation_euler = (0, .32, 0)
    return x
def books_stack(xc, z, n):
    zz = z + 15
    for i in range(n):
        t = random.uniform(22, 40); w = random.uniform(210, 250); dpt = random.uniform(160, 190)
        o = box('libro', xc + random.uniform(-8, 8), Y0 + 30 + dpt / 2, zz + t / 2, w, dpt, t, random.choice(book_mats), bevel=1.2)
        o.rotation_euler = (0, 0, math.radians(random.uniform(-4, 4))); zz += t
    return zz

sage_m, nt, b = principled('ceramica_salvia', srgb('#8e9b86'), rough=.7)
cn = nt.nodes.new('ShaderNodeTexNoise'); cn.inputs['Scale'].default_value = 300; cb = nt.nodes.new('ShaderNodeBump'); cb.inputs['Strength'].default_value = .12
nt.links.new(cn.outputs['Fac'], cb.inputs['Height']); nt.links.new(cb.outputs[0], b.inputs['Normal'])
cream_m, *_ = principled('ceramica_crema', srgb('#e7e0d3'), rough=.5)
clay_m, *_ = principled('barro', srgb('#b5714f'), rough=.85)
brass_m, *_ = principled('laton', srgb('#c9a46a'), rough=.28, metal=1.)
stem_m, *_ = principled('rama_seca', srgb('#8a7558'), rough=.9)
vase = [(0, 0), (40, 0), (52, 30), (58, 90), (52, 150), (32, 195), (22, 215), (24, 232), (27, 236), (24, 238), (19, 230), (19, 200), (0, 200)]

# bahía izquierda (x 670..1340) y derecha (-1340..-670); +x se ve a la izquierda desde la cámara
books_upright(700, SH[0], 9); lathe('jarron', vase, sage_m, 1180, Y0 + 130, SH[0] + 15)
for k in range(5):
    p0 = Vector((1180, Y0 + 130, SH[0] + 230)); pts = [p0.copy()]
    for s in range(5): p0 += Vector((random.uniform(-40, 40) + (k - 2) * 14, random.uniform(-20, 20), random.uniform(60, 95))); pts.append(p0.copy())
    tube('rama', pts, 1.6, stem_m)
z2 = books_stack(860, SH[1], 4); lathe('cuenco', [(0, 0), (35, 0), (70, 25), (82, 52), (79, 54), (66, 28), (30, 6), (0, 6)], cream_m, 860, Y0 + 130, z2)
lathe('vasija', [(0, 0), (45, 0), (70, 50), (72, 90), (55, 135), (38, 150), (36, 160), (30, 160), (30, 152), (0, 152)], clay_m, 1200, Y0 + 140, SH[1] + 15)
books_upright(1000, SH[2], 8, lean_last=False); lathe('esfera', [(0, 0), (20, 2), (40, 15), (52, 40), (55, 60), (52, 80), (40, 105), (20, 118), (0, 120)], cream_m, 830, Y0 + 140, SH[2] + 15)
lathe('portavela', [(0, 0), (40, 0), (40, 5), (10, 9), (8, 70), (18, 74), (18, 80), (0, 80)], brass_m, 900, Y0 + 140, SH[3] + 15)
lathe('vela', [(0, 0), (9, 0), (9, 150), (6, 155), (0, 156)], principled('cera', srgb('#f3eee4'), rough=.5, sss=.3)[0], 900, Y0 + 140, SH[3] + 15 + 80)
books_stack(1180, SH[3], 3)
books_upright(-1310, SH[0], 7); lathe('jarron2', [(0, 0), (60, 0), (75, 60), (70, 140), (50, 190), (44, 200), (0, 200)], cream_m, -820, Y0 + 130, SH[0] + 15)
lathe('maceta', [(0, 0), (55, 0), (70, 140), (66, 142), (0, 142)], clay_m, -1180, Y0 + 140, SH[1] + 15)
plant_m, *_ = principled('hoja', srgb('#55663f'), rough=.55, sss=.15)
for k in range(9):   # planta: hojas de sansevieria (láminas verticales)
    a = k * 2.4; r = 18 + (k % 3) * 10; h = random.uniform(220, 360)
    x0, y0 = -1180 + r * math.cos(a), Y0 + 140 + r * math.sin(a)
    w = 22; ln = math.radians(random.uniform(-14, 14))
    vs = [(x0 - w / 2, y0, SH[1] + 140), (x0 + w / 2, y0, SH[1] + 140), (x0 + w / 3 + h * math.sin(ln) * .8, y0, SH[1] + 140 + h * .8), (x0 + h * math.sin(ln), y0, SH[1] + 140 + h)]
    o = obj_from('hoja', [tuple(c * S for c in v) for v in vs], [(0, 1, 2, 3)], [plant_m]); o.modifiers.new('sol', 'SOLIDIFY').thickness = .0015
    o.rotation_mode = 'XYZ'
z3 = books_stack(-1000, SH[1], 2)
books_upright(-1150, SH[2], 6, lean_last=False); lathe('vaso', [(0, 0), (35, 0), (38, 120), (35, 121), (32, 4), (0, 4)], sage_m, -820, Y0 + 130, SH[2] + 15)
books_stack(-1000, SH[3], 5)
# hueco central: sobre la balda alta, un cuadro apoyado y una cerámica
art_m, nt, b = principled('lamina', (1, 1, 1), rough=.8)
im = Image.new('RGB', (600, 800), (236, 229, 216)); dr = ImageDraw.Draw(im)
dr.ellipse((150, 220, 450, 520), fill=(176, 104, 72)); dr.rectangle((150, 370, 450, 620), fill=(176, 104, 72)); dr.rectangle((80, 620, 520, 640), fill=(80, 74, 66))
p_art = os.path.join(out_dir, '_lamina.png'); im.save(p_art)
t = img_tex(nt, p_art, 'EXTEND'); nt.links.new(t.outputs[0], b.inputs['Base Color'])
fr = box('marco', 0, 0, 0, 330, 18, 420, oak_m, bevel=1); fr.location = (-120 * S, (Y0 + 60) * S, (SH[2] + 15 + 205) * S); fr.rotation_euler = (math.radians(8), 0, 0)
art = obj_from('lamina', [(-.14, -.0095, -.18), (.14, -.0095, -.18), (.14, -.0095, .18), (-.14, -.0095, .18)], [(0, 1, 2, 3)], [art_m], uvs=[(0, 0), (1, 0), (1, 1), (0, 1)])
art.parent = fr; art.rotation_euler = (0, 0, math.pi); art.location = (0, .0095, 0)
lathe('jarron_c', [(0, 0), (35, 0), (48, 40), (50, 80), (30, 130), (22, 150), (25, 165), (0, 160)], sage_m, 160, Y0 + 120, SH[2] + 15)
books_upright(330, SH[0], 8); lathe('cuenco_c', [(0, 0), (40, 0), (75, 22), (86, 48), (82, 50), (70, 25), (36, 6), (0, 6)], cream_m, -200, Y0 + 130, SH[0] + 15)
books_stack(-450, SH[3], 3); lathe('jarron_c2', vase, clay_m, 250, Y0 + 130, SH[3] + 15)
# encimera: bandeja de latón y cuenco
lathe('cuenco2', [(0, 0), (45, 0), (85, 30), (95, 60), (91, 62), (80, 33), (40, 6), (0, 6)], clay_m, -380, Y0 + 160, BASE_TOP)
z4 = books_stack(420, BASE_TOP - 15, 2)

# ---------- luz: sol de tarde a través de una ventana con hojas (gobo fuera de cámara)
sun = bpy.data.lights.new('sol', 'SUN'); sun.energy = 6.5; sun.angle = math.radians(1.6); sun.color = (1, .86, .7)
so = bpy.data.objects.new('sol', sun); col.objects.link(so)
dirv = Vector((.42, -1, -.62)).normalized()
so.rotation_mode = 'QUATERNION'; so.rotation_quaternion = Vector((0, 0, -1)).rotation_difference(dirv)
# máscara: ventana de dos hojas con montantes + ramas con hojas
W_, H_ = 2400, 2400
mask = Image.new('L', (W_, H_), 0); dr = ImageDraw.Draw(mask)
win = (930, 700, 1500, 1560); dr.rectangle(win, fill=255)
dr.rectangle((1205, 700, 1222, 1560), fill=0); dr.rectangle((930, 1010, 1500, 1024), fill=0)
rng = random.Random(5)
def branch(x, y, ang, ln, w, depth):
    if depth == 0 or ln < 20: return
    x2, y2 = x + math.cos(ang) * ln, y + math.sin(ang) * ln
    dr.line((x, y, x2, y2), fill=0, width=max(2, int(w)))
    for _ in range(int(ln / 22)):
        t = rng.random(); lx, ly = x + (x2 - x) * t, y + (y2 - y) * t; la = ang + rng.choice([-1, 1]) * rng.uniform(.6, 1.2); L = rng.uniform(40, 80)
        cx, cy = lx + math.cos(la) * L / 2, ly + math.sin(la) * L / 2
        pts = [(cx + math.cos(la) * L / 2 * math.cos(q) - math.sin(la) * L / 6 * math.sin(q), cy + math.sin(la) * L / 2 * math.cos(q) + math.cos(la) * L / 6 * math.sin(q)) for q in np.linspace(0, 2 * math.pi, 16)]
        dr.polygon(pts, fill=0)
    for _ in range(2): branch(x2, y2, ang + rng.uniform(-.7, .7), ln * rng.uniform(.6, .8), w * .7, depth - 1)
branch(1620, 760, math.radians(200), 260, 9, 4); branch(1600, 1250, math.radians(170), 220, 8, 4); branch(1450, 560, math.radians(125), 200, 7, 3)
mask = mask.filter(ImageFilter.GaussianBlur(2))
p_mask = os.path.join(out_dir, '_gobo.png'); mask.save(p_mask)
gobo_m, nt, out = node_mat('gobo')
tx = img_tex(nt, p_mask, 'CLIP', non_color=True); tr = nt.nodes.new('ShaderNodeBsdfTransparent'); df = nt.nodes.new('ShaderNodeBsdfDiffuse'); df.inputs['Color'].default_value = (0, 0, 0, 1)
mx = nt.nodes.new('ShaderNodeMixShader'); nt.links.new(tx.outputs[0], mx.inputs[0]); nt.links.new(df.outputs[0], mx.inputs[1]); nt.links.new(tr.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out.inputs['Surface'])
# plano perpendicular a Y, a 3 m de la pared, desplazado según la dirección del sol para que la ventana caiga sobre el soporte
tt = (3000 - 0) / -dirv.y
cen = Vector((0, 0, 260)) - dirv * tt
GS = 7000
g = obj_from('gobo', [(-GS / 2 * S, 0, -GS / 2 * S), (GS / 2 * S, 0, -GS / 2 * S), (GS / 2 * S, 0, GS / 2 * S), (-GS / 2 * S, 0, GS / 2 * S)], [(0, 1, 2, 3)], [gobo_m], uvs=[(1, 0), (0, 0), (0, 1), (1, 1)])
g.location = (cen.x * S, cen.y * S, cen.z * S); g.scale = (1, 1, 1)
# la ventana (700..1900 px de 2400) ocupa 3.5 m centrados → escala del plano para que mida ~ventana grande
for attr in ('visible_camera', 'visible_diffuse', 'visible_glossy', 'visible_transmission', 'visible_volume_scatter'): setattr(g, attr, False)

# relleno: cielo cálido + luz de ventana lateral suave
world = bpy.data.worlds.new('mundo'); sc.world = world; world.use_nodes = True
bg = world.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (*srgb('#e9dcc8'), 1); bg.inputs['Strength'].default_value = .22
ar = bpy.data.lights.new('ventana', 'AREA'); ar.shape = 'RECTANGLE'; ar.size = 2.2; ar.size_y = 2.0; ar.energy = 110; ar.color = (1, .93, .84)
ao = bpy.data.objects.new('ventana', ar); col.objects.link(ao); ao.location = (-1.6, 2.6, .5)
ao.rotation_mode = 'QUATERNION'; ao.rotation_quaternion = Vector((0, 0, -1)).rotation_difference((Vector((0, 0, .1)) - ao.location).normalized())
ar2 = bpy.data.lights.new('rebote', 'AREA'); ar2.size = 3; ar2.energy = 35; ar2.color = (1, .9, .78)
ao2 = bpy.data.objects.new('rebote', ar2); col.objects.link(ao2); ao2.location = (1.8, 3.2, -.2)
ao2.rotation_mode = 'QUATERNION'; ao2.rotation_quaternion = Vector((0, 0, -1)).rotation_difference((Vector((0, 0, 0)) - ao2.location).normalized())
ao2.visible_camera = False; ao.visible_camera = False

# ---------- render
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'
sc.cycles.samples = SAMPLES; sc.cycles.use_adaptive_sampling = True; sc.cycles.adaptive_threshold = .015
sc.cycles.use_denoising = True
try: sc.cycles.denoiser = 'OPENIMAGEDENOISE'
except Exception: pass
sc.cycles.max_bounces = 8; sc.cycles.diffuse_bounces = 4; sc.cycles.glossy_bounces = 4; sc.cycles.volume_bounces = 1
sc.cycles.caustics_reflective = False; sc.cycles.caustics_refractive = False
sc.cycles.volume_step_rate = .5
sc.render.resolution_x = WIDTH; sc.render.resolution_y = int(WIDTH * 2 / 3); sc.render.resolution_percentage = 100
sc.view_settings.view_transform = 'AgX'
for look in ('AgX - Medium High Contrast', 'Medium High Contrast'):
    try: sc.view_settings.look = look; break
    except Exception: pass
sc.view_settings.exposure = float(os.environ.get('EXPO', '-0.6'))
sc.render.image_settings.file_format = 'PNG'

camd = bpy.data.cameras.new('cam'); cam = bpy.data.objects.new('cam', camd); col.objects.link(cam); sc.camera = cam
SHOTS = [
    ('contexto', (700, 3100, 150), (30, 0, -20), 32, 0),
    ('medio', (330, 1050, 330), (0, 0, 100), 50, 4),
    ('paquetes', (230, 470, 230), (5, 0, 50), 60, 4),
    ('varilla', (-300, 540, 300), (0, 0, 215), 60, 3.2),
]
for name, pos, tgt, lens, fstop in SHOTS:
    if ONLY and name not in ONLY: continue
    cam.location = Vector(pos) * S
    dv = (Vector(tgt) - Vector(pos)) * S
    cam.rotation_mode = 'QUATERNION'; cam.rotation_quaternion = dv.to_track_quat('-Z', 'Y')
    camd.lens = lens; camd.sensor_width = 36; camd.clip_start = .01
    camd.dof.use_dof = fstop > 0; camd.dof.aperture_fstop = fstop or 8; camd.dof.focus_distance = dv.length
    sc.render.filepath = os.path.join(out_dir, f'salon_{name}.png')
    bpy.ops.render.render(write_still=True)
    print('ok', name, flush=True)
