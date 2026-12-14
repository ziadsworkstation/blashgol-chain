// Genera las texturas de los paquetes de incienso (frente) como PNG, para el render con Cycles.
// Uso: NODE_PATH=$(npm root -g) node tools/pack_textures.mjs carpeta
import {createRequire} from 'node:module';
import {writeFileSync, mkdirSync} from 'node:fs';
import {join} from 'node:path';
const {chromium} = createRequire(import.meta.url)('playwright');
const outDir = process.argv[2] || '.'; mkdirSync(outDir, {recursive: true});
const browser = await chromium.launch(); const page = await browser.newPage();
const res = await page.evaluate(() => {
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  function packTex(kind) {
    const [c, g] = canvas(2048, 580); const w = 2048, h = 580;
    if (kind === 'cin') {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#c45a2f'); gr.addColorStop(1, '#a8482a'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.font = 'bold 40px Arial'; g.fillStyle = 'rgba(120,40,20,.35)'; for (let y = 50; y < h; y += 70) for (let x = (y / 70 % 2) * 120; x < w; x += 300) g.fillText('CHAMPA   NAG', x, y);
      g.fillStyle = '#28408c'; g.fillRect(0, 0, 70, h); g.fillRect(w - 70, 0, 70, h); g.fillStyle = '#d8342c'; g.fillRect(0, h * .55, 70, 40); g.fillRect(w - 70, h * .55, 70, 40);
      g.strokeStyle = '#f3e6d6'; g.lineWidth = 10; g.beginPath(); g.arc(280, h / 2, 170, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(280, h / 2, 120, 0, Math.PI * 2); g.stroke();
      g.fillStyle = '#f3e6d6'; g.font = 'bold 44px Arial'; g.textAlign = 'center'; g.fillText('EXPORT', 280, h / 2 - 8); g.fillText('QUALITY', 280, h / 2 + 44);
      g.fillStyle = '#fbf8f2'; g.fillRect(560, 70, 900, h - 140); g.strokeStyle = '#c0392b'; g.lineWidth = 6; g.strokeRect(580, 90, 860, h - 180);
      g.fillStyle = '#b0302a'; g.font = 'bold 54px Arial'; g.fillText('NAG CHAMPA', 1010, 200); g.font = 'bold 120px Arial'; g.fillStyle = '#9c2b1f'; g.fillText('DARK CINNAMON', 1010, 330);
      g.font = 'bold 50px Arial'; g.fillStyle = '#b0302a'; g.fillText('INCENSE', 1010, 400); g.font = '28px Arial'; g.fillStyle = '#7a4a3a'; g.fillText('Hand rolled · 15 g', 1010, 450);
      g.strokeStyle = '#f3e6d6'; g.lineWidth = 8; g.beginPath(); g.arc(1700, h / 2, 140, 0, Math.PI * 2); g.stroke(); g.fillStyle = '#f3e6d6'; g.font = 'bold 50px Arial'; g.fillText('NET WT', 1700, h / 2 - 10); g.font = 'bold 90px Arial'; g.fillText('15 g', 1700, h / 2 + 80);
    } else {
      g.fillStyle = '#2d55a5'; g.fillRect(0, 0, w * .56, h); g.fillStyle = '#1e2024'; g.fillRect(w * .56, 0, w * .44, h);
      g.font = 'bold 40px Arial'; g.fillStyle = 'rgba(255,255,255,.22)'; for (let y = 60; y < h; y += 80) for (let x = (y / 80 % 2) * 140; x < w * .55; x += 330) g.fillText('CHAMPA   AGARBATTI', x, y);
      g.strokeStyle = '#e8ecf4'; g.lineWidth = 8; g.beginPath(); g.arc(230, h / 2, 150, 0, Math.PI * 2); g.stroke(); g.fillStyle = '#e8ecf4'; g.font = 'bold 40px Arial'; g.textAlign = 'center'; g.fillText('NET WT', 230, h / 2 - 6); g.fillText('8 g × 2', 230, h / 2 + 44);
      g.fillStyle = '#fbf8f2'; g.fillRect(480, 90, 640, h - 180); g.strokeStyle = '#c0392b'; g.lineWidth = 5; g.strokeRect(496, 106, 608, h - 212);
      g.fillStyle = '#c0392b'; g.font = 'bold 96px Arial'; g.fillText('NAG CHAMPA', 800, 260);
      g.fillStyle = '#d63a2a'; g.beginPath(); g.moveTo(590, 300); g.lineTo(1010, 300); g.lineTo(990, 340); g.lineTo(1010, 380); g.lineTo(590, 380); g.lineTo(610, 340); g.closePath(); g.fill();
      g.fillStyle = '#ffd34a'; g.font = 'bold 56px Arial'; g.fillText('SUPER HIT', 800, 360); g.fillStyle = '#c0392b'; g.font = 'bold 34px Arial'; g.fillText('AGARBATTI', 800, 440);
      for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) { const x = w * .58 + i * 140, y = 70 + j * 230; g.strokeStyle = '#9aa0a8'; g.lineWidth = 4; g.strokeRect(x, y, 120, 200); g.fillStyle = '#3a3d43'; g.fillRect(x + 6, y + 6, 108, 188);
        g.strokeStyle = '#b8bcc2'; g.lineWidth = 3; g.beginPath(); g.arc(x + 60, y + 100, 36, 0, Math.PI * 2); g.stroke(); }
      g.fillStyle = '#d8342c'; g.fillRect(w - 60, h * .55, 60, 36); g.fillStyle = '#2d55a5'; g.fillRect(w - 60, 0, 60, h * .55);
    }
    return c.toDataURL("image/png");
  }
  return {cin: packTex('cin'), nag: packTex('nag')};
});
for (const [k, d] of Object.entries(res)) writeFileSync(join(outDir, `paquete_${k}.png`), Buffer.from(d.split(',')[1], 'base64'));
console.log('ok'); await browser.close();
