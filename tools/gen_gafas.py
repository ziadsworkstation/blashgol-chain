"""Gafas de asistencia: generador del modelo (v2, superficies de flujo continuo).

Todo el contorno visible sale de curvas suaves (splines Catmull-Rom centrípetas muestreadas densamente):
- En planta el frontal es una semielipse (a = 78, b = 62) cuya tangente se vuelve paralela a las patillas,
  así el visor, el terminal y el módulo forman una sola curva sin quiebros.
- El contorno del visor, los módulos, las patillas con gancho, el altavoz y las plaquetas son lazos
  de spline sin tramos rectos; las aristas llevan redondeo.
Uso: python3 tools/gen_gafas.py models/gafas_asistencia.json
"""
import json, math, sys

FR, LENS = '#1b1c1e', '#0d0e10'
objs = []
def r(v): return round(v, 2)

# ---------- curvas
def catmull(ctrl, n=12, closed=True, alpha=.5):
    """Spline Catmull-Rom centrípeta (sin bucles ni picos) por los puntos de control."""
    P = [tuple(p) for p in ctrl]
    if closed: P = [P[-1]] + P + [P[0], P[1]]
    else: P = [P[0]] + P + [P[-1]]
    out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        def tj(ti, a, b): return ti + max(math.dist(a, b), 1e-6) ** alpha
        t0 = 0; t1 = tj(t0, p0, p1); t2 = tj(t1, p1, p2); t3 = tj(t2, p2, p3)
        for k in range(n):
            t = t1 + (t2 - t1) * k / n
            def L(a, b, ta, tb): return tuple(((tb - t) * x + (t - ta) * y) / (tb - ta) for x, y in zip(a, b))
            A1, A2, A3 = L(p0, p1, t0, t1), L(p1, p2, t1, t2), L(p2, p3, t2, t3)
            B1, B2 = L(A1, A2, t0, t2), L(A2, A3, t1, t3)
            out.append(L(B1, B2, t1, t2))
    if not closed: out.append(P[-2])
    return out

def area(L): return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(L, L[1:] + L[:1])) / 2

def inset(L, d):
    """Desplaza un lazo cerrado hacia dentro una distancia d (bisectriz en cada vértice)."""
    s = 1 if area(L) > 0 else -1
    out, n = [], len(L)
    for i in range(n):
        a, b, c = L[i - 1], L[i], L[(i + 1) % n]
        def nrm(p, q):
            dx, dy = q[0] - p[0], q[1] - p[1]; l = math.hypot(dx, dy) or 1
            return (-dy * s / l, dx * s / l)
        n1, n2 = nrm(a, b), nrm(b, c)
        bx, by = n1[0] + n2[0], n1[1] + n2[1]; bl = math.hypot(bx, by) or 1
        cosh = max(.35, (bx * n1[0] + by * n1[1]) / bl)
        out.append((b[0] + bx / bl * d / cosh, b[1] + by / bl * d / cosh))
    return out

def loop(L): return [[r(x), r(y)] for x, y in L]
def mirror_x(half):
    """half: puntos con x >= 0 de arriba-centro a abajo-centro → lazo completo simétrico."""
    return half + [(-x, y) for x, y in reversed(half[1:-1])]

# ---------- planta del frontal: semielipse
A, B, YC = 78.0, 62.0, 55.0          # frente en y = YC - B = -7, tangente paralela a Y en x = ±78
def ell(t, off=0.):
    x, y = A * math.sin(t), YC - B * math.cos(t)
    tx, ty = A * math.cos(t), B * math.sin(t); l = math.hypot(tx, ty)
    return (x - ty / l * off, y + tx / l * off)          # normal hacia dentro (hacia la cabeza)
def band(o_out, o_in, t0, t1, n=60):
    T = [math.radians(t0 + (t1 - t0) * i / n) for i in range(n + 1)]
    return loop([ell(t, o_out) for t in T] + [ell(t, o_in) for t in reversed(T)])
def t_at_x(x, off=0.):
    lo, hi = 0., math.pi / 2
    for _ in range(60):
        m = (lo + hi) / 2
        if ell(m, off)[0] < x: lo = m
        else: hi = m
    return math.degrees(lo)

def ellipse_loop(cx, cy, rx, ry, ang=0, n=40):
    c, s = math.cos(math.radians(ang)), math.sin(math.radians(ang))
    return loop([(cx + rx * math.cos(2 * math.pi * i / n) * c - ry * math.sin(2 * math.pi * i / n) * s,
                  cy + rx * math.cos(2 * math.pi * i / n) * s + ry * math.sin(2 * math.pi * i / n) * c) for i in range(n)])
