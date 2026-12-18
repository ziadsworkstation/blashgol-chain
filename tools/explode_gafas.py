"""Vista explosionada de las gafas: exporta cada pieza por separado (con las mismas operaciones de corte)
y escribe un manifiesto con el desplazamiento de cada una para tools/render_gafas_cycles.py.

Uso:
  python3 tools/explode_gafas.py models/gafas_asistencia.json carpeta_tmp
  SIN_FONDO=1 venv/bin/python tools/render_gafas_cycles.py carpeta_tmp/explosion.json salida 128 2400
"""
import json, os, re, subprocess, sys

model_path, tmp = sys.argv[1:3]
os.makedirs(tmp, exist_ok=True)
model = json.load(open(model_path))
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# pieza → ids de las operaciones de suma que le pertenecen (las restas e intersecciones se conservan siempre)
PARTS = {
    'visor': r'lente$',
    'frente': r'(ceja|terminal|puente|apoyo_nasal|nudillo_m\w|brazo_m\w)$',
    'camara': r'ref_(camara|objetivo|sensor)$',
    'patilla': r'(patilla(_\d+)?|gancho|nudillo_p|brazo_p|boton|pilar_\w+)$',
    'tapas': r'(tapa_\w+|tornillo_\w+)$',
    'componentes': r'ref_(xiao|bateria|motor_d|motor_i|altavoz)$',
}
# desplazamientos (mm): el visor sale hacia delante, la cámara queda entre visor y montura,
# las patillas se abren hacia fuera y sus componentes y tapas salen por la cara interior (por donde se montan)
OFF = {
    'visor': (0, -62, -6), 'frente': (0, 0, 0), 'camara': (0, -24, 34),
    'patilla': (42, 16, 0), 'componentes': (16, 16, 0), 'tapas': (-8, 16, 0),
}
SIDED = {'patilla', 'componentes', 'tapas'}

def export(objs, out):
    m = dict(model, objects=objs)
    p = os.path.join(tmp, out + '.model.json'); json.dump(m, open(p, 'w'))
    env = dict(os.environ, NODE_PATH=os.environ.get('NODE_PATH', '/opt/node-tools/node_modules'))
    subprocess.run(['node', os.path.join(root, 'tools/export_geo.mjs'), p, os.path.join(tmp, out + '.geo.json')],
                   check=True, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return json.load(open(os.path.join(tmp, out + '.geo.json')))

def split(g):
    """Separa una malla con las dos patillas en izquierda (+X) y derecha (−X) por el centro de cada triángulo."""
    tri_mat = []
    for start, count, m in g['groups']:
        for t in range(start // 3, (start + count) // 3): tri_mat.append((t, m))
    tri_mat.sort()
    sides = {+1: ([], []), -1: ([], [])}
    P = g['pos']
    for t, m in tri_mat:
        xs = P[9 * t:9 * t + 9:3]
        s = 1 if sum(xs) > 0 else -1
        pos, mats = sides[s]; pos.extend(P[9 * t:9 * t + 9]); mats.append(m)
    out = {}
    for s, (pos, mats) in sides.items():
        groups = []
        for i, m in enumerate(mats):
            if groups and groups[-1][2] == m: groups[-1][1] += 3
            else: groups.append([3 * i, 3, m])
        out[s] = {'pos': pos, 'groups': groups, 'mats': g['mats']}
    return out

parts = []
for name, rx in PARTS.items():
    objs = []
    for o in model['objects']:
        o = dict(o)
        if o['op'] == 'add':
            o['hidden'] = not re.match(rx, o['id'])
        objs.append(o)
    g = export(objs, name)
    if name in SIDED:
        for s, gs in split(g).items():
            path = os.path.join(tmp, f'{name}_{"i" if s > 0 else "d"}.geo.json'); json.dump(gs, open(path, 'w'))
            ox, oy, oz = OFF[name]
            parts.append({'name': f'{name}_{"izq" if s > 0 else "der"}', 'geo': path, 'off': [s * ox, oy, oz]})
    else:
        parts.append({'name': name, 'geo': os.path.join(tmp, name + '.geo.json'), 'off': list(OFF[name])})
    print(name, len(g['pos']) // 9, 'triángulos', flush=True)
json.dump({'parts': parts}, open(os.path.join(tmp, 'explosion.json'), 'w'))
print('ok', os.path.join(tmp, 'explosion.json'))
