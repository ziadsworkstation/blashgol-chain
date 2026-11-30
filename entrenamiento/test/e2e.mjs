// Prueba de extremo a extremo: completar tareas, guardar, recargar y comprobar estadísticas.
import { createRequire } from 'node:module';
import http from 'node:http';
import { readFileSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require(execSync('npm root -g').toString().trim() + '/playwright'); }

const html = readFileSync(new URL('../dist/index.html', import.meta.url));
const server = http.createServer((_, res) => { res.writeHead(200, { 'content-type': 'text/html' }); res.end(html); }).listen(0);
const url = `http://localhost:${server.address().port}/`;
const shots = process.env.SHOTS; if (shots) mkdirSync(shots, { recursive: true });

const browser = await pw.chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('dialog', (d) => d.accept());
let ok = 0, fail = 0;
const check = (cond, msg) => { if (cond) { ok++; console.log('  ✓', msg); } else { fail++; console.log('  ✗', msg); } };
const snap = async (n) => shots && page.screenshot({ path: `${shots}/${n}.png`, fullPage: true });
const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('entrenamiento-personal.v1')));
const wait = (ms = 400) => page.waitForTimeout(ms);

await page.goto(url);
console.log('Bienvenida y evaluación inicial');
await page.getByRole('button', { name: 'Empezar', exact: true }).click();
await page.locator('input[name=name]').fill('Alex');
await page.getByRole('button', { name: 'Continuar' }).click();
const evVals = { over: 8, crit: 7, social: 3, spont: 3, auto: 4, disc: 3, mood: 5 };
for (const [k, v] of Object.entries(evVals)) {
  const loc = page.locator(`input[data-name=ev-${k}]`);
  if (v === 5) await loc.click(); else await loc.fill(String(v));
}
await page.locator('[data-save-eval]').click();
await page.locator('[data-finish-onb]').click();
await wait();
let s = await state();
check(s && s.onboarded, 'onboarding guardado');
check(s.evals.length === 1 && s.evals[0].kind === 'inicial' && s.evals[0].scores.over === 8, 'evaluación inicial guardada con sus valores');
check(s.profile.name === 'Alex', 'nombre guardado');
await snap('01-inicio');

console.log('Check-in y contadores');
await page.locator('input[data-name=ci-mood]').fill('6');
await page.locator('input[data-name=ci-over]').fill('7');
await page.locator('input[data-name=ci-crit]').fill('6');
for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Sumar Bucle detectado' }).click();
await page.getByRole('button', { name: 'Sumar Actué con espontaneidad' }).click();
await wait();
s = await state();
const tk = Object.keys(s.checkins)[0];
check(s.checkins[tk].mood === 6 && s.checkins[tk].over === 7, 'check-in guardado');
check(s.counters[tk].bucle === 3 && s.counters[tk].espontaneo === 1, 'contadores guardados');

console.log('Entrenamiento diario');
await page.getByRole('button', { name: /Ir al entrenamiento de hoy/ }).click();
await page.locator('[data-act=m] textarea').fill('He encontrado cinco frases de exigencia.');
await page.locator('[data-done-btn=m]').click();
await page.locator('[data-done-btn=p]').click();
await page.locator('[data-act=r] input[data-name=anx-before]').fill('7');
await page.locator('[data-act=r] input[data-name=anx-after]').fill('4');
await page.locator('[data-act=r] textarea').fill('Ensayé 6 veces; menos de lo que pensaba.');
await page.locator('[data-done-btn=r]').click();
await page.locator('[data-act=q] textarea').fill('Me evalúo sobre todo en clase.');
await page.locator('[data-done-btn=q]').click();
await page.locator('[data-act=l] textarea').fill('Noto la voz antes de hablar.');
await page.locator('[data-done-btn=l]').click();
await wait();
s = await state();
const e1 = s.progress[`${s.cycle.id}:1`];
check(['m', 'p', 'r', 'q', 'l'].every((k) => e1[k]?.done), 'las 5 actividades del día 1 marcadas');
check(e1.m.note.includes('cinco frases'), 'nota de la actividad guardada');
check(s.social.some((x) => x.source === 'programa' && x.before === 7 && x.after === 4), 'el reto del día alimenta el registro de retos');
check(await page.getByText('Día completado.').isVisible(), 'mensaje de día completado');
await snap('02-hoy');

console.log('Persistencia tras recargar');
await page.reload();
await page.goto(url + '#/hoy');
await wait();
check(await page.locator('[data-done-btn=m]').innerText() === '✓ Completada', 'tarea sigue completada tras recargar');
check((await page.locator('[data-act=q] textarea').inputValue()).includes('en clase'), 'respuesta de reflexión persiste');
await page.getByRole('button', { name: 'Pasar al día 2 →' }).click();
await wait();
s = await state();
check(s.cycle.day === 2, 'avanzar al día 2');
check(await page.getByRole('heading', { name: /Día 2 · La rumiación/ }).isVisible(), 'contenido del día 2 distinto');

console.log('Desmarcar tarea');
await page.goto(url + '#/hoy/1');
await page.locator('[data-done-btn=r]').click();
await wait();
s = await state();
check(!s.social.some((x) => x.source === 'programa'), 'desmarcar el reto elimina su registro');
await page.locator('[data-done-btn=r]').click();
await wait();

console.log('Herramientas');
await page.goto(url + '#/mente/pensamientos');
await page.locator('textarea[name=thought]').fill('Seguro que piensan que soy aburrido');
await wait(); if (!(await page.getByRole('button', { name: 'Lectura de mente' }).count())) console.log((await page.locator('main').innerText()).slice(0, 800));
await page.getByRole('button', { name: 'Lectura de mente' }).click();
await page.getByRole('button', { name: 'Guardar registro' }).click();
await wait();
s = await state();
check(s.thoughts.length === 1 && s.thoughts[0].dist.includes('mente'), 'registro de pensamientos guardado');

