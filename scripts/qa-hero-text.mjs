// Home hero text + header lockup QA. Usage: node scripts/qa-hero-text.mjs [baseUrl] → qa/hero-text/
// Run against a production build (npm run build && npx next start -p 3110). The intro is skipped
// (session key set), so the video and hero text show at once; the video is paused and seeked to
// each shot. Checks, at 1440×900, 1024×768, 390×844 and 360×740 on each of the five shots:
//  - no two headline lines overlap (per-line Range rects); line-height 1.06
//  - no element in the hero has a text-shadow; no ::before / ::after backdrop behind the copy
//  - desktop: hero text left / right edges = the header container's (±1px); button bottom on the
//    headline's last baseline (±1px), 64px above the hero's bottom (±1px)
//  - phones: copy inside the bottom 44%, button full width, call link centred, 44px targets
//  - fade band: bottom 38% (≥1024) / 56% (below), full width
//  - header lockup centred as a unit, mark 44px (34px on phones), ≥12px from the menu / call
//    buttons, "SAN DIEGO" dropped only when it would come closer
//  - contrast vs the darkest 5% of pixels behind the words: eyebrow, subline, call link ≥ 4.5:1,
//    headline ≥ 3:1
import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import sharp from 'sharp';

const base = process.argv.slice(2).find((a) => !a.startsWith('--')) || 'http://localhost:3110';
// --fade=0.7,0.85,0.95 tries other values for the 40% / 75% / 100% stops, and --band=38,56 other
// band heights (% of the hero, ≥1024px / below), without a rebuild
const fadeArg = process.argv.find((a) => a.startsWith('--fade='))?.slice(7).split(',');
const bandArg = process.argv.find((a) => a.startsWith('--band='))?.slice(7).split(',').map(Number);
const BAND = { desktop: bandArg?.[0] ?? 38, mobile: bandArg?.[1] ?? 56 };
const OUT = 'qa/hero-text';
const SHOTS = [1, 6, 11, 15, 20];
const SIZES = [
  [1440, 900],
  [1024, 768],
  [390, 844],
  [360, 740],
];
const TEXT = {
  headline: ['#hero-title', 3],
  eyebrow: ['[data-hero-ui] .hero-eyebrow', 4.5],
  subline: ['[data-hero-ui] .hero-sub', 4.5],
  'call link': ['[data-hero-ui] .hero-call span', 4.5],
};
await fs.mkdir(OUT, { recursive: true });

