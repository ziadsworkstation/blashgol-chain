import json, math, sys
CY = 103.0          # centro del arco del frontal (vista en planta); el frontal mira hacia -Y
FR, LENS, REF = '#1b1c1e', '#0d0e10', None
objs = []
def r(v): return round(v, 2)
def arc_band(Ro, Ri, tmax_deg, n=28, t0=None):
    t0 = -tmax_deg if t0 is None else t0
    out, inn = [], []
    for i in range(n + 1):
        t = math.radians(t0 + (tmax_deg - t0) * i / n)
        out.append([r(Ro * math.sin(t)), r(CY - Ro * math.cos(t))])
        inn.append([r(Ri * math.sin(t)), r(CY - Ri * math.cos(t))])
    return out + inn[::-1]
def ext(id, name, loop, pos, rot, d, op='add', color=FR, sym=0, b=0, bs=1, **kw):
    o = {"id": id, "name": name, "type": "extrude", "op": op, "color": color, "hidden": False,
         "p": {"d": d, "b": b, "bs": bs, "t": 0, "open": 0, "sym": sym}, "pos": pos, "rot": rot, "sk": {"loops": [loop]}}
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
TL = math.degrees(math.asin(73 / 110))   # 41.6°: el frontal mide 146 mm de ancho

# 1. Lente de una pieza (2 mm), curvada R110 en planta, recortada con el contorno frontal
ext('lente', 'Visor: lámina reflectante negra 2 mm (opaca, R110 en planta)', arc_band(110, 108, TL, 40), [0, 0, -31], [0, 0, 0], 50, color=LENS, fin='espejo')
outline = [[-73, 18, 7], [73, 18, 7], [73, -12, 10], [64, -27, 10], [40, -30, 14], [21, -26, 6], [11, -13, 5], [0, -9, 4],
           [-11, -13, 5], [-21, -26, 6], [-40, -30, 14], [-64, -27, 10], [-73, -12, 10]]
ext('contorno', 'Contorno frontal 146 × 46 (intersección)', outline, [0, 0, 0], [90, 0, 0], 70, op='int', color=LENS, sym=1)

# 2. Montura superior (ceja) con canal para el cable plano
TB = 38
ext('ceja', 'Montura superior (ceja) 8,5 × 11,5 mm, oculta tras el visor', arc_band(107.9, 99.4, TB, 36), [0, 0, 6], [0, 0, 0], 11.5)
# 3. Puente central: cámara, sensor de distancia y LED
TP = math.degrees(math.asin(15 / 110))
ext('puente', 'Puente central tras el visor (cámara, sensor, LED)', arc_band(107.9, 99, TP, 8), [0, 0, -9], [0, 0, 0], 26.5, b=1.2, bs=3)
box('hueco_cam', 'Alojamiento cámara 8,5 × 8,5 × 5', [9, 5.4, 9], [0, -0.9, 4.3], op='sub')
cyl('ventana_cam', 'Ventana de la cámara Ø6,4 (atraviesa el visor)', 3.2, 6, [0, -5.5, 4.3], rot=(90, 0, 0), op='sub')
box('hueco_sensor', 'Alojamiento sensor de distancia 10 × 7 × 2', [10.4, 2.4, 7.4], [0, -2.6, -4.6], op='sub')
cyl('ventana_sensor', 'Ventanas del sensor (emisor/receptor) Ø2,4', 1.2, 6, [2.5, -5.5, -4.6], rot=(90, 0, 0), op='sub', mir=MX)
cyl('ventana_led', 'Ventana del LED Ø2', 1.0, 6, [9.5, -5.5, 10], rot=(90, 0, 0), op='sub')
ext('canal', 'Canal del cable plano 1,2 × 4,5 por dentro de la ceja', arc_band(104.4, 103.2, TB, 36), [0, 0, 11], [0, 0, 0], 4.5, op='sub')
# 4. Plaquetas nasales
box('plaqueta', 'Plaqueta nasal integrada', [3, 7, 16], [9.5, -1, -16], f=1.2, rot=(0, 18, 0), mir=MX)
# 5. Bisagras: terminal del frontal con dos nudillos
box('terminal', 'Terminal del frontal (hacia la bisagra)', [8, 8, 14], [70.3, 17, 10], f=1, mir=MX)
cyl('nudillo_f', 'Nudillos de la bisagra (frontal)', 2.6, 14, [72, 21, 10], mir=MX)
box('ranura_bis', 'Hueco del nudillo de la patilla (holgura 0,3)', [6.5, 6.5, 6.2], [72, 22, 10], op='sub', mir=MX)
# 6. Patillas de 145 mm con gancho para la oreja (perfil en el plano YZ, 4,5 mm de grueso)
temple = [[24, 15, 1], [60, 15], [110, 13], [128, 10, 14], [150, -8, 18], [158, -28, 5], [153, -30, 4], [146, -10, 12],
          [126, 4, 12], [110, 6], [60, 5], [24, 5, 1]]