# ---------- primitivas del modelo
def ext(id, name, lp, pos, rot, d, op='add', color=FR, sym=0, b=0, bs=1, **kw):
    o = {"id": id, "name": name, "type": "extrude", "op": op, "color": color, "hidden": False,
         "p": {"d": d, "b": b, "bs": bs, "t": 0, "open": 0, "sym": sym}, "pos": list(pos), "rot": list(rot), "sk": {"loops": [lp]}}
    o.update(kw); objs.append(o); return o
def box(id, name, size, pos, op='add', color=FR, f=0, rot=(0, 0, 0), **kw):
    o = {"id": id, "name": name, "type": "box", "op": op, "color": color, "hidden": False,
         "p": {"x": size[0], "y": size[1], "z": size[2], "f": f, "t": 0, "open": 0}, "pos": list(pos), "rot": list(rot)}
    o.update(kw); objs.append(o); return o
def cyl(id, name, rad, h, pos, rot=(0, 0, 0), op='add', color=FR, n=32, **kw):
    o = {"id": id, "name": name, "type": "cylinder", "op": op, "color": color, "hidden": False,
         "p": {"r": rad, "h": h, "n": n, "t": 0, "open": 0}, "pos": list(pos), "rot": list(rot)}
    o.update(kw); objs.append(o); return o
MX = {"x": True, "y": False, "z": False}
XY, XZ, YZ = (0, 0, 0), (90, 0, 0), (90, 90, 0)     # YZ: u → y, v → z, extruye en X

TV = t_at_x(73)          # el visor acaba en x = ±73 (146 mm de ancho)
TE = 78.0                # el terminal sigue la elipse hasta aquí (casi paralelo a la patilla)
HX, HY = 72.0, r(ell(math.radians(TE), 5)[1])        # eje de la bisagra
TCX = 68.2               # plano medio de las patillas (pegadas a la cara interior del módulo)

# 1. Visor de una pieza: lámina de 2 mm en semielipse, recortada por un contorno frontal todo curvo
ext('lente', 'Visor: lámina reflectante negra 2 mm (opaca, planta elíptica)', band(0, 2, -TV, TV, 90), [0, 0, -33], XY, 56, color=LENS, fin='espejo')
outline = catmull(mirror_x([(0, 19.2), (30, 20), (54, 19.4), (67.5, 18.2), (72.4, 15.4), (73.6, 7), (72.8, -6),
                            (67, -19.5), (57, -27), (44, -29.2), (31, -27.4), (21.5, -21), (14, -13.2), (7, -9.6), (0, -9)]), 10)
ext('contorno', 'Contorno frontal ≈146 × 49, sin tramos rectos (intersección)', loop(outline), [0, 0, 0], XZ, 90, op='int', color=LENS, sym=1)

# 2. Montura tras el visor: ceja continua hasta la bisagra, terminal que se funde con el módulo
ext('ceja', 'Montura superior (ceja) con canal del cable, oculta tras el visor', band(2.1, 10.6, -TE, TE, 90), [0, 0, 3.5], XY, 13, b=1.5, bs=4)
ext('terminal', 'Terminal: la ceja sale tras el visor y se curva hasta la bisagra', band(0, 10.6, TV - .4, TE, 24), [0, 0, 3.5], XY, 13, b=1.5, bs=4, mir=MX)
# 3. Puente central: cámara, sensor de distancia y LED
TP = t_at_x(15)
ext('puente', 'Puente central tras el visor (cámara, sensor, LED)', band(2.1, 11, -TP, TP, 16), [0, 0, -8.6], XY, 26.1, b=1.2, bs=3)
box('hueco_cam', 'Alojamiento cámara 8,5 × 8,5 × 5', [9, 5.4, 9], [0, -0.9, 4.3], op='sub')
cyl('ventana_cam', 'Ventana de la cámara Ø6,4 (atraviesa el visor)', 3.2, 6, [0, -5.5, 4.3], rot=(90, 0, 0), op='sub')
box('hueco_sensor', 'Alojamiento sensor de distancia 10 × 7 × 2', [10.4, 2.4, 7.4], [0, -2.6, -4.6], op='sub')
cyl('ventana_sensor', 'Ventanas del sensor (emisor/receptor) Ø2,4', 1.2, 6, [2.5, -5.5, -4.6], rot=(90, 0, 0), op='sub', mir=MX)
cyl('ventana_led', 'Ventana del LED Ø2', 1.0, 6, [9.5, -5.3, 10], rot=(90, 0, 0), op='sub')
ext('canal', 'Canal del cable plano 1,2 × 4,5 por dentro de la ceja', band(5.6, 6.8, -TE, TE, 90), [0, 0, 11], XY, 4.5, op='sub')
# 4. Plaquetas nasales en forma de gota, inclinadas 18°
ext('plaqueta', 'Plaqueta nasal integrada (ovalada)', ellipse_loop(9.8, -16, 1.6, 8.2, 18), [0, -1, 0], XZ, 7, sym=1, b=1.2, bs=3, mir=MX)

