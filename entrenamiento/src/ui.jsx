import React, { useState, useRef, useEffect } from 'react';

export const cx = (...a) => a.filter(Boolean).join(' ');

export function Card({ title, sub, right, children, className, ...rest }) {
  return (
    <section className={cx('card', className)} {...rest}>
      {(title || right) && (
        <header className="card-h">
          <div>
            {title && <h3>{title}</h3>}
            {sub && <p className="muted small">{sub}</p>}
          </div>
          {right}
        </header>
      )}
      {children}
    </section>
  );
}

export function Btn({ kind = 'ghost', small, className, ...p }) {
  return <button type="button" className={cx('btn', 'btn-' + kind, small && 'btn-sm', className)} {...p} />;
}

export function Progress({ value, max = 100, label }) {
  const pct = max ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className="progress" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div style={{ width: pct + '%' }} />
    </div>
  );
}

export function Field({ label, hint, children, group }) {
  if (group) return (
    <div className="field" role="group" aria-label={label}>
      {label && <span className="field-l">{label}</span>}
      {children}
      {hint && <span className="muted small">{hint}</span>}
    </div>
  );
  return (
    <label className="field">
      {label && <span className="field-l">{label}</span>}
      {children}
      {hint && <span className="muted small">{hint}</span>}
    </label>
  );
}

export function Text({ value, onChange, placeholder, rows = 3, multiline = true, ...rest }) {
  const C = multiline ? 'textarea' : 'input';
  return <C className="input" value={value ?? ''} placeholder={placeholder} rows={multiline ? rows : undefined} onChange={(e) => onChange(e.target.value)} {...rest} />;
}

export function Slider({ label, value, onChange, hint, min = 0, max = 10, name }) {
  const has = value !== null && value !== undefined && value !== '';
  return (
    <div className="slider">
      <div className="slider-h">
        <span className="field-l">{label}</span>
        <span className={cx('slider-v', !has && 'muted')}>{has ? value : '–'}</span>
      </div>
      <input type="range" min={min} max={max} step={1} value={has ? value : Math.round((min + max) / 2)} data-name={name}
        className={cx(!has && 'unset')} onChange={(e) => onChange(Number(e.target.value))} aria-label={label}
        onPointerUp={(e) => { if (!has) onChange(Number(e.currentTarget.value)); }}
        onKeyUp={(e) => { if (!has && (e.key === 'Enter' || e.key === ' ')) onChange(Number(e.currentTarget.value)); }} />
      {hint && <span className="muted small">{hint}</span>}
    </div>
  );
}

export function Chips({ options, value = [], onChange, multi = true }) {
  const toggle = (k) => {
    if (multi) onChange(value.includes(k) ? value.filter((x) => x !== k) : [...value, k]);
    else onChange(value === k ? null : k);
  };
  return (
    <div className="chips">
      {options.map((o) => {
        const k = typeof o === 'string' ? o : o.k;
        const l = typeof o === 'string' ? o : o.t;
        const on = multi ? value.includes(k) : value === k;
        return (
          <button type="button" key={k} className={cx('chip', on && 'on')} aria-pressed={on} onClick={() => toggle(k)}>{l}</button>
        );
      })}
    </div>
  );
}

export function Tag({ children, tone }) { return <span className={cx('tag', tone && 'tag-' + tone)}>{children}</span>; }

export function Stat({ label, value, sub }) {
  return (
    <div className="stat">
      <div className="stat-v">{value}</div>
      <div className="stat-l">{label}</div>
      {sub && <div className="muted small">{sub}</div>}
    </div>
  );
}

export function Empty({ children }) { return <div className="empty">{children}</div>; }

export function Modal({ open, onClose, title, children, wide }) {
  useEffect(() => {
    if (!open) return;
    const h = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={cx('modal', wide && 'modal-wide')} role="dialog" aria-modal="true" aria-label={title}>
        <header className="card-h"><h3>{title}</h3><Btn small onClick={onClose} aria-label="Cerrar">✕</Btn></header>
        {children}
      </div>
    </div>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.k} role="tab" aria-selected={value === t.k} className={cx('tab', value === t.k && 'on')} onClick={() => onChange(t.k)}>{t.t}</button>
      ))}
    </div>
  );
}

export function Steps({ steps }) {
  return <ol className="steps">{steps.map((s, i) => <li key={i}>{s}</li>)}</ol>;
}

export function Collapse({ title, children, open: o = false }) {
  const [open, setOpen] = useState(o);
  return (
    <div className={cx('collapse', open && 'open')}>
      <button type="button" className="collapse-h" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span>{title}</span><span aria-hidden>{open ? '−' : '+'}</span>
      </button>
      {open && <div className="collapse-b">{children}</div>}
    </div>
  );
}

// Formulario genérico controlado por esquema; el borrador se guarda en el estado (autoguardado).
export function SchemaForm({ schema, value, onChange }) {
  const set = (k, v) => onChange({ ...value, [k]: v });
  return (
    <div className="form">
      {schema.map((f) => {
        if (f.when && !f.when(value)) return null;
        const v = value[f.k];
        if (f.type === 'slider') return <Slider key={f.k} name={f.k} label={f.label} hint={f.hint} value={v} onChange={(x) => set(f.k, x)} />;
        if (f.type === 'chips') return <Field group key={f.k} label={f.label} hint={f.hint}><Chips options={f.options} value={v || (f.multi === false ? null : [])} multi={f.multi !== false} onChange={(x) => set(f.k, x)} /></Field>;
        if (f.type === 'select') return (
          <Field key={f.k} label={f.label} hint={f.hint}>
            <select className="input" value={v ?? ''} onChange={(e) => set(f.k, e.target.value)}>
              <option value="">Elige…</option>
              {f.options.map((o) => <option key={o.k ?? o} value={o.k ?? o}>{o.t ?? o}</option>)}
            </select>
          </Field>
        );
        if (f.type === 'number') return <Field key={f.k} label={f.label} hint={f.hint}><input className="input" type="number" min="0" value={v ?? ''} onChange={(e) => set(f.k, e.target.value === '' ? '' : Number(e.target.value))} /></Field>;
        if (f.type === 'date') return <Field key={f.k} label={f.label}><input className="input" type="date" value={v ?? ''} onChange={(e) => set(f.k, e.target.value)} /></Field>;
        if (f.type === 'line') return <Field key={f.k} label={f.label} hint={f.hint}><Text multiline={false} value={v} placeholder={f.ph} onChange={(x) => set(f.k, x)} name={f.k} /></Field>;
        return <Field key={f.k} label={f.label} hint={f.hint}><Text value={v} rows={f.rows || 3} placeholder={f.ph} onChange={(x) => set(f.k, x)} name={f.k} /></Field>;
      })}
    </div>
  );
}

export function useToast() {
  const [msg, setMsg] = useState(null);
  const t = useRef();
  const show = (m) => { setMsg(m); clearTimeout(t.current); t.current = setTimeout(() => setMsg(null), 2600); };
  const node = msg ? <div className="toast" role="status">{msg}</div> : null;
  return [show, node];
}
