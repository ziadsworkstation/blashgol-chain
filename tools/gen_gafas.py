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

# ---------- silueta lateral: dos líneas que nacen del visor y convergen hacia la oreja
Y0 = 46.0                                     # plano de la bisagra (junta de 0,4 mm)
YI = 128.0                                    # punto de inflexión: ahí empieza la curva del gancho de la oreja
def Tl(y): return 22.4 - .07 * (y - 20)       # borde superior: casi horizontal, baja suave
KB = (6.5 + 13) / (YI - Y0)
def Bl(y): return -13 + KB * (y - Y0)         # borde inferior: sale de abajo del visor y sube en línea recta
def Bvis(y):                                  # borde inferior del visor visto de lado: enlaza (G1) el fondo de la lente con la línea
    u = (y - 3.8) / 28.2
    return Bl(y) - (6.2 * (1 - u) ** 2 if u < 1 else 0)
def y2x(y): return A * math.sin(math.acos(max(-1, min(1, (YC - y) / B))))
TV = math.degrees(math.acos((YC - (Y0 - .6)) / B))    # el visor llega hasta la bisagra y acaba 0,2 mm antes del plano de la junta
TE = 84.0

# ---------- patilla: un solo cuerpo continuo que va de ancho (bisagra) a estrecho (oreja)
W0, W1 = 12.8, 4.8                            # ancho en la bisagra → en la oreja
X_IN = r(y2x(Y0 - .4) - W0)                   # cara interior plana; la cara exterior enrasa con el visor en la bisagra
def sec(y):
    s = min(max((y - Y0) / (YI - Y0), 0), 1)
    w = W1 + (W0 - W1) * (1 - s ** 2.4)
    return w, Tl(y) - Bl(y), Tl(y), Bl(y)
def rrect(cx, cz, w, h, rc, n=10):
    pts = []
    for qx, qz, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        ox, oz = cx + qx * (w / 2 - rc), cz + qz * (h / 2 - rc)
        for k in range(n + 1):
            a = math.radians(a0 + 90 * k / n); pts.append((ox + rc * math.cos(a), oz + rc * math.sin(a)))
    return pts
def section_loop(y, scale=1.):
    w, h, top, bot = sec(y); cz = (top + bot) / 2; cx = X_IN + w / 2
    w2, h2 = w * scale, h * scale
    rc = min(w2, h2) * .28
    return loop([(x, -z) for x, z in rrect(cx, cz, w2, h2, rc)])   # loft girado −90° en X: v local = −z
def wall(y0, y1, x0, x1, z0, z1, f=.6):
    """Pared mínima entre una caja (con aristas redondeadas f) y la sección de la patilla."""
    worst = 99
    for y in (y0, (y0 + y1) / 2, y1):
        w, h, top, bot = sec(y); rc = min(w, h) * .28; cx = X_IN + w / 2; cz = (top + bot) / 2
        for px in (x1, (x0 + x1) / 2):
            for pz in (z0, z1):
                # punto de la esquina de la caja (retirado por su redondeo)
                qx = px + (f - f / math.sqrt(2)) * (-1 if px > cx else 1); qz = pz + (f - f / math.sqrt(2)) * (-1 if pz > cz else 1)
                dx = abs(qx - cx) - (w / 2 - rc); dz = abs(qz - cz) - (h / 2 - rc)
                d = rc - math.hypot(max(dx, 0), max(dz, 0)) if dx > 0 and dz > 0 else min(w / 2 - abs(qx - cx), h / 2 - abs(qz - cz))
                worst = min(worst, d)
    return round(worst, 2)
WALLS = {}

# 1. Visor de una pieza: lámina de 2 mm en semielipse, recortada por un contorno frontal todo curvo
ext('lente', 'Visor: lámina reflectante negra 2 mm (opaca, planta elíptica)', band(0, 2, -TV, TV, 90), [0, 0, -33], XY, 58, color=LENS, fin='espejo')
top_side = [(0, 19.6), (30, 20.6), (50, 21.6), (57.5, 22.0)] + [(y2x(y), Tl(y)) for y in (20, 26, 32, 38, 43, 47.6)]
bot_side = [(y2x(y), Bvis(y)) for y in (47.6, 43, 38, 32, 26, 20, 14.5, 9.5)]
outline = catmull(mirror_x(top_side + [(78.4, Tl(48.5) - 1), (78.4, Bl(48.5) + 1)] + bot_side +
                           [(44, Bvis(3.8)), (31, -27.4), (21.5, -21), (14, -13.2), (7, -9.6), (0, -9)]), 10)
