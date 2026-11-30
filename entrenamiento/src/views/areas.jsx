import React, { useState } from 'react';
import { useStore, LIB, todayKey, uid, fmtDate, recommendedSocialLevel, socialLogs, avg, weekStart, fmtShort, addDays } from '../store.js';
import { Card, Btn, Tabs, Tag, Empty, Field, Text, Slider, Chips, Modal, Steps, Stat, Collapse, cx } from '../ui.jsx';
import { LogTool, KV, PageHead, useNav, useDraft } from './common.jsx';
import { BarChart } from '../charts.jsx';

// ---------- Registro de un reto (social, universidad o música) ----------
function ChallengeModal({ ch, area, onClose }) {
  const { update } = useStore();
  const [v, setV] = useState({});
  const [err, setErr] = useState('');
  if (!ch) return null;
  const save = () => {
    if (v.before == null || v.after == null) { setErr('Registra la ansiedad antes y después.'); return; }
    update((s) => { s.social.push({ id: uid(), date: v.date || todayKey(), at: new Date().toISOString(), title: ch.t, chId: ch.id, lvl: ch.lvl, cat: ch.cat || area, area, before: v.before, after: v.after, prediction: v.prediction, belief: v.belief, outcome: v.outcome, reflection: v.reflection, source: 'escalera' }); });
    onClose(true);
  };
  return (
    <Modal open onClose={() => onClose(false)} title="Registrar reto">
      <div className="form">
        <p><b>{ch.t}</b> <Tag tone="lvl">Nivel {ch.lvl}</Tag></p>
        {ch.obj && <p className="purpose"><b>Objetivo psicológico.</b> {ch.obj}</p>}
        {ch.s && <Steps steps={ch.s} />}
        <Field label="Predicción: ¿qué temías que pasara?"><Text value={v.prediction} onChange={(x) => setV({ ...v, prediction: x })} rows={2} /></Field>
        <Slider label="¿Cuánto creías la predicción? (0-10)" value={v.belief} onChange={(x) => setV({ ...v, belief: x })} />
        <Slider name="m-before" label="Ansiedad antes (0-10)" value={v.before} onChange={(x) => setV({ ...v, before: x })} />
        <Slider name="m-after" label="Ansiedad después (0-10)" value={v.after} onChange={(x) => setV({ ...v, after: x })} />
        <Field label="¿Qué pasó realmente?"><Text value={v.outcome} onChange={(x) => setV({ ...v, outcome: x })} rows={2} /></Field>
        <Field label="Reflexión posterior"><Text value={v.reflection} onChange={(x) => setV({ ...v, reflection: x })} rows={2} /></Field>
        {err && <p className="err">{err}</p>}
        <Btn kind="primary" onClick={save} data-save-challenge>Guardar reto</Btn>
      </div>
    </Modal>
  );
}

