import React, { useEffect, useRef, useState } from 'react';
import { useStore, LIB, todayKey, uid, fmtDate } from '../store.js';
import { Card, Btn, Tabs, Steps, Tag, Empty, Field, Text, Slider, Chips, cx } from '../ui.jsx';
import { LogTool, KV, PageHead, useNav } from './common.jsx';

const TABS = [
  { k: 'temas', t: 'Temas' }, { k: 'pensamientos', t: 'Registro de pensamientos' }, { k: 'defusion', t: 'Defusión' },
  { k: 'mindfulness', t: 'Atención plena' }, { k: 'aceptacion', t: 'Aceptación' }, { k: 'problema', t: '¿Real o hipotético?' },
  { k: 'preocupacion', t: 'Preocupación pospuesta' }, { k: 'distorsiones', t: 'Distorsiones' },
];

export function Mind({ sub }) {
  const nav = useNav();
  const tab = sub || 'temas';
  return (
    <div className="stack">
      <PageHead title="Mente y sobrepensamiento" sub="Herramientas de TCC y ACT. Los pensamientos son hipótesis, no hechos." />
      <Tabs tabs={TABS} value={tab} onChange={(k) => nav('mente/' + k)} />
      {tab === 'temas' && <Topics />}
      {tab === 'pensamientos' && <ThoughtRecord />}
      {tab === 'defusion' && <Defusion />}
      {tab === 'mindfulness' && <Mindfulness />}
      {tab === 'aceptacion' && <Acceptance />}
      {tab === 'problema' && <Problem />}
      {tab === 'preocupacion' && <Worry />}
      {tab === 'distorsiones' && <Distortions />}
    </div>
  );
}

function Topics() {
  const nav = useNav();
  return (
    <div className="grid2">
      {LIB.TOPICS.map((t) => (
        <Card key={t.k} title={t.t}>
          <p>{t.d}</p>
          <p className="tip-line small"><b>Prueba:</b> {t.tip}</p>
          <div className="row gap-s wrap">
            {t.tools.map((k) => (
              <Btn small key={k} onClick={() => nav(k === 'decisiones' ? 'autoestima/decisiones' : k === 'social' ? 'social' : k === 'diario' ? 'diario' : 'mente/' + k)}>{LIB.TOOLS[k].t} →</Btn>
            ))}
          </div>
        </Card>
      ))}
    </div>
  );
}

const distOpts = LIB.DISTORTIONS.map((d) => ({ k: d.k, t: d.t }));
const distName = (k) => LIB.DISTORTIONS.find((d) => d.k === k)?.t || k;

function ThoughtRecord() {
  const schema = [
    { k: 'situation', label: '1. Situación', ph: '¿Dónde, cuándo, con quién?', rows: 2 },
    { k: 'fact', label: '2. Hecho observable', hint: 'Lo que grabaría una cámara, sin interpretación.', rows: 2 },
    { k: 'emotions', label: '3. Emociones', type: 'chips', options: LIB.EMOTIONS },
    { k: 'intensity', label: 'Intensidad de la emoción', type: 'slider' },
    { k: 'thought', label: '4. Pensamiento automático', ph: '¿Qué pasó por tu mente?', rows: 2 },
    { k: 'belief', label: '¿Cuánto te lo crees? (0-10)', type: 'slider' },
    { k: 'dist', label: '5. Distorsiones que reconoces', type: 'chips', options: distOpts },
    { k: 'for', label: '6. Evidencia a favor (hechos, no sensaciones)', rows: 2 },
    { k: 'against', label: '7. Evidencia en contra', hint: '¿Qué diría un amigo/a? ¿Ha pasado otras veces?', rows: 2 },
    { k: 'alt', label: '8. Pensamiento alternativo más equilibrado', rows: 2 },
    { k: 'beliefAfter', label: 'Credibilidad del pensamiento original ahora (0-10)', type: 'slider' },
    { k: 'intensityAfter', label: 'Intensidad de la emoción ahora', type: 'slider' },
  ];
  return (
    <LogTool listKey="thoughts" title="Registro de pensamientos" sub="Distingue hecho, pensamiento y emoción. No hace falta completar todo de una vez."
      schema={schema} validate={(d) => (!d.thought ? 'Escribe al menos el pensamiento automático.' : null)}
      renderItem={(x) => (
        <div>
          <p><b>{x.thought}</b></p>
          <KV k="Situación:" v={x.situation} /><KV k="Hecho:" v={x.fact} />
          <KV k="Emociones:" v={(x.emotions || []).map((e) => e + (x.intensity != null ? '' : '')).join(', ')} />
          {x.intensity != null && <KV k="Intensidad:" v={`${x.intensity}${x.intensityAfter != null ? ' → ' + x.intensityAfter : ''}`} />}
          {x.belief != null && <KV k="Credibilidad:" v={`${x.belief}${x.beliefAfter != null ? ' → ' + x.beliefAfter : ''}`} />}
          <KV k="Distorsiones:" v={(x.dist || []).map(distName)} />
          <KV k="Alternativa:" v={x.alt} />
        </div>
      )} />
  );
}

