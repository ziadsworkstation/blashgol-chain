import React, { useState, useRef } from 'react';
import { fmtShort, parseKey, addDays, todayKey, weekStart } from './store.js';
import { Btn } from './ui.jsx';

// Gráficas SVG propias (sin dependencias). Colores por rol vía CSS (--series-n).
const W = 640, H = 220, PAD = { l: 34, r: 14, t: 14, b: 28 };

function useHover() { const [h, setH] = useState(null); return [h, setH]; }

function TableView({ cols, rows }) {
  return (
    <div className="table-wrap">
      <table className="tbl">
        <thead><tr>{cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c ?? '–'}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

function ChartShell({ title, legend, table, children, empty }) {
  const [tbl, setTbl] = useState(false);
  return (
    <figure className="chart">
      <figcaption className="chart-h">
        <span className="chart-t">{title}</span>
        {!empty && table && <Btn small onClick={() => setTbl(!tbl)}>{tbl ? 'Gráfica' : 'Tabla'}</Btn>}
      </figcaption>
      {legend && legend.length > 1 && !tbl && (
        <div className="legend">{legend.map((l) => <span key={l.name}><i style={{ background: `var(--series-${l.s})` }} />{l.name}</span>)}</div>
      )}
      {empty ? <div className="empty small">{empty}</div> : tbl ? <TableView {...table} /> : children}
    </figure>
  );
}

// Línea temporal (eje x por categorías ordenadas). series: [{name, s, points:[{x,y,label}]}]
export function LineChart({ title, series, yMax = 10, xLabels, emptyText = 'Sin registros todavía.' }) {
  const [hov, setHov] = useHover();
  const svgRef = useRef();
  const xs = xLabels || [...new Set(series.flatMap((s) => s.points.map((p) => p.x)))].sort();
  const has = series.some((s) => s.points.length);
  const iw = W - PAD.l - PAD.r, ih = H - PAD.t - PAD.b;
  const X = (x) => PAD.l + (xs.length <= 1 ? iw / 2 : (xs.indexOf(x) / (xs.length - 1)) * iw);
  const Y = (y) => PAD.t + ih - (y / yMax) * ih;
  const onMove = (e) => {
    const r = svgRef.current.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    let best = 0, bd = Infinity;
    xs.forEach((x, i) => { const d = Math.abs(X(x) - px); if (d < bd) { bd = d; best = i; } });
    setHov(xs[best]);
  };
  const tickEvery = Math.max(1, Math.ceil(xs.length / 7));
  const fmt = (x) => (/^\d{4}-\d\d-\d\d/.test(x) ? fmtShort(x.slice(0, 10)) : x);
  return (
    <ChartShell title={title} legend={series.map((s) => ({ name: s.name, s: s.s }))} empty={!has && emptyText}
      table={{ cols: ['Fecha', ...series.map((s) => s.name)], rows: xs.map((x) => [fmt(x), ...series.map((s) => s.points.find((p) => p.x === x)?.y)]) }}>
      <div className="chart-box">
        <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="svg" onMouseMove={onMove} onMouseLeave={() => setHov(null)} onTouchStart={(e) => onMove(e.touches[0])} role="img" aria-label={title}>
          {[0, yMax / 2, yMax].map((g) => (
            <g key={g}><line x1={PAD.l} x2={W - PAD.r} y1={Y(g)} y2={Y(g)} className="grid" /><text x={PAD.l - 8} y={Y(g) + 4} className="axis" textAnchor="end">{g}</text></g>
          ))}
          {xs.map((x, i) => i % tickEvery === 0 && <text key={x} x={X(x)} y={H - 8} className="axis" textAnchor="middle">{fmt(x)}</text>)}
          {hov && <line x1={X(hov)} x2={X(hov)} y1={PAD.t} y2={PAD.t + ih} className="crosshair" />}
          {series.map((s) => {
            const pts = s.points.filter((p) => p.y != null).sort((a, b) => xs.indexOf(a.x) - xs.indexOf(b.x));
            const d = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.x)},${Y(p.y)}`).join(' ');
            return (
              <g key={s.name} style={{ color: `var(--series-${s.s})` }}>
                {pts.length > 1 && <path d={d} className="line" />}
                {pts.map((p) => <circle key={p.x} cx={X(p.x)} cy={Y(p.y)} r={hov === p.x ? 5.5 : 4} className="dot" />)}
              </g>
            );
          })}
        </svg>
        {hov && (
          <div className="tip" style={{ left: `${(X(hov) / W) * 100}%` }}>
            <strong>{series[0]?.points.find((p) => p.x === hov)?.label || fmt(hov)}</strong>
            {series.map((s) => { const p = s.points.find((q) => q.x === hov); return p ? <div key={s.name}><i style={{ background: `var(--series-${s.s})` }} />{s.name}: <b>{p.y}</b></div> : null; })}
          </div>
        )}
      </div>
    </ChartShell>
  );
}

// Barras verticales (una serie o agrupadas). data: [{x, label, values:[n…]}]
export function BarChart({ title, data, series = [{ name: 'Total', s: 1 }], emptyText = 'Sin registros todavía.', yMax: yMaxIn }) {
  const [hov, setHov] = useHover();
  const has = data.some((d) => d.values.some((v) => v > 0));
  const yMax = yMaxIn || Math.max(4, ...data.flatMap((d) => d.values)) * 1.1;
  const iw = W - PAD.l - PAD.r, ih = H - PAD.t - PAD.b;
  const bw = iw / Math.max(1, data.length);
  const n = series.length;
  const barW = Math.max(3, Math.min(28, (bw - 8) / n - 2));
  const Y = (y) => PAD.t + ih - (y / yMax) * ih;
  const nice = Math.ceil(yMax);
  const tickEvery = Math.max(1, Math.ceil(data.length / 8));
  return (
    <ChartShell title={title} legend={series} empty={!has && emptyText}
      table={{ cols: ['Periodo', ...series.map((s) => s.name)], rows: data.map((d) => [d.label, ...d.values]) }}>
      <div className="chart-box">
        <svg viewBox={`0 0 ${W} ${H}`} className="svg" role="img" aria-label={title} onMouseLeave={() => setHov(null)}>
          {[0, Math.round(nice / 2), nice].map((g) => (
            <g key={g}><line x1={PAD.l} x2={W - PAD.r} y1={Y(g)} y2={Y(g)} className="grid" /><text x={PAD.l - 8} y={Y(g) + 4} className="axis" textAnchor="end">{g}</text></g>
          ))}
          {data.map((d, i) => {
            const cx0 = PAD.l + i * bw + bw / 2 - (n * (barW + 2)) / 2;
            return (
              <g key={d.x} onMouseEnter={() => setHov(i)} onTouchStart={() => setHov(i)}>
                <rect x={PAD.l + i * bw} y={PAD.t} width={bw} height={ih} fill="transparent" />
                {d.values.map((v, j) => {
                  const h = Math.max(0, PAD.t + ih - Y(v));
                  const x = cx0 + j * (barW + 2);
                  const r = Math.min(4, barW / 2, h);
                  const y = PAD.t + ih - h;
                  const path = h > 0 ? `M${x},${PAD.t + ih} V${y + r} Q${x},${y} ${x + r},${y} H${x + barW - r} Q${x + barW},${y} ${x + barW},${y + r} V${PAD.t + ih} Z` : '';
                  return <path key={j} d={path} style={{ fill: `var(--series-${series[j].s})`, opacity: hov == null || hov === i ? 1 : 0.45 }} />;
                })}
                {i % tickEvery === 0 && <text x={PAD.l + i * bw + bw / 2} y={H - 8} className="axis" textAnchor="middle">{d.short || d.label}</text>}
              </g>
            );
          })}
        </svg>
        {hov != null && data[hov] && (
          <div className="tip" style={{ left: `${((PAD.l + hov * bw + bw / 2) / W) * 100}%` }}>
            <strong>{data[hov].label}</strong>
            {series.map((s, j) => <div key={s.name}><i style={{ background: `var(--series-${s.s})` }} />{s.name}: <b>{data[hov].values[j]}</b></div>)}
          </div>
        )}
      </div>
    </ChartShell>
  );
}

// Calendario de actividad (estilo heatmap, secuencial de un solo tono).
export function ActivityCalendar({ byDate, weeks = 18, onPick }) {
  const [hov, setHov] = useState(null);
  const end = todayKey();
  const start = addDays(weekStart(end), -7 * (weeks - 1));
  const cols = [];
  for (let w = 0; w < weeks; w++) { const col = []; for (let d = 0; d < 7; d++) col.push(addDays(start, w * 7 + d)); cols.push(col); }
  const lvl = (n) => (!n ? 0 : n <= 1 ? 1 : n <= 3 ? 2 : n <= 6 ? 3 : 4);
  const total = Object.entries(byDate).filter(([k]) => k >= start && k <= end).length;
  return (
    <figure className="chart">
      <figcaption className="chart-h"><span className="chart-t">Calendario de actividad</span><span className="muted small">{total} {total === 1 ? 'día' : 'días'} con práctica en {weeks} semanas</span></figcaption>
      <div className="cal-wrap">
        <div className="cal-days" aria-hidden><span>L</span><span /><span>X</span><span /><span>V</span><span /><span>D</span></div>
        <div className="cal">
          {cols.map((col, i) => (
            <div key={i} className="cal-col">
              {col.map((k) => (
                <button key={k} type="button" disabled={k > end} className={'cal-c l' + lvl(byDate[k])} aria-label={`${fmtShort(k)}: ${byDate[k] || 0} acciones`}
                  onMouseEnter={() => setHov(k)} onMouseLeave={() => setHov(null)} onFocus={() => setHov(k)} onClick={() => onPick && onPick(k)} />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="cal-foot">
        <span className="small muted">{hov ? `${fmtShort(hov)} · ${byDate[hov] || 0} acciones registradas` : 'Pasa el cursor sobre un día'}</span>
        <span className="cal-scale small muted">Menos <i className="cal-c l0" /><i className="cal-c l1" /><i className="cal-c l2" /><i className="cal-c l3" /><i className="cal-c l4" /> Más</span>
      </div>
    </figure>
  );
}

// Comparación inicial vs actual: barras horizontales pareadas.
export function CompareBars({ title, rows, aName, bName }) {
  const [hov, setHov] = useState(null);
  const empty = !rows.length;
  return (
    <ChartShell title={title} legend={[{ name: aName, s: 1 }, { name: bName, s: 2 }]} empty={empty && 'Necesitas al menos dos evaluaciones.'}
      table={{ cols: ['Escala', aName, bName, 'Cambio'], rows: rows.map((r) => [r.label, r.a, r.b, r.a != null && r.b != null ? (r.b - r.a > 0 ? '+' : '') + (r.b - r.a) : null]) }}>
      <div className="cmp">
        {rows.map((r, i) => (
          <div key={r.label} className="cmp-row" onMouseEnter={() => setHov(i)} onMouseLeave={() => setHov(null)}>
            <span className="cmp-l">{r.label}{r.inverse && <span className="muted small"> (menos es mejor)</span>}</span>
            <div className="cmp-bars">
              <div className="cmp-b"><div style={{ width: `${(r.a ?? 0) * 10}%`, background: 'var(--series-1)' }} /><span>{r.a ?? '–'}</span></div>
              <div className="cmp-b"><div style={{ width: `${(r.b ?? 0) * 10}%`, background: 'var(--series-2)' }} /><span>{r.b ?? '–'}</span></div>
            </div>
            {hov === i && r.a != null && r.b != null && <span className="cmp-d small">{r.b - r.a === 0 ? 'Sin cambio' : `${r.b - r.a > 0 ? '+' : ''}${r.b - r.a}`}</span>}
          </div>
        ))}
      </div>
    </ChartShell>
  );
}

export function Spark({ values, max = 10 }) {
  const v = values.filter((x) => x != null);
  if (v.length < 2) return null;
  const w = 80, h = 24;
  const d = v.map((y, i) => `${i ? 'L' : 'M'}${(i / (v.length - 1)) * w},${h - (y / max) * h}`).join(' ');
  return <svg width={w} height={h} className="spark" aria-hidden><path d={d} /></svg>;
}
