// Empaqueta la app en un único HTML autocontenido (dist/index.html) sin dependencias en tiempo de ejecución.
import { build } from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';

const res = await build({
  entryPoints: ['src/main.jsx'],
  bundle: true,
  minify: true,
  write: false,
  outdir: 'out',
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
  loader: { '.js': 'jsx' },
  target: ['es2020'],
});
const js = res.outputFiles.find((f) => f.path.endsWith('.js')).text;
const css = res.outputFiles.find((f) => f.path.endsWith('.css'))?.text || '';
const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#2c6a64">
<title>Entrenamiento personal · confianza y sobrepensamiento</title>
<style>${css}</style>
</head>
<body>
<div id="root"></div>
<noscript>Esta aplicación necesita JavaScript.</noscript>
<script>${js.replace(/<\/script/g, '<\\/script')}</script>
</body>
</html>
`;
mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', html);
console.log(`dist/index.html · ${(html.length / 1024).toFixed(0)} KB`);
