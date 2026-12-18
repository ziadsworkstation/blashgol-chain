"""Archivos de fabricación de las gafas: un STL estanco por pieza, plantilla plana del visor (DXF/SVG) y molde de termoformado.
Uso: python tools/fabricar_gafas.py modelo.json carpeta_salida   (necesita Node + Playwright para tools/export_prims.mjs y pip install trimesh manifold3d shapely)"""
import json, math, os, subprocess, sys
import numpy as np, trimesh, manifold3d as mf
sys.path.insert(0, os.path.dirname(__file__))
from csg_manifold import build

src, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True); tmp = os.path.join(out, '_tmp'); os.makedirs(tmp, exist_ok=True)
model = json.load(open(src)); O = {o['id']: o for o in model['objects']}

def part(o):
    i = o['id']
    if i == 'lente': return 'visor'
    if i.startswith('ref_'): return None
    if i.startswith('tapa_'): return 'tapas'
    if i.startswith('tornillo_'): return None
    if i.startswith(('patilla', 'gancho', 'nudillo_p', 'brazo_p', 'pilar_', 'boton')): return 'patillas'
    return 'montura'

res = {}
for P in ['montura', 'patillas', 'tapas', 'visor']:
    objs = [o for o in model['objects'] if (part(o) == P if o['op'] == 'add' else (o['id'] != 'contorno' or P == 'visor'))]
    pj, pr = os.path.join(tmp, f'{P}.json'), os.path.join(tmp, f'{P}_prims.json')
    json.dump({**model, 'objects': objs}, open(pj, 'w'))
    subprocess.run(['node', os.path.join(os.path.dirname(__file__), 'export_prims.mjs'), pj, pr], check=True, env={**os.environ})
    acc, bad = build(json.load(open(pr)), {'objects': objs})
    o = acc.to_mesh(); res[P] = trimesh.Trimesh(o.vert_properties[:, :3], o.tri_verts)

def save(name, t):
    t.export(os.path.join(out, name)); return {'archivo': name, 'volumen_cm3': round(t.volume / 1000, 2), 'estanco': bool(t.is_watertight), 'medidas_mm': [round(v, 1) for v in t.extents]}
info = [save('montura.stl', res['montura']), save('visor.stl', res['visor'])]
for b in res['patillas'].split(only_watertight=False):
    info.append(save('patilla_izquierda.stl' if b.centroid[0] > 0 else 'patilla_derecha.stl', b))   # +X = izquierda del usuario
tapas = sorted(res['tapas'].split(only_watertight=False), key=lambda b: (b.centroid[0], b.centroid[1]))
info.append(save('tapas.stl', res['tapas']))

# ---- plantilla plana del visor: la lámina es una extrusión vertical de la semielipse, así que se desarrolla sin deformar
A, B, YC = 78.0, 62.0, 55.0; OFF = 1.0                    # superficie media de la lámina de 2 mm
def ell(t, off):
    x, y = A * math.sin(t), YC - B * math.cos(t); tx, ty = A * math.cos(t), B * math.sin(t); l = math.hypot(tx, ty)
    return x - ty / l * off, y + tx / l * off
T = np.linspace(-math.pi / 2, math.pi / 2, 4001); P = np.array([ell(t, OFF) for t in T])
S = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(P, axis=0).T))]); S -= np.interp(0, T, S)
x2s = lambda x: float(np.interp(x, P[:, 0], S))           # x (vista frontal) → longitud de arco
c = O['contorno']; outline = [(x2s(x), z) for x, z in c['sk']['loops'][0]]
holes = []
for k in ['ventana_cam', 'ventana_sensor', 'ventana_led']:
    o = O[k]; xs = [o['pos'][0]] + ([-o['pos'][0]] if o.get('mir', {}).get('x') else [])
    for x in xs: holes.append((x2s(x), o['pos'][2] - 33 + 0, o['p']['r']))
TV = math.acos((YC - 45.4) / B)                            # el visor acaba 0,2 mm antes de la junta (y = 45,4)
s_end = float(np.interp(TV, T, S))                         # recorta en plano donde acaba la lámina
ol = np.array(outline); ol = ol if np.sum(ol[:, 0] * np.roll(ol[:, 1], -1) - np.roll(ol[:, 0], -1) * ol[:, 1]) > 0 else ol[::-1]
cut = mf.CrossSection([ol]) ^ mf.CrossSection.square((2 * s_end, 400)).translate((-s_end, -200))
outline = [tuple(p) for p in max(cut.to_polygons(), key=lambda q: len(q))]
zmin = min(z for _, z in outline)
outline = [(s, z - zmin) for s, z in outline]; holes = [(s, z - zmin, r) for s, z, r in holes]
def dxf(path):
    L = ['0', 'SECTION', '2', 'ENTITIES']
    L += ['0', 'LWPOLYLINE', '8', 'CORTE', '90', str(len(outline)), '70', '1'] + sum([['10', f'{s:.3f}', '20', f'{z:.3f}'] for s, z in outline], [])
    for s, z, r in holes: L += ['0', 'CIRCLE', '8', 'CORTE', '10', f'{s:.3f}', '20', f'{z:.3f}', '40', f'{r:.3f}']
    L += ['0', 'LINE', '8', 'EJE', '10', '0', '20', '-5', '11', '0', '21', f'{max(z for _, z in outline) + 5:.3f}']
    L += ['0', 'ENDSEC', '0', 'EOF']; open(path, 'w').write('\n'.join(L))
def svg(path):
    xs = [s for s, _ in outline]; zs = [z for _, z in outline]; w = max(xs) - min(xs) + 20; h = max(zs) + 20; x0 = min(xs) - 10
    d = 'M' + ' L'.join(f'{s - x0:.2f},{h - 10 - z:.2f}' for s, z in outline) + ' Z'
    cs = ''.join(f'<circle cx="{s - x0:.2f}" cy="{h - 10 - z:.2f}" r="{r:.2f}"/>' for s, z, r in holes)
    open(path, 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" width="{w:.1f}mm" height="{h:.1f}mm" viewBox="0 0 {w:.2f} {h:.2f}"><g fill="none" stroke="#000" stroke-width=".1">'
                          f'<path d="{d}"/>{cs}<line x1="{-x0:.2f}" y1="5" x2="{-x0:.2f}" y2="{h - 5:.2f}" stroke-dasharray="2 1"/></g></svg>')
dxf(os.path.join(out, 'visor_plantilla.dxf')); svg(os.path.join(out, 'visor_plantilla.svg'))
flat = {'ancho_mm': round(max(s for s, _ in outline) - min(s for s, _ in outline), 1), 'alto_mm': round(max(z for _, z in outline), 1)}

# ---- molde de termoformado: el visor se forma en caliente sobre la cara interior (la lámina apoya por dentro)
inner = [ell(t, 2.0) for t in np.linspace(-TV - .08, TV + .08, 400)]
poly = np.array(inner + [(inner[-1][0], YC + 6), (inner[0][0], YC + 6)])
H = flat['alto_mm'] + 8
molde = mf.CrossSection([poly]).extrude(H) - mf.CrossSection([poly]).offset(-6, mf.JoinType.Round, 2.0, 16).extrude(H + 2).translate((0, 0, 3))
m = molde.to_mesh(); info.append(save('molde_visor.stl', trimesh.Trimesh(m.vert_properties[:, :3], m.tri_verts)))
json.dump({'piezas': info, 'visor_plano': flat}, open(os.path.join(out, 'resumen.json'), 'w'), ensure_ascii=False, indent=1)
print(json.dumps({'piezas': info, 'visor_plano': flat}, ensure_ascii=False, indent=1))
