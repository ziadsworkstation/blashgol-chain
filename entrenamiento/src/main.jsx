import React, { useEffect, useState, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import { useAppStore, StoreProvider, coach } from './store.js';
import { NavCtx } from './views/common.jsx';
import { Dashboard, Today, Program, Onboarding } from './views/core.jsx';
import { Mind } from './views/mind.jsx';
import { Social, SelfModule, Uni, Music } from './views/areas.jsx';
import { Journal, Evals, Stats, Settings } from './views/journal.jsx';
import { cx } from './ui.jsx';
import './styles.css';

const NAV = [
  { k: 'inicio', t: 'Inicio', i: '⌂' },
  { k: 'hoy', t: 'Entrenamiento de hoy', i: '◎' },
  { k: 'programa', t: 'Programa', i: '▦' },
  { sep: 'Módulos' },
  { k: 'mente', t: 'Mente', i: '◐' },
  { k: 'social', t: 'Confianza social', i: '◇' },
  { k: 'autoestima', t: 'Autoestima y autonomía', i: '◈' },
  { k: 'universidad', t: 'Universidad', i: '▤' },
  { k: 'musica', t: 'Música', i: '♪' },
  { sep: 'Seguimiento' },
  { k: 'diario', t: 'Diario', i: '✎' },
  { k: 'evaluaciones', t: 'Evaluaciones', i: '✓' },
  { k: 'estadisticas', t: 'Estadísticas', i: '▲' },
  { k: 'ajustes', t: 'Ajustes', i: '⚙' },
];

const parseHash = () => (location.hash.replace(/^#\/?/, '') || 'inicio').split('/');

function App() {
  const store = useAppStore();
  const { state, saved } = store;
  const [route, setRoute] = useState(parseHash);
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    const h = () => { setRoute(parseHash()); setMenu(false); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', h);
    return () => window.removeEventListener('hashchange', h);
  }, []);
  const nav = useCallback((to) => { location.hash = '/' + to; }, []);
  const [page, sub] = route;
  let view;
  if (!state.onboarded) view = <Onboarding />;
  else switch (page) {
    case 'hoy': view = <Today dayParam={sub} key={'d' + sub} />; break;
    case 'programa': view = <Program sub={sub} />; break;
    case 'mente': view = <Mind sub={sub} />; break;
    case 'social': view = <Social sub={sub} />; break;
    case 'autoestima': view = <SelfModule sub={sub} />; break;
    case 'universidad': view = <Uni sub={sub} />; break;
    case 'musica': view = <Music sub={sub} />; break;
    case 'diario': view = <Journal />; break;
    case 'evaluaciones': view = <Evals sub={sub} />; break;
    case 'estadisticas': view = <Stats />; break;
    case 'ajustes': view = <Settings />; break;
    default: view = <Dashboard />;
  }
  const pro = state.onboarded && coach(state).pro;
  return (
    <StoreProvider value={store}>
      <NavCtx.Provider value={nav}>
        <div className={cx('app', !state.onboarded && 'app-onb')}>
          {state.onboarded && (
            <>
              <header className="topbar">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMenu(!menu)} aria-label="Menú" aria-expanded={menu}>☰</button>
                <span className="brand">Entrenamiento personal</span>
                <span className={cx('saved', !saved.ok && 'bad')}>{saved.ok ? (saved.at ? 'Guardado' : '') : 'Sin guardar'}</span>
              </header>
              <aside className={cx('side', menu && 'open')}>
                <div className="brand side-brand">Entrenamiento<br /><span>personal</span></div>
                <nav>
                  {NAV.map((n, i) => n.sep ? <p key={i} className="side-sep">{n.sep}</p> : (
                    <a key={n.k} href={'#/' + n.k} className={cx('side-a', page === n.k && 'on', !page && n.k === 'inicio' && 'on')} aria-current={page === n.k ? 'page' : undefined}>
                      <span className="side-i" aria-hidden>{n.i}</span>{n.t}
                    </a>
                  ))}
                </nav>
                <p className={cx('side-saved small', !saved.ok && 'bad')}>{saved.ok ? 'Guardado automático activo' : 'No se puede guardar en este navegador. Exporta tus datos.'}</p>
              </aside>
              {menu && <div className="scrim" onClick={() => setMenu(false)} />}
            </>
          )}
          <main className="main">
            {pro && page !== 'ajustes' && <div className="support-banner" role="note">Tus registros recientes muestran malestar mantenido. No es un diagnóstico, pero considera hablar con un profesional. <a href="#/ajustes">Recursos de apoyo</a></div>}
            {view}
          </main>
        </div>
      </NavCtx.Provider>
    </StoreProvider>
  );
}

createRoot(document.getElementById('root')).render(<App />);