ext('contorno', 'Contorno frontal: el visor llega hasta la bisagra; bordes que continúan en las patillas (intersección)', loop(outline), [0, 0, 0], XZ, 90, op='int', color=LENS, sym=1)

# 2. Montura tras el visor: ceja continua y terminal con la misma sección que el frente de la patilla
ext('ceja', 'Montura superior (ceja) con canal del cable, oculta tras el visor', band(2.2, 7.8, -TE, TE, 96), [0, 0, 3.5], XY, 13, b=1.5, bs=4)
_, _, top0, bot0 = sec(Y0)
ext('terminal', 'Terminal tras el visor (soporte de la bisagra, oculto)', band(2.2, r(y2x(Y0 - .4) - X_IN), 70, 88, 30), [0, 0, bot0 + 1.6], XY, r(top0 - bot0 - 3.2), b=2, bs=4, mir=MX)
box('junta', 'Plano de la bisagra: corte recto del terminal (junta 0,4 mm)', [30, 30, 60], [75, Y0 - .4 + 15, 10], op='sub', mir=MX)
# 3. Puente central: cámara, sensor de distancia y LED
TP = t_at_x(15)
ext('puente', 'Puente central tras el visor (cámara, sensor, LED)', band(2.2, 11, -TP, TP, 16), [0, 0, -8.6], XY, 26.1, b=1.2, bs=3)
box('hueco_cam', 'Alojamiento cámara 8,5 × 8,5 × 5', [9, 5.4, 9], [0, -0.9, 4.3], op='sub')
cyl('ventana_cam', 'Ventana de la cámara Ø6,4 (atraviesa el visor)', 3.2, 6, [0, -5.5, 4.3], rot=(90, 0, 0), op='sub')
box('hueco_sensor', 'Alojamiento sensor de distancia 10 × 7 × 2', [10.4, 2.4, 7.4], [0, -2.6, -4.6], op='sub')
cyl('ventana_sensor', 'Ventanas del sensor (emisor/receptor) Ø2,4', 1.2, 6, [2.5, -5.5, -4.6], rot=(90, 0, 0), op='sub', mir=MX)
cyl('ventana_led', 'Ventana del LED Ø2', 1.0, 6, [9.5, -5.3, 10], rot=(90, 0, 0), op='sub')
ext('canal', 'Canal del cable plano 1,2 × 4,5 por dentro de la ceja', band(5.6, 6.8, -TE, TE, 90), [0, 0, 11], XY, 4.5, op='sub')
# 4. Apoyo nasal integrado: un reborde continuo que sigue el arco del puente por detrás del visor
nose = [p for p in outline if abs(p[0]) <= 23 and p[1] < -8.5]
nose.sort(key=lambda p: p[0])
lo = [(x, z + .4) for x, z in nose]; hi = [(x, z + 3.6) for x, z in reversed(nose)]
ext('apoyo_nasal', 'Apoyo nasal integrado (reborde continuo, sin plaquetas)', loop(catmull(lo[::3] + hi[::3], 6)), [0, 2.7, 0], XZ, 9.6, sym=1, b=1.4, bs=4)   # detrás del visor (0,2 mm para la cinta)

# constantes de la bisagra (ver 6.)
zc0 = (top0 + bot0) / 2
KR, KH, KG = 2.3, 5.0, 0.4                           # radio, alto de cada nudillo, holgura axial
HX, HY = r(X_IN - 1.0), r(Y0 - .2)                   # eje vertical 1 mm por dentro de la cara interior
ZCAB = 13.2                                          # altura del cable (centro del canal de la ceja)
cyl('holgura_t', 'Holgura del terminal alrededor del nudillo de la patilla', KR + .3, KH + 2 * KG, [HX, HY, r(zc0)], op='sub', mir=MX)
# 5. Patillas: una sola pieza maciza recubierta por 33 secciones (de 12,8 × 33,6 en la bisagra a 4,8 × 8,3 en la oreja).
#    Maciza a propósito: el relleno interior lo genera el laminador (giroide 15–20 %), así no quedan huecos cerrados en el modelo.
ys = [Y0 + (YI - Y0) * (i / 32) for i in range(33)]
objs.append({"id": 'patilla', "name": 'Patilla continua (una pieza, maciza)', "type": "loft", "op": "add", "color": FR, "hidden": False,
             "p": {"h": r(YI - Y0), "n": 64}, "pos": [0, Y0, 0], "rot": [-90, 0, 0],
             "sk": {"loops": [section_loop(ys[0])]}, "sk2": {"loops": [section_loop(ys[-1])]},
             "secs": [{"z": r(y - Y0), "loop": section_loop(y)} for y in ys], "mir": MX})
