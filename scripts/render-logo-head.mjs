// Renders LogoHead (from src/components/home/LogoMark.generated.tsx) at 24, 28, 36 and 56px on the
// light (#F4EEE2) and dark (#2A2022) backgrounds, at 1x and 2x, into qa/final/logo-head/.
//   node scripts/render-logo-head.mjs
import { mkdirSync, readFileSync } from 'node:fs';
import sharp from 'sharp';

const src = readFileSync('src/components/home/LogoMark.generated.tsx', 'utf8').split('export function LogoHead')[1];
const vb = src.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
const sw = src.match(/strokeWidth=\{([\d.]+)\}/)[1];
const ds = [...src.matchAll(/<path d="([^"]+)"/g)].map((m) => m[1]);
const head = (c) => `<g fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${ds.map((d) => `<path d="${d}"/>`).join('')}</g>`;
const out = 'qa/final/logo-head';
mkdirSync(out, { recursive: true });
const themes = [['light', '#F4EEE2', '#211A19'], ['dark', '#2A2022', '#F4EEE2']];
for (const [name, bg, fg] of themes) {
  for (const h of [24, 28, 36, 56]) {
    const w = (h * vb[2]) / vb[3];
    const pad = 12;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.ceil(w + 2 * pad)}" height="${h + 2 * pad}"><rect width="100%" height="100%" fill="${bg}"/><svg x="${pad}" y="${pad}" width="${w}" height="${h}" viewBox="${vb.join(' ')}">${head(fg)}</svg></svg>`;
    for (const d of [1, 2]) await sharp(Buffer.from(svg), { density: 72 * d }).png().toFile(`${out}/head-${h}px-${name}@${d}x.png`);
  }
}
console.log('wrote', out);