function Defusion() {
  const { state } = useStore();
  const d = state.drafts.defusions || {};
  const th = (d.thought || '…').replace(/\.$/, '');
  const intro = (
    <div className="guide">
      <p>No intentes discutir ni eliminar el pensamiento. Practica cambiar tu relación con él:</p>
      <ol className="steps">
        <li>Escribe el pensamiento tal cual y puntúa cuánto te engancha.</li>
        <li>Léelo así: <i>«Estoy teniendo el pensamiento de que {th}».</i></li>
        <li>Y ahora: <i>«Me doy cuenta de que estoy teniendo el pensamiento de que {th}».</i></li>
        <li>Dilo en voz alta muy despacio, o con la melodía de «Cumpleaños feliz», o con voz de dibujo animado. Nota qué cambia.</li>
        <li>Ponle nombre a la historia («la historia de demostrar que valgo») y agradece a tu mente: «gracias, mente».</li>
        <li>Elige una acción coherente con tus valores, aunque el pensamiento siga ahí.</li>
      </ol>
    </div>
  );
  return (
    <LogTool listKey="defusions" title="Defusión cognitiva (ACT)" intro={intro}
      schema={[
        { k: 'thought', label: 'Pensamiento', type: 'line', ph: 'Tengo que demostrar que valgo' },
        { k: 'before', label: 'Cuánto me engancha antes (0-10)', type: 'slider' },
        { k: 'story', label: 'Nombre de la historia', type: 'line', ph: 'La historia de…' },
        { k: 'after', label: 'Cuánto me engancha después (0-10)', type: 'slider' },
        { k: 'action', label: 'Acción que elijo a pesar del pensamiento', type: 'line' },
      ]}
      validate={(x) => (!x.thought ? 'Escribe el pensamiento.' : null)}
      renderItem={(x) => (<div><p><b>«{x.thought}»</b></p><KV k="Historia:" v={x.story} />{x.before != null && <KV k="Enganche:" v={`${x.before}${x.after != null ? ' → ' + x.after : ''}`} />}<KV k="Acción:" v={x.action} /></div>)} />
  );
}

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.frequency.value = 528; o.connect(g); g.connect(ctx.destination);
    g.gain.setValueAtTime(0.0001, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 2.5);
    o.start(); o.stop(ctx.currentTime + 2.6);
  } catch (e) {}
}

