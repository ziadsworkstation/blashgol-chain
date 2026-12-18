# Render de producto con Blender/Cycles para las gafas de asistencia: estudio con fondo curvo,
# softboxes y tiras de luz que se reflejan en el visor espejado.
# Uso:
#   node tools/export_geo.mjs models/gafas_asistencia.json geo.json
#   python tools/render_gafas_cycles.py geo.json carpeta_salida [muestras] [ancho] [planos]
import sys, os, json, math
import bpy, bmesh
from mathutils import Vector

geo_path, out_dir = sys.argv[1:3]
SAMPLES = int(sys.argv[3]) if len(sys.argv) > 3 else 256
WIDTH = int(sys.argv[4]) if len(sys.argv) > 4 else 1800
ONLY = sys.argv[5].split(',') if len(sys.argv) > 5 else None
os.makedirs(out_dir, exist_ok=True)
geo = json.load(open(geo_path))
S = 0.001

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; col = sc.collection

def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)

def mat(name, color, rough=.5, metal=0., coat=0., coat_rough=.1, ior=1.5, bump=None, sss=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat
    b.inputs['Coat Roughness'].default_value = coat_rough; b.inputs['IOR'].default_value = ior
    if bump:
        scale, strength = bump
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 8
        bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = strength
        nt.links.new(n.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m

def iris(name, color, rough, metal=1., coat=0., t_lo=260, t_hi=620, scale=2.2):
    """Acabado cromático tipo lente polarizada con espejo: película delgada (iridiscencia) de espesor variable."""
    m = mat(name, color, rough=rough, metal=metal, coat=coat, coat_rough=.02)
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = scale; nz.inputs['Detail'].default_value = 1.5
    nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
    sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Object'], sep.inputs['Vector'])
    mx = nt.nodes.new('ShaderNodeMath'); mx.operation = 'MULTIPLY_ADD'; mx.inputs[1].default_value = 6.   # degradado vertical (z en m)
    nt.links.new(sep.outputs['Z'], mx.inputs[0]); nt.links.new(nz.outputs['Fac'], mx.inputs[2])
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = .3; mr.inputs['From Max'].default_value = 1.
    mr.inputs['To Min'].default_value = t_lo; mr.inputs['To Max'].default_value = t_hi
    nt.links.new(mx.outputs[0], mr.inputs['Value']); nt.links.new(mr.outputs['Result'], b.inputs['Thin Film Thickness'])
    b.inputs['Thin Film IOR'].default_value = 2.0
    return m

# ---------- materiales (MONTURA=blanco → montura blanca mate; MONTURA=cromo → visor y montura cromáticos)
BLANCO = os.environ.get('MONTURA') == 'blanco'
CROMO = os.environ.get('MONTURA') == 'cromo'
M = {
    'visor': mat('visor_espejo_negro', (.035, .036, .04), rough=.025, metal=1., coat=1., coat_rough=.02),
    'pa12': mat('pa12_blanco_mate', srgb('#e4e2dd'), rough=.6, bump=(9000, .1)) if BLANCO else
            mat('pa12_negro_mate', srgb('#1a1b1d'), rough=.62, bump=(9000, .12)),          # sinterizado: grano fino
    'tapa': mat('tapa_blanco_satinado', srgb('#eeece8'), rough=.4, bump=(9000, .05)) if BLANCO else
            mat('tapa_negro_satinado', srgb('#202124'), rough=.42, bump=(9000, .06)),
    'acero': mat('tornillo_acero', srgb('#9a9ea4'), rough=.22, metal=1.),
    'boton': mat('boton_goma', srgb('#d6d4cf' if BLANCO else '#26272a'), rough=.75),
    **({'visor': iris('visor_polarizado_cromatico', (.06, .06, .07), .03, coat=1.),
        'pa12': iris('montura_cromatica', (.62, .62, .64), .14, scale=1.6),
        'tapa': iris('tapa_cromatica', (.66, .66, .68), .2, scale=1.6),
        'boton': iris('boton_cromatico', (.5, .5, .52), .3)} if CROMO else {}),
    'objetivo': mat('objetivo_camara', srgb('#101a2e'), rough=.02, coat=1., coat_rough=.0, metal=.3),
    'interno': mat('componente', srgb('#2a2c2f'), rough=.6),
    'pcb': mat('placa_electronica', srgb('#1f2422'), rough=.35, coat=.4, coat_rough=.15),
    'bateria': mat('bateria_lipo_aluminio', srgb('#b9bcc0'), rough=.38, metal=1.),
    'metal': mat('componente_metal', srgb('#8d9298'), rough=.3, metal=1.),
    'polvo': mat('chapa_pintura_polvo_negra', srgb('#1c1d1f'), rough=.55, bump=(4000, .05)),
    'satinado': mat('acero_satinado', srgb('#c4c7cb'), rough=.34, metal=1.),
    'varilla': mat('varilla_incienso', srgb('#5b3220'), rough=.85),
    'brasa': mat('brasa', srgb('#ff6a2a'), rough=.6),
}
# ---------- FOTO=1: acabados de objeto real (textura y cantos) y estudio que sigue a la cámara
FOTO = os.environ.get('FOTO') == '1'
def acabado(m, bevel=.00035, grano=None, capas=0., piel=None, rvar=0., cepillado=0., sss=0.):
    """Añade al material: canto redondeado (Bevel), relieve físico en metros (grano, líneas de capa de impresión 0,2 mm,
    piel de naranja de la pintura en polvo, rayado de cepillado) y variación de rugosidad."""
    nt = m.node_tree; b = nt.nodes['Principled BSDF']; N = nt.nodes.new; Lk = nt.links.new
    tc = N('ShaderNodeTexCoord')
    def noise(scale, detail=4., stretch=None):
        n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail
        if stretch:
            mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch; Lk(tc.outputs['Object'], mp.inputs['Vector']); Lk(mp.outputs['Vector'], n.inputs['Vector'])
        else: Lk(tc.outputs['Object'], n.inputs['Vector'])
        return n.outputs['Fac']
    def mul(x, k):
        q = N('ShaderNodeMath'); q.operation = 'MULTIPLY'; Lk(x, q.inputs[0]); q.inputs[1].default_value = k; return q.outputs[0]
    def add(x, y):
        q = N('ShaderNodeMath'); q.operation = 'ADD'; Lk(x, q.inputs[0]); Lk(y, q.inputs[1]); return q.outputs[0]
    h = None
    if grano: h = mul(noise(grano[0], 8.), grano[1])
    if capas:                                    # líneas de capa: sin(2π·z/0,2 mm + irregularidad)
        sp = N('ShaderNodeSeparateXYZ'); Lk(tc.outputs['Object'], sp.inputs['Vector'])
        ph = add(mul(sp.outputs['Z'], 2 * math.pi / .0002), mul(noise(800., 2.), 1.2))
        sn = N('ShaderNodeMath'); sn.operation = 'SINE'; Lk(ph, sn.inputs[0]); c = mul(sn.outputs[0], capas)
        h = add(h, c) if h else c
    if piel:
        c = mul(noise(piel[0], 2.), piel[1]); h = add(h, c) if h else c
    if cepillado:
        c = mul(noise(1., 6., (25., 6000., 6000.)), cepillado); h = add(h, c) if h else c
        cx = N('ShaderNodeCombineXYZ'); cx.inputs['X'].default_value = 1
        b.inputs['Anisotropic'].default_value = .7; Lk(cx.outputs['Vector'], b.inputs['Tangent'])
    nrm = None
    if bevel:
        bv = N('ShaderNodeBevel'); bv.samples = 8; bv.inputs['Radius'].default_value = bevel; nrm = bv.outputs['Normal']
    if h is not None:
        bp = N('ShaderNodeBump'); bp.inputs['Strength'].default_value = 1.; bp.inputs['Distance'].default_value = 1.
        Lk(h, bp.inputs['Height'])
        if nrm: Lk(nrm, bp.inputs['Normal'])
        nrm = bp.outputs['Normal']
    if nrm:
        for l in list(b.inputs['Normal'].links): nt.links.remove(l)
        Lk(nrm, b.inputs['Normal'])
        if b.inputs['Coat Weight'].default_value > 0 and bevel:
            Lk(bv.outputs['Normal'], b.inputs['Coat Normal'])
    if rvar:
        r0 = b.inputs['Roughness'].default_value
        mr = N('ShaderNodeMapRange'); Lk(noise(900., 3.), mr.inputs['Value'])
        mr.inputs['From Min'].default_value = .3; mr.inputs['From Max'].default_value = .7
        mr.inputs['To Min'].default_value = max(r0 - rvar, 0); mr.inputs['To Max'].default_value = r0 + rvar
        Lk(mr.outputs['Result'], b.inputs['Roughness'])
    if sss:
        b.inputs['Subsurface Weight'].default_value = sss; b.inputs['Subsurface Radius'].default_value = (1., .85, .7)
        b.inputs['Subsurface Scale'].default_value = .0008
    return m
if FOTO:
    P_ = lambda k, **kw: acabado(M[k], **kw)
    if CROMO:
        for k in ('pa12', 'tapa', 'boton'): P_(k, grano=(3500., 3e-6), rvar=.04)
    else:
        b_ = M['pa12'].node_tree.nodes['Principled BSDF']
        b_.inputs['Base Color'].default_value = (*srgb('#e9e6e0' if BLANCO else '#141517'), 1); b_.inputs['Roughness'].default_value = .5 if BLANCO else .46
        P_('pa12', grano=(4200., 4e-6), capas=5e-6, rvar=.03, sss=.12 if BLANCO else 0.)
        P_('tapa', grano=(4200., 3e-6), capas=4e-6, rvar=.03, sss=.1 if BLANCO else 0.)
        P_('boton', bevel=.0003, grano=(6000., 6e-6), rvar=.05)
    P_('visor', bevel=.0003, rvar=.012)
    P_('acero', bevel=.00015, grano=(9000., 1e-6))
    P_('polvo', bevel=.0005, piel=(900., 9e-6), grano=(7000., 2e-6), rvar=.06)
    M['polvo'].node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .5
    P_('satinado', bevel=.0004, cepillado=2.5e-6, rvar=.05)
    P_('metal', bevel=.0003, grano=(8000., 2e-6), rvar=.05)
    P_('varilla', bevel=0, grano=(2500., 3e-5), rvar=.05)
    M['satinado'].node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .26
PIEZA = os.environ.get('PIEZA')      # soporte | bandeja: piezas del portainciensos (otra paleta de materiales)
def classify(c):
    r, g, b, rough, metal = (c + [.55, .05])[:5]
    if PIEZA: return 'satinado' if r > .3 else 'metal' if r > .05 else 'polvo'
    if g > 2 * r and g > .1: return 'pcb'
    if r > .4 and b < .1: return 'bateria'
    if .2 < r < .35 and abs(r - b) < .1: return 'metal'
    if metal > .5 or (max(r, g, b) < .006 and rough > .3 and r < .005): return 'visor'
    if b > 2 * r and b > .1: return 'objetivo'
    if abs(r - .011) < .003: return 'pa12'
    if abs(r - .017) < .003: return 'tapa'
    if abs(r - .091) < .01: return 'acero'
    if abs(r - .023) < .003: return 'boton'
    return 'interno'
keys = list(M)
def build(g, off=(0, 0, 0), name='gafas'):
    P = g['pos']; tri = len(P) // 9
    me = bpy.data.meshes.new(name)
    me.from_pydata([((P[i] + off[0]) * S, (P[i + 1] + off[1]) * S, (P[i + 2] + off[2]) * S) for i in range(0, len(P), 3)], [], [(3 * t, 3 * t + 1, 3 * t + 2) for t in range(tri)])
    for k in keys: me.materials.append(M[k])
    mi = [0] * tri
    for start, count, m in g['groups']:
        k = keys.index(classify(list(g['mats'][m])))
        for t in range(start // 3, (start + count) // 3): mi[t] = k
    me.polygons.foreach_set('material_index', mi)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.00001); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(32))
    ob = bpy.data.objects.new(name, me); col.objects.link(ob)
    wn = ob.modifiers.new('normales', 'WEIGHTED_NORMAL'); wn.keep_sharp = True; wn.weight = 100   # evita estrías en caras largas de la CSG
    return ob
# EXPLOSION: el JSON es {"parts": [{"name", "geo", "off": [x, y, z] mm}, ...]} → una malla por pieza, desplazada
if PIEZA:
    keep = range(0, 5) if PIEZA == 'bandeja' else range(5, len(geo['groups']))
    P, G = [], []
    for k in keep:
        st, ct, m = geo['groups'][k]; G.append([len(P) // 3, ct, m]); P += geo['pos'][3 * st:3 * (st + ct)]
    stick = geo.get('stick'); geo = {'pos': P, 'groups': G, 'mats': geo['mats']}
EXPLO = 'parts' in geo
if EXPLO:
    for pt in geo['parts']: build(json.load(open(pt['geo'])), pt['off'], pt['name'])
else:
    ob = build(geo)
if PIEZA == 'bandeja' and stick and os.environ.get('VARILLA') == '1':   # varilla encendida apoyada en la ranura (inclinada 42°)
    c = Vector(stick['pos']) * S; dv = Vector((math.sin(math.radians(42)), 0, math.cos(math.radians(42))))
    for nm, a, b, r, mk in (('varilla', c - dv * .110, c + dv * .104, .0011, 'varilla'), ('brasa', c + dv * .104, c + dv * .110, .00115, 'brasa')):
        bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=r, depth=(b - a).length, location=(a + b) / 2)
        o = bpy.context.active_object; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (b - a).to_track_quat('Z', 'Y'); o.data.materials.append(M[mk])
        if mk == 'brasa': M[mk].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 6; M[mk].node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (1, .3, .08, 1)

# ---------- estudio: fondo curvo (ciclorama) gris cálido
cyc_m = mat('fondo', srgb('#34322f'), rough=.8)
verts, faces = [], []
W, R, BACK, H = 3.0, .45, -1.2, 2.0     # m; el ciclorama sube por detrás (+Y), la cámara mira desde −Y
prof = [(y, 0) for y in (-2.5, BACK + 1.6, 0.0)]
prof = [(-2.5, 0.), (0.25, 0.)] + [(0.25 + R * math.sin(a), R - R * math.cos(a)) for a in [i * math.pi / 2 / 16 for i in range(1, 17)]] + [(0.25 + R, H)]
for x in (-W / 2, W / 2):
    for y, z in prof: verts.append((x, y, z))
n = len(prof)
for k in range(n - 1): faces.append((k, k + 1, n + k + 1, n + k))
cyc = bpy.data.objects.new('ciclorama', bpy.data.meshes.new('ciclorama')); cyc.data.from_pydata(verts, [], faces)
for p in cyc.data.polygons: p.use_smooth = True
cyc.data.materials.append(cyc_m); col.objects.link(cyc)

def area(name, size, size_y, energy, loc, target, color=(1, 1, 1), visible=False, shape='RECTANGLE', spread=None):
    l = bpy.data.lights.new(name, 'AREA'); l.shape = shape; l.size = size; l.size_y = size_y; l.energy = energy; l.color = color
    if spread: l.spread = math.radians(spread)
    o = bpy.data.objects.new(name, l); col.objects.link(o); o.location = loc
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y')
    o.visible_camera = visible; return o
# key: softbox grande arriba a la izquierda delante; relleno suave a la derecha; contraluz; dos tiras para el visor
SUAVE = os.environ.get('SUAVE') == '1'      # luz difusa: fuentes 2,5 veces más grandes y el doble de lejos
if SUAVE:
    def area(name, size, size_y, energy, loc, target, color=(1, 1, 1), visible=False, shape='RECTANGLE', spread=None, _a=area):
        if name.startswith('tira'): return None
        return _a(name, size * 2.5, size_y * 2.5, energy * 5, tuple(v * 2 for v in loc), target, color, visible, shape, spread)
area('key', .9, .6, 14, (-.45, -.55, .55), (0, .03, .02), (1, .97, .93))
area('relleno', 1.2, 1.2, 4, (.7, -.4, .25), (0, .03, .02), (.92, .95, 1))
area('contra', .6, .25, 10, (.1, .55, .45), (0, .03, .02), (1, .95, .88))
area('tira_sup', 1.4, .06, 9, (0, -.35, .42), (0, .0, .02), (1, 1, 1))
area('tira_lat', .05, .9, 6, (-.55, -.25, .12), (0, .0, .02), (1, 1, 1))
if FOTO:   # quitar el estudio fijo: el estudio FOTO va unido a la cámara (misma luz en todas las vistas, como en una sesión de fotos)
    for o in [o for o in col.objects if o.type == 'LIGHT']: bpy.data.objects.remove(o)
    RIG = bpy.data.objects.new('estudio', None); col.objects.link(RIG); RIG.rotation_mode = 'QUATERNION'
    def foco(name, sx, sy, energy, loc, color=(1, 1, 1), sombra=True, brillo=True):
        l = bpy.data.lights.new(name, 'AREA'); l.shape = 'RECTANGLE'; l.size = sx; l.size_y = sy; l.energy = energy; l.color = color
        l.use_shadow = sombra
        o = bpy.data.objects.new(name, l); col.objects.link(o); o.parent = RIG; o.location = loc
        o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (-Vector(loc)).to_track_quat('-Z', 'Y'); o.visible_camera = False
        o.visible_glossy = brillo; return o
    def tarjeta(name, sx, sy, loc, strength, rot=0.):
        """Panel difusor que solo se ve en los reflejos: degradado suave, como un difusor de estudio real."""
        me = bpy.data.meshes.new(name); me.from_pydata([(-sx / 2, -sy / 2, 0), (sx / 2, -sy / 2, 0), (sx / 2, sy / 2, 0), (-sx / 2, sy / 2, 0)], [], [(0, 1, 2, 3)])
        me.uv_layers.new(); o = bpy.data.objects.new(name, me); col.objects.link(o); o.parent = RIG; o.location = loc
        o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector(loc).to_track_quat('Z', 'Y')
        m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.remove(nt.nodes['Principled BSDF'])
        em = nt.nodes.new('ShaderNodeEmission'); tc = nt.nodes.new('ShaderNodeTexCoord'); gr = nt.nodes.new('ShaderNodeTexGradient'); gr.gradient_type = 'QUADRATIC_SPHERE'
        mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Location'].default_value = (-.5, -.5, 0); mp.inputs['Scale'].default_value = (1.6, 1.6, 1)
        nt.links.new(tc.outputs['UV'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], gr.inputs['Vector'])
        # UV (0..1) → centrado; esfera cuadrática: 1 en el centro, 0 en el borde
        mp.inputs['Location'].default_value = (-.8, -.8, 0)
        mt = nt.nodes.new('ShaderNodeMath'); mt.operation = 'MULTIPLY'; mt.inputs[1].default_value = strength
        nt.links.new(gr.outputs['Fac'], mt.inputs[0]); nt.links.new(mt.outputs[0], em.inputs['Strength'])
        nt.links.new(em.outputs['Emission'], nt.nodes['Material Output'].inputs['Surface']); me.materials.append(m)
        o.visible_camera = False; o.visible_diffuse = False; o.visible_shadow = False; o.visible_transmission = False; o.visible_volume_scatter = False
        return o
    E = float(os.environ.get('LUZ', '1'))
    # (local: +Z hacia la cámara, +Y arriba, +X derecha). Ventana arriba-izquierda (única que arroja sombra al fondo),
    # relleno y cenital sin sombra, dos recortes traseros que dibujan el contorno, y difusores que se ven en los reflejos.
    foco('ventana', .6, .45, 34 * E, (-.55, .6, .75), (1, .975, .95))
    foco('relleno', 1.4, 1.2, 9 * E, (1.0, -.2, .7), (.96, .98, 1), brillo=False)
    foco('cenital', 1.0, .8, 12 * E, (0, 1.1, .1))
    foco('recorte_i', .12, 1.0, 30 * E, (-.75, .25, -.45), sombra=False)
    foco('recorte_d', .12, 1.0, 26 * E, (.75, .3, -.4), sombra=False)
    tarjeta('difusor_sup', 1.4, .7, (-.15, .75, .95), 2.2 * E)
    tarjeta('difusor_lat', .5, 1.2, (.95, .05, .8), 1.2 * E)
    CATCH = bpy.data.objects.new('sombra', bpy.data.meshes.new('sombra'))
    CATCH.data.from_pydata([(-1, -1, 0), (1, -1, 0), (1, 1, 0), (-1, 1, 0)], [], [(0, 1, 2, 3)]); col.objects.link(CATCH)
    CATCH.is_shadow_catcher = True; CATCH.visible_glossy = False; CATCH.visible_diffuse = False; CATCH.visible_shadow = False
    CATCH.data.materials.append(mat('pared', (.8, .8, .8), rough=1.)); CATCH.rotation_mode = 'QUATERNION'
    cyc.hide_render = True
world = bpy.data.worlds.new('mundo'); sc.world = world; world.use_nodes = True
bg = world.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (*srgb('#d8d3cc'), 1); bg.inputs['Strength'].default_value = .22 if FOTO else .05 if os.environ.get('SUAVE') == '1' else .008
if FOTO: bg.inputs['Color'].default_value = (1, 1, 1, 1)

# ---------- render (SIN_FONDO=1 → PNG con alfa: el ciclorama no se ve pero sigue reflejándose en el visor)
SIN_FONDO = os.environ.get('SIN_FONDO') == '1'
if SIN_FONDO:
    sc.render.film_transparent = True; cyc.visible_camera = False; cyc.visible_shadow = False
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.color_depth = '16'
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SAMPLES
sc.cycles.use_adaptive_sampling = True; sc.cycles.adaptive_threshold = .01; sc.cycles.use_denoising = True
sc.cycles.max_bounces = 10; sc.cycles.glossy_bounces = 6; sc.cycles.caustics_reflective = False; sc.cycles.caustics_refractive = False
sc.render.resolution_x = WIDTH; sc.render.resolution_y = int(WIDTH * (3 / 4 if SIN_FONDO else 2 / 3))
sc.view_settings.view_transform = 'AgX'
for look in (('AgX - Medium Contrast', 'Medium Contrast') if FOTO else ('AgX - Base Contrast', 'Base Contrast') if os.environ.get('SUAVE') == '1' else ('AgX - Medium High Contrast', 'Medium High Contrast')):
    try: sc.view_settings.look = look; break
    except Exception: pass
sc.view_settings.exposure = float(os.environ.get('EXPO', '0'))
camd = bpy.data.cameras.new('cam'); cam = bpy.data.objects.new('cam', camd); col.objects.link(cam); sc.camera = cam
SHOTS = [  # nombre, posición (mm), objetivo (mm), focal, f/
    ('heroe', (-260, -330, 150), (0, 45, 22), 70, 5.6),
    ('frontal', (0, -520, 60), (0, 40, 24), 90, 8),
    ('modulo', (-330, 70, 110), (-72, 60, 30), 85, 4),
    ('camara', (-60, -160, 70), (0, 0, 33), 100, 3.2),
]
if EXPLO:   # vista explosionada: delantera y trasera elevadas, todo enfocado
    SHOTS = [
        ('explosionado_delantero', (-620, -760, 470), (0, 32, 24), 90, 0),
        ('explosionado_trasero', (-640, 860, 500), (0, 48, 24), 90, 0),
    ]
elif SIN_FONDO:   # perspectivas principales, todo enfocado
    C = (0, 62, 22)
    SHOTS = [
        ('frontal', (0, -720, 48), (0, 50, 24), 85, 0),
        ('tres_cuartos_der', (-440, -500, 210), C, 85, 0),     # lado derecho de quien las lleva (módulo XIAO, botón)
        ('tres_cuartos_izq', (440, -500, 210), C, 85, 0),      # lado izquierdo (batería)
        ('lateral', (-740, 72, 26), (0, 72, 22), 85, 0),
        ('cenital', (0, -40, 780), (0, 70, 20), 85, 0),
        ('trasera', (-420, 600, 250), C, 85, 0),
    ]
ORTO = os.environ.get('ORTO') == '1'
if ORTO:          # vistas diédricas en proyección ortogonal (alzado, perfil, planta, posterior) encuadradas con la caja de la pieza
    import numpy as np
    bpy.context.view_layer.update()
    allp = np.array([tuple(o.matrix_world @ v.co) for o in col.objects if o.type == 'MESH' and o.parent is None and o.name not in ('ciclorama', 'sombra') for v in o.data.vertices]) / S
    lo, hi = allp.min(0), allp.max(0); C = tuple((lo + hi) / 2); dx, dy, dz = hi - lo
    fy = -1 if os.environ.get('FRENTE', '-y') == '-y' else 1          # lado del que se mira el alzado
    fit = lambda w, h: max(w, h * 4 / 3) * (1.3 if FOTO else 1.14)
    SHOTS = [
        ('alzado', (C[0], C[1] + fy * 900, C[2]), C, fit(dx, dz), 0),
        ('perfil', (C[0] - 900, C[1], C[2]), C, fit(dy, dz), 0),
        ('planta', (C[0], C[1], C[2] + 900), C, fit(dx, dy), 0),
        ('posterior', (C[0], C[1] - fy * 900, C[2]), C, fit(dx, dz), 0),
    ]
for name, pos, tgt, lens, fs in SHOTS:
    if ONLY and name not in ONLY: continue
    cam.location = Vector(pos) * S; dv = (Vector(tgt) - Vector(pos)) * S
    cam.rotation_mode = 'QUATERNION'; cam.rotation_quaternion = dv.to_track_quat('-Z', 'Y')
    if FOTO:
        RIG.location = Vector(tgt) * S; RIG.rotation_quaternion = cam.rotation_quaternion
        vd = dv.normalized(); ext_ = [hi[i] - lo[i] for i in range(3)] if ORTO else [200, 200, 200]
        depth = abs(vd.x) * ext_[0] + abs(vd.y) * ext_[1] + abs(vd.z) * ext_[2]
        gap = float(os.environ.get('PEGADO_' + name.upper(), os.environ.get('SEPARACION', '15')))
        CATCH.location = (Vector(tgt) + vd * (depth / 2 + gap)) * S; CATCH.scale = (.6, .6, .6)
        CATCH.rotation_quaternion = (-vd).to_track_quat('Z', 'Y')
    camd.lens = 50 if ORTO else lens; camd.sensor_width = 36; camd.clip_start = .005
    camd.type = 'ORTHO' if ORTO else 'PERSP'; camd.ortho_scale = (lens if ORTO else 190) * S   # en ORTO, «focal» = ancho visto (mm)
    camd.dof.use_dof = fs > 0; camd.dof.aperture_fstop = fs; camd.dof.focus_distance = dv.length
    sc.render.filepath = os.path.join(out_dir, (PIEZA + '_' if PIEZA else 'gafas_blanco_' if BLANCO else 'gafas_cromo_' if CROMO else 'gafas_') + ('orto_' if ORTO else 'sf_' if SIN_FONDO and not EXPLO else '') + name + '.png')
    bpy.ops.render.render(write_still=True); print('ok', name, 'ancho_mm', round(lens, 2) if ORTO else '', flush=True)
    if FOTO and SIN_FONDO:   # máscara de la pieza (sin sombra), para poder dosificar la sombra al componer sobre blanco
        fp, smp, bn = sc.render.filepath, sc.cycles.samples, sc.cycles.max_bounces
        CATCH.hide_render = True; sc.cycles.samples = 16; sc.cycles.max_bounces = 0; sc.cycles.use_denoising = False
        sc.render.filepath = fp[:-4] + '_mascara.png'; bpy.ops.render.render(write_still=True)
        CATCH.hide_render = False; sc.cycles.samples = smp; sc.cycles.max_bounces = bn; sc.cycles.use_denoising = True; sc.render.filepath = fp
