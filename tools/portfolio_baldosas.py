# baldosas 1000 px a escala real por producto, con la sombra de contacto (dosificada) sobre blanco
import json, sys, numpy as np
from PIL import Image
SP = '/tmp/claude-0/-home-user-blashgol-chain/fbd03094-b821-5971-9dc6-8cadd289bd84/scratchpad/'
O, IN = SP + 'pf/sq/', SP + 'fo/out/'
K_SOMBRA = .45
fit = lambda w, h: max(w, h * 4 / 3) * 1.3
def dims(P): P = np.array(P).reshape(-1, 3); return P.max(0) - P.min(0)
def comp(png):
    a = np.asarray(Image.open(png).convert('RGBA')).astype(np.float32) / 255
    m = np.asarray(Image.open(png[:-4] + '_mascara.png').convert('RGBA')).astype(np.float32)[..., 3:] / 255
    rgb, al = a[..., :3], a[..., 3:]
    over = rgb * al + (1 - al)
    H, W = al.shape[:2]; e = .16                       # la sombra se desvanece hacia los bordes del render
    wx = np.clip(np.minimum(np.arange(W), W - 1 - np.arange(W)) / (e * W), 0, 1); wy = np.clip(np.minimum(np.arange(H), H - 1 - np.arange(H)) / (e * H), 0, 1)
    win = (np.outer(wy, wx) ** 1.5)[..., None]
    d = np.clip((1 - over) - .05, 0, None) / .95                  # quita el velo uniforme del fondo
    sh = 1 - d * K_SOMBRA * win
    return over * m + sh * (1 - m)
def tile(png, span, k, name):
    img = comp(png); H, W = img.shape[:2]; s = k * span / W            # px de baldosa por px de render
    im = Image.fromarray((np.clip(img, 0, 1) * 255 + .5).astype(np.uint8)).resize((round(W * s), round(H * s)), Image.LANCZOS)
    bg = Image.new('RGB', (1000, 1000), 'white'); bg.paste(im, ((1000 - im.width) // 2, (1000 - im.height) // 2)); bg.save(O + name + '.webp', quality=86)
V = ['alzado', 'perfil', 'planta', 'posterior']
def spans(d):
    dx, dy, dz = d; return {'alzado': fit(dx, dz), 'perfil': fit(dy, dz), 'planta': fit(dx, dy), 'posterior': fit(dx, dz)}
def product(files, d, pre, fill=.74, extra=()):
    k = fill * 1000 / max(d)                                           # px por mm, igual en todas las vistas del producto
    for v in V: tile(files[v], spans(d)[v], k, f'{pre}-{v}')
    for png, span, name in extra: tile(png, span, k, name)
g = json.load(open(SP + 'g3/geo.json')); DG = dims(g['pos'])
inc = json.load(open(SP + 'inc_geo.json'))
def sub(keep): return dims(sum([inc['pos'][3 * s:3 * (s + c)] for k, (s, c, m) in enumerate(inc['groups']) if k in keep], []))
DS, DB = sub(range(5, 17)), sub(range(0, 5))
which = sys.argv[1:]
for var, pre, f in (('negro', 'gn', 'gafas_orto_'), ('blanco', 'gb', 'gafas_blanco_orto_'), ('cromo', 'gc', 'gafas_cromo_orto_')):
    if var in which: product({v: IN + f'{var}/{f}{v}.png' for v in V}, DG, pre)
if 'soporte' in which: product({v: IN + f'soporte/soporte_orto_{v}.png' for v in V}, DS, 'so')
if 'bandeja' in which:
    import re
    sv = float(re.search(r'ok alzado ancho_mm ([\d.]+)', open(SP + 'fo/varilla.log').read()).group(1))
    product({v: IN + f'bandeja/bandeja_orto_{v}.png' for v in V}, DB, 'pi', extra=[(IN + 'varilla/bandeja_orto_alzado.png', sv, 'pi-varilla')])
print('ok', which)