# gancho de la oreja: la línea central sigue la patilla y, desde la inflexión, cae en una curva de curvatura creciente
cz = lambda y: (Tl(y) + Bl(y)) / 2
ctrl = [(YI - 14, cz(YI - 14)), (YI - 7, cz(YI - 7)), (YI, cz(YI)), (YI + 7, cz(YI) + .3), (YI + 13.5, cz(YI) - .9),
        (YI + 19.5, cz(YI) - 4.4), (YI + 24.2, cz(YI) - 10.6), (YI + 27, cz(YI) - 18.4), (YI + 27.6, cz(YI) - 26), (YI + 26.6, cz(YI) - 32)]
C = catmull(ctrl, 10, closed=False)
L = [0]
for a, b in zip(C, C[1:]): L.append(L[-1] + math.dist(a, b))
up, dn = [], []
for i, (py, pz) in enumerate(C):
    a, b = C[max(i - 1, 0)], C[min(i + 1, len(C) - 1)]
    ty, tz = b[0] - a[0], b[1] - a[1]; tl = math.hypot(ty, tz); ny, nz = -tz / tl, ty / tl
    hw = (Tl(py) - Bl(py)) / 2 - .12 if py <= YI else ((Tl(YI) - Bl(YI)) / 2 - .12) * (1 - .3 * min(1, (L[i] - L[C.index(min(C, key=lambda q: abs(q[0] - YI)))]) / 42))
    up.append((py + ny * hw, pz + nz * hw)); dn.append((py - ny * hw, pz - nz * hw))
ey, ez = C[-1]; ty, tz = C[-1][0] - C[-2][0], C[-1][1] - C[-2][1]; ang = math.atan2(tz, ty); hw_end = math.dist(up[-1], dn[-1]) / 2
cap = [(ey + hw_end * math.cos(ang + math.pi / 2 - math.pi * k / 10), ez + hw_end * math.sin(ang + math.pi / 2 - math.pi * k / 10)) for k in range(1, 10)]
hook = up + cap + dn[::-1]
ext('gancho', 'Gancho de la oreja (continuación de la patilla, curva de curvatura creciente)', loop(hook), [X_IN + W1 / 2, 0, 0], YZ, W1, sym=1, b=1.4, bs=4, mir=MX)

# 6. Bisagra de tres nudillos (montura arriba y abajo, patilla en el centro), con el eje 1 mm por dentro de la cara interior:
#    todos los puntos de la patilla quedan por delante del eje, así al plegarla hacia dentro se aleja del terminal y,
#    abierta, hace tope contra él. Holgura radial 0,3 y axial 0,4 mm. Pasador de acero Ø1,4 × 16 mm.
for j, dz in (('a', 1), ('b', -1)):
    cyl(f'holgura_p{j}', 'Holgura de la patilla alrededor del nudillo de la montura', KR + .3, KH + 2 * KG, [HX, HY, r(zc0 + dz * (KH + KG))], op='sub', mir=MX)
for j, dz in (('a', 1), ('b', -1)):
    cyl(f'nudillo_m{j}', 'Nudillo de la montura', KR, KH, [HX, HY, r(zc0 + dz * (KH + KG))], mir=MX)
    box(f'brazo_m{j}', 'Brazo del nudillo (lo une al terminal)', [r(X_IN + 2.4 - HX), 4.8, KH], [r((HX + X_IN + 2.4) / 2), r(Y0 - .4 - 2.4), r(zc0 + dz * (KH + KG))], mir=MX)
