import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { WEEKS, TOTAL_DAYS, getDay, getExtendedDay } from './content/program.js';
import * as LIB from './content/library.js';

export const STORAGE_KEY = 'entrenamiento-personal.v1';

// ---------- utilidades de fecha ----------
export const pad = (n) => String(n).padStart(2, '0');
export const dateKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayKey = () => dateKey(new Date());
export const parseKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (k, n) => { const d = parseKey(k); d.setDate(d.getDate() + n); return dateKey(d); };
export const weekStart = (k) => { const d = parseKey(k); const wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd); return dateKey(d); };
export const daysBetween = (a, b) => Math.round((parseKey(b) - parseKey(a)) / 86400000);
export const isoToKey = (iso) => dateKey(new Date(iso));
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const fmtDate = (k) => { const d = parseKey(k); return `${d.getDate()} ${MESES[d.getMonth()]} ${d.getFullYear()}`; };
export const fmtShort = (k) => { const d = parseKey(k); return `${d.getDate()} ${MESES[d.getMonth()]}`; };
export const fmtLong = (k) => { const d = parseKey(k); return `${DIAS[d.getDay()]}, ${d.getDate()} de ${['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'][d.getMonth()]}`; };
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// ---------- estado inicial ----------
export const DEFAULT_GOALS = [
  'Dejar de evaluarme constantemente y soltar los errores una vez aprendidos.',
  'Hablar con naturalidad sin analizar de antemano lo que voy a decir.',
  'Tomar decisiones con mi propio criterio.',
  'Sentirme seguro/a, tranquilo/a y satisfecho/a conmigo.',
];

export function initialState() {
  const now = new Date().toISOString();
  return {
    v: 1,
    createdAt: now,
    onboarded: false,
    profile: { name: '', goals: DEFAULT_GOALS.slice(), load: 'completa' },
    cycle: { id: 'c1', n: 1, startedAt: now, day: 1 },
    cycles: [],
    progress: {}, // `${cycleId}:${day}` -> { m:{done,at,note}, p, r:{…,before,after,ver}, q, l, closedAt }
    checkins: {}, // fecha -> { mood, over, crit, at }
    counters: {}, // fecha -> { bucle, aprobacion, espontaneo }
    evals: [], thoughts: [], defusions: [], worries: [], problems: [], social: [], decisions: [],
    strengths: [], journal: [], uniGoals: {}, study: [], learning: [], musicSessions: [], musicIdeas: [],
    mindful: [], obstacles: [], plan90: {}, customChallenges: [], drafts: {}, acceptance: [], wins: [], selfEx: {},
  };
}

function migrate(s) {
  const base = initialState();
  const out = { ...base, ...s, profile: { ...base.profile, ...(s.profile || {}) } };
  for (const k of Object.keys(base)) if (out[k] === undefined) out[k] = base[k];
  return out;
}

let storageOk = true;
function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return migrate(JSON.parse(raw));
  } catch (e) { storageOk = false; }
  return initialState();
}

// ---------- store con contexto ----------
const Ctx = createContext(null);
export const StoreProvider = Ctx.Provider;
export const useStore = () => useContext(Ctx);

export function useAppStore() {
  const [state, setState] = useState(load);
  const [saved, setSaved] = useState({ at: null, ok: storageOk });
  const timer = useRef(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); setSaved({ at: new Date(), ok: true }); }
      catch (e) { setSaved({ at: null, ok: false }); }
    }, 250);
  }, [state]);
  // Guardado inmediato al cerrar la pestaña.
  useEffect(() => {
    const h = () => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(stateRef.current)); } catch (e) {} };
    window.addEventListener('beforeunload', h);
    document.addEventListener('visibilitychange', h);
    return () => { window.removeEventListener('beforeunload', h); document.removeEventListener('visibilitychange', h); };
  }, []);
  const stateRef = useRef(state);
  stateRef.current = state;

  const update = useCallback((fn) => setState((s) => { const n = structuredClone(s); fn(n); return n; }), []);
  const replace = useCallback((s) => setState(migrate(s)), []);
  return { state, update, replace, saved };
}

// ---------- acciones ----------
export const pk = (s, day) => `${s.cycle.id}:${day}`;

