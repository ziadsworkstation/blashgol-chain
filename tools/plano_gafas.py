"""Planos técnicos de las gafas (A3, 300 ppp): hoja 1 conjunto con vistas principales acotadas; hoja 2 despiece numerado.

Uso (con el Python de Blender):
  python3 tools/explode_gafas.py models/gafas_asistencia.json tmp/ex        # piezas por separado
  venv/bin/python tools/plano_gafas.py models/gafas_asistencia.json tmp/ex/explosion.json tmp/plano renders/planos
"""
import sys, os, json, math, re, subprocess, datetime
from PIL import Image, ImageDraw, ImageFont

model_path, explo_path, tmp, out = sys.argv[1:5]
os.makedirs(tmp, exist_ok=True); os.makedirs(out, exist_ok=True)
HERE = os.path.dirname(os.path.abspath(__file__))
model = json.load(open(model_path)); OB = {o['id']: o for o in model['objects']}
parts = json.load(open(explo_path))['parts']
# parámetros del generador (líneas de la silueta, cara interior, bisagra…)
src = open(os.path.join(HERE, 'gen_gafas.py')).read()
G = {}; exec(src.split('WALLS = {}')[0].replace('import json, math, sys', 'import math'), G)
Z0 = float(re.search(r'^Z0 = ([\d.]+)', src, re.M).group(1))

DPI = 300; PX = DPI / 25.4                       # px por mm en la hoja
A3 = (420, 297)
FONT = '/usr/share/fonts/opentype/inter/Inter-%s.otf'
def F(size_mm, w='Regular'): return ImageFont.truetype(FONT % w, int(size_mm * PX))
INK = (20, 20, 22); THIN = max(1, int(.18 * PX)); MED = max(2, int(.35 * PX)); THICK = int(.7 * PX)
def P(x, y): return (int(round(x * PX)), int(round(y * PX)))
def fmt(v): return f'{v:.1f}'.replace('.', ',').replace(',0', '')

