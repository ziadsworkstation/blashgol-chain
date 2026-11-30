# Entrenamiento personal · confianza, autonomía y sobrepensamiento

Aplicación web (React) para un programa de 8 semanas, ampliable, basado en TCC y ACT.
Todo en español; los datos se guardan solo en el navegador (localStorage), con exportación e importación JSON.

## Usarla

Abre `dist/index.html` en el navegador: es un único archivo, sin servidor ni conexión a internet.

## Arquitectura

```
src/
  content/program.js   56 días: ejercicio mental, práctico, reto (con versión suave/exigente), reflexión y aprendizaje
  content/library.js   métricas, distorsiones, escalera de 30 retos sociales, retos de uni y música, temas, prácticas
  store.js             estado, autoguardado, selectores (progreso, racha, actividad) y entrenador (reglas sobre tus registros)
  ui.jsx / charts.jsx  componentes reutilizables y gráficas SVG propias (líneas, barras, calendario, comparación)
  views/               inicio, hoy, programa + plan 90 días, mente, social, autoestima, universidad, música,
                       diario, evaluaciones, estadísticas, ajustes
build.mjs              esbuild → dist/index.html autocontenido
test/e2e.mjs           prueba de extremo a extremo con Playwright
```

Dependencias: `react`, `react-dom` y `esbuild` (solo para compilar).

```
npm install
npm run build   # genera dist/index.html
npm test        # 59 comprobaciones: completar tareas, guardar, recargar, estadísticas, nuevo ciclo…
```

## Personalización (solo con tus registros)

- Ansiedad alta en retos (media ≥7 antes o ≥6 después) → baja un nivel y propone la versión suave del reto.
- 3+ retos en un nivel con ansiedad moderada → propone subir de nivel y la versión exigente.
- Muchos bucles o sobrepensamiento alto → defusión y preocupación pospuesta.
- Autocrítica alta → autocompasión. Mucha búsqueda de aprobación → ejercicios de autonomía.
- Pocas actividades completadas → pregunta por los obstáculos y ofrece la carga ligera (sin culpa).
- Ánimo bajo mantenido → recomienda considerar apoyo profesional (024 / 112 en España).

Esta herramienta no diagnostica ni sustituye la atención psicológica profesional.