export function setAct(s, day, k, patch) {
  const key = pk(s, day);
  const entry = (s.progress[key] ||= {});
  const prev = entry[k] || {};
  entry[k] = { ...prev, ...patch };
  // Los retos completados alimentan el registro de retos (estadísticas y personalización).
  if (k === 'r') {
    const dd = getDayAny(day);
    const r = dd?.day?.r;
    const logId = `prog-${key}`;
    const i = s.social.findIndex((x) => x.id === logId);
    if (entry.r.done && r) {
      const area = r.tool === 'musica' ? 'musica' : r.tool === 'uni' ? 'uni' : 'social';
      const ver = entry.r.ver || 'normal';
      const lvl = r.lvl ? Math.max(1, Math.min(5, r.lvl + (ver === 'alt' ? -1 : ver === 'up' ? 1 : 0))) : (entry.r.lvl || 2);
      const log = { id: logId, date: isoToKey(entry.r.at || new Date().toISOString()), title: r.t, lvl, area, cat: 'programa', before: entry.r.before ?? null, after: entry.r.after ?? null, reflection: entry.r.note || '', source: 'programa', day };
      if (i >= 0) s.social[i] = { ...s.social[i], ...log }; else s.social.push(log);
    } else if (i >= 0) s.social.splice(i, 1);
  }
}

export function getDayAny(dayNum) {
  if (dayNum <= TOTAL_DAYS) return getDay(dayNum);
  return getExtendedDay(dayNum, LIB);
}

export function bumpCounter(s, k, delta = 1) {
  const d = todayKey();
  const c = (s.counters[d] ||= { bucle: 0, aprobacion: 0, espontaneo: 0 });
  c[k] = Math.max(0, (c[k] || 0) + delta);
}

export function newCycle(s) {
  s.cycles.push({ ...s.cycle, endedAt: new Date().toISOString() });
  const n = (s.cycle.n || s.cycles.length) + 1;
  s.cycle = { id: 'c' + n + '-' + uid().slice(-4), n, startedAt: new Date().toISOString(), day: 1 };
}

// ---------- selectores ----------
export const ACT_KEYS = ['m', 'p', 'r', 'q', 'l'];
export const requiredKeys = (load) => (load === 'ligera' ? ['m', 'q', 'l'] : ACT_KEYS);

export function dayEntry(s, day) { return s.progress[pk(s, day)] || {}; }
export function dayDone(s, day) { const e = dayEntry(s, day); return ACT_KEYS.filter((k) => e[k]?.done).length; }
export function dayComplete(s, day) { const e = dayEntry(s, day); return requiredKeys(s.profile.load).every((k) => e[k]?.done); }

export function cycleProgress(s) {
  let done = 0;
  for (let d = 1; d <= TOTAL_DAYS; d++) done += dayDone(s, d);
  const total = TOTAL_DAYS * 5;
  return { done, total, pct: Math.round((done / total) * 100) };
}

// Todas las actividades completadas (todos los ciclos) con su fecha.
export function allCompletions(s) {
  const out = [];
  for (const [key, e] of Object.entries(s.progress)) {
    const [cycleId, day] = key.split(':');
    for (const k of ACT_KEYS) if (e[k]?.done && e[k].at) out.push({ cycleId, day: +day, k, date: isoToKey(e[k].at) });
  }
  return out;
}

// Mapa fecha -> nº de acciones registradas (actividades, registros, diario, check-in).
export function activityByDate(s) {
  const m = {};
  const add = (k, n = 1) => { if (k) m[k] = (m[k] || 0) + n; };
  allCompletions(s).forEach((c) => add(c.date));
  Object.keys(s.checkins).forEach((k) => add(k));
  const lists = ['thoughts', 'defusions', 'worries', 'problems', 'decisions', 'journal', 'study', 'musicSessions', 'musicIdeas', 'mindful', 'learning', 'strengths', 'acceptance', 'wins'];
  lists.forEach((l) => (s[l] || []).forEach((x) => add(x.date || (x.at && isoToKey(x.at)))));
  s.social.filter((x) => x.source !== 'programa').forEach((x) => add(x.date));
  s.evals.forEach((x) => add(x.date));
  return m;
}

export function streak(s) {
  const m = activityByDate(s);
  let k = todayKey();
  if (!m[k]) k = addDays(k, -1);
  let n = 0;
  while (m[k]) { n++; k = addDays(k, -1); }
  return n;
}

export function practicedLastNDays(s, n) {
  const m = activityByDate(s); let c = 0; let k = todayKey();
  for (let i = 0; i < n; i++) { if (m[k]) c++; k = addDays(k, -1); }
  return c;
}

export function lastNKeys(n, end = todayKey()) { const out = []; for (let i = n - 1; i >= 0; i--) out.push(addDays(end, -i)); return out; }

export function avg(arr) { const v = arr.filter((x) => typeof x === 'number' && !isNaN(x)); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; }