# ---------- 1. líneas de cada vista
off_of = {p['name']: p['off'] for p in parts}
def sideoff(name, s): return off_of[f'{name}_{"izq" if s > 0 else "der"}']
asm = [{'geo': p['geo'], 'off': [0, 0, 0]} for p in parts if p['name'] != 'camara' and not p['name'].startswith('componentes')]
exp = [{'geo': p['geo'], 'off': p['off']} for p in parts]
def add(a, b): return [a[i] + b[i] for i in range(3)]
zc = lambda y: (G['Tl'](y) + G['Bl'](y)) / 2 + Z0
XO = G['X_IN'] + G['W0']                        # cara exterior de la patilla en la bisagra
BAL = [  # nº, denominación, cantidad, material / referencia, ancla en el conjunto (mm), pieza del explosionado
    (1, 'Visor de una pieza, lámina 2 mm', 1, 'PC con espejo negro', (-45, 4.4, 36), 'visor'),
    (2, 'Montura frontal (ceja, puente, apoyo nasal, terminales)', 1, 'PA12 negro (SLS)', (30, 0.5, 45), 'frente'),
    (3, 'Cámara 8,5 × 8,5 × 5', 1, 'Módulo OV2640', tuple(OB['ref_camara']['pos']), 'camara'),
    (4, 'Sensor de distancia 10 × 7 × 2', 1, 'VL53L1X', tuple(OB['ref_sensor']['pos']), 'camara'),
    (5, 'Patilla derecha (carcasa 1,3 mm)', 1, 'PA12 negro (SLS)', (-XO + .3, 112, zc(112)), ('patilla', -1)),
    (6, 'Patilla izquierda (carcasa 1,3 mm)', 1, 'PA12 negro (SLS)', (XO - .3, 112, zc(112)), ('patilla', 1)),
    (7, 'Placa XIAO ESP32-S3', 1, 'Seeed Studio', tuple(OB['ref_xiao']['pos']), ('componentes', -1)),
    (8, 'Batería LiPo 30 × 20 × 6', 1, '3,7 V · 300 mAh', tuple(OB['ref_bateria']['pos']), ('componentes', 1)),
    (9, 'Motor de vibración Ø8 × 3,2', 2, 'Motor de moneda 3 V', tuple(OB['ref_motor_d']['pos']), ('componentes', -1)),
    (10, 'Altavoz 15 × 11 × 3,5', 1, '8 Ω · 0,5 W', tuple(OB['ref_altavoz']['pos']), ('componentes', -1)),
    (11, 'Tapa de la placa', 1, 'PA12 negro (SLS)', tuple(OB['tapa_xiao']['pos']), ('tapas', -1)),
    (12, 'Tapa de la batería (a presión)', 1, 'PA12 negro (SLS)', tuple(OB['tapa_bateria']['pos']), ('tapas', 1)),
    (13, 'Tapa del motor', 2, 'PA12 negro (SLS)', tuple(OB['tapa_motor_d']['pos']), ('tapas', -1)),
    (14, 'Tapa del altavoz con rejilla', 1, 'PA12 negro (SLS)', tuple(OB['tapa_altavoz']['pos']), ('tapas', -1)),
    (15, 'Tornillo M1,6 × 4 cabeza plana', 2, 'Acero inox. A2 · ISO 7046', tuple(OB['tornillo_xiao0']['pos']), ('tapas', -1)),
    (16, 'Botón táctil', 1, 'TPU 85A', (-XO - .5, 60.7, 40.5), ('patilla', -1)),
    (17, 'Pasador de bisagra Ø1,4 × 20', 2, 'Acero inox. A2', (-G['HX'], G['HY'], zc(G['Y0']) + 9), 'frente'),
]
def explo_off(k): return off_of[k] if isinstance(k, str) else sideoff(*k)
anchors = {str(n): add(list(a), explo_off(k)) for n, _, _, _, a, k in BAL}
cam_dir = [620, 792, -446]
spec = {'ppm': PX, 'ss': 2, 'views': [
    {'name': 'alzado', 'dir': [0, 1, 0], 'up': [0, 0, 1], 'parts': asm},
    {'name': 'planta', 'dir': [0, 0, -1], 'up': [0, 1, 0], 'parts': asm},
    {'name': 'perfil', 'dir': [1, 0, 0], 'up': [0, 0, 1], 'parts': asm},
    {'name': 'iso', 'dir': [1, 1, -.75], 'up': [0, 0, 1], 'parts': asm},
    {'name': 'explosion', 'dir': cam_dir, 'up': [0, 0, 1], 'parts': exp, 'anchors': anchors},
]}
json.dump(spec, open(os.path.join(tmp, 'vistas.json'), 'w'))
if not os.environ.get('SIN_RENDER'):
    subprocess.run([sys.executable, os.path.join(HERE, 'plano_lineas.py'), os.path.join(tmp, 'vistas.json'), tmp], check=True)
V = {n: (Image.open(os.path.join(tmp, n + '.png')), json.load(open(os.path.join(tmp, n + '.json')))) for n in ('alzado', 'planta', 'perfil', 'iso', 'explosion')}

# ---------- 2. utilidades de dibujo
def sheet():
    im = Image.new('RGB', P(*A3), 'white'); d = ImageDraw.Draw(im)
    d.rectangle([P(10, 10), P(410, 287)], outline=INK, width=THICK)
    return im, d
