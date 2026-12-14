// Render de ambiente: el soporte de pared en un salón (microcemento, luz de ventana, mueble suspendido),
// con dos paquetes de incienso en el compartimento, varilla encendida y humo.
// Uso: NODE_PATH=$(npm root -g) node tools/render_salon.mjs modelo.json carpeta_salida [ancho alto]
// Cámaras opcionales: CAMS='[["nombre",[x,y,z],[tx,ty,tz],fov], ...]'
import {createRequire} from 'node:module';
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {resolve, dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
const {chromium} = createRequire(import.meta.url)('playwright');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const [modelPath, outDir = 'renders', W = '1800', H = '1200'] = process.argv.slice(2);
mkdirSync(outDir, {recursive: true});
const model = JSON.parse(readFileSync(modelPath, 'utf8'));
const stick = model.objects.find(o => /^(ref_)?varilla$/i.test(o.id)) || {pos: [-29.4, 0, 156.7], rot: [0, 42, 0], p: {h: 220}};
const ojo = model.objects.find(o => o.id === 'ojo');
const screws = ojo ? [[ojo.pos[0], ojo.pos[2] + 8], ...(ojo.mir?.x ? [[-ojo.pos[0], ojo.pos[2] + 8]] : [])] : [];
model.objects = model.objects.filter(o => o !== stick);
const CAMS = process.env.CAMS ? JSON.parse(process.env.CAMS) : [
  ['salon_contexto', [520, 2150, 100], [0, 0, -130], 36],
  ['salon_medio', [240, 720, 130], [0, 0, 70], 34],
  ['detalle_paquetes', [150, 290, 160], [0, 0, 45], 32],
  ['detalle_varilla', [-170, 330, 280], [10, 0, 190], 30],
];
const browser = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
const page = await browser.newPage({viewport: {width: 1280, height: 820}});
page.on('pageerror', e => console.error('page error:', e.message));
page.on('console', m => { if (m.type() === 'warning' || m.type() === 'error') { const t = m.text(); if (!/GL Driver|GPU stall/.test(t)) console.error('console:', t.slice(0, 200)); } });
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
const shots = await page.evaluate(async ({W, H, CAMS, STICK, SCREWS}) => {
  const {THREE, scene, cam, renderer, result, parts, copies, grid, tc} = cadAPI.three();
  W = +W; H = +H;
  const D = THREE.MathUtils.degToRad;
  grid.visible = false; parts.visible = false; copies.visible = false; tc.getHelper().visible = false;
  scene.traverse(o => { if (o.isLight) o.visible = false; });
  for (const c of result.children[0]?.children || []) c.visible = false;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 0.95;
  const ctx = new THREE.Group(); scene.add(ctx);
  const tex = (cv, rep = [1, 1]) => { const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // --- pieza: chapa negra en polvo y bandeja de acero satinado
  const res = result.children[0]; res.castShadow = res.receiveShadow = true;
  res.material = [].concat(res.material).map(m => {
    const c = m.color, steel = c.r > 0.2 && c.g > 0.2 && c.b > 0.2;
    return new THREE.MeshPhysicalMaterial(steel ? {color: 0xc9cdd1, metalness: .85, roughness: .32}
      : {color: 0x26292d, metalness: .3, roughness: .62, clearcoat: .15, clearcoatRoughness: .6});
  });

  // --- pared de microcemento (manchas grandes + grano fino) con relieve
  const [wc, wg] = canvas(2048, 2048);
  wg.scale(2, 2); wg.fillStyle = '#d9cbb6'; wg.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 260; i++) { const x = rnd() * 1024, y = rnd() * 1024, r = 40 + rnd() * 220, l = rnd() < .5;
    const gr = wg.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, l ? 'rgba(236,226,210,.22)' : 'rgba(176,160,138,.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    wg.fillStyle = gr; wg.fillRect(x - r, y - r, 2 * r, 2 * r); }
  for (let i = 0; i < 120000; i++) { const v = 165 + rnd() * 45 | 0; wg.fillStyle = `rgba(${v},${v - 8},${v - 22},${rnd() * .09})`; wg.fillRect(rnd() * 1024, rnd() * 1024, .8, .8); }
  for (let i = 0; i < 160; i++) { wg.strokeStyle = `rgba(150,135,115,${.05 + rnd() * .06})`; wg.lineWidth = 1 + rnd() * 3; wg.beginPath(); const x = rnd() * 1024, y = rnd() * 1024; wg.moveTo(x, y); wg.quadraticCurveTo(x + rnd() * 160 - 80, y + rnd() * 60 - 30, x + rnd() * 260 - 130, y + rnd() * 80 - 40); wg.stroke(); }
  const wallTex = tex(wc, [1, 1]);
  const wallMat = new THREE.MeshStandardMaterial({map: wallTex, bumpMap: wallTex, bumpScale: 1.6, roughness: .93, envMapIntensity: .25});
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(4800, 2800, 1, 1), wallMat);
  wall.rotation.x = Math.PI / 2; wall.position.set(0, -20.6, 400); wall.receiveShadow = true; ctx.add(wall);
  wall.material.side = THREE.DoubleSide;

  // --- suelo de baldosa arena (300 mm) con variación y junta
  const [fc, fg] = canvas(1024, 1024); const T = 256;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const h = 30 + rnd() * 6, s = 36 + rnd() * 10, l = 72 + rnd() * 5; fg.fillStyle = `hsl(${h},${s}%,${l}%)`; fg.fillRect(i * T, j * T, T, T);
    for (let k = 0; k < 900; k++) { fg.fillStyle = `rgba(120,95,60,${rnd() * .07})`; fg.fillRect(i * T + rnd() * T, j * T + rnd() * T, 2, 2); }
    const gr = fg.createLinearGradient(i * T, j * T, i * T + T, j * T + T); gr.addColorStop(0, 'rgba(255,255,255,.06)'); gr.addColorStop(1, 'rgba(0,0,0,.05)'); fg.fillStyle = gr; fg.fillRect(i * T, j * T, T, T);
  }
  fg.strokeStyle = '#cdbb9b'; fg.lineWidth = 5; for (let i = 0; i <= 4; i++) { fg.beginPath(); fg.moveTo(i * T, 0); fg.lineTo(i * T, 1024); fg.stroke(); fg.beginPath(); fg.moveTo(0, i * T); fg.lineTo(1024, i * T); fg.stroke(); }
  const floorTex = tex(fc, [4800 / 1200, 4000 / 1200]);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(4800, 4000), new THREE.MeshStandardMaterial({map: floorTex, roughness: .78, envMapIntensity: .35}));
  floor.position.set(0, 1980, -950); floor.receiveShadow = true; ctx.add(floor);
  // rodapié enrasado (línea sutil)
  // --- mueble suspendido terracota con sobre de piedra blanca
  const terra = new THREE.MeshPhysicalMaterial({color: 0x94503a, roughness: .7, clearcoat: .1});
  const add = (geo, mat, x, y, z, cast = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; ctx.add(m); return m; };
  const cabW = 1400, cabD = 400, cabTop = -340, cabH = 380;
  for (let i = 0; i < 3; i++) { const w = cabW / 3 - 3; add(new THREE.BoxGeometry(w, cabD - 4, cabH), terra, -cabW / 2 + cabW / 6 + i * cabW / 3, -20.5 + cabD / 2 - 2, cabTop - 12 - cabH / 2); }
  add(new THREE.BoxGeometry(cabW, cabD, cabH - 4), new THREE.MeshStandardMaterial({color: 0x6e4030, roughness: .8}), 0, -20.5 + cabD / 2 - 6, cabTop - 12 - cabH / 2);
  const stone = new THREE.MeshPhysicalMaterial({color: 0xf1ede6, roughness: .35, clearcoat: .3, clearcoatRoughness: .4});
  add(new THREE.BoxGeometry(cabW + 10, cabD + 8, 12), stone, 0, -20.5 + (cabD + 8) / 2, cabTop - 6);
  // tiradores (ranura) en las puertas
  for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(120, 3, 4), new THREE.MeshStandardMaterial({color: 0x3a2519}), -cabW / 2 + cabW / 6 + i * cabW / 3, -20.5 + cabD - 3, cabTop - 30, false);
  // --- objetos encima: jarrón verde salvia, libros, portavelas de latón y cuenco
  const lathe = (pts, mat, x, y, z) => { const g = new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), 64); g.rotateX(Math.PI / 2); return add(g, mat, x, y, z); };
  const sage = new THREE.MeshPhysicalMaterial({color: 0x8c9a85, roughness: .82, side: THREE.DoubleSide});
  lathe([[0, 0], [55, 0], [70, 40], [74, 110], [60, 190], [34, 240], [30, 262], [36, 270], [33, 272], [26, 262], [26, 240]], sage, -470, 160, cabTop);
  for (let k = 0; k < 4; k++) { // ramas secas en el jarrón
    const pts = []; let p = new THREE.Vector3(-470, 160, cabTop + 250); for (let s = 0; s < 6; s++) { pts.push(p.clone()); p.add(new THREE.Vector3((rnd() - .5) * 60 + (k - 1.5) * 18, (rnd() - .5) * 30, 70 + rnd() * 40)); }
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 1.8, 6), new THREE.MeshStandardMaterial({color: 0x7a6a52, roughness: .9}), 0, 0, 0);
  }
  const bookMats = [0xe8e1d4, 0x55604f, 0xc9b79a].map(c => new THREE.MeshStandardMaterial({color: c, roughness: .85}));
  [[260, 190, 34], [250, 180, 26], [236, 170, 22]].reduce((z, [w, d, h], i) => { const b = add(new THREE.BoxGeometry(w, d, h), bookMats[i], 430 + i * 6, 170, z + h / 2); b.rotation.z = D(-4 + i * 5); return z + h; }, cabTop);
  const brass = new THREE.MeshPhysicalMaterial({color: 0xc9a46a, metalness: 1, roughness: .32});
  lathe([[0, 0], [45, 0], [45, 6], [12, 10], [10, 70], [22, 74], [22, 80], [18, 80]], brass, 430, 170, cabTop + 82);
  add(new THREE.CylinderGeometry(9, 9, 120, 24).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({color: 0xf4efe6, roughness: .6}), 430, 170, cabTop + 82 + 80 + 60);
  lathe([[0, 0], [40, 0], [70, 18], [82, 40], [78, 42], [66, 22], [0, 6]], new THREE.MeshPhysicalMaterial({color: 0xe9e3d8, roughness: .55, side: THREE.DoubleSide}), 120, 230, cabTop);

  // --- tornillos en los ojales
  const zinc = new THREE.MeshPhysicalMaterial({color: 0xbfc3c8, metalness: .9, roughness: .3});
  for (const [x, z] of SCREWS) { add(new THREE.CylinderGeometry(3.5, 3.5, 1.6, 32), zinc, x, -18.2, z); }

  // --- paquetes de incienso con su caja impresa (a partir de las fotos de referencia)
  function packTex(kind) {
    const [c, g] = canvas(2048, 580); const w = 2048, h = 580;
    if (kind === 'cin') {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#c45a2f'); gr.addColorStop(1, '#a8482a'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.font = 'bold 40px Arial'; g.fillStyle = 'rgba(120,40,20,.35)'; for (let y = 50; y < h; y += 70) for (let x = (y / 70 % 2) * 120; x < w; x += 300) g.fillText('CHAMPA   NAG', x, y);
      g.fillStyle = '#28408c'; g.fillRect(0, 0, 70, h); g.fillRect(w - 70, 0, 70, h); g.fillStyle = '#d8342c'; g.fillRect(0, h * .55, 70, 40); g.fillRect(w - 70, h * .55, 70, 40);
      g.strokeStyle = '#f3e6d6'; g.lineWidth = 10; g.beginPath(); g.arc(280, h / 2, 170, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(280, h / 2, 120, 0, Math.PI * 2); g.stroke();
      g.fillStyle = '#f3e6d6'; g.font = 'bold 44px Arial'; g.textAlign = 'center'; g.fillText('EXPORT', 280, h / 2 - 8); g.fillText('QUALITY', 280, h / 2 + 44);
      g.fillStyle = '#fbf8f2'; g.fillRect(560, 70, 900, h - 140); g.strokeStyle = '#c0392b'; g.lineWidth = 6; g.strokeRect(580, 90, 860, h - 180);
      g.fillStyle = '#b0302a'; g.font = 'bold 54px Arial'; g.fillText('NAG CHAMPA', 1010, 200); g.font = 'bold 120px Arial'; g.fillStyle = '#9c2b1f'; g.fillText('DARK CINNAMON', 1010, 330);
      g.font = 'bold 50px Arial'; g.fillStyle = '#b0302a'; g.fillText('INCENSE', 1010, 400); g.font = '28px Arial'; g.fillStyle = '#7a4a3a'; g.fillText('Hand rolled · 15 g', 1010, 450);
      g.strokeStyle = '#f3e6d6'; g.lineWidth = 8; g.beginPath(); g.arc(1700, h / 2, 140, 0, Math.PI * 2); g.stroke(); g.fillStyle = '#f3e6d6'; g.font = 'bold 50px Arial'; g.fillText('NET WT', 1700, h / 2 - 10); g.font = 'bold 90px Arial'; g.fillText('15 g', 1700, h / 2 + 80);
    } else {
      g.fillStyle = '#2d55a5'; g.fillRect(0, 0, w * .56, h); g.fillStyle = '#1e2024'; g.fillRect(w * .56, 0, w * .44, h);
      g.font = 'bold 40px Arial'; g.fillStyle = 'rgba(255,255,255,.22)'; for (let y = 60; y < h; y += 80) for (let x = (y / 80 % 2) * 140; x < w * .55; x += 330) g.fillText('CHAMPA   AGARBATTI', x, y);
      g.strokeStyle = '#e8ecf4'; g.lineWidth = 8; g.beginPath(); g.arc(230, h / 2, 150, 0, Math.PI * 2); g.stroke(); g.fillStyle = '#e8ecf4'; g.font = 'bold 40px Arial'; g.textAlign = 'center'; g.fillText('NET WT', 230, h / 2 - 6); g.fillText('8 g × 2', 230, h / 2 + 44);
      g.fillStyle = '#fbf8f2'; g.fillRect(480, 90, 640, h - 180); g.strokeStyle = '#c0392b'; g.lineWidth = 5; g.strokeRect(496, 106, 608, h - 212);
      g.fillStyle = '#c0392b'; g.font = 'bold 96px Arial'; g.fillText('NAG CHAMPA', 800, 260);
      g.fillStyle = '#d63a2a'; g.beginPath(); g.moveTo(590, 300); g.lineTo(1010, 300); g.lineTo(990, 340); g.lineTo(1010, 380); g.lineTo(590, 380); g.lineTo(610, 340); g.closePath(); g.fill();
      g.fillStyle = '#ffd34a'; g.font = 'bold 56px Arial'; g.fillText('SUPER HIT', 800, 360); g.fillStyle = '#c0392b'; g.font = 'bold 34px Arial'; g.fillText('AGARBATTI', 800, 440);
      for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) { const x = w * .58 + i * 140, y = 70 + j * 230; g.strokeStyle = '#9aa0a8'; g.lineWidth = 4; g.strokeRect(x, y, 120, 200); g.fillStyle = '#3a3d43'; g.fillRect(x + 6, y + 6, 108, 188);
        g.strokeStyle = '#b8bcc2'; g.lineWidth = 3; g.beginPath(); g.arc(x + 60, y + 100, 36, 0, Math.PI * 2); g.stroke(); }
      g.fillStyle = '#d8342c'; g.fillRect(w - 60, h * .55, 60, 36); g.fillStyle = '#2d55a5'; g.fillRect(w - 60, 0, 60, h * .55);
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.center.set(.5, .5); t.rotation = Math.PI; return t;
  }
  function packet(kind, y, lean = 0, dz = 0) {
    const front = new THREE.MeshPhysicalMaterial({map: packTex(kind), roughness: .5, clearcoat: .35, clearcoatRoughness: .35});
    const side = new THREE.MeshPhysicalMaterial({color: kind === 'cin' ? 0xb04f2c : 0x2d55a5, roughness: .55, clearcoat: .3});
    const m = new THREE.Mesh(new THREE.BoxGeometry(230, 14, 65), [side, side, front, front, side, side]);
    m.geometry.translate(0, 0, 32.5); m.rotation.x = D(-lean); m.position.set(0, y, 1.5 + dz); m.castShadow = m.receiveShadow = true; ctx.add(m); return m;
  }
  packet('nag', -11.5, 0, 4); packet('cin', 3.5, 13);
  // varillas sueltas asomando del paquete de detrás
  for (let k = 0; k < 5; k++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 60, 10), new THREE.MeshStandardMaterial({color: 0x9a5a36, roughness: .95}));
    s.position.set(-70 + k * 5, -11.5 + (k % 2) * 2, 70); s.rotation.x = D(90 - 6 + k * 2); s.rotation.z = D(70 + k * 3); s.castShadow = true; }

  // --- varilla encendida: bambú, recubrimiento, ceniza, brasa y humo
  const dir = new THREE.Vector3(0, 0, 1).applyEuler(new THREE.Euler(...STICK.rot.map(D)));
  const tip0 = new THREE.Vector3(...STICK.pos).addScaledVector(dir, -STICK.p.h / 2 + 0.2);
  const seg = (a, b, r, mat) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, b - a, 20), mat); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); m.position.copy(tip0).addScaledVector(dir, (a + b) / 2); m.castShadow = true; ctx.add(m); };
  seg(0, 70, .75, new THREE.MeshStandardMaterial({color: 0xc9a060, roughness: .7}));
  seg(70, 194, 1.2, new THREE.MeshStandardMaterial({color: 0x8a4e2e, roughness: .98}));
  seg(194, 199, 1.25, new THREE.MeshStandardMaterial({color: 0x9a9690, roughness: 1}));
  seg(199, 201, 1.15, new THREE.MeshStandardMaterial({color: 0xff6a2a, emissive: 0xff4a10, emissiveIntensity: 3}));
  const tip = tip0.clone().addScaledVector(dir, 201);
  const glow = new THREE.PointLight(0xff7a30, 400, 60, 2); glow.position.copy(tip); ctx.add(glow);
  const [sc, sg] = canvas(128, 128); const grd = sg.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(.45, 'rgba(255,255,255,.3)'); grd.addColorStop(1, 'rgba(255,255,255,0)'); sg.fillStyle = grd; sg.fillRect(0, 0, 128, 128);
  const stex = new THREE.CanvasTexture(sc); const smoke = new THREE.Scene();
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({map: stex, color: 0xff7a2a, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false})); halo.scale.set(9, 9, 1); halo.position.copy(tip); smoke.add(halo);
  for (let s = 0; s < 3; s++) { const pts = [tip.clone()]; let p = tip.clone();
    for (let k = 1; k <= 14; k++) { p = p.clone().add(new THREE.Vector3(Math.sin(k * .8 + s * 2) * (2 + k * 1.4), Math.cos(k * .6 + s) * k * .7, 15 + k * 1.5)); pts.push(p); }
    const curve = new THREE.CatmullRomCurve3(pts);
    for (let i = 0; i < 140; i++) { const t = i / 140, q = curve.getPoint(t);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({map: stex, color: 0x7f8088, transparent: true, depthWrite: false, opacity: (s === 0 ? .6 : .36) * (1 - t * .9) ** 1.4}));
      const size = 2.5 + t * 34 + rnd() * 4; sp.scale.set(size, size, 1); sp.position.copy(q).add(new THREE.Vector3((rnd() - .5) * t * 8, (rnd() - .5) * t * 8, 0)); smoke.add(sp); } }

  // --- luz: sol de tarde entrando por una ventana (gobo con carpintería y hojas) + relleno suave
  const [gc, gg] = canvas(1024, 1024);
  gg.fillStyle = '#fff'; gg.fillRect(0, 0, 1024, 1024); gg.filter = 'blur(10px)';
  gg.fillStyle = '#000'; gg.fillRect(0, 0, 1024, 140); gg.fillRect(0, 880, 1024, 144); gg.fillRect(0, 0, 150, 1024); gg.fillRect(874, 0, 150, 1024); gg.fillRect(500, 0, 26, 1024); gg.fillRect(0, 470, 1024, 22);
  gg.filter = 'blur(14px)';
  for (let i = 0; i < 70; i++) { gg.fillStyle = `rgba(0,0,0,${.25 + rnd() * .4})`; gg.beginPath(); const x = 650 + rnd() * 330, y = 120 + rnd() * 520; gg.ellipse(x, y, 18 + rnd() * 36, 7 + rnd() * 12, rnd() * Math.PI, 0, Math.PI * 2); gg.fill(); }
  gg.filter = 'none';
  const gobo = new THREE.CanvasTexture(gc); gobo.colorSpace = THREE.SRGBColorSpace;
  const sun = new THREE.SpotLight(0xffdcb0, 9, 0, D(22), .25, 0); sun.position.set(-1900, 3300, 1900); sun.target.position.set(-40, -20, 60);
  sun.map = gobo; sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.00008; sun.shadow.normalBias = .6; sun.shadow.radius = 5; sun.shadow.camera.near = 1500; sun.shadow.camera.far = 7000;
  ctx.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(0xe8eef8, .5); fill.position.set(1800, 2600, 900); ctx.add(fill);
  ctx.add(new THREE.HemisphereLight(0xfff3e4, 0x8a7560, .85));
  try { const {RoomEnvironment} = await import('three/addons/environments/RoomEnvironment.js');
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = .45; } catch (e) { console.warn('sin entorno', e); }
  scene.background = new THREE.Color(0xd9cdb9);
  scene.traverse(o => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; });

  // --- postproceso: oclusión ambiental (GTAO) para el contacto de sombras
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  let composer = null, gtao = null;
  try {
    const {EffectComposer} = await import('three/addons/postprocessing/EffectComposer.js');
    const {RenderPass} = await import('three/addons/postprocessing/RenderPass.js');
    const {GTAOPass} = await import('three/addons/postprocessing/GTAOPass.js');
    const {OutputPass} = await import('three/addons/postprocessing/OutputPass.js');
    composer = new EffectComposer(renderer); composer.setSize(W, H);
    composer.addPass(new RenderPass(scene, cam));
    gtao = new GTAOPass(scene, cam, W, H); gtao.blendIntensity = .9; composer.addPass(gtao);
    composer.addPass(new OutputPass());
  } catch (e) { console.warn('sin GTAO', e); composer = null; }
  const out = [];
  for (const [name, pos, target, fov] of CAMS) {
    cam.fov = fov; cam.aspect = W / H; cam.near = 5; cam.far = 20000; cam.up.set(0, 0, 1);
    cam.position.set(...pos); cam.lookAt(new THREE.Vector3(...target)); cam.updateProjectionMatrix();
    if (gtao) { const dist = cam.position.distanceTo(new THREE.Vector3(...target)); gtao.updateGtaoMaterial({radius: Math.max(8, dist * .03), distanceExponent: 1, thickness: Math.max(3, dist * .01), scale: 1}); }
    if (composer) composer.render(); else renderer.render(scene, cam);
    renderer.autoClear = false; renderer.clearDepth(); renderer.render(smoke, cam); renderer.autoClear = true;
    out.push([name, renderer.domElement.toDataURL('image/png')]);
  }
  return out;
}, {W, H, CAMS, STICK: stick, SCREWS: screws});
for (const [name, d] of shots) writeFileSync(join(outDir, name + '.png'), Buffer.from(d.split(',')[1], 'base64'));
console.log('ok', shots.map(s => s[0]).join(', '));
await browser.close();