export function socialLogs(s, area = 'social') { return s.social.filter((x) => (area ? (x.area || 'social') === area : true)).sort((a, b) => (a.date < b.date ? -1 : 1)); }

// Nivel recomendado de la escalera social basado en los registros reales.
export function recommendedSocialLevel(s) {
  const logs = socialLogs(s).filter((x) => x.lvl);
  const init = s.evals.find((e) => e.kind === 'inicial');
  if (!logs.length) {
    const sc = init?.scores?.social;
    const lvl = sc == null ? 1 : sc <= 3 ? 1 : sc <= 6 ? 2 : 3;
    return { lvl, reason: sc == null ? 'Aún no hay retos registrados: empieza por el nivel 1.' : `Basado en tu evaluación inicial (confianza social ${sc}/10).`, trend: 'inicio' };
  }
  const last = logs.slice(-3);
  const L = Math.max(...last.map((x) => x.lvl));
  const before = avg(last.map((x) => x.before));
  const after = avg(last.map((x) => x.after));
  if ((before != null && before >= 7) || (after != null && after >= 6)) {
    return { lvl: Math.max(1, L - 1), reason: `Tu ansiedad media en los últimos retos es alta (antes ${before?.toFixed(1) ?? '–'}, después ${after?.toFixed(1) ?? '–'}). Conviene un escalón más gradual.`, trend: 'down' };
  }
  const atL = logs.filter((x) => x.lvl === L);
  if (atL.length >= 3 && (after == null || after <= 4) && (before == null || before <= 6)) {
    return { lvl: Math.min(5, L + 1), reason: `Has hecho ${atL.length} retos de nivel ${L} con ansiedad moderada o baja. Puedes subir un escalón.`, trend: 'up' };
  }
  return { lvl: L, reason: `Sigue practicando en el nivel ${L}: la repetición es lo que hace bajar la ansiedad.`, trend: 'same' };
}