def text(d, xy, s, size=3.2, w='Regular', anchor='mm', fill=INK): d.text(P(*xy), s, font=F(size, w), anchor=anchor, fill=fill)
def vtext(im, xy, s, size=3.2):
    f = F(size); bb = f.getbbox(s); t = Image.new('RGBA', (bb[2] + 8, bb[3] + 8), (0, 0, 0, 0))
    ImageDraw.Draw(t).text((4, 4), s, font=f, fill=INK); t = t.rotate(90, expand=True)
    x, y = P(*xy); im.paste(t, (x - t.width // 2, y - t.height // 2), t)
def arrow(d, tip, ang):
    L, Wd = 2.6, .9
    a = math.radians(ang); bx, by = tip[0] - L * math.cos(a), tip[1] - L * math.sin(a)
    d.polygon([P(*tip), P(bx - Wd * math.sin(a), by + Wd * math.cos(a)), P(bx + Wd * math.sin(a), by - Wd * math.cos(a))], fill=INK)
def dim(im, d, a, b, at, value, horiz=True, txt=None):
    """Cota entre los puntos a y b (mm de hoja); la línea de cota va en y = at (horizontal) o x = at (vertical)."""
    s = txt or fmt(value)
    if horiz:
        for p in (a, b):
            sgn = 1 if at > p[1] else -1
            d.line([P(p[0], p[1] + 1.2 * sgn), P(p[0], at + 1.6 * sgn)], fill=INK, width=THIN)
        x0, x1 = sorted((a[0], b[0]))
        d.line([P(x0, at), P(x1, at)], fill=INK, width=THIN); arrow(d, (x0, at), 180); arrow(d, (x1, at), 0)
        text(d, ((x0 + x1) / 2, at - 2.2), s, 3.2)
    else:
        for p in (a, b):
            sgn = 1 if at > p[0] else -1
            d.line([P(p[0] + 1.2 * sgn, p[1]), P(at + 1.6 * sgn, p[1])], fill=INK, width=THIN)
        y0, y1 = sorted((a[1], b[1]))
        d.line([P(at, y0), P(at, y1)], fill=INK, width=THIN); arrow(d, (at, y0), 270); arrow(d, (at, y1), 90)
        vtext(im, (at - 2.4, (y0 + y1) / 2), s, 3.2)
def place(im, name, x, y, scale=1.):
    img, meta = V[name]
    if scale != 1: img = img.resize((int(img.width * scale), int(img.height * scale)), Image.LANCZOS)
    im.paste(img, P(x, y), img)
    def to(p):   # punto 3D del modelo (mm) → mm de hoja
        R, U = meta['right'], meta['up']
        pr = sum(p[i] * R[i] for i in range(3)); pu = sum(p[i] * U[i] for i in range(3))
        return (x + (pr - meta['r0']) * scale, y + (meta['u1'] - pu) * scale)
    return to, (x, y, x + img.width / PX, y + img.height / PX)
def cajetin(im, d, title, hoja, escala):
    x0, y0, x1, y1 = 250, 252, 410, 287
    d.rectangle([P(x0, y0), P(x1, y1)], outline=INK, width=MED)
    for yy in (262, 274): d.line([P(x0, yy), P(x1, yy)], fill=INK, width=THIN)
    for xx in (330, 370): d.line([P(xx, 274), P(xx, y1)], fill=INK, width=THIN)
    d.line([P(355, y0), P(355, 262)], fill=INK, width=THIN)
    text(d, (x0 + 3, y0 + 5), 'GAFAS DE ASISTENCIA PARA PERSONAS CIEGAS', 3.1, 'SemiBold', 'lm')
    text(d, (358, y0 + 2.6), 'Diseño', 2, anchor='lt'); text(d, (358, y0 + 6.2), 'Blashgol CAD', 3, 'Medium', 'lt')
    text(d, (x0 + 3, 268), title, 4.2, 'Bold', 'lm')
    text(d, (x0 + 3, 276.6), 'Unidades', 2, anchor='lt'); text(d, (x0 + 3, 280.6), 'mm · tolerancias generales ISO 2768-m', 2.8, 'Medium', 'lt')
    text(d, (333, 276.6), 'Escala', 2, anchor='lt'); text(d, (333, 280.6), escala, 3.2, 'Medium', 'lt')
    text(d, (373, 276.6), 'Fecha · Hoja', 2, anchor='lt'); text(d, (373, 280.6), f'{datetime.date.today():%d/%m/%Y} · {hoja}', 3, 'Medium', 'lt')
    text(d, (x0, y0 - 3), 'Proyección europea (1.º diedro)', 2.4, anchor='lm')

# ---------- 3. hoja 1: conjunto, vistas principales
im, d = sheet()
toA, bA = place(im, 'alzado', 30, 34)
toP, bP = place(im, 'perfil', 222, 34)
toN, bN = place(im, 'planta', 30, 104)
toI, bI = place(im, 'iso', 226, 112, .72)
text(d, ((bA[0] + bA[2]) / 2, bA[3] + 1.5), 'ALZADO', 3.2, 'SemiBold')
text(d, ((bP[0] + bP[2]) / 2, bP[3] + 11), 'PERFIL IZQUIERDO', 3.2, 'SemiBold')
text(d, ((bN[0] + bN[2]) / 2, bN[1] + 24), 'PLANTA', 3.2, 'SemiBold')
text(d, ((bI[0] + bI[2]) / 2, bI[3] + 2), 'VISTA ISOMÉTRICA (sin escala)', 3.2, 'SemiBold')
# cotas a partir de la geometría
mA = V['alzado'][1]['bbox_mm']; xmin, xmax, zmin, zmax = mA
a, b = toA((xmin, 0, zmax)), toA((xmax, 0, zmax)); dim(im, d, a, b, a[1] - 7, xmax - xmin)
a, b = toA((xmin, 0, zmin)), toA((xmin, 0, zmax)); dim(im, d, a, b, a[0] - 7, zmax - zmin, False)
mP = V['perfil'][1]['bbox_mm']           # right = −Y
ymin, ymax = -mP[1], -mP[0]
a, b = toP((0, ymax, zmin)), toP((0, ymin, zmin)); dim(im, d, a, b, a[1] + 6.5, ymax - ymin)
yh = G['Y0']; th, bh = G['Tl'](yh) + Z0, G['Bl'](yh) + Z0
a, b = toP((0, yh, bh)), toP((0, yh, th))
d.line([P(*a), P(*b)], fill=INK, width=THIN)
dim(im, d, a, b, toP((0, ymin, 0))[0] + 8, th - bh, False)
text(d, (toP((0, yh, 0))[0] - 1.2, b[1] - 4.2), 'bisagra', 2.4, anchor='rm')
yi = G['YI']; ti, bi = G['Tl'](yi) + Z0, G['Bl'](yi) + Z0
a, b = toP((0, yi, bi)), toP((0, yi, ti)); d.line([P(a[0], a[1] + 1), P(b[0], b[1] - 1)], fill=INK, width=THIN)
text(d, (a[0], b[1] - 4.5), f'inflexión · {fmt(ti - bi)} alto', 2.4)
a, b = toP((0, yi, zmax)), toP((0, ymin, zmax)); dim(im, d, a, b, a[1] - 9 + (zmax - ti), yi - ymin, txt=fmt(yi - ymin))
mN = V['planta'][1]['bbox_mm']
xi = G['X_IN']; a, b = toN((-xi, 100, 0)), toN((xi, 100, 0)); dim(im, d, a, b, a[1], 2 * xi, txt=f'{fmt(2 * xi)} entre caras interiores')
a, b = toN((xmin, mN[3], 0)), toN((xmin, mN[2], 0)); dim(im, d, a, b, a[0] - 7, mN[3] - mN[2], False)
cajetin(im, d, 'CONJUNTO · VISTAS PRINCIPALES', '1/2', '1:1 (A3)')
for k, line in enumerate(['Montura, patillas y tapas: PA12 negro, sinterizado (SLS), acabado mate.',
                          'Visor: lámina de 2 mm de PC con recubrimiento espejo negro.',
                          f'Peso estimado de la montura impresa: ≈ 30 g.']):
    text(d, (226, 226 + k * 5), line, 2.6, anchor='lm')
im.save(os.path.join(out, 'plano_1_conjunto.png'), dpi=(DPI, DPI))
sheet1 = im

# ---------- 4. hoja 2: despiece
im, d = sheet()
img, meta = V['explosion']
sc = min(232 / (img.width / PX), 232 / (img.height / PX), 1.)
toE, bE = place(im, 'explosion', 18 + (240 - img.width / PX * sc) / 2, 26 + (222 - img.height / PX * sc) / 2, sc)
cx, cy = (bE[0] + bE[2]) / 2, (bE[1] + bE[3]) / 2
ap = {n: (bE[0] + meta['anchors'][str(n)][0] / PX * sc, bE[1] + meta['anchors'][str(n)][1] / PX * sc) for n, *_ in BAL}
# globos: hacia fuera desde el centro del dibujo, separados entre sí
pos = {}
for n, (x, y) in ap.items():
    dx, dy = x - cx, y - cy; L = math.hypot(dx, dy) or 1
    pos[n] = [x + dx / L * 20, y + dy / L * 20]
for _ in range(200):
    for i in pos:
        for j in pos:
            if i >= j: continue
            dx, dy = pos[j][0] - pos[i][0], pos[j][1] - pos[i][1]; L = math.hypot(dx, dy) or .01
            if L < 12:
                k = (12 - L) / 2; pos[i][0] -= dx / L * k; pos[i][1] -= dy / L * k; pos[j][0] += dx / L * k; pos[j][1] += dy / L * k
    for i in pos:
        pos[i][0] = min(max(pos[i][0], 16), 262); pos[i][1] = min(max(pos[i][1], 16), 246)
R = 3.6
for n, (x, y) in ap.items():
    bx, by = pos[n]; dx, dy = x - bx, y - by; L = math.hypot(dx, dy) or 1
    d.line([P(bx + dx / L * R, by + dy / L * R), P(x, y)], fill=INK, width=THIN)
    d.ellipse([P(x - .6, y - .6), P(x + .6, y + .6)], fill=INK)
    d.ellipse([P(bx - R, by - R), P(bx + R, by + R)], fill='white', outline=INK, width=MED)
    text(d, (bx, by + .1), str(n), 3.4, 'SemiBold')
# lista de piezas
x0, x1 = 272, 410; cols = [x0, x0 + 9, x0 + 82, x0 + 93, x1]
ytop = 14; rh = 7.6
d.rectangle([P(x0, ytop), P(x1, ytop + rh * (len(BAL) + 1))], outline=INK, width=MED)
for k, h in enumerate(['Nº', 'Denominación', 'Cant.', 'Material / referencia']):
    text(d, (cols[k] + 1.6, ytop + rh / 2), h, 2.6, 'SemiBold', 'lm')
for r_ in range(len(BAL) + 1):
    d.line([P(x0, ytop + rh * (r_ + 1)), P(x1, ytop + rh * (r_ + 1))], fill=INK, width=MED if r_ == 0 else THIN)
for c in cols[1:-1]: d.line([P(c, ytop), P(c, ytop + rh * (len(BAL) + 1))], fill=INK, width=THIN)
for k, (n, name, q, matl, *_) in enumerate(BAL):
    y = ytop + rh * (k + 1.5)
    text(d, (cols[0] + 4.5, y), str(n), 2.7, 'SemiBold')
    f = 2.45 if len(name) < 40 else 2.1
    text(d, (cols[1] + 1.6, y), name, f, anchor='lm')
    text(d, (cols[2] + 5.5, y), str(q), 2.7)
    text(d, (cols[3] + 1.6, y), matl, 2.3, anchor='lm')
yy = ytop + rh * (len(BAL) + 1) + 6
for k, line in enumerate(['Las tapas 11–14 cierran los bolsillos por la cara interior',
                          '(contra la cabeza): la cara exterior de las patillas queda lisa.',
                          'USB-C de la placa 7 por la cara inferior de la patilla 5.',
                          'Cable plano por el canal de la ceja (pieza 2) y las bisagras.']):
    text(d, (x0, yy + k * 4.6), line, 2.4, anchor='lm')
cajetin(im, d, 'DESPIECE · VISTA EXPLOSIONADA', '2/2', 'sin escala')
im.save(os.path.join(out, 'plano_2_despiece.png'), dpi=(DPI, DPI))
sheet1.save(os.path.join(out, 'planos_gafas.pdf'), save_all=True, append_images=[im], resolution=DPI)
print('ok', out)