# 5. Patillas: perfil lateral continuo que sale del módulo y cae en el gancho de la oreja
temple = catmull([(HY + 18, 15.6), (HY + 62, 15.2), (128, 13.6), (146, 9.4), (159, 0), (165.5, -13), (166, -24.5),
                  (162.5, -30.5), (158.2, -28.8), (157.6, -19), (153.5, -6.5), (143, 2.6), (124, 6.2), (HY + 62, 6.6), (HY + 18, 6.4)], 10)
ext('patilla', 'Patilla 145 mm con gancho de oreja (perfil todo curvo)', loop(temple), [TCX, 0, 0], YZ, 4.5, sym=1, b=1.1, bs=3, mir=MX)

# 6. Bisagras (nudillos ocultos entre terminal y módulo)
cyl('nudillo_f', 'Nudillos de la bisagra (frontal)', 2.6, 13, [HX, HY, 10], mir=MX)
cyl('ranura_bis', 'Hueco del nudillo de la patilla (holgura 0,3)', 3.0, 6.2, [HX, HY, 10], op='sub', mir=MX)
cyl('nudillo_p', 'Nudillo de la patilla', 2.6, 5.6, [HX, HY, 10], mir=MX)
ext('cuello', 'Cuello patilla–nudillo', ellipse_loop(HY + 2.2, 10, 2.6, 2.8), [HX, 0, 0], YZ, 4.5, sym=1, b=.8, bs=3, mir=MX)
cyl('pasador', 'Agujero del pasador de bisagra Ø1,4', 0.75, 15, [HX, HY, 10], op='sub', mir=MX, n=16)

# 7. Módulos: perfil lateral en «lágrima» (frente redondo, lomo convexo, cola que se afila hacia la patilla)
def pod(y0, L, h, zc=10):
    k = [(0, .5), (.018, .8), (.08, .95), (.25, 1.0), (.55, .99), (.82, .95), (.96, .82), (1.0, .5), (.975, .19), (.9, .055),
         (.7, .0), (.4, .0), (.15, .02), (.05, .08), (.012, .24)]
    pts = [(y0 + L * u, zc - h / 2 + h * v) for u, v in k]
    return catmull(pts, 12)
def module(side, s, y0, L, h, x_in, x_out, bosses, xiao=False):
    P = pod(y0, L, h); I = inset(P, 1.3); C = inset(P, 1.9)
    xc = s * (x_in + x_out) / 2
    ext(f'mod_{side}', f'Módulo {"derecho" if s < 0 else "izquierdo"} {L:g} × {h:g} × {x_out - x_in:g} '
        f'({"XIAO ESP32-S3" if xiao else "batería"}), perfil en lágrima', loop(P), [xc, 0, 0], YZ, x_out - x_in, sym=1, b=2.6, bs=5)
    ext(f'hueco_{side}', f'Hueco interior del módulo (paredes 1,3, abierto hacia la tapa)', loop(I),
        [s * (x_in + 1.3 + x_out + 1) / 2, 0, 0], YZ, x_out + 1 - x_in - 1.3, op='sub', sym=1)
    for j, by in enumerate(bosses):
        cyl(f'boss_{side}{j}', 'Torreta para tornillo M2 de la tapa', 2.2, x_out - 1.6 - x_in - 1.3, [s * (x_in + 1.3 + x_out - 1.6) / 2, by, 10], rot=(0, 90, 0))
        cyl(f'agujero_{side}{j}', 'Agujero M2 (rosca en plástico Ø1,6)', 0.8, 7, [s * (x_out - 3), by, 10], rot=(0, 90, 0), op='sub')
    ext(f'tapa_{side}', 'Tapa exterior atornillada (mismo perfil, enrasada)', loop(C), [s * (x_out - .55), 0, 0], YZ, 1.5, sym=1, b=.6, bs=3, color='#232427')
    for j, by in enumerate(bosses):
        cyl(f'tornillo_{side}{j}', 'Tornillo M2 de cabeza plana (aluminio anodizado naranja)', 1.9, .5, [s * (x_out + .45), by, 10], rot=(0, 90, 0), color='#e8641c')
    return P
