// Exporta cada pieza del modelo ya colocada (con simetrías y patrones) y su operación, en orden,
// para hacer el CSG fuera con un motor robusto (tools/csg_manifold.py) y obtener STL cerrados para imprimir.
// Uso: NODE_PATH=$(npm root -g) node tools/export_prims.mjs modelo.json prims.json
import {createRequire} from 'node:module';
import {readFileSync, writeFileSync} from 'node:fs';
import {resolve, dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
const {chromium} = createRequire(import.meta.url)('playwright');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const [modelPath, out = 'prims.json'] = process.argv.slice(2);
const model = JSON.parse(readFileSync(modelPath, 'utf8'));
model.objects = model.objects.map(o => ({...o, op: 'add'}));   // sin CSG en la página: solo queremos las piezas sueltas
const ops = JSON.parse(readFileSync(modelPath, 'utf8')).objects.map(o => o.op);   // por posición (el id puede cambiar al limpiarlo)
const browser = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
const page = await browser.newPage();
page.on('pageerror', e => console.error('page error:', e.message));
await page.route('https://cdn.jsdelivr.net/npm/**', r => {
  const m = new URL(r.request().url()).pathname.match(/^\/npm\/((?:@[^/]+\/)?[^@/]+)@[^/]+\/(.*)$/);
  r.fulfill({path: join(root, 'node_modules', m[1], m[2]), contentType: 'text/javascript'});
});
await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({body: '', contentType: 'text/css'}));
await page.route('http://cad.local/', r => r.fulfill({path: join(root, 'index.html'), contentType: 'text/html'}));
await page.goto('http://cad.local/');
await page.waitForFunction(() => window.cadAPI);
await page.evaluate(m => cadAPI.load(m), model);
await page.waitForTimeout(300);
const prims = await page.evaluate(() => {
  const {THREE, parts, copies} = cadAPI.three(), out = [];
  const r = a => Array.from(a, v => Math.round(v * 10000) / 10000);
  const flat = m => { m.updateMatrixWorld(true); let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); g.applyMatrix4(m.matrixWorld); return r(g.attributes.position.array); };
  for (const [i, o] of cadAPI.model().objects.entries()) {
    if (o.hidden) continue;
    const m = parts.children.find(c => c.userData.id === o.id); if (!m) continue;
    const inst = [flat(m)];
    for (const c of copies.children) if (c.userData.id === o.id) {
      const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()); g.applyMatrix4(c.matrix);
      inst.push(r(g.attributes.position.array));
    }
    out.push({i, id: o.id, name: o.name, inst});
  }
  return out;
});
for (const p of prims) p.op = ops[p.i] || 'add';
writeFileSync(out, JSON.stringify(prims));
console.log('ok', prims.length, 'piezas');
await browser.close();