export function ChallengeLadder({ list, area, recLvl }) {
  const { state } = useStore();
  const [open, setOpen] = useState(null);
  const done = {};
  state.social.forEach((x) => { if (x.chId) done[x.chId] = (done[x.chId] || 0) + 1; });
  return (
    <div className="stack">
      {[1, 2, 3, 4, 5].map((l) => {
        const items = list.filter((c) => c.lvl === l);
        if (!items.length) return null;
        return (
          <Card key={l} title={`Nivel ${l}`} className={cx(recLvl === l && 'cur')} right={recLvl === l ? <Tag tone="ok">Recomendado ahora</Tag> : null}>
            <ul className="ladder">
              {items.map((c) => (
                <li key={c.id}>
                  <div>
                    <p><b>{c.t}</b></p>
                    <p className="muted small">{c.obj}{c.cat && LIB.SOCIAL_CATEGORIES[c.cat] ? ` · ${LIB.SOCIAL_CATEGORIES[c.cat]}` : ''}</p>
                  </div>
                  <div className="row gap-s">
                    {done[c.id] ? <Tag tone="ok">{done[c.id]}×</Tag> : null}
                    <Btn small kind="primary" onClick={() => setOpen(c)}>Registrar</Btn>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        );
      })}
      {open && <ChallengeModal ch={open} area={area} onClose={() => setOpen(null)} />}
    </div>
  );
}

function LogsList({ area }) {
  const { state, update } = useStore();
  const logs = socialLogs(state, area).slice().reverse();
  const del = (id) => confirm('¿Eliminar este registro?') && update((s) => { s.social = s.social.filter((x) => x.id !== id); });
  if (!logs.length) return <Empty>Aún no has registrado retos. Los retos del entrenamiento diario también aparecen aquí al completarlos.</Empty>;
  return (
    <ul className="logs">
      {logs.slice(0, 40).map((x) => (
        <li key={x.id} className="log">
          <div className="log-h"><span className="row gap-s"><Tag>{fmtDate(x.date)}</Tag>{x.lvl && <Tag tone="lvl">Nivel {x.lvl}</Tag>}{x.source === 'programa' && <Tag>Día {x.day}</Tag>}</span>
            {x.source !== 'programa' && <Btn small onClick={() => del(x.id)}>Eliminar</Btn>}</div>
          <p><b>{x.title}</b></p>
          <p className="small">Ansiedad: {x.before ?? '–'} → {x.after ?? '–'}</p>
          <KV k="Predicción:" v={x.prediction} /><KV k="Qué pasó:" v={x.outcome} /><KV k="Reflexión:" v={x.reflection} />
        </li>
      ))}
    </ul>
  );
}

function AnxietyChart({ area }) {
  const { state } = useStore();
  const logs = socialLogs(state, area).filter((x) => x.before != null || x.after != null).slice(-12);
  return <BarChart title="Ansiedad antes y después (últimos 12 retos)" series={[{ name: 'Antes', s: 1 }, { name: 'Después', s: 2 }]} yMax={10}
    data={logs.map((x, i) => ({ x: x.id, label: `${fmtShort(x.date)} · ${x.title}`, short: fmtShort(x.date), values: [x.before ?? 0, x.after ?? 0] }))} emptyText="Registra la ansiedad en tus retos para ver esta gráfica." />;
}

// ---------- Social ----------
export function Social({ sub }) {
  const { state, update } = useStore();
  const nav = useNav();
  const tab = sub || 'escalera';
  const rec = recommendedSocialLevel(state);
  const logs = socialLogs(state);
  const [q, setQ] = useState(() => LIB.RANDOM_QUESTIONS[Math.floor(Math.random() * LIB.RANDOM_QUESTIONS.length)]);
  const [cust, setCust] = useState({ t: '', lvl: 3 });
  const all = [...LIB.SOCIAL_CHALLENGES, ...state.customChallenges];
  return (
    <div className="stack">
      <PageHead title="Confianza social" sub="Retos progresivos para hablar con más naturalidad. La exposición funciona mejor con ansiedad moderada y repetición." />
      <div className="stats">
        <Stat label="Nivel recomendado" value={rec.lvl} sub={rec.reason} />
        <Stat label="Retos sociales registrados" value={logs.length} />
        <Stat label="Ansiedad media antes" value={avg(logs.map((x) => x.before))?.toFixed(1) ?? '–'} />
        <Stat label="Ansiedad media después" value={avg(logs.map((x) => x.after))?.toFixed(1) ?? '–'} />
      </div>
      <Tabs tabs={[{ k: 'escalera', t: 'Escalera de retos' }, { k: 'registro', t: 'Mis registros' }, { k: 'mis-retos', t: 'Mi jerarquía' }, { k: 'preguntas', t: 'Preguntas al azar' }]} value={tab} onChange={(k) => nav('social/' + k)} />
      {tab === 'escalera' && <ChallengeLadder list={all} area="social" recLvl={rec.lvl} />}
      {tab === 'registro' && <><AnxietyChart area="social" /><Card><LogsList area="social" /></Card></>}
      {tab === 'mis-retos' && (
        <Card title="Mi jerarquía de exposición" sub="Añade tus propias situaciones con el nivel que te generan (1 leve · 5 intensa). Aparecerán en la escalera.">
          <div className="row gap wrap">
            <input className="input grow" value={cust.t} placeholder="Situación (p. ej. preguntar en el laboratorio)" onChange={(e) => setCust({ ...cust, t: e.target.value })} />
            <select className="input" value={cust.lvl} onChange={(e) => setCust({ ...cust, lvl: Number(e.target.value) })}>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>Nivel {n}</option>)}</select>
            <Btn kind="primary" onClick={() => { if (!cust.t.trim()) return; update((s) => { s.customChallenges.push({ id: 'c-' + uid(), lvl: cust.lvl, t: cust.t.trim(), obj: 'Reto personal de tu jerarquía.', cat: 'natural' }); }); setCust({ t: '', lvl: cust.lvl }); }}>Añadir</Btn>
          </div>
          {!state.customChallenges.length ? <Empty>Aún no has añadido situaciones.</Empty> : (
            <ul className="logs">{state.customChallenges.map((c) => <li key={c.id} className="log row between"><span><Tag tone="lvl">Nivel {c.lvl}</Tag> {c.t}</span><Btn small onClick={() => update((s) => { s.customChallenges = s.customChallenges.filter((x) => x.id !== c.id); })}>Eliminar</Btn></li>)}</ul>
          )}
        </Card>
      )}
      {tab === 'preguntas' && (
        <Card title="Responder sin borrador" sub="Responde en voz alta en menos de 3 segundos. No hay respuestas buenas: solo practicar hablar sin filtrar.">
          <p className="bigq">{q}</p>
          <Btn kind="primary" onClick={() => setQ(LIB.RANDOM_QUESTIONS[Math.floor(Math.random() * LIB.RANDOM_QUESTIONS.length)])}>Nueva pregunta</Btn>
        </Card>
      )}
    </div>
  );
}

// ---------- Autoestima y autonomía ----------
const SELF_EX = [
  { k: 'valor', t: 'Separar mi valor de mis resultados', d: 'Si tu valor depende de rendir, cada fallo es una amenaza.', q: '¿Qué valoro de las personas que quiero que no tenga que ver con sus resultados? ¿Me aplico lo mismo?' },
  { k: 'criterio', t: 'Desarrollar un criterio propio', d: 'Tu criterio se construye decidiendo y revisando, no consultando.', q: 'Tres cosas que sé que me gustan o me importan, aunque a otros no:' },
  { k: 'dialogo', t: 'Trabajar mi diálogo interno', d: 'Cambia el tono, no el estándar: de crítico a buen entrenador.', q: 'Frase de mi crítico → cómo lo diría un buen entrenador:' },
  { k: 'comparar', t: 'Reducir las comparaciones', d: 'Comparas tu interior con el exterior de los demás.', q: '¿Con quién me he comparado? ¿Qué información me falta? ¿Qué necesidad había detrás?' },
  { k: 'imperf', t: 'Aceptar mis imperfecciones', d: 'Las imperfecciones conviven con tus cualidades: «y también».', q: 'Una imperfección mía… y también soy alguien que…' },
  { k: 'demostrar', t: '«Tengo que demostrar que valgo»', d: 'Flecha descendente: ¿qué significaría sobre mí si…?', q: 'Si no demuestro nada hoy, ¿qué temo que signifique? ¿Y eso qué significaría?' },
];

export function SelfModule({ sub }) {
  const nav = useNav();
  const tab = sub || 'decisiones';
  return (
    <div className="stack">
      <PageHead title="Autoestima y autonomía" sub="Tu valor no depende de tus resultados ni de la aprobación de otros." />
      <Tabs tabs={[{ k: 'decisiones', t: 'Decisiones' }, { k: 'fortalezas', t: 'Fortalezas' }, { k: 'avances', t: 'Mis avances' }, { k: 'ejercicios', t: 'Ejercicios' }]} value={tab} onChange={(k) => nav('autoestima/' + k)} />
      {tab === 'decisiones' && <Decisions />}
      {tab === 'fortalezas' && (
        <LogTool listKey="strengths" title="Inventario de fortalezas" sub="Cada fortaleza con una evidencia concreta (una situación real), no un elogio."
          schema={[{ k: 'name', label: 'Fortaleza', type: 'line', ph: 'Curiosidad, constancia, sensibilidad musical, humor…' }, { k: 'evidence', label: 'Evidencia: ¿cuándo la usaste?', rows: 2 }]}
          validate={(d) => (!d.name ? 'Escribe la fortaleza.' : null)}
          renderItem={(x) => <div><p><b>{x.name}</b></p><p className="small">{x.evidence}</p></div>} />
      )}
      {tab === 'avances' && (
        <LogTool listKey="wins" title="Reconocer mis avances" sub="Registra lo que has hecho (no solo lo que ha salido bien): actuar a pesar del miedo también es un avance."
          schema={[{ k: 'text', label: 'Avance', rows: 2, ph: 'Hoy he preguntado en clase sin prepararlo.' }, { k: 'area', label: 'Ámbito', type: 'chips', multi: false, options: ['Social', 'Universidad', 'Música', 'Autoestima', 'Decisiones', 'Mente', 'Relaciones afectivas'] }]}
          validate={(d) => (!d.text ? 'Escribe el avance.' : null)}
          renderItem={(x) => <div><p>{x.text}</p>{x.area && <Tag>{x.area}</Tag>}</div>} />
      )}
      {tab === 'ejercicios' && <SelfExercises />}
    </div>
  );
}

function SelfExercises() {
  const { state, update } = useStore();
  const ex = state.selfEx || {};
  return (
    <div className="stack">
      {SELF_EX.map((e) => (
        <Card key={e.k} title={e.t} sub={e.d}>
          <Field label={e.q}><Text value={ex[e.k]} onChange={(v) => update((s) => { s.selfEx = { ...(s.selfEx || {}), [e.k]: v }; })} rows={4} /></Field>
          <p className="muted small">Se guarda automáticamente. Vuelve a este ejercicio cuando lo necesites y reescríbelo.</p>
        </Card>
      ))}
    </div>
  );
}

function Decisions() {
  const { state } = useStore();
  const list = state.decisions;
  const decided = list.filter((d) => d.final);
  const alone = decided.filter((d) => !(d.external || '').trim()).length;
  const changed = decided.filter((d) => d.changed === 'si').length;
  return (
    <LogTool listKey="decisions" title="Registro de decisiones" sub="Escribe tu opinión ANTES de consultar. Así verás si la opinión externa te aporta información o solo tranquilidad."
      schema={[
        { k: 'decision', label: '¿Qué decisión quiero tomar?', type: 'line' },
        { k: 'importance', label: 'Importancia (0-10)', type: 'slider' },
        { k: 'initial', label: '¿Qué pienso inicialmente? ¿Por qué?', rows: 2 },
        { k: 'values', label: '¿Qué opción encaja mejor con mis valores?', rows: 2 },
        { k: 'external', label: 'Opiniones externas recibidas (vacío si no he consultado)', rows: 2 },
        { k: 'askType', label: '¿Qué buscaba al consultar?', type: 'chips', multi: false, options: [{ k: 'info', t: 'Información' }, { k: 'tranq', t: 'Tranquilidad / permiso' }], when: (v) => (v.external || '').trim() },
        { k: 'final', label: '¿Qué he decidido finalmente?', rows: 2 },
        { k: 'changed', label: '¿Cambió mi decisión respecto a la inicial?', type: 'chips', multi: false, options: [{ k: 'no', t: 'No' }, { k: 'si', t: 'Sí' }], when: (v) => v.final },
        { k: 'learning', label: '¿Qué he aprendido de esta decisión?', rows: 2 },
      ]}
      validate={(d) => (!d.decision ? 'Escribe la decisión.' : null)}
      renderItem={(x) => (
        <div>
          <p><b>{x.decision}</b> {x.final ? <Tag tone="ok">Decidida</Tag> : <Tag>Pendiente</Tag>} {(x.external || '').trim() ? <Tag>Consultada{x.askType === 'tranq' ? ' (tranquilidad)' : x.askType === 'info' ? ' (información)' : ''}</Tag> : <Tag tone="ok">Sin consultar</Tag>}</p>
          <KV k="Inicial:" v={x.initial} /><KV k="Opiniones:" v={x.external} /><KV k="Final:" v={x.final} /><KV k="Aprendizaje:" v={x.learning} />
        </div>
      )}>
      <div className="stats">
        <Stat label="Decisiones registradas" value={list.length} />
        <Stat label="Tomadas sin consultar" value={decided.length ? `${alone}/${decided.length}` : '–'} />
        <Stat label="Cambiaron tras consultar" value={decided.length ? changed : '–'} sub="Si casi nunca cambian, la consulta suele ser tranquilización." />
      </div>
    </LogTool>
  );
}

// ---------- Universidad ----------
export function Uni({ sub }) {
  const { state, update } = useStore();
  const nav = useNav();
  const tab = sub || 'objetivos';
  const wk = weekStart(todayKey());
  const goals = state.uniGoals[wk] || [];
  const [g, setG] = useState('');
  const setGoals = (fn) => update((s) => { s.uniGoals[wk] = fn(s.uniGoals[wk] || []); });
  const studyMin = state.study.filter((x) => weekStart(x.date) === wk).reduce((a, x) => a + (Number(x.minutes) || 0), 0);
  const prevWeeks = Object.keys(state.uniGoals).filter((k) => k !== wk).sort().reverse().slice(0, 4);
  return (
    <div className="stack">
      <PageHead title="Universidad" sub="Aplica el programa a tu rendimiento académico: objetivos de acción, menos perfeccionismo y más participación." />
      <div className="stats">
        <Stat label="Objetivos de la semana" value={`${goals.filter((x) => x.done).length}/${goals.length}`} />
        <Stat label="Minutos de estudio (semana)" value={studyMin} />
        <Stat label="Retos de clase" value={socialLogs(state, 'uni').length} />
      </div>
      <Tabs tabs={[{ k: 'objetivos', t: 'Objetivos semanales' }, { k: 'sesiones', t: 'Sesiones' }, { k: 'aprendizaje', t: 'Objetivos de aprendizaje' }, { k: 'retos', t: 'Retos en clase' }, { k: 'perfeccionismo', t: 'Perfeccionismo académico' }]} value={tab} onChange={(k) => nav('universidad/' + k)} />
      {tab === 'objetivos' && (
        <Card title={`Semana del ${fmtDate(wk)}`} sub="Entre 3 y 5 objetivos de acción («hacer 2 ejercicios del tema 4»), no de resultado.">
          <div className="row gap">
            <input className="input grow" value={g} placeholder="Nuevo objetivo" onChange={(e) => setG(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && g.trim()) { setGoals((l) => [...l, { id: uid(), t: g.trim(), done: false }]); setG(''); } }} />
            <Btn kind="primary" onClick={() => { if (g.trim()) { setGoals((l) => [...l, { id: uid(), t: g.trim(), done: false }]); setG(''); } }}>Añadir</Btn>
          </div>
          {goals.length > 5 && <p className="note small">Tienes más de 5 objetivos. ¿Son realistas para esta semana? Menos y cumplidos suele funcionar mejor.</p>}
          {!goals.length ? <Empty>Sin objetivos esta semana.</Empty> : (
            <ul className="checklist">{goals.map((x) => (
              <li key={x.id}><label className="check"><input type="checkbox" checked={x.done} onChange={(e) => setGoals((l) => l.map((y) => (y.id === x.id ? { ...y, done: e.target.checked } : y)))} /> <span className={cx(x.done && 'strike')}>{x.t}</span></label>
                <Btn small onClick={() => setGoals((l) => l.filter((y) => y.id !== x.id))} aria-label="Eliminar">✕</Btn></li>
            ))}</ul>
          )}
          {prevWeeks.length > 0 && <Collapse title="Semanas anteriores">{prevWeeks.map((k) => <p key={k} className="small">{fmtDate(k)}: {(state.uniGoals[k] || []).filter((x) => x.done).length}/{(state.uniGoals[k] || []).length} cumplidos</p>)}</Collapse>}
        </Card>
      )}
      {tab === 'sesiones' && (
        <LogTool listKey="study" title="Registrar sesión de estudio"
          schema={[
            { k: 'subject', label: 'Asignatura', type: 'line' },
            { k: 'minutes', label: 'Minutos', type: 'number' },
            { k: 'mode', label: 'Tipo de sesión', type: 'chips', multi: false, options: [{ k: 'borrador', t: 'Borrador (producir sin corregir)' }, { k: 'repaso', t: 'Repaso' }, { k: 'ejercicios', t: 'Ejercicios' }, { k: 'revision', t: 'Revisión final' }] },
            { k: 'focus', label: 'Concentración (0-10)', type: 'slider' },
            { k: 'perf', label: 'Perfeccionismo durante la sesión (0-10)', type: 'slider' },
            { k: 'note', label: '¿Qué ha funcionado? ¿Qué te ha frenado?', rows: 2 },
          ]}
          validate={(d) => (!d.minutes ? 'Indica los minutos.' : null)}
          renderItem={(x) => <div><p><b>{x.subject || 'Sesión'}</b> · {x.minutes} min {x.mode && <Tag>{x.mode}</Tag>}</p>{x.perf != null && <p className="small">Concentración {x.focus ?? '–'} · Perfeccionismo {x.perf}</p>}<KV k="Nota:" v={x.note} /></div>} />
      )}
      {tab === 'aprendizaje' && (
        <LogTool listKey="learning" title="Objetivos de aprendizaje" sub="Qué quieres entender o dominar, independientemente de la nota."
          schema={[{ k: 'goal', label: 'Objetivo', type: 'line', ph: 'Entender las integrales por partes' }, { k: 'subject', label: 'Asignatura', type: 'line' }, { k: 'status', label: 'Estado', type: 'chips', multi: false, options: ['Pendiente', 'En marcha', 'Conseguido'] }, { k: 'note', label: 'Cómo sabré que lo he aprendido', rows: 2 }]}
          validate={(d) => (!d.goal ? 'Escribe el objetivo.' : null)}
          renderItem={(x) => <div><p><b>{x.goal}</b> {x.status && <Tag tone={x.status === 'Conseguido' ? 'ok' : ''}>{x.status}</Tag>}</p><KV k="Asignatura:" v={x.subject} /><KV k="Criterio:" v={x.note} /></div>} />
      )}
      {tab === 'retos' && <><ChallengeLadder list={LIB.UNI_CHALLENGES} area="uni" /><AnxietyChart area="uni" /></>}
      {tab === 'perfeccionismo' && (
        <div className="grid2">
          <Card title="Versión fea primero"><Steps steps={['Elige la tarea que pospones.', 'Pon 25 minutos.', 'Produce sin borrar ni corregir.', 'Corrige en otra sesión distinta.']} /></Card>
          <Card title="Define «suficiente»"><Steps steps={['Antes de empezar, escribe qué es «suficiente» para esta tarea.', 'Pon un límite de tiempo.', 'Al llegar, entrega o cierra.', 'Anota la consecuencia real.']} /></Card>
          <Card title="El estándar del amigo"><Steps steps={['¿Qué le exigirías a un compañero/a en esta tarea?', 'Aplícate ese mismo estándar.', 'Nota la diferencia de ansiedad.']} /></Card>
          <Card title="Separar nota y valor"><Steps steps={['Tras un examen, escribe: qué hice, qué aprendí, qué cambiaré.', 'Escribe: «una nota mide una prueba, no a mí».', 'Aplica el protocolo de cierre de errores.']} /></Card>
        </div>
      )}
    </div>
  );
}

