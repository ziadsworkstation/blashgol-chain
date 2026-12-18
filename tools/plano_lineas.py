"""Dibujo de líneas para planos técnicos (Blender/Cycles + detección de aristas).

Renderiza, por cada vista, tres pasadas planas (normal en cámara, profundidad e índice de pieza) con
proyección ortográfica a escala conocida y las convierte en líneas de contorno (gruesas) y aristas (finas).

Uso:
  venv/bin/python tools/plano_lineas.py vistas.json salida_dir
vistas.json: {"ppm": px/mm finales, "ss": supermuestreo,
              "views": [{"name", "dir": [x,y,z] (hacia donde mira la cámara), "up": [x,y,z],
                         "parts": [{"geo", "off": [x,y,z]}], "anchors": {"clave": [x,y,z] mm}}]}
Escribe <name>.png (líneas negras sobre transparente), <name>_mask.png y <name>.json (escala, origen, anclas en px).
"""
import sys, os, json, math
import numpy as np
import bpy, bmesh
from mathutils import Vector, Matrix
from PIL import Image, ImageFilter

spec = json.load(open(sys.argv[1])); out = sys.argv[2]; os.makedirs(out, exist_ok=True)
PPM, SS = spec.get('ppm', 11.811), spec.get('ss', 2)
S = .001

def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 1; sc.cycles.use_denoising = False
    sc.cycles.pixel_filter_type = 'BOX'; sc.cycles.filter_width = .01; sc.cycles.use_adaptive_sampling = False
    sc.render.film_transparent = True
    sc.view_settings.view_transform = 'Raw'; sc.view_settings.look = 'None'; sc.view_settings.exposure = 0
    sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.color_depth = '32'
    w = bpy.data.worlds.new('w'); sc.world = w
    return sc

def load(path, off, idx, sc):
    g = json.load(open(path)); P = g['pos']; tri = len(P) // 9
    me = bpy.data.meshes.new(f'p{idx}')
    me.from_pydata([((P[i] + off[0]) * S, (P[i + 1] + off[1]) * S, (P[i + 2] + off[2]) * S) for i in range(0, len(P), 3)], [],
                   [(3 * t, 3 * t + 1, 3 * t + 2) for t in range(tri)])
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.00001); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(30))
    o = bpy.data.objects.new(f'p{idx}', me); o.pass_index = idx; sc.collection.objects.link(o)
    return np.array(P, dtype=np.float32).reshape(-1, 3) + np.array(off, dtype=np.float32)

def override(kind):
    m = bpy.data.materials.new(kind); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); e = nt.nodes.new('ShaderNodeEmission'); nt.links.new(e.outputs[0], o.inputs['Surface'])
    if kind == 'n':
        gm = nt.nodes.new('ShaderNodeNewGeometry'); vt = nt.nodes.new('ShaderNodeVectorTransform')
        vt.vector_type = 'NORMAL'; vt.convert_from = 'WORLD'; vt.convert_to = 'CAMERA'
        mp = nt.nodes.new('ShaderNodeVectorMath'); mp.operation = 'MULTIPLY_ADD'
        mp.inputs[1].default_value = (.5, .5, .5); mp.inputs[2].default_value = (.5, .5, .5)
        nt.links.new(gm.outputs['Normal'], vt.inputs[0]); nt.links.new(vt.outputs[0], mp.inputs[0]); nt.links.new(mp.outputs[0], e.inputs['Color'])
    elif kind == 'z':
        cd = nt.nodes.new('ShaderNodeCameraData'); nt.links.new(cd.outputs['View Z Depth'], e.inputs['Color'])
    else:
        oi = nt.nodes.new('ShaderNodeObjectInfo'); mt = nt.nodes.new('ShaderNodeMath'); mt.operation = 'DIVIDE'; mt.inputs[1].default_value = 64
        nt.links.new(oi.outputs['Object Index'], mt.inputs[0]); nt.links.new(mt.outputs[0], e.inputs['Color'])
    return m

def read16(path):
    im = bpy.data.images.load(path); w, h = im.size
    a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im)
    return a.reshape(h, w, 4)[::-1]