cyl('nudillo_p', 'Nudillo de la patilla', KR, KH, [HX, HY, r(zc0)], mir=MX)
box('brazo_p', 'Brazo del nudillo de la patilla', [r(X_IN + 2.4 - HX), 2.8, KH], [r((HX + X_IN + 2.4) / 2), r(Y0 + 1.2), r(zc0)], mir=MX)
cyl('pasador_m', 'Agujero del pasador Ø1,4 (a presión en la montura)', .7, 3 * KH + 2 * KG + .2, [HX, HY, r(zc0)], op='sub', mir=MX, n=20)
cyl('pasador_p', 'Agujero del nudillo de la patilla Ø1,6 (gira libre)', .8, KH + .2, [HX, HY, r(zc0)], op='sub', mir=MX, n=20)
# paso del cable: del canal de la ceja sale por la cara de la junta, pegado al eje, y entra en la patilla por la cara frontal
XE = y2x(Y0 - .4) - 5.6                              # borde interior del canal de la ceja en la junta
box('paso_t', 'Paso del cable en el terminal (sale por la cara de la junta)', [r(XE + .6 - (X_IN + 1)), 5, 2.4], [r((XE + .6 + X_IN + 1) / 2), r(Y0 - .4 - 2.4), ZCAB], op='sub', f=.4, mir=MX)
# 7. Componentes dentro de la patilla, colocados donde la sección es suficiente.
#    Bolsillos abiertos hacia la cabeza, cerrados con tapas enrasadas en la cara interior (la cara exterior queda lisa).
def pocket(id, name, s, y0, size, zc, screws=True):
    sx, sy, sz = size                         # x = espesor (hacia fuera), y = largo, z = alto
    x0, x1 = X_IN + 1.2, X_IN + 1.2 + sx
    WALLS[id] = wall(y0, y0 + sy, X_IN, x1, zc - sz / 2, zc + sz / 2)
    yc = y0 + sy / 2
    box(f'bolsillo_{id}', f'Bolsillo: {name}', [sx + 2.2, sy, sz], [s * (x1 - (sx + 2.2) / 2), yc, zc], op='sub', f=.6)
    m = 3.6 if screws else .9
    box(f'rebaje_{id}', 'Rebaje de la tapa (1,2 mm)', [2.4, sy + 2 * m, sz + 1.8], [s * (X_IN + .0), yc, zc], op='sub', f=.3)
    box(f'tapa_{id}', 'Tapa interior enrasada (holgura 0,15 mm por lado)', [1.2, sy + 2 * m - .3, sz + 1.5], [s * (X_IN + .6), yc, zc], f=.55, color='#232427')
    if screws:
        for j, yy in enumerate((y0 - 1.9, y0 + sy + 1.9)):
            cyl(f'pilar_{id}{j}', 'Pilar para el tornillo de la tapa', 1.7, sx + 1.2, [s * (X_IN + 1.2 + (sx + 1.2) / 2), yy, zc], rot=(0, 90, 0))
            cyl(f'agujero_{id}{j}', 'Agujero M1,6', .65, 6, [s * (X_IN + 3), yy, zc], rot=(0, 90, 0), op='sub', n=16)
            cyl(f'tornillo_{id}{j}', 'Tornillo M1,6 de cabeza plana (enrasado)', 1.4, .4, [s * (X_IN + .2), yy, zc], rot=(0, 90, 0), color='#55585d')
    return x0, x1, yc
def zmid(y): _, _, t, b = sec(y); return (t + b) / 2
# derecha (−X): XIAO de pie (USB-C hacia abajo), motor y altavoz
yx = Y0 + 6.4                                   # tapa y tornillos por detrás del brazo de la bisagra
ZX = max((r(zmid(yx + 9) + dz / 10) for dz in range(-20, 21)), key=lambda z: wall(yx, yx + 18.2, X_IN, X_IN + 10.6, z - 10.7, z + 10.7))   # altura con la pared mínima más gruesa
_, _, yxc = pocket('xiao', 'XIAO ESP32-S3 9 × 17,8 × 21 (USB-C abajo)', -1, yx, (9.4, 18.2, 21.4), ZX)
box('usb', 'Salida USB-C 9,4 × 3,6 por la cara inferior', [3.8, 9.8, 6], [-(X_IN + 1.2 + 2.6), yxc, r(ZX - 10.7 - 1.2)], op='sub', f=1.2)
ym_d = yx + 18.2 + 5.5                          # 1 mm de nervio entre las tapas
pocket('motor_d', 'Motor de vibración Ø8 × 3,2', -1, ym_d, (3.6, 8.6, 8.6), r(zmid(ym_d + 4.3)), screws=False)
ys_d = ym_d + 8.6 + 4.6
_, _, ysc = pocket('altavoz', 'Altavoz 15 × 11 × 3,5 (rejilla hacia el oído)', -1, ys_d, (3.9, 15.4, 11.4), r(zmid(ys_d + 7.7)), screws=False)
for j, u in enumerate([-5.4, -2.7, 0, 2.7, 5.4]):
    for v in ([-2.4, 0, 2.4] if abs(u) < 5 else [-1.2, 1.2]):
        cyl(f'rejilla{j}{"pmc"[int(v > 0) if v else 2]}{abs(v):.0f}', 'Rejilla del altavoz (en la tapa interior)', .55, 3, [-(X_IN + .6), r(ysc + u), r(zmid(ys_d + 7.7) + v)], rot=(0, 90, 0), op='sub', n=12)