// ---------- Música ----------
const RESTRICTIONS = ['Solo 3 notas', 'Solo un acorde', 'Solo ritmo, sin melodía', 'Máximo 2 minutos', 'Tocar lo más lento posible', 'Empieza por la nota «equivocada»', 'Inventa una melodía para tu día', 'Imita un sonido de la calle', 'Solo cuerdas/teclas graves', 'Responde a una frase con otra frase', 'Toca como si nadie pudiera escuchar', 'Cambia de tonalidad cada 30 segundos'];

export function Music({ sub }) {
  const { state } = useStore();
  const nav = useNav();
  const tab = sub || 'sesiones';
  const [r, setR] = useState(RESTRICTIONS[0]);
  const exp = state.musicSessions.filter((x) => x.mode === 'exploracion').reduce((a, x) => a + (Number(x.minutes) || 0), 0);
  const perf = state.musicSessions.filter((x) => x.mode === 'perfeccionamiento').reduce((a, x) => a + (Number(x.minutes) || 0), 0);
  return (
    <div className="stack">
      <PageHead title="Música y creatividad" sub="Separa crear (explorar) de evaluar (perfeccionar). Son mentalidades distintas." />
      <div className="stats">
        <Stat label="Minutos de exploración" value={exp} />
        <Stat label="Minutos de perfeccionamiento" value={perf} />
        <Stat label="Ideas registradas" value={state.musicIdeas.length} />
        <Stat label="Retos creativos" value={socialLogs(state, 'musica').length} />
      </div>
      <Tabs tabs={[{ k: 'sesiones', t: 'Sesiones' }, { k: 'ideas', t: 'Ideas' }, { k: 'improvisar', t: 'Improvisación libre' }, { k: 'retos', t: 'Retos creativos' }]} value={tab} onChange={(k) => nav('musica/' + k)} />
      {tab === 'sesiones' && (
        <LogTool listKey="musicSessions" title="Registrar sesión de práctica"
          intro={<p className="muted small"><b>Exploración:</b> no hay errores, solo material; prohibido corregir. <b>Perfeccionamiento:</b> un objetivo concreto (un pasaje, un tempo) y feedback deliberado.</p>}
          schema={[
            { k: 'mode', label: 'Tipo de sesión', type: 'chips', multi: false, options: [{ k: 'exploracion', t: 'Exploración' }, { k: 'perfeccionamiento', t: 'Perfeccionamiento' }] },
            { k: 'minutes', label: 'Minutos', type: 'number' },
            { k: 'instrument', label: 'Instrumento / voz', type: 'line' },
            { k: 'goal', label: 'Objetivo concreto', type: 'line', when: (v) => v.mode === 'perfeccionamiento' },
            { k: 'judge', label: 'Veces que apareció la voz evaluadora', type: 'number', when: (v) => v.mode === 'exploracion' },
            { k: 'enjoy', label: 'Disfrute (0-10)', type: 'slider' },
            { k: 'note', label: 'Notas', rows: 2 },
          ]}
          validate={(d) => (!d.mode ? 'Elige el tipo de sesión.' : !d.minutes ? 'Indica los minutos.' : null)}
          renderItem={(x) => <div><p><b>{x.mode === 'exploracion' ? 'Exploración' : 'Perfeccionamiento'}</b> · {x.minutes} min {x.instrument && `· ${x.instrument}`}</p><p className="small">{x.enjoy != null && `Disfrute ${x.enjoy}/10`}{x.judge != null && x.judge !== '' && ` · Voz evaluadora ${x.judge}×`}</p><KV k="Objetivo:" v={x.goal} /><KV k="Notas:" v={x.note} /></div>} />
      )}
      {tab === 'ideas' && (
        <LogTool listKey="musicIdeas" title="Nueva idea musical" sub="Registra ideas sin juzgarlas. Una idea pequeña sigue siendo una idea."
          schema={[{ k: 'title', label: 'Nombre (sin juicio: «idea 7», «riff del martes»)', type: 'line' }, { k: 'desc', label: 'Descripción (acordes, ritmo, sensación, dónde está grabada)', rows: 3 }, { k: 'status', label: 'Estado', type: 'chips', multi: false, options: ['Semilla', 'Explorando', 'Desarrollando', 'Compartida'] }]}
          validate={(d) => (!d.title && !d.desc ? 'Escribe algo de la idea.' : null)}
          renderItem={(x) => <div><p><b>{x.title || 'Idea'}</b> {x.status && <Tag>{x.status}</Tag>}</p><p className="small">{x.desc}</p></div>} />
      )}
      {tab === 'improvisar' && (
        <Card title="Improvisación libre con restricción" sub="Las restricciones liberan: con pocas opciones no hay nada que evaluar.">
          <p className="bigq">{r}</p>
          <div className="row gap"><Btn kind="primary" onClick={() => setR(RESTRICTIONS[Math.floor(Math.random() * RESTRICTIONS.length)])}>Otra restricción</Btn><Btn onClick={() => nav('musica/sesiones')}>Registrar sesión →</Btn></div>
          <Steps steps={['Pon un temporizador (5-20 min).', 'Toca sin parar; si te equivocas, conviértelo en la siguiente nota.', 'Si aparece el juicio, dilo («juicio») y sigue.', 'Al acabar, registra la sesión como «Exploración».']} />
        </Card>
      )}
      {tab === 'retos' && <><ChallengeLadder list={LIB.MUSIC_CHALLENGES} area="musica" /><AnxietyChart area="musica" /></>}
    </div>
  );
}
