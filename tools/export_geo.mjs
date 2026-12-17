// Exporta la malla evaluada del modelo (posiciones, normales y grupos de material con su color) a JSON,
// para renderizarla fuera (tools/render_cycles.py, Blender/Cycles).
// Uso: NODE_PATH=$(npm root -g) node tools/export_geo.mjs modelo.json salida.json
import {createRequire} from 'node:module';
import {readFileSync, writeFileSync} from 'node:fs';
import {resolve, dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
const {chromium} = createRequire(import.meta.url)('playwright');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const [modelPath, out = 'geo.json'] = process.argv.slice(2);
const model = JSON.parse(readFileSync(modelPath, 'utf8'));
const stick = model.objects.find(o => /^(ref_)?varilla$/i.test(o.id));
const ojo = model.objects.find(o => o.id === 'ojo');
model.objects = model.objects.filter(o => o !== stick);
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
await page.waitForTimeout(400);
const geo = await page.evaluate(() => {
  const {result} = cadAPI.three();
  const mesh = result.children[0]; mesh.updateMatrixWorld(true);
  const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
  g.applyMatrix4(mesh.matrixWorld);
  const mats = [].concat(mesh.material).map(m => [...m.color.toArray(), m.roughness, m.metalness]);  // color lineal + acabado
  const groups = g.groups.length ? g.groups.map(x => [x.start, x.count, x.materialIndex]) : [[0, g.attributes.position.count, 0]];
  const r = a => Array.from(a, v => Math.round(v * 1000) / 1000);
  return {pos: r(g.attributes.position.array), groups, mats};
});
geo.stick = stick ? {pos: stick.pos, rot: stick.rot, h: stick.p?.h || 220} : null;
geo.screws = ojo ? [[ojo.pos[0], ojo.pos[2] + 8], ...(ojo.mir?.x ? [[-ojo.pos[0], ojo.pos[2] + 8]] : [])] : [];
writeFileSync(out, JSON.stringify(geo));
console.log('ok', geo.pos.length / 9, 'triángulos,', geo.mats.length, 'materiales');
await browser.close();