ext('patilla', 'Patilla 145 mm con gancho de oreja', temple, [72, 0, 0], [90, 90, 0], 4.5, sym=1, b=1, bs=3, mir=MX)
cyl('nudillo_p', 'Nudillo de la patilla', 2.6, 5.6, [72, 21, 10], mir=MX)
box('cuello', 'Cuello patilla–nudillo', [4.5, 3.5, 5.6], [72, 23, 10], mir=MX)
# 7. Módulo derecho (lado −X: derecha de quien las lleva) para la XIAO ESP32-S3
box('mod_d', 'Módulo derecho 58 × 22 × 12 (XIAO ESP32-S3)', [12, 58, 22], [-72, 55, 10], f=2.5)
box('hueco_d', 'Hueco interior módulo derecho (paredes 1,3)', [11.2, 55.4, 19.4], [-72.9, 55, 10], op='sub')
box('usb', 'Hueco USB-C 9,4 × 3,6 en la pared trasera', [3.6, 4, 9.4], [-70.1, 84, 10], op='sub')
cyl('boss_d', 'Torretas para tornillos M2 de la tapa', 2.2, 9.4, [-71.95, 29.5, 10], rot=(0, 90, 0), pat={"t": "lin", "n": 2, "d": [0, 51, 0]})
cyl('agujero_d', 'Agujero M2 (rosca en plástico Ø1,6)', 0.8, 9, [-72.5, 29.5, 10], rot=(0, 90, 0), op='sub', pat={"t": "lin", "n": 2, "d": [0, 51, 0]})
box('tapa_d', 'Tapa exterior atornillada (derecha)', [1.4, 55, 19], [-77.35, 55, 10], f=0.5, color='#232427')
cyl('tornillo_d', 'Tornillos M2 de la tapa', 1.9, 0.8, [-78.4, 29.5, 10], rot=(0, 90, 0), color='#55585d', pat={"t": "lin", "n": 2, "d": [0, 51, 0]})
cyl('boton', 'Botón en relieve (tapa derecha)', 3.5, 1.4, [-78.7, 46, 10], rot=(0, 90, 0), color='#2a2b2e')
cyl('motor_pad_d', 'Apoyo del motor de vibración contra la sien (derecha)', 5, 1.2, [-65.4, 42, 10], rot=(0, 90, 0))
# 8. Módulo izquierdo para la batería (23 mm de alto para que quepa la batería de 20 mm con paredes de 1,3)
box('mod_i', 'Módulo izquierdo 50 × 23 × 9,5 (batería)', [9.5, 50, 23], [72, 51, 10], f=2.5)
box('hueco_i', 'Hueco interior módulo izquierdo (paredes 1,3)', [8.45, 47.4, 20.4], [72.775, 51, 10], op='sub')
cyl('boss_i', 'Torretas para tornillos M2 de la tapa', 2.2, 6.75, [71.9, 29, 10], rot=(0, 90, 0), pat={"t": "lin", "n": 2, "d": [0, 44, 0]})
cyl('agujero_i', 'Agujero M2 (rosca en plástico Ø1,6)', 0.8, 7, [72.5, 29, 10], rot=(0, 90, 0), op='sub', pat={"t": "lin", "n": 2, "d": [0, 44, 0]})
box('tapa_i', 'Tapa exterior atornillada (izquierda)', [1.4, 47, 20], [76.0, 51, 10], f=0.5, color='#232427')
cyl('tornillo_i', 'Tornillos M2 de la tapa', 1.9, 0.8, [77.05, 29, 10], rot=(0, 90, 0), color='#55585d', pat={"t": "lin", "n": 2, "d": [0, 44, 0]})
cyl('motor_pad_i', 'Apoyo del motor de vibración contra la sien (izquierda)', 5, 1.2, [66.65, 34, 10], rot=(0, 90, 0))
# 9. Altavoz en la curva de la oreja derecha (sin tapar el oído, rejilla hacia la cabeza)
box('pod_alt', 'Alojamiento del altavoz 15 × 11 × 3,5', [6, 18, 14], [-70.5, 131, 4], f=2, rot=(-28, 0, 0))
box('hueco_alt', 'Hueco del altavoz', [4, 15.4, 11.4], [-70.9, 131, 4], op='sub', rot=(-28, 0, 0))
cyl('rejilla', 'Rejilla del altavoz', 0.7, 2.4, [-67.9, 127, 6.2], rot=(0, 90, 0), op='sub', n=12,
    pat={"t": "lin", "n": 4, "d": [0, 2.6, -1.4]})