// ---------- entrenador: recomendaciones basadas solo en registros ----------
export function coach(s) {
  const recs = [];
  const keys7 = lastNKeys(7);
  const ch = keys7.map((k) => s.checkins[k]).filter(Boolean);
  const cnt = keys7.map((k) => s.counters[k]).filter(Boolean);
  const daysSinceStart = daysBetween(isoToKey(s.cycle.startedAt), todayKey());
  const lastEval = [...s.evals].sort((a, b) => (a.date < b.date ? -1 : 1)).pop();

  // Apoyo profesional: ánimo bajo mantenido.
  const lowMood = ch.filter((c) => c.mood != null && c.mood <= 3).length;
  const highOver = ch.filter((c) => c.over != null && c.over >= 8).length;
  const pro = lowMood >= 4 || (lastEval && lastEval.scores.mood != null && lastEval.scores.mood <= 2) || highOver >= 5;
  if (pro) {
    recs.push({ k: 'pro', pri: 0, kind: 'support', title: 'Considera apoyo profesional', text: `En tus registros de los últimos 7 días aparece ${lowMood >= 4 ? `ánimo bajo (≤3) en ${lowMood} días` : highOver >= 5 ? `sobrepensamiento muy alto (≥8) en ${highOver} días` : 'un ánimo muy bajo en tu última evaluación'}. Esto no es un diagnóstico, pero si se mantiene o interfiere en tu vida, hablar con un psicólogo/a puede ayudarte mucho. ${LIB.SUPPORT_TEXT.crisis}` });
  }

  // Rumiación.
  const bucles = avg(cnt.map((c) => c.bucle));
  const over = avg(ch.map((c) => c.over));
  if ((bucles != null && bucles >= 5) || (over != null && over >= 7)) {
    recs.push({ k: 'rum', pri: 1, title: 'Mucha rumiación registrada', text: `Media de ${bucles != null ? bucles.toFixed(1) + ' bucles/día' : ''}${bucles != null && over != null ? ' y ' : ''}${over != null ? 'sobrepensamiento ' + over.toFixed(1) + '/10' : ''} esta semana. Te propongo priorizar defusión y la preocupación pospuesta.`, action: { label: 'Abrir defusión', to: 'mente/defusion' } });
  }

  // Autocrítica.
  const crit = avg(ch.map((c) => c.crit));
  if (crit != null && crit >= 7) {
    recs.push({ k: 'crit', pri: 2, title: 'Autocrítica intensa', text: `Tu autocrítica media esta semana es ${crit.toFixed(1)}/10. Prueba la pausa de autocompasión o reescribir una frase del crítico como lo haría un buen entrenador.`, action: { label: 'Aceptación emocional', to: 'mente/aceptacion' } });
  }

  // Aprobación.
  const apr = avg(cnt.map((c) => c.aprobacion));
  const recentDec = s.decisions.filter((d) => daysBetween(d.date, todayKey()) <= 14);
  const consulted = recentDec.filter((d) => (d.external || '').trim().length > 0).length;
  if ((apr != null && apr >= 3) || (recentDec.length >= 3 && consulted / recentDec.length >= 0.7)) {
    recs.push({ k: 'apr', pri: 2, title: 'Más ejercicios de autonomía', text: `${apr != null && apr >= 3 ? `Registras una media de ${apr.toFixed(1)} búsquedas de aprobación al día. ` : ''}${recentDec.length >= 3 ? `Has consultado a otros en ${consulted} de ${recentDec.length} decisiones recientes. ` : ''}Escribe tu respuesta antes de preguntar y registra decisiones pequeñas tomadas solo/a.`, action: { label: 'Registrar decisión', to: 'autoestima/decisiones' } });
  }

  // Ansiedad social.
  const lvl = recommendedSocialLevel(s);
  if (lvl.trend === 'down') recs.push({ k: 'soc-down', pri: 1, title: 'Retos sociales más graduales', text: lvl.reason + ` Usa la «versión más suave» de los retos diarios y elige retos de nivel ${lvl.lvl}.`, action: { label: 'Ver escalera', to: 'social' } });
  if (lvl.trend === 'up') recs.push({ k: 'soc-up', pri: 3, title: 'Listo/a para subir de nivel', text: lvl.reason + ' En los retos diarios aparecerá la versión más exigente.', action: { label: 'Ver escalera', to: 'social' } });

  // Cumplimiento.
  const comp = allCompletions(s).filter((c) => keys7.includes(c.date)).length;
  const expected = 7 * requiredKeys(s.profile.load).length;
  if (daysSinceStart >= 6 && comp / expected < 0.4) {
    recs.push({ k: 'load', pri: 1, kind: 'obstacle', title: 'Ajustemos la carga', text: `Esta semana has completado ${comp} actividades. No pasa nada: es información, no un fallo. ¿Qué te lo está poniendo difícil? Elige el obstáculo y adapto el plan.${s.profile.load === 'completa' ? ' También puedes activar la carga ligera (3 actividades al día).' : ''}` });
  } else if (daysSinceStart >= 6 && comp / expected >= 0.85 && s.profile.load === 'ligera') {
    recs.push({ k: 'loadup', pri: 3, title: 'Puedes volver a la carga completa', text: `Has completado ${comp} actividades esta semana con la carga ligera. Si te ves con energía, vuelve a la carga completa.` });
  }

  // Evaluación semanal pendiente.
  const lastWeekly = s.evals.filter((e) => e.kind !== 'final').sort((a, b) => (a.date < b.date ? -1 : 1)).pop();
  if (s.onboarded && (!lastWeekly || daysBetween(lastWeekly.date, todayKey()) >= 7)) {
    recs.push({ k: 'eval', pri: 4, title: 'Evaluación semanal disponible', text: 'Han pasado 7 días o más desde tu última evaluación. Medir con la misma escala te permite ver tu evolución real.', action: { label: 'Hacer evaluación', to: 'evaluaciones' } });
  }

  if (!ch.length && !cnt.length && s.onboarded) {
    recs.push({ k: 'nodata', pri: 5, title: 'Aún hay pocos registros', text: 'Las recomendaciones se basan solo en lo que registras. Haz el check-in diario y usa los contadores para que el entrenador pueda adaptarse a ti.' });
  }
  return { recs: recs.sort((a, b) => a.pri - b.pri), pro, socialLevel: lvl };
}

// Versión del reto según la personalización: 'alt' si hay mucha ansiedad, 'up' si progresa.
export function suggestedVersion(s) {
  const t = recommendedSocialLevel(s).trend;
  return t === 'down' ? 'alt' : t === 'up' ? 'up' : 'normal';
}

// Series para gráficas.
export function metricSeries(s, metric) {
  const ev = s.evals.filter((e) => e.scores && e.scores[metric] != null).sort((a, b) => ((a.at || a.date) < (b.at || b.date) ? -1 : 1));
  return ev.map((e) => ({ x: e.at || e.date, y: e.scores[metric], label: e.kind === 'inicial' ? 'Inicial' : e.kind === 'final' ? 'Final' : `Semana ${e.week ?? ''}` }));
}

export function exportData(s) {
  return JSON.stringify({ app: 'entrenamiento-personal', exportedAt: new Date().toISOString(), data: s }, null, 2);
}

export { WEEKS, TOTAL_DAYS, LIB };