function Mindfulness() {
  const { state, update } = useStore();
  const [prac, setPrac] = useState('resp');
  const [mins, setMins] = useState(5);
  const [left, setLeft] = useState(null);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(null);
  const [note, setNote] = useState('');
  const [returns, setReturns] = useState(null);
  const start = useRef(0);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      const l = Math.max(0, mins * 60 - Math.floor((Date.now() - start.current) / 1000));
      setLeft(l);
      if (l === 0) { setRunning(false); setFinished(mins); beep(); }
    }, 250);
    return () => clearInterval(t);
  }, [running, mins]);
  const p = LIB.MINDFUL_PRACTICES.find((x) => x.k === prac);
  const total = mins * 60;
  const elapsed = left == null ? 0 : total - left;
  const stepIdx = Math.min(p.g.length - 1, Math.floor((elapsed / total) * p.g.length));
  const stop = () => { setRunning(false); setFinished(Math.max(1, Math.round(elapsed / 60))); };
  const save = () => {
    update((s) => { s.mindful.push({ id: uid(), date: todayKey(), at: new Date().toISOString(), practice: p.t, minutes: finished, returns, note }); });
    setFinished(null); setLeft(null); setNote(''); setReturns(null);
  };
  const list = [...state.mindful].reverse();
  const totalMin = state.mindful.reduce((a, x) => a + (x.minutes || 0), 0);
  return (
    <div className="stack">
      <Card title="Temporizador de atención plena" sub="No se trata de dejar la mente en blanco: cada vez que notas que te has ido y vuelves, has hecho una repetición.">
        <Chips multi={false} options={LIB.MINDFUL_PRACTICES.map((x) => ({ k: x.k, t: x.t }))} value={prac} onChange={(v) => !running && setPrac(v || 'resp')} />
        <Chips multi={false} options={[3, 5, 8, 10, 15, 20].map((n) => ({ k: n, t: n + ' min' }))} value={mins} onChange={(v) => !running && setMins(v || 5)} />
        <div className="timer">
          <div className="timer-ring" style={{ '--p': left == null ? 0 : elapsed / total }}>
            <span>{left == null ? `${mins}:00` : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`}</span>
          </div>
          <p className="timer-guide">{running || left != null ? p.g[stepIdx] : p.g[0]}</p>
          <div className="row gap">
            {!running && finished == null && <Btn kind="primary" onClick={() => { start.current = Date.now(); setLeft(total); setRunning(true); }}>Empezar</Btn>}
            {running && <Btn onClick={stop}>Terminar ahora</Btn>}
          </div>
        </div>
        {finished != null && (
          <div className="stack-s">
            <p><b>Práctica terminada ({finished} min).</b></p>
            <Slider label="¿Cuántas veces volviste? (aprox., 0-10+)" value={returns} onChange={setReturns} />
            <Field label="Nota (opcional)"><Text value={note} onChange={setNote} rows={2} /></Field>
            <Btn kind="primary" onClick={save}>Guardar práctica</Btn>
          </div>
        )}
      </Card>
      <Card title={`Prácticas (${state.mindful.length}) · ${totalMin} min en total`}>
        {!list.length ? <Empty>Aún no hay prácticas registradas.</Empty> : (
          <ul className="logs">{list.slice(0, 20).map((x) => <li key={x.id} className="log"><div className="log-h"><Tag>{fmtDate(x.date)}</Tag><span className="small">{x.practice} · {x.minutes} min</span></div>{x.note && <p className="small">{x.note}</p>}</li>)}</ul>
        )}
      </Card>
    </div>
  );
}

function Acceptance() {
  const intro = (
    <div className="guide">
      <p>La aceptación (ACT) no es resignarse ni que te guste la emoción: es dejar de luchar contra ella para poder actuar. Recorre estos pasos (3-5 min):</p>
      <Steps steps={[
        'Observa: ¿dónde notas la emoción en el cuerpo? Descríbela como un científico (forma, temperatura, movimiento).',
        'Respira hacia esa zona, lentamente, como si el aire la rodeara.',
        'Haz espacio: imagina que te expandes alrededor de la sensación, sin intentar quitarla.',
        'Permite: «no me gusta, pero puedo tenerla». Puedes ponerle nombre: «aquí está la ansiedad».',
        'Pregunta: ¿qué haría ahora si esta emoción pudiera acompañarme? Hazlo.',
      ]} />
    </div>
  );
  return (
    <LogTool listKey="acceptance" draftKey="acceptance" title="Aceptación emocional" intro={intro}
      schema={[
        { k: 'emotion', label: 'Emoción', type: 'chips', options: LIB.EMOTIONS, multi: false },
        { k: 'body', label: '¿Dónde la notas en el cuerpo?', type: 'line' },
        { k: 'before', label: 'Lucha contra la emoción antes (0-10)', type: 'slider' },
        { k: 'after', label: 'Lucha contra la emoción después (0-10)', type: 'slider' },
        { k: 'action', label: 'Acción que he elegido', type: 'line' },
      ]}
      renderItem={(x) => (<div><p><b>{x.emotion || 'Emoción'}</b>{x.body ? ` · ${x.body}` : ''}</p>{x.before != null && <KV k="Lucha:" v={`${x.before}${x.after != null ? ' → ' + x.after : ''}`} />}<KV k="Acción:" v={x.action} /></div>)} />
  );
}

function Problem() {
  const { update } = useStore();
  return (
    <LogTool listKey="problems" title="¿Problema real o preocupación hipotética?"
      intro={<p className="muted small">Un problema real está ocurriendo ahora y admite una acción. Una preocupación hipotética empieza por «¿y si…?» y no puedes hacer nada ahora. Cada una necesita una respuesta distinta.</p>}
      schema={[
        { k: 'worry', label: 'Preocupación', type: 'line', ph: '¿Y si suspendo el examen del jueves?' },
        { k: 'now', label: '¿Trata sobre algo que está pasando ahora (no un «y si»)?', type: 'chips', multi: false, options: [{ k: 'si', t: 'Sí' }, { k: 'no', t: 'No, es un «y si»' }] },
        { k: 'can', label: '¿Puedo hacer algo concreto al respecto ahora o pronto?', type: 'chips', multi: false, options: [{ k: 'si', t: 'Sí' }, { k: 'no', t: 'No' }], when: (v) => v.now === 'si' },
        { k: 'step', label: 'Siguiente paso más pequeño posible', type: 'line', when: (v) => v.now === 'si' && v.can === 'si', ph: 'Enviar un correo a…' },
        { k: 'when', label: '¿Cuándo?', type: 'date', when: (v) => v.now === 'si' && v.can === 'si' },
        { k: 'release', label: 'Cómo voy a soltarla', type: 'chips', multi: false, when: (v) => v.now === 'no' || v.can === 'no', options: [{ k: 'defusion', t: 'Defusión' }, { k: 'atencion', t: 'Volver a los sentidos' }, { k: 'posponer', t: 'Posponerla a mi hora' }, { k: 'aceptar', t: 'Aceptar la incertidumbre' }] },
      ]}
      validate={(d) => (!d.worry ? 'Escribe la preocupación.' : !d.now ? 'Responde la primera pregunta.' : null)}
      transform={(d) => ({ ...d, type: d.now === 'si' && d.can === 'si' ? 'real' : 'hipotetica' })}
      renderItem={(x) => (
        <div>
          <p><b>{x.worry}</b> <Tag tone={x.type === 'real' ? 'ok' : ''}>{x.type === 'real' ? 'Problema real' : 'Hipotética / fuera de control'}</Tag></p>
          {x.type === 'real' ? (
            <label className="check"><input type="checkbox" checked={!!x.stepDone} onChange={(e) => update((s) => { const i = s.problems.findIndex((p) => p.id === x.id); s.problems[i].stepDone = e.target.checked; })} /> Paso: {x.step || '—'}{x.when ? ` (${fmtDate(x.when)})` : ''}</label>
          ) : <KV k="Respuesta:" v={{ defusion: 'Defusión', atencion: 'Volver a los sentidos', posponer: 'Posponer', aceptar: 'Aceptar la incertidumbre' }[x.release]} />}
        </div>
      )} />
  );
}

function Worry() {
  const { state, update } = useStore();
  const [txt, setTxt] = useState('');
  const time = state.profile.worryTime || '19:00';
  const pending = state.worries.filter((w) => !w.status);
  const add = () => { if (!txt.trim()) return; update((s) => { s.worries.push({ id: uid(), date: todayKey(), at: new Date().toISOString(), text: txt.trim() }); }); setTxt(''); };
  const mark = (id, status) => update((s) => { const w = s.worries.find((x) => x.id === id); w.status = status; w.reviewedAt = new Date().toISOString(); });
  const done = state.worries.filter((w) => w.status);
  const stats = { gone: done.filter((w) => w.status === 'ya-no').length, real: done.filter((w) => w.status === 'real').length, hip: done.filter((w) => w.status === 'suelto').length };
  return (
    <div className="stack">
      <Card title="Preocupación pospuesta" sub="Anota la preocupación en una línea, dite «la veré a mi hora» y vuelve a lo que hacías.">
        <div className="row gap wrap">
          <Field label="Mi hora de preocupación (15 min)"><input className="input" type="time" value={time} onChange={(e) => update((s) => { s.profile.worryTime = e.target.value; })} /></Field>
        </div>
        <div className="row gap">
          <input className="input grow" value={txt} placeholder="¿Y si…?" onChange={(e) => setTxt(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} aria-label="Nueva preocupación" />
          <Btn kind="primary" onClick={add}>Posponer</Btn>
        </div>
      </Card>
      <Card title={`A revisar a las ${time} (${pending.length})`} sub="En tu cita, revisa cada una. Al cumplirse los 15 minutos, cierra aunque queden.">
        {!pending.length ? <Empty>No hay preocupaciones pendientes.</Empty> : (
          <ul className="logs">
            {pending.map((w) => (
              <li key={w.id} className="log">
                <p>{w.text} <span className="muted small">· {fmtDate(w.date)}</span></p>
                <div className="row gap-s wrap">
                  <Btn small onClick={() => mark(w.id, 'ya-no')}>Ya no me importa</Btn>
                  <Btn small onClick={() => mark(w.id, 'real')}>Es real → buscar paso</Btn>
                  <Btn small onClick={() => mark(w.id, 'suelto')}>Hipotética: la suelto</Btn>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title="Lo que has aprendido posponiendo">
        {!done.length ? <Empty>Cuando revises preocupaciones verás aquí cuántas dejaron de importar.</Empty> : (
          <p>De {done.length} preocupaciones revisadas: <b>{stats.gone}</b> ya no importaban a tu hora, <b>{stats.real}</b> eran problemas reales y <b>{stats.hip}</b> eran hipotéticas.</p>
        )}
      </Card>
    </div>
  );
}

function Distortions() {
  const { state, update } = useStore();
  const mine = state.profile.myDistortions || [];
  const counts = {};
  state.thoughts.forEach((t) => (t.dist || []).forEach((d) => { counts[d] = (counts[d] || 0) + 1; }));
  return (
    <div className="grid2">
      {LIB.DISTORTIONS.map((d) => (
        <Card key={d.k} title={d.t} right={counts[d.k] ? <Tag>{counts[d.k]} en tus registros</Tag> : null} className={cx(mine.includes(d.k) && 'marked')}>
          <p>{d.d}</p>
          <p className="muted small">Ejemplo: {d.e}</p>
          <p className="small"><b>Pregunta útil:</b> {d.q}</p>
          <label className="check"><input type="checkbox" checked={mine.includes(d.k)} onChange={(e) => update((s) => { const m = new Set(s.profile.myDistortions || []); e.target.checked ? m.add(d.k) : m.delete(d.k); s.profile.myDistortions = [...m]; })} /> Me reconozco en esta</label>
        </Card>
      ))}
    </div>
  );
}