const lines = [];
const log = (s) => (lines.push(s), console.log(s));
let fails = 0;
const check = (ok, msg) => (ok || fails++, log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`));
const worst = {};
const paths = [];

const lin = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);

const browser = await chromium.launch({ channel: 'chrome' });

for (const [w, h] of SIZES) {
  const desktop = w >= 1024;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => sessionStorage.setItem('sp-preloaded', '1'));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base + '/');
  if (fadeArg) await page.addStyleTag({ content: `.hero-fade { --fade-2: ${fadeArg[0]}; --fade-3: ${fadeArg[1]}; --fade-4: ${fadeArg[2]} }` });
  if (bandArg) await page.addStyleTag({ content: `.hero-fade { --fade-h: ${desktop ? BAND.desktop : BAND.mobile}% !important }` });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1200);

  // ---------- layout (shot-independent)
  const L = await page.evaluate(() => {
    const R = (e) => e.getBoundingClientRect();
    const hero = document.querySelector('section[data-hero]');
    const hr = R(hero);
    const h1 = document.querySelector('#hero-title');
    const cs = getComputedStyle(h1);
    // one rect per rendered line (a range over the text yields one box per line fragment)
    const range = document.createRange();
    range.selectNodeContents(h1);
    const byLine = [];
    for (const r of range.getClientRects()) {
      if (r.width < 1) continue;
      const row = byLine.find((l) => Math.abs(l.top - r.top) < 2);
      if (row) {
        row.left = Math.min(row.left, r.left);
        row.right = Math.max(row.right, r.right);
        row.bottom = Math.max(row.bottom, r.bottom);
      } else byLine.push({ top: r.top, bottom: r.bottom, left: r.left, right: r.right });
    }
    byLine.sort((a, b) => a.top - b.top);
    const probe = document.createElement('span');
    probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
    h1.appendChild(probe);
    const baseline = R(probe).bottom;
    probe.remove();
    const shadows = [...hero.querySelectorAll('*')]
      .flatMap((e) => [
        [e, getComputedStyle(e).textShadow],
        [e, getComputedStyle(e, '::before').textShadow],
        [e, getComputedStyle(e, '::after').textShadow],
      ])
      .filter(([, s]) => s && s !== 'none')
      .map(([e, s]) => `${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]}: ${s}`);
    // pseudo-element backdrops inside the hero copy (the old blurred cream plates). The button's
    // own hover fill (.btn::before, scaleY 0 at rest) is not one.
    const backdrops = [...document.querySelectorAll('[data-hero-ui], [data-hero-ui] *')]
      .filter((e) => !e.matches('.btn'))
      .flatMap((e) => ['::before', '::after'].map((p) => [e, p, getComputedStyle(e, p)]))
      .filter(([, , s]) => s.content !== 'none' && s.content !== 'normal' && (s.backgroundColor !== 'rgba(0, 0, 0, 0)' || s.backgroundImage !== 'none' || s.filter !== 'none'))
      .map(([e, p]) => `${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]}${p}`);
    const fade = document.querySelector('[data-hero-fade]');
    const fs = getComputedStyle(fade);
    const row = document.querySelector('.site-header-row');
    const rs = getComputedStyle(row);
    const rr = R(row);
    const head = R(document.querySelector('.hero-head'));
    const side = R(document.querySelector('.hero-side'));
    const eyebrow = document.querySelector('.hero-eyebrow');
    const es = getComputedStyle(eyebrow);
    const btn = R(document.querySelector('[data-hero-ui] .hero-btn'));
    const call = document.querySelector('[data-hero-ui] .hero-call');
    const calls = getComputedStyle(call.querySelector('span'));
    const sub = getComputedStyle(document.querySelector('.hero-sub'));
    const lockup = document.querySelector('.site-header .logo-lockup');
    const mark = lockup.querySelector('.logo-mark');
    const sides = [...document.querySelectorAll('.site-header [data-header-side]')].filter((e) => e.offsetParent).map(R);
    const lk = R(lockup);
    return {
      hero: { top: hr.top, bottom: hr.bottom, h: hr.height },
      h1: { fs: parseFloat(cs.fontSize), lh: parseFloat(cs.lineHeight) / parseFloat(cs.fontSize), ls: parseFloat(cs.letterSpacing) / parseFloat(cs.fontSize), wrap: cs.textWrap || cs.textWrapStyle, lines: byLine, baseline },
      shadows,
      backdrops,
      fade: { share: R(fade).height / hr.height, left: R(fade).left, right: R(fade).right, bg: fs.backgroundImage },
      header: { l: rr.left + parseFloat(rs.paddingLeft), r: rr.right - parseFloat(rs.paddingRight) },
      head: { l: head.left, top: head.top },
      side: { r: side.right, w: side.width },
      eyebrow: { fs: es.fontSize, ls: parseFloat(es.letterSpacing) / parseFloat(es.fontSize), fw: es.fontWeight, tt: es.textTransform, color: es.color, gap: R(h1).top - R(eyebrow).bottom },
      btn: { top: btn.top, bottom: btn.bottom, h: btn.height, w: btn.width, l: btn.left, cy: (btn.top + btn.bottom) / 2 },
      call: { h: R(call).height, cx: R(call).left + R(call).width / 2, cy: R(call).top + R(call).height / 2, l: R(call).left, deco: calls.textDecorationLine, off: calls.textUnderlineOffset, th: calls.textDecorationThickness, gapText: R(call.querySelector('span')).top - btn.bottom, gapRow: R(call).left - btn.right },
      sub: { fs: sub.fontSize, lh: parseFloat(sub.lineHeight) / parseFloat(sub.fontSize), color: sub.color, gap: btn.top - R(document.querySelector('.hero-sub')).bottom },
      lockup: { l: lk.left, r: lk.right, cx: (lk.left + lk.right) / 2, markH: R(mark).height, markHidden: mark.getAttribute('aria-hidden'), label: lockup.getAttribute('aria-label'), href: lockup.getAttribute('href'), sub: !!lockup.querySelector('.logo-sub'), clear: sides.length ? Math.min(...sides.map((s) => (s.right <= lk.left ? lk.left - s.right : s.left - lk.right))) : null },
      scroll: document.documentElement.scrollWidth,
    };
  });
  const S = `${w}x${h}`;
  const ls = L.h1.lines;
  const overlaps = ls.slice(1).filter((l, i) => l.top < ls[i].bottom - 0.01);
  check(ls.length >= 2 && overlaps.length === 0, `${S}: headline ${ls.length} lines, no two overlap (line boxes ${ls.map((l) => `${l.top.toFixed(1)}–${l.bottom.toFixed(1)}`).join(', ')})`);
  check(Math.abs(L.h1.lh - 1.06) < 0.005 && Math.abs(L.h1.ls + 0.01) < 0.001 && /balance/.test(L.h1.wrap), `${S}: headline ${L.h1.fs.toFixed(1)}px, line-height ${L.h1.lh.toFixed(3)}, tracking ${L.h1.ls.toFixed(3)}em, text-wrap ${L.h1.wrap}`);
  const want = desktop ? [44, Math.min(76, Math.max(44, w * 0.05))] : [36, Math.min(48, Math.max(36, w * 0.095))];
  check(Math.abs(L.h1.fs - want[1]) < 0.5, `${S}: headline size ${L.h1.fs.toFixed(1)}px (want ${want[1].toFixed(1)})`);
  check(L.shadows.length === 0, `${S}: no text-shadow in the hero${L.shadows.length ? ': ' + L.shadows.join(' | ') : ''}`);
  check(L.backdrops.length === 0, `${S}: no backdrop pseudo-elements behind the copy${L.backdrops.length ? ': ' + L.backdrops.join(', ') : ''}`);
  check(L.eyebrow.fs === '12px' && Math.abs(L.eyebrow.ls - 0.18) < 0.002 && L.eyebrow.fw === '600' && L.eyebrow.tt === 'uppercase' && L.eyebrow.color === 'rgb(61, 52, 32)' && Math.abs(L.eyebrow.gap - 16) < 1, `${S}: eyebrow 12px / 0.18em / 600 / ${L.eyebrow.color}, ${L.eyebrow.gap.toFixed(1)}px above the headline`);
  check(L.sub.fs === '18px' && Math.abs(L.sub.lh - 1.45) < 0.005 && L.sub.color === 'rgb(30, 27, 22)', `${S}: subline 18px / ${L.sub.lh.toFixed(2)} / ${L.sub.color}`);
  check(L.call.deco === 'underline' && L.call.off === '6px' && L.call.th === '1px', `${S}: call link underline drawn by the text (offset ${L.call.off}, ${L.call.th})`);
  const fadeWant = (desktop ? BAND.desktop : BAND.mobile) / 100;
  check(Math.abs(L.fade.share - fadeWant) < 0.005 && L.fade.left <= 0 && L.fade.right >= w && /linear-gradient/.test(L.fade.bg) && !/radial/.test(L.fade.bg), `${S}: fade is one full-width linear band, bottom ${(L.fade.share * 100).toFixed(1)}% (want ${fadeWant * 100}%)`);
  check(L.scroll <= w, `${S}: nothing overflows horizontally (scrollWidth ${L.scroll})`);
  if (desktop) {
    check(Math.abs(L.head.l - L.header.l) <= 1 && Math.abs(L.side.r - L.header.r) <= 1, `${S}: hero text edges ${L.head.l.toFixed(1)} / ${L.side.r.toFixed(1)} vs header container ${L.header.l.toFixed(1)} / ${L.header.r.toFixed(1)}`);
    check(L.side.w <= 440.5, `${S}: right column ${L.side.w.toFixed(1)}px wide (max 440)`);
    check(Math.abs(L.btn.bottom - L.h1.baseline) <= 1, `${S}: button bottom ${L.btn.bottom.toFixed(1)} on the headline's last baseline ${L.h1.baseline.toFixed(1)}`);
    check(Math.abs(L.hero.bottom - L.h1.baseline - 64) <= 1, `${S}: last baseline ${(L.hero.bottom - L.h1.baseline).toFixed(1)}px above the hero's bottom (want 64)`);
    check(Math.abs(L.call.cy - L.btn.cy) <= 1 && Math.abs(L.call.gapRow - 28) <= 1, `${S}: button and call link on one row, centred (Δ ${(L.call.cy - L.btn.cy).toFixed(1)}px), ${L.call.gapRow.toFixed(1)}px apart`);
    check(Math.abs(L.sub.gap - 24) <= 1, `${S}: subline ${L.sub.gap.toFixed(1)}px above the actions row`);
    check(L.head.l + 0 < L.side.r && L.side.r - L.side.w - Math.max(...ls.map((l) => l.right)) >= 64 - 1, `${S}: ${(L.side.r - L.side.w - Math.max(...ls.map((l) => l.right))).toFixed(1)}px between the columns (min 64)`);
  } else {
    const top = (L.head.top - L.hero.top) / L.hero.h;
    check(top >= 0.56, `${S}: copy starts at ${(top * 100).toFixed(1)}% of the hero (inside the bottom 44%: ≥ 56%)`);
    check(Math.abs(L.head.l - 20) < 1 && L.btn.h >= 44 && Math.abs(L.btn.l - 20) < 1 && Math.abs(L.btn.w - (w - 40)) < 1, `${S}: 20px sides, button full width (${L.btn.w}px), ${L.btn.h}px tall`);
    check(L.call.h >= 44 && Math.abs(L.call.cx - w / 2) < 1 && Math.abs(L.call.gapText - 16) <= 1, `${S}: call link centred, ${L.call.h}px target, its text ${L.call.gapText.toFixed(1)}px below the button`);
    check(Math.abs(L.sub.gap - 24) <= 1, `${S}: subline ${L.sub.gap.toFixed(1)}px above the actions`);
  }
  // header lockup
  const markWant = w < 768 ? 34 : 44;
  check(Math.abs(L.lockup.markH - markWant) < 0.5 && L.lockup.markHidden === 'true' && L.lockup.label === 'Skylight Pros, home' && L.lockup.href === '/', `${S}: header lockup links home ("${L.lockup.label}"), mark ${L.lockup.markH}px (want ${markWant}), aria-hidden`);
  check(Math.abs(L.lockup.cx - w / 2) < 1, `${S}: lockup centred as a unit (centre ${L.lockup.cx.toFixed(1)})`);
  if (L.lockup.clear !== null) check(L.lockup.clear >= 12 || !L.lockup.sub, `${S}: lockup ${L.lockup.clear.toFixed(1)}px from the menu / call buttons, "SAN DIEGO" ${L.lockup.sub ? 'shown' : 'dropped'}`);

  // ---------- each shot
  for (const sec of SHOTS) {
    await page.evaluate(async (sec) => {
      const v = document.querySelector('section[data-hero] video');
      v.pause();
      await new Promise((r) => {
        v.addEventListener('seeked', r, { once: true });
        v.currentTime = sec;
      });
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    }, sec);
    const file = `${OUT}/${S}-${String(sec).padStart(2, '0')}s.png`;
    const full = await page.screenshot();
    await fs.writeFile(file, full);
    paths.push(file);
    const style = await page.addStyleTag({ content: Object.values(TEXT).map(([s]) => s).join(', ') + ' { color: transparent !important; text-decoration-color: transparent !important }' });
    const bg = await page.screenshot();
    await style.evaluate((n) => n.remove());
    const report = [];
    for (const [name, [sel, min]] of Object.entries(TEXT)) {
      const r = await page.evaluate((sel) => {
        const e = document.querySelector(sel);
        const range = document.createRange();
        range.selectNodeContents(e);
        const b = range.getBoundingClientRect();
        return { x: b.x, y: b.y, w: b.width, h: b.height, color: getComputedStyle(e).color };
      }, sel);
      const left = Math.max(0, Math.floor(r.x));
      const top = Math.max(0, Math.floor(r.y));
      const px = await sharp(bg)
        .extract({ left, top, width: Math.min(w - left, Math.ceil(r.w)), height: Math.min(h - top, Math.ceil(r.h)) })
        .removeAlpha()
        .raw()
        .toBuffer();
      const ls2 = [];
      for (let i = 0; i < px.length; i += 3) ls2.push(lum(px[i], px[i + 1], px[i + 2]));
      ls2.sort((a, b) => a - b);
      const dark = ls2[Math.floor(ls2.length * 0.05)];
      const tl = lum(...r.color.match(/\d+/g).map(Number));
      const ratio = (dark + 0.05) / (tl + 0.05);
      report.push(`${name} ${ratio.toFixed(2)}`);
      const k = `${S} ${name}`;
      if (!worst[k] || ratio < worst[k].ratio) worst[k] = { ratio, sec };
      check(ratio >= min, `${S} @${sec}s: ${name} contrast ${ratio.toFixed(2)}:1 (min ${min}:1, vs darkest 5% behind it)`);
    }
  }
  check(errors.length === 0, `${S}: no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// footer lockup
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(() => sessionStorage.setItem('sp-preloaded', '1'));
  const page = await ctx.newPage();
  await page.goto(base + '/services');
  const f = await page.evaluate(() => {
    const l = document.querySelector('footer .logo-lockup');
    return l && { label: l.getAttribute('aria-label'), href: l.getAttribute('href'), mark: l.querySelector('.logo-mark').getBoundingClientRect().height, hidden: l.querySelector('.logo-mark').getAttribute('aria-hidden') };
  });
  check(f && f.label === 'Skylight Pros, home' && f.href === '/' && Math.abs(f.mark - 40) < 0.5 && f.hidden === 'true', `footer lockup: mark ${f?.mark}px (want 40), links home`);
  await ctx.close();
}

await browser.close();
log(`\nfade stops (40/75/100%): ${fadeArg ? fadeArg.join(', ') + ' (override)' : 'as built'}; band ${bandArg ? bandArg.join('% / ') + '% (override)' : 'as built'}`);
log('worst contrast per element over the five shots:');
for (const [k, v] of Object.entries(worst)) log(`  ${k}: ${v.ratio.toFixed(2)}:1 (@${v.sec}s)`);
log('\nscreenshots:');
for (const p of paths) log('  ' + p);
log(fails ? `\n${fails} FAILED` : '\nALL PASS');
await fs.writeFile(`${OUT}/results.txt`, lines.join('\n') + '\n');
process.exit(fails ? 1 : 0);