for v in spec['views']:
    sc = setup(); idx = 1; pts = []
    for p in v['parts']:
        pts.append(load(p['geo'], p.get('off', [0, 0, 0]), p.get('idx', idx), sc)); idx += 1
    pts = np.concatenate(pts)
    fwd = Vector(v['dir']).normalized(); upw = Vector(v['up'])
    right = fwd.cross(upw).normalized(); up = right.cross(fwd).normalized()
    R, U = np.array(right), np.array(up)
    pr, pu = pts @ R, pts @ U
    m = 4.0                                                     # margen en mm
    r0, r1, u0, u1 = pr.min() - m, pr.max() + m, pu.min() - m, pu.max() + m
    ppm = PPM * SS
    W, H = int(math.ceil((r1 - r0) * ppm)), int(math.ceil((u1 - u0) * ppm))
    cr, cu = (r0 + r1) / 2, (u0 + u1) / 2
    centre = Vector(R * cr + U * cu) + fwd * float((pts @ np.array(fwd)).min() - 300)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = max(W, H) / ppm * S; cam.data.clip_start = .001; cam.data.clip_end = 5
    cam.matrix_world = Matrix(((right.x, up.x, -fwd.x, centre.x * S), (right.y, up.y, -fwd.y, centre.y * S),
                               (right.z, up.z, -fwd.z, centre.z * S), (0, 0, 0, 1)))
    sc.render.resolution_x, sc.render.resolution_y = W, H; sc.render.pixel_aspect_x = sc.render.pixel_aspect_y = 1
    passes = {}
    for kind in ('n', 'z', 'i'):
        sc.view_layers[0].material_override = override(kind)
        f = os.path.join(out, f'_{v["name"]}_{kind}.exr'); sc.render.filepath = f
        bpy.ops.render.render(write_still=True); passes[kind] = read16(f)
    n = passes['n'][..., :3] * 2 - 1; alpha = passes['n'][..., 3] > .5
    z = passes['z'][..., 0] / S                                  # mm
    iid = np.round(passes['i'][..., 0] * 64).astype(int)
    crease = np.zeros((H, W), bool); outline = np.zeros((H, W), bool)
    for dy, dx in ((0, 1), (1, 0), (1, 1), (1, -1)):
        def sh(a): return np.roll(np.roll(a, -dy, 0), -dx, 1)
        a2 = sh(alpha); both = alpha & a2
        outline |= alpha != a2
        outline |= both & (iid != sh(iid))
        outline |= both & (np.abs(z - sh(z)) > 1.2)
        dot = (n * sh(n)).sum(-1)
        crease |= both & (dot < math.cos(math.radians(28)))
    def boxsum(b, k):
        c = np.pad(b.astype(np.int32), k // 2 + 1).cumsum(0).cumsum(1)
        return c[k:, k:][:b.shape[0], :b.shape[1]] - c[:-k, k:][:b.shape[0], :b.shape[1]] - c[k:, :-k][:b.shape[0], :b.shape[1]] + c[:-k, :-k][:b.shape[0], :b.shape[1]]
    def clean(b, k=9, mn=7):                                     # quita puntos sueltos (micro-triángulos de la CSG)
        return b & (boxsum(b, k) >= mn)
    crease, outline = clean(crease, 11, 10), clean(outline, 11, 8)
    def dil(b, k):
        return np.array(Image.fromarray((b * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(k))) > 0
    ink = np.maximum(dil(outline, 3 + 2 * (SS > 1)) * 1., dil(crease, 3) * .85)
    L = Image.fromarray((ink * 255).astype(np.uint8)).resize((W // SS, H // SS), Image.LANCZOS)
    line = Image.new('RGBA', L.size, (0, 0, 0, 0)); line.putalpha(L); line.save(os.path.join(out, v['name'] + '.png'))
    Image.fromarray((alpha * 255).astype(np.uint8)).resize((W // SS, H // SS), Image.LANCZOS).save(os.path.join(out, v['name'] + '_mask.png'))
    Image.fromarray(np.clip(iid * 4, 0, 255).astype(np.uint8)).resize((W // SS, H // SS), Image.NEAREST).save(os.path.join(out, v['name'] + '_id.png'))
    def px(p):
        p = np.array(p, dtype=np.float32)
        return [float(((p @ R) - r0) * PPM), float((u1 - (p @ U)) * PPM)]
    meta = {'ppm': PPM, 'size': [W // SS, H // SS], 'r0': float(r0), 'u1': float(u1), 'right': list(right), 'up': list(up),
            'bbox_mm': [float(pr.min()), float(pr.max()), float(pu.min()), float(pu.max())],
            'anchors': {k: px(p) for k, p in v.get('anchors', {}).items()}}
    json.dump(meta, open(os.path.join(out, v['name'] + '.json'), 'w'))
    if not os.environ.get('KEEP'):
        for kind in ('n', 'z', 'i'): os.remove(os.path.join(out, f'_{v["name"]}_{kind}.exr'))
    print('ok', v['name'], meta['size'], flush=True)
