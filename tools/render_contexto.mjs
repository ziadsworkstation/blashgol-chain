// Render con contexto: el soporte colgado en una pared, con la bandeja, la varilla encendida y humo.
// Uso: NODE_PATH=$(npm root -g) node tools/render_contexto.mjs modelo.json salida_base [ancho alto]
// Cámaras opcionales: CAMS='[[[x,y,z],[tx,ty,tz],fov], ...]'
import {createRequire} from 'node:module';
import {readFileSync, writeFileSync} from 'node:fs';
import {resolve, dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
const {chromium} = createRequire(import.meta.url)('playwright');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const [modelPath, outBase = 'contexto', W = '1800', H = '1150'] = process.argv.slice(2);
const model = JSON.parse(readFileSync(modelPath, 'utf8'));
const ojo = model.objects.find(o => o.id === 'ojo');
const screws = ojo ? [[ojo.pos[0], ojo.pos[2] + 8], ...(ojo.mir?.x ? [[-ojo.pos[0], ojo.pos[2] + 8]] : []),
  ...(ojo.pat?.t === 'lin' ? Array.from({length: ojo.pat.n - 1}, (_, k) => [ojo.pos[0] + ojo.pat.d[0] * (k + 1), ojo.pos[2] + 8 + ojo.pat.d[2] * (k + 1)]) : [])] : [[-70, 48], [70, 48]];
const placa = model.objects.find(o => o.id === 'placa');
const wallY = placa ? placa.pos[1] : -19.75, fs = wallY < 0 ? 1 : -1; // fs: sentido hacia el frente
const stick = model.objects.find(o => /^(ref_)?varilla$/i.test(o.id)) || {pos: [-11.4, 0, 81.7], rot: [0, 42, 0], p: {h: 220}};
model.objects = model.objects.filter(o => o !== stick); // la varilla encendida se dibuja aparte, con brasa y humo
const browser = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
const page = await browser.newPage({viewport: {width: 1280, height: 820}});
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
await page.waitForTimeout(500);
const shots = await page.evaluate(async ({W, H, CAMS, STICK, SCREWS, WALLY, FS}) => {
  const {THREE, scene, cam, renderer, result, parts, copies, grid, tc} = cadAPI.three();
  W = +W; H = +H;
  // limpiar la escena de CAD
  grid.visible = false; parts.visible = false; copies.visible = false; tc.getHelper().visible = false;
  scene.traverse(o => { if (o.isLight) o.visible = false; });
  for (const c of result.children[0]?.children || []) c.visible = false; // aristas
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .95;
  const ctx = new THREE.Group(); scene.add(ctx);
  // materiales de la pieza: chapa negra en polvo (soporte) y acero satinado (bandeja)
  const res = result.children[0];
  res.castShadow = res.receiveShadow = true;
  const mats = Array.isArray(res.material) ? res.material : [res.material];
  res.material = mats.map(m => {
    const c = m.color; const steel = c.r > 0.2 && c.g > 0.2 && c.b > 0.2; // gris claro = acero de la bandeja
    if (!steel && c.r > c.b * 1.5) return new THREE.MeshStandardMaterial({color: m.color, roughness: .8}); // madera / papel
    return new THREE.MeshStandardMaterial({color: steel ? 0xc4cad0 : 0x2a2e33, metalness: steel ? 0.8 : 0.25,
      roughness: steel ? 0.3 : 0.55, side: THREE.DoubleSide});
  });
  // pared de yeso (textura procedural)
  const tc2 = document.createElement('canvas'); tc2.width = tc2.height = 512; const g = tc2.getContext('2d');
  g.fillStyle = '#e9e2d6'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 26000; i++) { const v = 200 + Math.random() * 40 | 0; g.fillStyle = `rgba(${v},${v - 6},${v - 16},${Math.random() * .25})`;
    g.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 2, 1 + Math.random() * 2); }
  const tex = new THREE.CanvasTexture(tc2); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(6, 4); tex.colorSpace = THREE.SRGBColorSpace;
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1000), new THREE.MeshStandardMaterial({map: tex, roughness: .95, side: THREE.DoubleSide, envMapIntensity: .12}));
  wall.rotation.x = -Math.PI / 2; wall.position.set(0, WALLY - FS * 0.8, 150); wall.receiveShadow = true; ctx.add(wall);
  // tornillos en los ojales (cabeza Ø7 apoyada arriba de la ranura)
  const zinc = new THREE.MeshStandardMaterial({color: 0xb7bcc2, metalness: .9, roughness: .3});
  for (const [x, z] of SCREWS) { const h = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 1.6, 32), zinc);
    h.position.set(x, WALLY + FS * 1.55, z); h.castShadow = true; ctx.add(h);
    const sl = new THREE.Mesh(new THREE.BoxGeometry(4.5, .5, .7), new THREE.MeshStandardMaterial({color: 0x555a60}));
    sl.position.set(x, WALLY + FS * 2.4, z); sl.rotation.y = .6; ctx.add(sl); }
  // varilla: palo de bambú + recubrimiento de incienso + brasa
  const dir = new THREE.Vector3(0, 0, 1).applyEuler(new THREE.Euler(...STICK.rot.map(THREE.MathUtils.degToRad)));
  const tip0 = new THREE.Vector3(...STICK.pos).addScaledVector(dir, -STICK.p.h / 2 + 0.2);
  const seg = (a, b, r, mat) => { const len = b - a, m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 20), mat);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); m.position.copy(tip0).addScaledVector(dir, a + len / 2); m.castShadow = true; ctx.add(m); return m; };
  seg(0, 70, .75, new THREE.MeshStandardMaterial({color: 0xb08a55, roughness: .8}));
  seg(70, 196, 1.15, new THREE.MeshStandardMaterial({color: 0x4a3226, roughness: .95}));
  seg(196, 199, 1.2, new THREE.MeshStandardMaterial({color: 0x8d8a85, roughness: 1})); // ceniza
  const ember = seg(199, 201, 1.15, new THREE.MeshStandardMaterial({color: 0xff6a2a, emissive: 0xff4a10, emissiveIntensity: 2.2}));
  const tip = tip0.clone().addScaledVector(dir, 201);
  const glow = new THREE.PointLight(0xff7a30, 900, 90, 2); glow.position.copy(tip); ctx.add(glow);
  // humo: sprites suaves a lo largo de curvas que suben y se abren
  const sc = document.createElement('canvas'); sc.width = sc.height = 128; const sg = sc.getContext('2d');
  const grd = sg.createRadialGradient(64, 64, 0, 64, 64, 64); grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(.4, 'rgba(255,255,255,.35)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  sg.fillStyle = grd; sg.fillRect(0, 0, 128, 128); const stex = new THREE.CanvasTexture(sc);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let s = 0; s < 3; s++) {
    const pts = [tip.clone()]; let p = tip.clone();
    for (let k = 1; k <= 10; k++) { p = p.clone().add(new THREE.Vector3(Math.sin(k * .9 + s * 2) * (3 + k * 1.6), Math.cos(k * .7 + s) * k * .8, 16 + k * 2)); pts.push(p); }
    const curve = new THREE.CatmullRomCurve3(pts);
    for (let i = 0; i < 90; i++) { const t = i / 90, q = curve.getPoint(t);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({map: stex, color: 0x8e8c8a, transparent: true, depthWrite: false,
        opacity: (s === 0 ? .5 : .3) * (1 - t * .8) ** 1.3}));
      const size = 3 + t * 30 + rnd() * 4; sp.scale.set(size, size, 1); sp.position.copy(q).add(new THREE.Vector3((rnd() - .5) * t * 6, (rnd() - .5) * t * 6, 0)); ctx.add(sp); } }
  // luces: ventana cálida arriba a la izquierda + relleno + rebote
  const key = new THREE.DirectionalLight(0xfff1dd, 3.2); key.position.set(-260 * FS, 420 * FS, 520); key.target.position.set(0, WALLY, 30);
  key.castShadow = true; key.shadow.mapSize.set(4096, 4096); key.shadow.bias = -.0004; key.shadow.normalBias = .4;
  Object.assign(key.shadow.camera, {left: -260, right: 260, top: 260, bottom: -260, near: 50, far: 1400}); key.shadow.radius = 6;
  ctx.add(key, key.target);
  ctx.add(new THREE.HemisphereLight(0xf3ede4, 0x5a5048, .9));
  const fill = new THREE.DirectionalLight(0xcfe0ff, .55); fill.position.set(400 * FS, 300 * FS, 80); ctx.add(fill);
  scene.background = new THREE.Color(0xe6dfd3);
  try { const {RoomEnvironment} = await import('three/addons/environments/RoomEnvironment.js');
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = .6; } catch (e) { console.warn('sin entorno', e); }
  scene.traverse(o => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; });
  // tomas
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  const shot = (pos, target, fov) => { cam.fov = fov; cam.aspect = W / H; cam.near = 5; cam.far = 5000; cam.updateProjectionMatrix();
    cam.position.set(...pos); cam.up.set(0, 0, 1); cam.lookAt(new THREE.Vector3(...target)); renderer.render(scene, cam);
    return renderer.domElement.toDataURL('image/png'); };
  const C = CAMS || [[[200, 380 * FS, 150], [4, 0, 74], 34], [[-190, 140 * FS, 80], [-80, 0, 14], 28]];
  return C.map(c => shot(...c));
}, {W, H, STICK: stick, SCREWS: screws, WALLY: wallY, FS: fs, CAMS: process.env.CAMS ? JSON.parse(process.env.CAMS) : null});
const names = ['', '_detalle', '_3', '_4'];
shots.forEach((d, i) => writeFileSync(`${outBase}${names[i]}.png`, Buffer.from(d.split(',')[1], 'base64')));
console.log('ok', shots.length);
await browser.close();