YR0, YL0 = HY + 3.2, HY + 3.2
module('d', -1, YR0, 61, 22.5, 66, 78, [YR0 + 6, YR0 + 31])
module('i', +1, YL0, 51, 23.5, 66, 75.6, [YL0 + 5.5, YL0 + 46])
box('usb', 'Hueco USB-C 9,4 × 3,6 en la cola del módulo derecho', [3.6, 6, 9.4], [-72.6, YR0 + 60, 10], op='sub', f=1.2)
ext('boton', 'Botón en relieve (tapa derecha), cúpula naranja', ellipse_loop(YR0 + 18.5, 10, 3.6, 3.6), [-78.4, 0, 0], YZ, 1.6, sym=1, b=.7, bs=4, color='#ff6a13')
cyl('motor_pad_d', 'Apoyo del motor de vibración contra la sien (derecha)', 5, 1.2, [-65.4, YR0 + 17, 10], rot=(0, 90, 0))
cyl('motor_pad_i', 'Apoyo del motor de vibración contra la sien (izquierda)', 5, 1.2, [65.4, YL0 + 17, 10], rot=(0, 90, 0))

# 8. Altavoz en la curva de la oreja derecha: cápsula ovalada siguiendo la patilla, rejilla hacia la cabeza
SPC, SPA = (150.5, 1.5), -52
sp = ellipse_loop(*SPC, 10.2, 7.8, SPA, 56)
ext('pod_alt', 'Cápsula del altavoz 15 × 11 × 3,5 (ovalada)', sp, [-67.2, 0, 0], YZ, 6.6, sym=1, b=2, bs=4)
ext('hueco_alt', 'Hueco del altavoz', ellipse_loop(*SPC, 8.6, 6.3, SPA, 56), [-67.6, 0, 0], YZ, 4.6, op='sub', sym=1)
ca, sa = math.cos(math.radians(SPA)), math.sin(math.radians(SPA))
for j, u in enumerate([-4.5, -1.5, 1.5, 4.5]):
    for v in ([-1.6, 1.6] if abs(u) > 3 else [-3, 0, 3]):
        cyl(f'rejilla{j}{v:+.0f}', 'Rejilla del altavoz', 0.65, 2.6, [-64.4, r(SPC[0] + u * ca - v * sa), r(SPC[1] + u * sa + v * ca)], rot=(0, 90, 0), op='sub', n=12)

# 9. Componentes (referencia, ocultar antes de exportar el STL)
G = '#2e7d4f'
box('ref_camara', 'Cámara 8,5 × 8,5 × 5 (referencia)', [8.5, 5, 8.5], [0, -0.9, 4.3], color='#111111')
cyl('ref_objetivo', 'Objetivo de la cámara (referencia, visible a través del visor)', 2.4, 1.6, [0, -4.0, 4.3], rot=(90, 0, 0), color='#2c3f63', fin='brillo')
box('ref_sensor', 'Sensor de distancia 10 × 7 × 2 (referencia)', [10, 2, 7], [0, -2.6, -4.6], color='#6b2a6b')
box('ref_xiao', 'XIAO ESP32-S3 21 × 17,8 × 9 (referencia)', [9, 21, 17.8], [-72, YR0 + 46.5, 10], color=G)
box('ref_bateria', 'Batería 30 × 20 × 6 (referencia)', [6, 30, 20], [71.4, YL0 + 25.5, 10], color='#c9b037')
cyl('ref_motor_d', 'Motor de vibración Ø8 × 3,2 (referencia)', 4, 3.2, [-68.9, YR0 + 17, 10], rot=(0, 90, 0), color='#8a8f96')
cyl('ref_motor_i', 'Motor de vibración Ø8 × 3,2 (referencia)', 4, 3.2, [68.9, YL0 + 17, 10], rot=(0, 90, 0), color='#8a8f96')
box('ref_altavoz', 'Altavoz 15 × 11 × 3,5 (referencia)', [3.5, 15, 11], [-66.6, *SPC], rot=(SPA, 0, 0), color='#8a8f96')

Z0 = 33   # apoya el visor en el plano z = 0
for o in objs: o["pos"][2] = round(o["pos"][2] + Z0, 2)
model = {"name": "gafas de asistencia para ciegos", "units": "mm", "objects": objs, "refs": []}
json.dump(model, open(sys.argv[1], 'w'), ensure_ascii=False)
print(len(objs), 'objetos · visor hasta t =', round(TV, 1), '° · bisagra y =', HY)
