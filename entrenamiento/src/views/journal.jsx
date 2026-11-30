import React, { useMemo, useState, useRef } from 'react';
import {
  useStore, LIB, todayKey, uid, fmtDate, fmtShort, metricSeries, lastNKeys, activityByDate, allCompletions, socialLogs,
  weekStart, addDays, exportData, newCycle, initialState, STORAGE_KEY, avg, isoToKey, getDayAny,
} from '../store.js';
import { Card, Btn, Tabs, Tag, Empty, Field, Text, Chips, Stat, Modal, cx } from '../ui.jsx';
import { PageHead, useNav, useDraft, KV } from './common.jsx';
import { EvalForm } from './core.jsx';
import { LineChart, BarChart, ActivityCalendar, CompareBars } from '../charts.jsx';

// ---------------- Diario ----------------
export function Journal() {
  const { state, update } = useStore();
  const [draft, setDraft, clear] = useDraft('journal', { date: todayKey(), text: '', tags: '' });
  const [editing, setEditing] = useState(null);
  const [q, setQ] = useState('');
  const [tag, setTag] = useState(null);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const taRef = useRef();
  const allTags = [...new Set(state.journal.flatMap((e) => e.tags || []))].sort();
  const insertPrompt = (p) => setDraft({ ...draft, text: (draft.text ? draft.text.trimEnd() + '\n\n' : '') + p + '\n' });
  const save = () => {
    if (!draft.text?.trim()) return;
    const tags = (draft.tags || '').split(',').map((t) => t.trim().toLowerCase().replace(/^#/, '')).filter(Boolean);
    update((s) => {
      if (editing) { const i = s.journal.findIndex((x) => x.id === editing); s.journal[i] = { ...s.journal[i], date: draft.date || todayKey(), text: draft.text, tags }; }
      else s.journal.push({ id: uid(), date: draft.date || todayKey(), at: new Date().toISOString(), text: draft.text, tags });
      delete s.drafts.journal;
    });
    setEditing(null);
  };
  const list = state.journal
    .filter((e) => (!q || e.text.toLowerCase().includes(q.toLowerCase())) && (!tag || (e.tags || []).includes(tag)) && (!from || e.date >= from) && (!to || e.date <= to))
    .sort((a, b) => (b.date + (b.at || '')).localeCompare(a.date + (a.at || '')));
  return (
    <div className="stack">
      <PageHead title="Diario personal" sub="Escribe libremente. Las preguntas son solo un punto de partida." />
      <Card title={editing ? 'Editar entrada' : 'Nueva entrada'}>
        <div className="chips">{LIB.JOURNAL_PROMPTS.map((p) => <button type="button" key={p} className="chip" onClick={() => insertPrompt(p)}>{p}</button>)}</div>
        <div className="row gap wrap">
          <Field label="Fecha"><input className="input" type="date" value={draft.date || todayKey()} onChange={(e) => setDraft({ ...draft, date: e.target.value })} /></Field>
          <Field label="Etiquetas (separadas por comas)"><input className="input" value={draft.tags || ''} placeholder="social, uni, logro" onChange={(e) => setDraft({ ...draft, tags: e.target.value })} name="tags" /></Field>
        </div>
        <textarea ref={taRef} className="input journal-ta" rows={9} value={draft.text || ''} onChange={(e) => setDraft({ ...draft, text: e.target.value })} placeholder="Hoy…" name="journal-text" />
        <div className="row gap">
          <Btn kind="primary" onClick={save} data-save-journal>{editing ? 'Guardar cambios' : 'Guardar entrada'}</Btn>
          {(draft.text || editing) && <Btn onClick={() => { clear(); setEditing(null); }}>{editing ? 'Cancelar' : 'Vaciar'}</Btn>}
          <span className="muted small">Borrador guardado automáticamente.</span>
        </div>
      </Card>
      <Card title={`Entradas (${list.length}${list.length !== state.journal.length ? ' de ' + state.journal.length : ''})`}>
        <div className="row gap wrap filters">
          <input className="input grow" placeholder="Buscar texto…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar en el diario" />
          <Field label="Desde"><input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field label="Hasta"><input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        </div>
        {allTags.length > 0 && <Chips multi={false} options={allTags.map((t) => ({ k: t, t: '#' + t }))} value={tag} onChange={setTag} />}
        {!list.length ? <Empty>{state.journal.length ? 'Ninguna entrada coincide con la búsqueda.' : 'Aún no has escrito en el diario.'}</Empty> : (
          <ul className="logs">
            {list.map((e) => (
              <li key={e.id} className="log">
                <div className="log-h"><span className="row gap-s"><Tag>{fmtDate(e.date)}</Tag>{(e.tags || []).map((t) => <Tag key={t}>#{t}</Tag>)}</span>
                  <span className="row gap-s"><Btn small onClick={() => { setEditing(e.id); setDraft({ date: e.date, text: e.text, tags: (e.tags || []).join(', ') }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Editar</Btn>
                    <Btn small onClick={() => confirm('¿Eliminar esta entrada?') && update((s) => { s.journal = s.journal.filter((x) => x.id !== e.id); })}>Eliminar</Btn></span></div>
                <p className="journal-text">{e.text}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <DayNotes />
    </div>
  );
}

// Respuestas a las preguntas de reflexión del programa, consultables desde el diario.
function DayNotes() {
  const { state } = useStore();
  const items = [];
  for (const [key, e] of Object.entries(state.progress)) {
    const day = Number(key.split(':')[1]);
    const dd = getDayAny(day);
    if (e.q?.note) items.push({ k: key + 'q', day, q: dd?.day.q, a: e.q.note, at: e.q.at });
    if (e.l?.note) items.push({ k: key + 'l', day, q: dd?.day.l, a: e.l.note, at: e.l.at });
  }
  items.sort((a, b) => (b.at || '').localeCompare(a.at || ''));
  if (!items.length) return null;
  return (
    <Card title="Reflexiones y aprendizajes del programa">
      <ul className="logs">{items.slice(0, 30).map((x) => <li key={x.k} className="log"><p className="muted small">Día {x.day} · {x.q}</p><p>{x.a}</p></li>)}</ul>
    </Card>
  );
}

// ---------------- Evaluaciones ----------------
export function Evals({ sub }) {
  const { state } = useStore();
  const nav = useNav();
  const [open, setOpen] = useState(sub === 'final' ? 'final' : null);
  const hasInit = state.evals.some((e) => e.kind === 'inicial');
  const week = Math.ceil(state.cycle.day / 7);
  const list = [...state.evals].sort((a, b) => (b.at || b.date).localeCompare(a.at || a.date));
  return (
    <div className="stack">
      <PageHead title="Evaluaciones" sub="Las mismas 7 escalas al inicio, cada semana y al final. Así las estadísticas muestran tu evolución real." />
      <div className="row gap wrap">
        {!hasInit && <Btn kind="primary" onClick={() => setOpen('inicial')}>Evaluación inicial</Btn>}
        <Btn kind={hasInit ? 'primary' : 'ghost'} onClick={() => setOpen('semanal')} data-new-weekly>Evaluación semanal (semana {week})</Btn>
        <Btn onClick={() => setOpen('final')}>Evaluación final</Btn>
        <Btn onClick={() => nav('estadisticas')}>Ver estadísticas →</Btn>
      </div>
      <Modal open={!!open} onClose={() => { setOpen(null); if (sub) nav('evaluaciones'); }} title={open === 'inicial' ? 'Evaluación inicial' : open === 'final' ? 'Evaluación final' : `Evaluación semanal · semana ${week}`} wide>
        {open && <EvalForm kind={open} week={open === 'semanal' ? week : open === 'final' ? 8 : 0} onDone={() => { setOpen(null); if (sub) nav('evaluaciones'); }} />}
      </Modal>
      {!list.length ? <Empty>Aún no hay evaluaciones.</Empty> : list.map((e) => {
        const qs = LIB.EVAL_QUESTIONS[e.kind === 'final' ? 'final' : e.kind === 'inicial' ? 'inicial' : 'semanal'];
        return (
          <Card key={e.id} title={e.kind === 'inicial' ? 'Evaluación inicial' : e.kind === 'final' ? 'Evaluación final' : `Semana ${e.week}`} sub={fmtDate(e.date)}>
            <div className="scores">{LIB.METRICS.map((m) => <div key={m.k} className="score"><span>{m.short}</span><b>{e.scores[m.k] ?? '–'}</b></div>)}</div>
            {qs.map((q, i) => <KV key={i} k={q} v={e.answers?.[i]} />)}
            {e.nextLoad && <p className="small muted">Carga elegida para la semana siguiente: {e.nextLoad}</p>}
          </Card>
        );
      })}
    </div>
  );
}

// ---------------- Estadísticas ----------------
export function Stats() {
  const { state } = useStore();
  const nav = useNav();
  const [metric, setMetric] = useState('over');
  const [range, setRange] = useState(30);
  const keys = range === 0 ? null : lastNKeys(range);
  const inRange = (k) => !keys || (k || '').slice(0, 10) >= keys[0];
  const m = LIB.METRICS.find((x) => x.k === metric);
  const ev = metricSeries(state, metric);
  const chMap = { mood: 'mood', over: 'over', crit: 'crit' };
  const chPoints = chMap[metric] ? Object.entries(state.checkins).filter(([k, c]) => c[chMap[metric]] != null && inRange(k)).map(([k, c]) => ({ x: k, y: c[chMap[metric]] })) : [];
  const evPoints = ev.filter((p) => inRange(p.x));
  const series = [{ name: 'Evaluaciones', s: 1, points: evPoints }];
  if (chMap[metric]) series.push({ name: 'Check-in diario', s: 2, points: chPoints });

  const evs = [...state.evals].sort((a, b) => (a.at || a.date).localeCompare(b.at || b.date));
  const init = evs.find((e) => e.kind === 'inicial') || evs[0];
  const last = evs.length > 1 ? evs[evs.length - 1] : null;

  const chKeys = Object.keys(state.checkins).filter(inRange).sort();
  const daily = ['mood', 'over', 'crit'].map((k, i) => ({ name: { mood: 'Ánimo', over: 'Sobrepensamiento', crit: 'Autocrítica' }[k], s: i + 1, points: chKeys.filter((d) => state.checkins[d][k] != null).map((d) => ({ x: d, y: state.checkins[d][k] })) }));

  // Semanas (últimas 8)
  const weeks = Array.from({ length: 8 }, (_, i) => addDays(weekStart(todayKey()), -7 * (7 - i)));
  const comps = allCompletions(state);
  const actByWeek = weeks.map((w) => ({ x: w, label: `Semana del ${fmtShort(w)}`, short: fmtShort(w), values: [comps.filter((c) => weekStart(c.date) === w).length] }));
  const cntByWeek = weeks.map((w) => {
    const ks = Array.from({ length: 7 }, (_, i) => addDays(w, i));
    const sum = (f) => ks.reduce((a, k) => a + (state.counters[k]?.[f] || 0), 0);
    return { x: w, label: `Semana del ${fmtShort(w)}`, short: fmtShort(w), values: [sum('bucle'), sum('aprobacion'), sum('espontaneo')] };
  });
  const soc = socialLogs(state);
  const socByWeek = weeks.map((w) => ({ x: w, label: `Semana del ${fmtShort(w)}`, short: fmtShort(w), values: [soc.filter((x) => weekStart(x.date) === w).length] }));
  const anx = soc.filter((x) => x.before != null && x.after != null && inRange(x.date));
  const byDate = activityByDate(state);
  const decided = state.decisions.filter((d) => d.final);

  return (
    <div className="stack">
      <PageHead title="Estadísticas y evolución" sub="Todo lo que ves sale exclusivamente de tus registros. Si no hay datos, no se muestra ninguna mejora." />
      <div className="row gap wrap filters">
        <Chips multi={false} options={[{ k: 30, t: '30 días' }, { k: 90, t: '90 días' }, { k: 0, t: 'Todo' }]} value={range} onChange={(v) => setRange(v ?? 30)} />
      </div>
      <div className="stats">
        <Stat label="Ejercicios completados" value={comps.filter((c) => inRange(c.date)).length} />
        <Stat label="Retos sociales" value={soc.filter((x) => inRange(x.date)).length} />
        <Stat label="Registros de pensamientos" value={state.thoughts.filter((x) => inRange(x.date)).length} />
        <Stat label="Decisiones sin consultar" value={decided.length ? `${decided.filter((d) => !(d.external || '').trim()).length}/${decided.length}` : '–'} />
      </div>
      <Card>
        <Chips multi={false} options={LIB.METRICS.map((x) => ({ k: x.k, t: x.short }))} value={metric} onChange={(v) => setMetric(v || 'over')} />
        <LineChart title={`${m.label}${m.inverse ? ' · valores bajos = mejor' : ''}`} series={series} emptyText="Aún no hay evaluaciones ni check-ins para esta escala." />
      </Card>
      <Card>
        <CompareBars title={`Comparación: ${init ? (init.kind === 'inicial' ? 'inicial' : fmtDate(init.date)) : '–'} vs ${last ? (last.kind === 'final' ? 'final' : last.kind === 'inicial' ? 'inicial' : 'semana ' + last.week) : '–'}`}
          aName={init?.kind === 'inicial' ? 'Inicial' : 'Primera'} bName="Última"
          rows={init && last ? LIB.METRICS.map((x) => ({ label: x.short, inverse: x.inverse, a: init.scores[x.k], b: last.scores[x.k] })) : []} />
      </Card>
      <div className="stack">
        <Card><LineChart title="Check-in diario" series={daily} emptyText="Haz el check-in en Inicio para ver tu evolución diaria." /></Card>
        <Card><BarChart title="Actividades completadas por semana" data={actByWeek} series={[{ name: 'Actividades', s: 1 }]} /></Card>
      </div>
      <div className="stack">
        <Card><BarChart title="Contadores por semana" data={cntByWeek} series={[{ name: 'Bucles', s: 1 }, { name: 'Aprobación', s: 2 }, { name: 'Espontaneidad', s: 3 }]} emptyText="Usa los contadores rápidos de Inicio." /></Card>
        <Card><BarChart title="Retos sociales realizados por semana" data={socByWeek} series={[{ name: 'Retos', s: 1 }]} /></Card>
      </div>
      <Card>
        <BarChart title="Ansiedad antes y después en retos sociales" series={[{ name: 'Antes', s: 1 }, { name: 'Después', s: 2 }]} yMax={10}
          data={anx.slice(-16).map((x) => ({ x: x.id, label: `${fmtShort(x.date)} · ${x.title}`, short: fmtShort(x.date), values: [x.before, x.after] }))} emptyText="Registra ansiedad antes y después en tus retos." />
        {anx.length > 0 && <p className="small muted">Media: antes {avg(anx.map((x) => x.before)).toFixed(1)} · después {avg(anx.map((x) => x.after)).toFixed(1)} ({anx.length} retos)</p>}
      </Card>
      <Card><ActivityCalendar byDate={byDate} onPick={(k) => nav('diario')} /></Card>
    </div>
  );
}

// ---------------- Ajustes ----------------
export function Settings() {
  const { state, update, replace } = useStore();
  const [msg, setMsg] = useState('');
  const fileRef = useRef();
  const download = (name, text, type = 'application/json') => {
    const blob = new Blob([text], { type });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const exportJournal = () => {
    const txt = [...state.journal].sort((a, b) => a.date.localeCompare(b.date)).map((e) => `## ${fmtDate(e.date)}${e.tags?.length ? ' · ' + e.tags.map((t) => '#' + t).join(' ') : ''}\n\n${e.text}\n`).join('\n');
    download(`diario-${todayKey()}.md`, txt || '(sin entradas)', 'text/markdown');
  };
  const importFile = (f) => {
    const r = new FileReader();
    r.onload = () => {
      try {
        const j = JSON.parse(r.result);
        const data = j.data || j;
        if (!data.progress || !data.profile) throw new Error('formato');
        if (confirm('Esto sustituirá los datos actuales por los del archivo. ¿Continuar?')) { replace(data); setMsg('Datos importados.'); }
      } catch (e) { setMsg('El archivo no tiene un formato válido.'); }
    };
    r.readAsText(f);
  };
  return (
    <div className="stack">
      <PageHead title="Ajustes" />
      <Card title="Perfil y objetivos">
        <Field label="Nombre"><input className="input" value={state.profile.name} onChange={(e) => update((s) => { s.profile.name = e.target.value; })} /></Field>
        <Field group label="Objetivos principales">
          <div className="stack-s">
            {state.profile.goals.map((g, i) => (
              <div key={i} className="row gap-s">
                <input className="input grow" value={g} onChange={(e) => update((s) => { s.profile.goals[i] = e.target.value; })} />
                <Btn small onClick={() => update((s) => { s.profile.goals.splice(i, 1); })} aria-label="Eliminar objetivo">✕</Btn>
              </div>
            ))}
            <Btn small onClick={() => update((s) => { s.profile.goals.push(''); })}>+ Añadir objetivo</Btn>
          </div>
        </Field>
      </Card>
      <Card title="Carga diaria" sub="Adáptala a tus circunstancias (exámenes, cansancio…). No hay penalización por cambiarla.">
        <Chips multi={false} options={[{ k: 'completa', t: 'Completa · 5 actividades' }, { k: 'ligera', t: 'Ligera · 3 esenciales' }]} value={state.profile.load} onChange={(v) => v && update((s) => { s.profile.load = v; })} />
        <Field label="Día actual del programa" hint="Puedes saltar a cualquier día si quieres adaptar el ritmo.">
          <input className="input" type="number" min="1" value={state.cycle.day} onChange={(e) => { const n = Math.max(1, Number(e.target.value) || 1); update((s) => { s.cycle.day = n; }); }} style={{ maxWidth: 120 }} />
        </Field>
      </Card>
      <Card title="Tus datos" sub="Se guardan automáticamente en este navegador (localStorage). Exporta una copia de vez en cuando.">
        <div className="row gap wrap">
          <Btn kind="primary" onClick={() => download(`entrenamiento-${todayKey()}.json`, exportData(state))}>Exportar todo (JSON)</Btn>
          <Btn onClick={exportJournal}>Exportar diario (Markdown)</Btn>
          <Btn onClick={() => fileRef.current.click()}>Importar copia…</Btn>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files[0] && importFile(e.target.files[0])} />
        </div>
        {msg && <p className="note small">{msg}</p>}
      </Card>
      <Card title="Reiniciar el programa" sub="Empieza un nuevo ciclo de 8 semanas desde el día 1. Tus registros históricos (diario, evaluaciones, retos, estadísticas) se conservan.">
        <p className="small muted">Ciclo actual: {state.cycle.n} (desde {fmtDate(isoToKey(state.cycle.startedAt))}). Ciclos anteriores: {state.cycles.length}.</p>
        <Btn onClick={() => { if (confirm('¿Empezar un nuevo ciclo desde el día 1? Tus registros se conservan.')) { update((s) => newCycle(s)); setMsg('Nuevo ciclo iniciado.'); } }}>Empezar nuevo ciclo</Btn>
      </Card>
      <Card title="Apoyo profesional">
        <p>{LIB.SUPPORT_TEXT.short}</p>
        <p>{LIB.SUPPORT_TEXT.pro}</p>
        <p className="note">{LIB.SUPPORT_TEXT.crisis}</p>
      </Card>
      <Card title="Borrar todo" sub="Elimina todos los datos de este navegador. Exporta antes si quieres conservarlos.">
        <Btn kind="danger" onClick={() => { if (confirm('¿Borrar TODOS los datos? Esto no se puede deshacer.') && confirm('Confirma de nuevo: se borrará todo.')) { localStorage.removeItem(STORAGE_KEY); replace(initialState()); } }}>Borrar todos los datos</Btn>
      </Card>
    </div>
  );
}