await page.goto(url + '#/social/escalera');
await page.getByRole('button', { name: 'Registrar' }).first().click();
await page.locator('input[data-name=m-before]').fill('6');
await page.locator('input[data-name=m-after]').fill('3');
await page.locator('[data-save-challenge]').click();
await wait();
s = await state();
check(s.social.filter((x) => x.area === 'social').length === 2, 'reto de la escalera registrado');
await snap('03-social');

await page.goto(url + '#/autoestima/decisiones');
await page.locator('input[name=decision]').fill('Elegir optativa');
await page.locator('textarea[name=initial]').fill('Me atrae Acústica');
await page.locator('textarea[name=final]').fill('Acústica');
await page.getByRole('button', { name: 'Guardar registro' }).click();
await wait();
s = await state();
check(s.decisions.length === 1 && s.decisions[0].final === 'Acústica', 'decisión registrada');

await page.goto(url + '#/diario');
await page.locator('textarea[name=journal-text]').fill('Hoy he hablado en clase sin prepararlo.');
await page.locator('input[name=tags]').fill('social, uni');
await page.locator('[data-save-journal]').click();
await page.locator('textarea[name=journal-text]').fill('Día tranquilo de estudio.');
await page.locator('[data-save-journal]').click();
await wait();
s = await state();
check(s.journal.length === 2 && s.journal.some((j) => j.tags.includes('social')), 'entradas de diario con etiquetas');
await page.getByLabel('Buscar en el diario').fill('clase');
check((await page.locator('.journal-text').count()) === 1, 'búsqueda en el diario filtra');
await page.getByLabel('Buscar en el diario').fill('');
await page.getByRole('button', { name: '#social' }).click();
check((await page.locator('.journal-text').count()) === 1, 'filtro por etiqueta');

console.log('Evaluación semanal y estadísticas');
await page.goto(url + '#/evaluaciones');
await page.locator('[data-new-weekly]').click();
const ev2 = { over: 6, crit: 6, social: 4, spont: 4, auto: 5, disc: 4, mood: 6 };
for (const [k, v] of Object.entries(ev2)) {
  const loc = page.locator(`input[data-name=ev-${k}]`);
  if (v === 5) await loc.click(); else await loc.fill(String(v));
}
await page.locator('[data-save-eval]').click();
await wait();
s = await state();
check(s.evals.length === 2, 'evaluación semanal guardada');
await page.goto(url + '#/estadisticas');
await wait();
const statVal = async (label) => page.locator('.stat', { hasText: label }).locator('.stat-v').innerText();
check(await statVal('Ejercicios completados') === '5', 'estadística: 5 ejercicios completados');
check(await statVal('Retos sociales') === '2', 'estadística: 2 retos sociales');
check(await statVal('Registros de pensamientos') === '1', 'estadística: 1 registro de pensamientos');
check((await page.locator('.cmp-row').count()) === 7, 'comparación inicial vs última con 7 escalas');
check((await page.locator('svg .line').count()) >= 1, 'gráfica de líneas dibujada');
await snap('04-estadisticas');

console.log('Entrenador');
await page.goto(url + '#/inicio');
check(await page.getByText('Mucha rumiación registrada').isVisible(), 'el entrenador detecta sobrepensamiento alto del check-in');

console.log('Reiniciar programa sin perder registros');
await page.goto(url + '#/ajustes');
await page.getByRole('button', { name: 'Empezar nuevo ciclo' }).click();
await wait();
s = await state();
check(s.cycle.day === 1 && s.cycles.length === 1, 'nuevo ciclo en el día 1');
check(s.journal.length === 2 && s.evals.length === 2 && s.thoughts.length === 1, 'registros históricos conservados');
await page.goto(url + '#/estadisticas');
await wait();
check(await statVal('Ejercicios completados') === '5', 'histórico de ejercicios conservado en estadísticas');
await page.goto(url + '#/inicio');
check((await page.locator('.stat', { hasText: 'Progreso del programa' }).locator('.stat-v').innerText()) === '0%', 'progreso del nuevo ciclo a 0%');

console.log('Recorrido de todas las pantallas');
for (const r of ['programa', 'programa/plan', 'mente', 'mente/defusion', 'mente/mindfulness', 'mente/aceptacion', 'mente/problema', 'mente/preocupacion', 'mente/distorsiones', 'social/registro', 'social/mis-retos', 'social/preguntas', 'autoestima/fortalezas', 'autoestima/avances', 'autoestima/ejercicios', 'universidad', 'universidad/sesiones', 'universidad/aprendizaje', 'universidad/retos', 'universidad/perfeccionismo', 'musica', 'musica/ideas', 'musica/improvisar', 'musica/retos', 'hoy/56', 'hoy/57', 'hoy/70']) {
  await page.goto(url + '#/' + r); await wait(150);
  const h = await page.locator('h1').first().innerText().catch(() => '');
  check(h.length > 0, `pantalla ${r} se muestra (${h})`);
}
await page.setViewportSize({ width: 390, height: 844 });
await page.goto(url + '#/inicio'); await wait();
await snap('05-movil');

check(errors.length === 0, 'sin errores de consola' + (errors.length ? ': ' + errors.join(' | ') : ''));
await browser.close(); server.close();
console.log(`\n${ok} correctas, ${fail} fallidas`);
process.exit(fail ? 1 : 0);
