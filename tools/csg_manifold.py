"""CSG robusto con manifold3d sobre las piezas exportadas por tools/export_prims.mjs → STL cerrado (estanco).
Uso: python tools/csg_manifold.py prims.json salida.stl [modelo.json]
Si la malla de una extrusión llega abierta, se reconstruye desde su croquis (con el redondeo b como suma de Minkowski con una esfera)."""
import json, sys
import numpy as np, trimesh, manifold3d as mf

def to_manifold(tri):
    v = np.asarray(tri, dtype=np.float64).reshape(-1, 3)
    m = trimesh.Trimesh(vertices=v, faces=np.arange(len(v)).reshape(-1, 3), process=False)
    m.merge_vertices(digits_vertex=4); m.update_faces(m.nondegenerate_faces()); m.remove_unreferenced_vertices()
    if not m.is_watertight: trimesh.repair.fill_holes(m)
    if m.volume < 0: m.invert()
    M = mf.Manifold(mf.Mesh(vert_properties=np.asarray(m.vertices, np.float32), tri_verts=np.asarray(m.faces, np.uint32)))
    if M.status() != mf.Error.NoError or M.is_empty(): raise ValueError(str(M.status()))
    return M

def euler_xyz(rx, ry, rz):
    a, b, c = np.radians([rx, ry, rz])
    X = np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]])
    Y = np.array([[np.cos(b), 0, np.sin(b)], [0, 1, 0], [-np.sin(b), 0, np.cos(b)]])
    Z = np.array([[np.cos(c), -np.sin(c), 0], [np.sin(c), np.cos(c), 0], [0, 0, 1]])
    return X @ Y @ Z                                  # orden XYZ de three.js

def extrude_from_sketch(o):
    p = o['p']; d = max(p['d'], .01); b = max(0, min(p.get('b', 0), d / 2 - .01))
    def poly(l):
        a = np.array(l, float)[:, :2]
        return a[::-1] if np.sum(a[:, 0] * np.roll(a[:, 1], -1) - np.roll(a[:, 0], -1) * a[:, 1]) < 0 else a
    L = o['sk']['loops']; cs = mf.CrossSection([poly(L[0])])
    for h in L[1:]: cs = cs - mf.CrossSection([poly(h)])
    if b > 0:
        core = cs.offset(-b, mf.JoinType.Round, 2.0, 24).extrude(d - 2 * b).translate((0, 0, b))
        M = core.minkowski_sum(mf.Manifold.sphere(b, 12))
    else:
        M = cs.extrude(d)
    if p.get('sym'): M = M.translate((0, 0, -d / 2))
    R = euler_xyz(*o['rot']); T = np.hstack([R, np.array(o['pos'], float)[:, None]])
    out = [M.transform(T)]
    if o.get('mir', {}).get('x'): out.append(out[0].mirror((1, 0, 0)))
    return out

def build(prims, model=None):
    acc = None; bad = []
    objs = {o['id']: o for o in (model or {}).get('objects', [])}
    for p in prims:
        rebuilt = None
        for k, tri in enumerate(p['inst']):
            try: M = to_manifold(tri)
            except Exception as e:
                o = objs.get(p['id'])
                if o and o['type'] == 'extrude':
                    rebuilt = rebuilt or extrude_from_sketch(o); M = rebuilt[min(k, len(rebuilt) - 1)]; bad.append((p['id'], 'reconstruida desde el croquis'))
                else: bad.append((p['id'], str(e))); continue
            if acc is None:
                if p['op'] == 'add': acc = M
                continue
            acc = acc + M if p['op'] == 'add' else acc - M if p['op'] == 'sub' else acc ^ M
    return acc, bad

if __name__ == '__main__':
    prims = json.load(open(sys.argv[1]))
    acc, bad = build(prims, json.load(open(sys.argv[3])) if len(sys.argv) > 3 else None)
    o = acc.to_mesh(); t = trimesh.Trimesh(o.vert_properties[:, :3], o.tri_verts)
    t.export(sys.argv[2])
    print('ok', sys.argv[2], 'triángulos', len(t.faces), 'estanco', t.is_watertight, 'volumen %.2f cm3' % (t.volume / 1000), 'cuerpos', len(t.split(only_watertight=False)), 'fallos', bad)
