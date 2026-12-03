// Header logo over the hero video. Usage: node scripts/qa-header-shots.mjs [baseUrl]  → qa/final/header/
// At 1440, 1024, 768, 390 and 360 wide: the header over each of the five video shots, plus the scrolled
// (glass) state. Readability: each word's colour against the pixels behind it (logo hidden): navy
// "SKYLIGHT" against the darkest 5% of them, yellow "PROS" against the lightest 5% (worst cases).
import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import sharp from 'sharp';

const base = process.argv[2] || 'http://localhost:3130';
const OUT = 'qa/final/header';
await fs.mkdir(OUT, { recursive: true });
const SHOTS = [
  ['skylight', 2.5],
  ['bedroom', 7],
  ['coffee-mug', 11.5],
  ['living-room', 16],
  ['carafe', 20.5],
];
const SIZES = [
  [1440, 900],
  [1024, 768],
  [768, 1024],
  [390, 844],
  [360, 740],
];
const COLORS = { skylight: [0x02, 0x46, 0x70], pros: [0xfe, 0xce, 0x00] };
const lum = ([r, g, b]) => {
  const f = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const lines = [];
const log = (s) => (lines.push(s), console.log(s));

const browser = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
for (const [w, h] of SIZES) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  await ctx.addInitScript(() => sessionStorage.setItem('sp-preloaded', '1'));
  const page = await ctx.newPage();
  await page.goto(base + '/', { waitUntil: 'load' });
  await page.waitForFunction(() => document.querySelector('[data-hero] video')?.readyState >= 2, null, { timeout: 30000 });
  const rowH = await page.evaluate(() => document.querySelector('.site-header-row').getBoundingClientRect().height);
  const clip = { x: 0, y: 0, width: w, height: rowH + 12 };
  for (const [name, t] of SHOTS) {
    await page.evaluate(async (t) => {
      const v = document.querySelector('[data-hero] video');
      v.pause();
      v.currentTime = t;
      await new Promise((r) => v.addEventListener('seeked', r, { once: true }));
    }, t);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}/${w}-${name}.png`, clip });
    // the background behind each word, logo hidden
    const rects = await page.evaluate(() => {
      const r = (k) => document.querySelector(`.site-header [data-logo-piece="${k}"] svg`).getBoundingClientRect();
      const out = { skylight: r('skylight'), pros: r('pros') };
      document.querySelector('.site-header .logo-lockup').style.visibility = 'hidden';
      return JSON.parse(JSON.stringify(out));
    });
    const bg = await page.screenshot({ clip });
    await page.evaluate(() => (document.querySelector('.site-header .logo-lockup').style.visibility = ''));
    const { data, info } = await sharp(bg).raw().toBuffer({ resolveWithObject: true });
    const res = [];
    for (const k of ['skylight', 'pros']) {
      const r = rects[k];
      if (!r.width) continue;
      const ls = [];
      for (let y = Math.floor(r.y * 2); y < Math.ceil((r.y + r.height) * 2); y++)
        for (let x = Math.floor(r.x * 2); x < Math.ceil((r.x + r.width) * 2); x++) {
          const i = (y * info.width + x) * info.channels;
          ls.push(lum([data[i], data[i + 1], data[i + 2]]));
        }
      ls.sort((a, b) => a - b);
      const pick = k === 'skylight' ? ls[Math.floor(ls.length * 0.05)] : ls[Math.floor(ls.length * 0.95)];
      res.push(`${k === 'skylight' ? 'SKYLIGHT' : 'PROS'} ${ratio(lum(COLORS[k]), pick).toFixed(2)}:1`);
    }
    log(`${w}×${h} ${name.padEnd(11)} ${res.join('   ')}`);
  }
  // scrolled state: down past the hero, then a little up so the glass header shows
  await page.mouse.wheel(0, h * 1.2);
  await page.waitForTimeout(1200);
  await page.mouse.wheel(0, -200);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/${w}-scrolled.png`, clip: { x: 0, y: 0, width: w, height: rowH + 40 } });
  log(`${w}×${h} scrolled     glass header: ${await page.evaluate(() => document.querySelector('.site-header').dataset.glass)}`);
  await ctx.close();
}
await browser.close();
await fs.writeFile(`${OUT}/results.txt`, lines.join('\n') + '\n');