# 10. Pasador de la bisagra (M1,4)
cyl('pasador', 'Agujero del pasador de bisagra Ø1,4', 0.75, 15, [72, 21, 10], op='sub', mir=MX, n=16)
# 11. Componentes (referencia, ocultar antes de exportar el STL)
G, K = '#2e7d4f', '#111111'
box('ref_camara', 'Cámara 8,5 × 8,5 × 5 (referencia)', [8.5, 5, 8.5], [0, -0.9, 4.3], color=K)
cyl('ref_objetivo', 'Objetivo de la cámara (referencia, visible a través del visor)', 2.4, 1.6, [0, -4.0, 4.3], rot=(90, 0, 0), color='#2c3f63', fin='brillo')
box('ref_sensor', 'Sensor de distancia 10 × 7 × 2 (referencia)', [10, 2, 7], [0, -2.6, -4.6], color='#6b2a6b')
box('ref_xiao', 'XIAO ESP32-S3 21 × 17,8 × 9 (referencia)', [9, 21, 17.8], [-72, 71.5, 10], color=G)
box('ref_bateria', 'Batería 30 × 20 × 6 (referencia)', [6, 30, 20], [72, 57, 10], color='#c9b037')
cyl('ref_motor', 'Motor de vibración Ø8 × 3,2 (referencia)', 4, 3.2, [-68.9, 42, 10], rot=(0, 90, 0), color='#8a8f96', mir=MX)
box('ref_altavoz', 'Altavoz 15 × 11 × 3,5 (referencia)', [3.5, 15, 11], [-71, 131, 4], rot=(-28, 0, 0), color='#8a8f96')
for o in objs:
    if o['id'] == 'ref_motor': o['pos'] = [-68.9, 42, 10]
# motor izquierdo en otra posición (el espejo no sirve)
objs[-2].pop('mir')
cyl('ref_motor_i', 'Motor de vibración Ø8 × 3,2 (referencia)', 4, 3.2, [70.2, 34, 10], rot=(0, 90, 0), color='#8a8f96')
Z0 = 31   # apoya el visor en el plano z = 0
for o in objs: o["pos"][2] = round(o["pos"][2] + Z0, 2)
model = {"name": "gafas de asistencia para ciegos", "units": "mm", "objects": objs, "refs": []}
json.dump(model, open(sys.argv[1], 'w'), ensure_ascii=False)
print(len(objs))
