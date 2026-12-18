import json, numpy as np, sys
SP = '/tmp/claude-0/-home-user-blashgol-chain/fbd03094-b821-5971-9dc6-8cadd289bd84/scratchpad/'
OUT = SP + 'pf2/geo/'
def cls(m):
    r, g, b = m[:3]
    if g > 2 * r and g > .1: return 'pcb'
    if r > .4 and b < .1: return 'bateria'
    if .2 < r < .35: return 'metal'
    if r > .1 and b > .1 and g < .05: return 'sensor'
    if b > 2 * r and b > .08: return 'objetivo'
    if .08 < r < .12: return 'tornillo'
    if r < .0045 and len(m) > 4 and m[4] > .5: return 'visor'
    if r < .006: return 'camara'
    if .02 < r < .025: return 'boton'
    if .015 < r < .02: return 'tapa'
    return 'frame'
def pack(name, chunks, parts):
    allp = np.concatenate([c[0] for c in chunks]).astype(np.float64)
    q = np.round(allp * 100).astype(np.int16); assert np.abs(allp * 100).max() < 32700
    import base64; json.dump({'int16_mm_x100': base64.b64encode(q.tobytes()).decode()}, open(OUT + name + '.json', 'w'))
    meshes = []; o = 0
    for p, label, mat, part in chunks:
        n = len(p); meshes.append({'label': label, 'mat': mat, 'part': part, 'start': o, 'count': n}); o += n
    print(name, o // 3, 'tris', round(q.nbytes / 1e6, 2), 'MB')
    return {'file': f'geo/{name}.json', 'parts': parts, 'meshes': meshes}
# ---- gafas
ex = json.load(open(SP + 'ex3/explosion.json'))
L = {
 ('visor', 'visor'): 'Visor · policarbonato 2 mm con espejo negro', ('visor', 'frame'): 'Visor · contorno',
 ('frente', 'frame'): 'Montura frontal · impresa en 3D, con los nudillos de la bisagra', ('camara', 'camara'): 'Cámara OV2640',
 ('camara', 'objetivo'): 'Objetivo de la cámara', ('camara', 'sensor'): 'Sensor de distancia VL53L1X',
 ('patilla_izq', 'frame'): 'Patilla izquierda · maciza, aloja la batería y un motor', ('patilla_der', 'frame'): 'Patilla derecha · maciza, aloja la placa, un motor y el altavoz',
 ('patilla_izq', 'boton'): 'Botón táctil · TPU', ('patilla_der', 'boton'): 'Botón táctil · TPU',
 ('tapas_izq', 'tapa'): 'Tapa a presión de la batería', ('tapas_der', 'tapa'): 'Tapas de la placa, el motor y el altavoz',
 ('tapas_izq', 'frame'): 'Tapa de la patilla', ('tapas_der', 'frame'): 'Tapa de la patilla',
 ('tapas_izq', 'tornillo'): 'Tornillo M1,6 × 4', ('tapas_der', 'tornillo'): 'Tornillo M1,6 × 4',
 ('componentes_izq', 'bateria'): 'Batería LiPo 3,7 V · 300 mAh', ('componentes_der', 'pcb'): 'Placa XIAO ESP32-S3',
}
chunks = []; parts = []
for pi, p in enumerate(ex['parts']):
    g = json.load(open(p['geo'])); P = np.array(g['pos'], np.float32).reshape(-1, 3)
    parts.append({'name': p['name'], 'off': p['off']})
    acc = {}
    for s, c, m in g['groups']:
        k = 'visor' if p['name'] == 'visor' else cls(g['mats'][m]); q = P[s:s + c]
        if k == 'metal':
            lab = 'Motor de vibración' if c > 100 else 'Altavoz 8 Ω'
            chunks.append((q, lab, 'metal', pi)); continue
        acc.setdefault(k, []).append(q)
    for k, qs in acc.items():
        lab = L.get((p['name'], k)) or L.get((p['name'], 'frame')) or p['name']
        chunks.append((np.concatenate(qs), lab, k, pi))
for lab in sorted(set(c[1] for c in chunks)): print(' ', lab)
man = {'gafas': pack('gafas', chunks, parts)}
man['gafas']['view'] = [0, .1, 1]
# ---- portainciensos
g = json.load(open(SP + 'inc_geo.json')); P = np.array(g['pos'], np.float32).reshape(-1, 3)
tray = np.concatenate([P[s:s + c] for k, (s, c, m) in enumerate(g['groups']) if k <= 4])
sop = np.concatenate([P[s:s + c] for k, (s, c, m) in enumerate(g['groups']) if k > 4])
def box(cx, cy, cz, sx, sy, sz):
    v = np.array([[x, y, z] for x in (-.5, .5) for y in (-.5, .5) for z in (-.5, .5)]) * [sx, sy, sz] + [cx, cy, cz]
    F = [(0,1,3),(0,3,2),(4,6,7),(4,7,5),(0,4,5),(0,5,1),(2,3,7),(2,7,6),(0,2,6),(0,6,4),(1,5,7),(1,7,3)]
    return v[np.array(F).ravel()].astype(np.float32)
def cyl(a, b, r, n=10):
    a, b = np.array(a, float), np.array(b, float); d = b - a; d /= np.linalg.norm(d)
    u = np.cross(d, [0, 1, 0]); u /= np.linalg.norm(u); w = np.cross(d, u); T = []
    for i in range(n):
        t0, t1 = 2*np.pi*i/n, 2*np.pi*(i+1)/n
        p0, p1 = r*(np.cos(t0)*u+np.sin(t0)*w), r*(np.cos(t1)*u+np.sin(t1)*w)
        T += [a+p0, b+p0, b+p1, a+p0, b+p1, a+p1, a, a+p1, a+p0, b, b+p0, b+p1]
    return np.array(T, np.float32)
st = g['stick']; c = np.array(st['pos']); dv = np.array([np.sin(np.radians(42)), 0, np.cos(np.radians(42))])
a, b = c - dv * 110, c + dv * 110
# soporte de pared y bandeja (portainciensos) son productos separados
man['soporte'] = pack('soporte', [(sop, 'Soporte de pared · chapa de acero 1,5 mm, pintura en polvo', 'negro', 0)], [{'name': 'soporte', 'off': [0, 0, 0]}])
man['soporte']['view'] = [0, .12, -1]
man['bandeja'] = pack('bandeja', [(tray, 'Portainciensos · acero satinado, con ranura para la varilla', 'acero', 0)], [{'name': 'bandeja', 'off': [0, 0, 0]}])
man['bandeja']['view'] = [0, .12, -1]
for k, q in (('soporte', sop), ('bandeja', tray)):
    print(k, 'medidas mm (x, y, z):', np.round(q.max(0) - q.min(0), 1))
json.dump(man, open(OUT + 'manifest.json', 'w'), separators=(',', ':'))
