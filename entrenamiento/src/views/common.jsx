import React, { useState } from 'react';
import { useStore, todayKey, uid, fmtDate } from '../store.js';
import { Btn, Card, SchemaForm, Empty, Tag } from '../ui.jsx';

export const NavCtx = React.createContext(() => {});
export const useNav = () => React.useContext(NavCtx);

// Hook para borradores persistentes (autoguardado de formularios).
export function useDraft(key, init = {}) {
  const { state, update } = useStore();
  const value = state.drafts[key] || init;
  const set = (v) => update((s) => { s.drafts[key] = v; });
  const clear = () => update((s) => { delete s.drafts[key]; });
  return [value, set, clear];
}

// Herramienta genérica: formulario con esquema + lista de registros.
export function LogTool({ listKey, draftKey, schema, title, sub, saveLabel = 'Guardar registro', validate, transform, renderItem, intro, emptyText = 'Aún no hay registros.', limit = 30, children, onSaved }) {
  const { state, update } = useStore();
  const [draft, setDraft, clear] = useDraft(draftKey || listKey);
  const [err, setErr] = useState('');
  const [editing, setEditing] = useState(null);
  const list = [...(state[listKey] || [])].sort((a, b) => (b.at || b.date || '').localeCompare(a.at || a.date || ''));
  const save = () => {
    const e = validate ? validate(draft) : null;
    if (e) { setErr(e); return; }
    setErr('');
    update((s) => {
      if (editing) {
        const i = s[listKey].findIndex((x) => x.id === editing);
        if (i >= 0) s[listKey][i] = { ...s[listKey][i], ...(transform ? transform(draft) : draft) };
      } else {
        s[listKey].push({ id: uid(), date: draft.date || todayKey(), at: new Date().toISOString(), ...(transform ? transform(draft) : draft) });
      }
      delete s.drafts[draftKey || listKey];
    });
    setEditing(null);
    onSaved && onSaved();
  };
  const del = (id) => { if (confirm('¿Eliminar este registro? No se puede deshacer.')) update((s) => { s[listKey] = s[listKey].filter((x) => x.id !== id); }); };
  const edit = (item) => { setEditing(item.id); setDraft({ ...item }); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  return (
    <div className="stack">
      <Card title={editing ? 'Editar registro' : title} sub={sub}>
        {intro}
        <SchemaForm schema={schema} value={draft} onChange={setDraft} />
        {err && <p className="err">{err}</p>}
        <div className="row gap">
          <Btn kind="primary" onClick={save}>{editing ? 'Guardar cambios' : saveLabel}</Btn>
          {(Object.keys(draft).length > 0 || editing) && <Btn onClick={() => { clear(); setEditing(null); }}>{editing ? 'Cancelar' : 'Vaciar'}</Btn>}
          <span className="muted small">El borrador se guarda automáticamente.</span>
        </div>
      </Card>
      {children}
      <Card title={`Registros (${list.length})`}>
        {!list.length ? <Empty>{emptyText}</Empty> : (
          <ul className="logs">
            {list.slice(0, limit).map((x) => (
              <li key={x.id} className="log">
                <div className="log-h"><Tag>{fmtDate(x.date)}</Tag>
                  <span className="row gap-s"><Btn small onClick={() => edit(x)}>Editar</Btn><Btn small onClick={() => del(x.id)} aria-label="Eliminar">Eliminar</Btn></span>
                </div>
                {renderItem(x)}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

export function KV({ k, v }) { if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) return null; return <p className="kv"><span>{k}</span> {Array.isArray(v) ? v.join(', ') : String(v)}</p>; }

export function PageHead({ title, sub, right }) {
  return <div className="page-h"><div><h1>{title}</h1>{sub && <p className="muted">{sub}</p>}</div>{right}</div>;
}