# botón táctil: cúpula baja sobre la cara exterior, encima de la XIAO
wb, _, _, _ = sec(yxc)
ext('boton', 'Botón táctil (cúpula baja en la cara exterior)', ellipse_loop(yxc, r(zmid(yxc) + 2), 3.4, 3.4), [-(X_IN + wb), 0, 0], YZ, 1.6, sym=1, b=.7, bs=4, color='#2a2b2e')
# izquierda (+X): batería y motor
yb = Y0 + 3.7                                   # la tapa empieza detrás del brazo de la bisagra
ZB = r((Tl(yb + 30.4) + Bl(yb + 30.4)) / 2)      # la sección baja hacia atrás: centrada en el extremo trasero
pocket('bateria', 'Batería 30 × 20 × 6', +1, yb, (6.4, 30.4, 20.4), ZB, screws=False)
ym_i = yb + 30.4 + 3.4
pocket('motor_i', 'Motor de vibración Ø8 × 3,2', +1, ym_i, (3.6, 8.6, 8.6), r(zmid(ym_i + 4.3)), screws=False)

# canales del cable dentro de cada patilla (2 × 2 mm): de la cara frontal al primer bolsillo y de bolsillo en bolsillo
def canal(id, s, y0, y1, z):
    box(id, 'Canal del cable 2 × 2 mm por dentro de la patilla', [2, r(y1 - y0), 2], [r(s * (X_IN + 2.2)), r((y0 + y1) / 2), r(z)], op='sub', f=.4)
canal('canal_d0', -1, Y0 - .3, yx + 1, ZCAB)
canal('canal_d1', -1, yx + 18.2 - 1, ym_d + 1, zmid(ym_d + 4.3))
canal('canal_d2', -1, ym_d + 8.6 - 1, ys_d + 1, zmid(ym_d + 4.3) + 1)
canal('canal_i0', +1, Y0 - .3, yb + 1, ZCAB)
canal('canal_i1', +1, yb + 30.4 - 1, ym_i + 1, zmid(ym_i + 4.3))

# 8. Componentes (referencia, ocultar antes de exportar el STL)
G = '#2e7d4f'
box('ref_camara', 'Cámara 8,5 × 8,5 × 5 (referencia)', [8.5, 5, 8.5], [0, -0.9, 4.3], color='#111111')
cyl('ref_objetivo', 'Objetivo de la cámara (referencia, visible a través del visor)', 2.4, 1.6, [0, -4.0, 4.3], rot=(90, 0, 0), color='#2c3f63', fin='brillo')
box('ref_sensor', 'Sensor de distancia 10 × 7 × 2 (referencia)', [10, 2, 7], [0, -2.6, -4.6], color='#6b2a6b')
box('ref_xiao', 'XIAO ESP32-S3 21 × 17,8 × 9 (referencia, de pie)', [9, 17.8, 21], [-(X_IN + 1.2 + 4.7), yxc, ZX], color=G)
box('ref_bateria', 'Batería 30 × 20 × 6 (referencia)', [6, 30, 20], [X_IN + 1.2 + 3.2, yb + 15.2, ZB], color='#c9b037')
cyl('ref_motor_d', 'Motor de vibración Ø8 × 3,2 (referencia)', 4, 3.2, [-(X_IN + 1.2 + 1.8), ym_d + 4.3, r(zmid(ym_d + 4.3))], rot=(0, 90, 0), color='#8a8f96')
cyl('ref_motor_i', 'Motor de vibración Ø8 × 3,2 (referencia)', 4, 3.2, [X_IN + 1.2 + 1.8, ym_i + 4.3, r(zmid(ym_i + 4.3))], rot=(0, 90, 0), color='#8a8f96')
box('ref_altavoz', 'Altavoz 15 × 11 × 3,5 (referencia)', [3.5, 15, 11], [-(X_IN + 1.2 + 1.95), ysc, r(zmid(ys_d + 7.7))], color='#8a8f96')

Z0 = 33   # apoya el visor en el plano z = 0
for o in objs: o["pos"][2] = round(o["pos"][2] + Z0, 2)
model = {"name": "gafas de asistencia para ciegos", "units": "mm", "objects": objs, "refs": []}
json.dump(model, open(sys.argv[1], 'w'), ensure_ascii=False)
print(len(objs), 'objetos · bisagra y =', HY, '· frente patilla y =', Y0, '· paredes mín.:', WALLS)
