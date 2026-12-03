// Final polish QA. Usage: node scripts/qa-final.mjs [baseUrl] [--only=390x844,...]  → qa/final/
// Run against a production build (npm run build && npx next start -p 3130).
// Sizes: 360×740, 390×844, 430×932, 768×1024 (mobile) and 1440×900, 1920×1080.
//  1. intro (fresh session, real clock): frames at 700 / 1900 / 2950 / 3200 / 3400 / 3600 / 3900 /
//     9000 ms; mid-flight, each flying logo piece's end box vs its header piece (≤ 1px) and nothing
//     faded; after landing the flyers are gone and the header's pieces show
//  2. light spread (fake clock, phase B's own clock): a frame every 50 ms from 2450 to 3500; no frame
//     may show black on only one axis. In the portrait crop the lit glass is already wider than the
//     screen before the spread starts, so top/bottom-only black there is the glass itself: reported,
//     not failed. Left/right-only black (the original bug) fails everywhere.
//  3. page (repeat visit): full-page screenshot; no horizontal overflow; no text under 12px; body text
//     ≥ 16px (≥ 17px from 768px); mobile tap targets ≥ 44px; contrast ≥ 4.5:1 for body text and the
//     credentials row; header / footer mark sizes; mobile header layout; hero media files
//  4. mobile menu (< 768px): full-screen, scroll locked, focus trapped, Escape and Close both close
//  5. reduced motion + repeat visit: no flight, the header mark simply shows
import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import sharp from 'sharp';

const base = process.argv.find((a, i) => i > 1 && !a.startsWith('--')) || 'http://localhost:3130';
const only = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const OUT = 'qa/final';
const SIZES = [
  [360, 740],
  [390, 844],
  [430, 932],
  [768, 1024],
  [1440, 900],
  [1920, 1080],
].filter(([w, h]) => !only.length || only.includes(`${w}x${h}`));
const FRAMES = [700, 1900, 2950, 3200, 3400, 3600, 3900, 9000];
const isMobile = (w) => w < 1024;

await fs.mkdir(`${OUT}/intro`, { recursive: true });
await fs.mkdir(`${OUT}/spread`, { recursive: true });
const lines = [];
const log = (s) => (lines.push(s), console.log(s));
let fails = 0;
const check = (ok, msg) => (ok || fails++, log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`));
const info = (msg) => log(`INFO  ${msg}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const saved = [];

const browser = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
const ctxFor = (w, h, extra = {}) => browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, ...extra });
const repeatVisit = (ctx) => ctx.addInitScript(() => {
  try {
    sessionStorage.setItem('sp-preloaded', '1');
  } catch {}
});

// ------------------------------------------------------------------------------- 1. intro
async function intro(w, h) {
  const ctx = await ctxFor(w, h);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    new MutationObserver(() => {
      const svg = document.querySelector('svg[data-playing]');
      if (svg && window.__t0 === undefined) window.__t0 = Number(svg.getAttribute('data-playing'));
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-playing'] });
  });
  await page.goto(base + '/', { waitUntil: 'commit' });
  await page.waitForFunction(() => window.__t0 !== undefined, null, { timeout: 20000 });
  const now = () => page.evaluate(() => performance.now() - window.__t0);
  const at = async (ms) => {
    const t = await now();
    if (ms > t) await sleep(ms - t);
  };
  let landing = null;
  for (const ms of FRAMES) {
    if (ms === 3400) {
      // mid-flight: jump each piece's flight to its end, measure against its header piece, put back
      await at(3300);
      landing = await page.evaluate(() => {
        const out = {};
        for (const key of ['mascot', 'skylight', 'pros']) {
          const fl = document.querySelector(`[data-flyer-piece="${key}"]`);
          const target = document.querySelector(`.site-header [data-logo-piece="${key}"] svg`);
          if (!fl || !target) return null;
          const an = fl.getAnimations();
          an.forEach((a) => a.pause());
          const keep = an.map((a) => a.currentTime);
          const op = getComputedStyle(fl).opacity;
          an.forEach((a) => (a.currentTime = a.effect.getComputedTiming().endTime - 0.01));
          const f = fl.getBoundingClientRect();
          const m = target.getBoundingClientRect();
          an.forEach((a, i) => {
            a.currentTime = keep[i];
            a.play();
          });
          out[key] = { d: Math.max(Math.abs(f.x - m.x), Math.abs(f.y - m.y), Math.abs(f.width - m.width), Math.abs(f.height - m.height)), op, vis: getComputedStyle(fl).visibility };
        }
        // the glass logo's pieces have left the overlay (hidden, not faded)
        out.glassHidden = Array.from(document.querySelectorAll('svg [data-piece]')).every((g) => g.getAttribute('visibility') === 'hidden');
        return out;
      });
    }
    await at(ms);
    const file = `${OUT}/intro/${w}x${h}-${String(ms).padStart(4, '0')}ms.png`;
    await page.screenshot({ path: file });
    saved.push(file);
  }
  const keys = ['mascot', 'skylight', 'pros'];
  const worstD = landing ? Math.max(...keys.map((k) => landing[k].d)) : Infinity;
  check(worstD <= 1, `${w}×${h} each logo piece lands on its header piece: worst edge ${landing ? worstD.toFixed(2) + 'px' : 'no flyers found mid-flight'} ${landing ? keys.map((k) => k + ' ' + landing[k].d.toFixed(2)).join(', ') : ''}`);
  check(landing && keys.every((k) => landing[k].op === '1' && landing[k].vis === 'visible') && landing.glassHidden, `${w}×${h} mid-flight: all three pieces fully opaque, the glass copies handed over (${landing ? JSON.stringify(keys.map((k) => landing[k].op)) + ' glass hidden ' + landing.glassHidden : '-'})`);
  const after = await page.evaluate(() => ({
    flyer: !!document.querySelector('[data-logo-flyer]'),
    pending: document.documentElement.classList.contains('sp-mark-pending'),
    pieces: Array.from(document.querySelectorAll('.site-header [data-logo-piece]')).map((e) => getComputedStyle(e).visibility + ':' + getComputedStyle(e).opacity),
  }));
  check(!after.flyer && !after.pending && after.pieces.length === 3 && after.pieces.every((p) => p === 'visible:1'), `${w}×${h} after landing: flyers gone, the header's logo pieces showing (${JSON.stringify(after)})`);
  check(!errors.length, `${w}×${h} intro: no page errors ${errors.join(' | ')}`);
  await ctx.close();
}

// ------------------------------------------------------------------------------ 2. spread
async function spread(w, h) {
  const ctx = await ctxFor(w, h);
  const page = await ctx.newPage();
  await page.clock.install();
  await page.goto(base + '/', { waitUntil: 'load' });
  const has = (sel) => page.evaluate((s) => !!document.querySelector(s), sel);
  for (let i = 0; i < 600 && !(await has('svg[data-lit]')); i++) await page.clock.runFor(16);
  const t0 = await page.evaluate(() => Number(document.querySelector('svg[data-lit]').getAttribute('data-lit')));
  const portrait = h >= w;
  const dir = `${OUT}/spread/${w}x${h}`;
  await fs.mkdir(dir, { recursive: true });
  let xOnly = 0, yOnly = 0;
  const row = [];
  for (let ms = 2450; ms <= 3500; ms += 50) {
    const t = await page.evaluate((t0) => performance.now() - t0, t0);
    if (ms > t) await page.clock.runFor(ms - t);
    const buf = await page.screenshot();
    await sharp(buf).jpeg({ quality: 70 }).toFile(`${dir}/${ms}ms.jpg`);
    const { data, info: im } = await sharp(buf).greyscale().raw().toBuffer({ resolveWithObject: true });
    const L = (x, y) => data[y * im.width + x];
    const mid = (n) => Array.from({ length: 24 }, (_, i) => Math.round(n * (0.25 + (0.5 * i) / 23)));
    const avg = (pts) => pts.reduce((s, [x, y]) => s + L(x, y), 0) / pts.length;
    const left = avg(mid(h).map((y) => [1, y])), right = avg(mid(h).map((y) => [w - 2, y]));
    const top = avg(mid(w).map((x) => [x, 1])), bottom = avg(mid(w).map((x) => [x, h - 2]));
    const black = (v) => v < 25;
    const xb = black(left) || black(right), yb = black(top) || black(bottom);
    if (xb && !yb) xOnly++;
    if (yb && !xb) yOnly++;
    row.push(`${ms}:${xb ? 'X' : '-'}${yb ? 'Y' : '-'}`);
  }
  check(xOnly === 0, `${w}×${h} spread: no frame with black left/right only (${xOnly}) — ${row.join(' ')}`);
  if (portrait) info(`${w}×${h} spread: ${yOnly} frame(s) with black top/bottom only: the portrait crop's lit glass already spans the screen width before the spread`);
  else check(yOnly === 0, `${w}×${h} spread: no frame with black top/bottom only (${yOnly})`);
  saved.push(`${dir}/ (${row.length} frames)`);
  await ctx.close();
}

// -------------------------------------------------------------------------------- 3. page
async function pageChecks(w, h) {
  const ctx = await ctxFor(w, h);
  await repeatVisit(ctx);
  const page = await ctx.newPage();
  await page.goto(base + '/', { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  // hero media: portrait screens get the mobile files
  const media = await page.evaluate(() => {
    const v = document.querySelector('[data-hero] video');
    const img = document.querySelector('[data-hero] picture img');
    return { video: v?.currentSrc || v?.src, poster: v?.poster, img: img?.currentSrc, portrait: matchMedia('(max-aspect-ratio: 1/1)').matches };
  });
  const want = media.portrait ? 'mobile' : 'desktop';
  check([media.video, media.poster, media.img].every((u) => u && u.includes(want)), `${w}×${h} hero loads the ${want} video, poster and first-paint image (${[media.video, media.poster, media.img].map((u) => u?.split('/').pop()).join(', ')})`);
  if (isMobile(w)) {
    const hero = await page.evaluate(() => {
      const r = document.querySelector('[data-hero]').getBoundingClientRect();
      const copy = document.querySelector('.hero-copy').getBoundingClientRect();
      const btn = document.querySelector('.hero-btn').getBoundingClientRect();
      const call = document.querySelector('.hero-call').getBoundingClientRect();
      return { h: r.height, vh: innerHeight, copyTop: copy.top, left: copy.left, btnW: btn.width, copyW: copy.width, callMid: call.left + call.width / 2 };
    });
    check(Math.abs(hero.h - hero.vh) <= 1, `${w}×${h} hero is the full small viewport (${hero.h} / ${hero.vh})`);
    check(hero.copyTop >= hero.vh * 0.56 - 1, `${w}×${h} hero text inside the bottom 44% (top at ${(100 * hero.copyTop / hero.vh).toFixed(1)}%)`);
    check(Math.abs(hero.callMid - w / 2) <= 1 && hero.btnW >= w - 40 - 1, `${w}×${h} hero: full-width button (${hero.btnW}px), call link centred`);
  }

  // header lockup: mascot, "SKYLIGHT", "PROS" on one line
  const hdr = await page.evaluate(() => {
    const r = (el) => el && el.getBoundingClientRect();
    const q = (s) => r(document.querySelector(s));
    const m = q('.site-header [data-logo-piece="mascot"] svg');
    const sk = q('.site-header [data-logo-piece="skylight"] svg');
    const pr = q('.site-header [data-logo-piece="pros"] svg');
    const row = q('.site-header-row');
    const lockup = document.querySelector('.site-header .logo-lockup');
    const menu = q('.site-header button[aria-controls="mobile-menu"]');
    const call = q('.site-header a[data-header-side]');
    // everything else in the header: text centred on the row's centre line
    const textMid = (el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const rr = Array.from(range.getClientRects()).filter((x) => x.width);
      return rr.length ? (rr[0].top + rr[0].bottom) / 2 : null;
    };
    const others = Array.from(document.querySelectorAll('.site-header-row nav a, .site-header-row a.type-nav, .site-header-row .btn'))
      .filter((e) => e.offsetParent !== null && e.getBoundingClientRect().width)
      .map((e) => [e.textContent.trim().slice(0, 12), textMid(e)]);
    const icons = [menu, call].filter((x) => x && x.width).map((x) => x.top + x.height / 2);
    const fm = q('footer [data-logo-piece="mascot"] svg');
    const fs = q('footer [data-logo-piece="skylight"] svg');
    const fsFill = getComputedStyle(document.querySelector('footer [data-logo-piece="skylight"] path[fill="#F4EEE2"]') || document.body).fill;
    return {
      mH: m.height, cap: sk.height, gap: sk.left - m.right, wordGap: pr.left - sk.right,
      base: sk.bottom - (pr.bottom - (pr.height * 3.5) / 278), mid: (m.top + m.bottom) / 2 - (pr.top + pr.bottom) / 2,
      top: m.top - row.top, rowH: row.height, rowMid: row.top + row.height / 2,
      lockMid: lockup.getBoundingClientRect().left + lockup.getBoundingClientRect().width / 2,
      aria: lockup.getAttribute('aria-label'), href: lockup.getAttribute('href'),
      others, icons,
      menu: menu && menu.width ? [menu.left, menu.width, menu.height] : null,
      call: call && call.width ? [call.right, call.width, call.height] : null,
      foot: [fm.height, fs.height], footCream: fsFill,
    };
  });
  const lk = w < 768 ? { m: 40, cap: 14 } : { m: 52, cap: 18 };
  check(Math.abs(hdr.mH - lk.m) < 0.5 && Math.abs(hdr.cap - lk.cap) < 0.5 && Math.abs(hdr.gap - 12) < 0.5 && Math.abs(hdr.wordGap - (lk.cap * 0.35) / 0.72) < 0.5,
    `${w}×${h} header lockup: mascot ${hdr.mH}px (want ${lk.m}), cap height ${hdr.cap}px (want ${lk.cap}), ${hdr.gap.toFixed(1)}px after the mascot, ${hdr.wordGap.toFixed(1)}px (0.35em) between the words`);
  check(Math.abs(hdr.base) < 0.5 && Math.abs(hdr.mid) < 0.75 && Math.abs(hdr.lockMid - w / 2) <= 1 && hdr.aria === 'Skylight Pros, home' && hdr.href === '/',
    `${w}×${h} header lockup: shared baseline (Δ${hdr.base.toFixed(2)}), lettering centred on the mascot (Δ${hdr.mid.toFixed(2)}), centred on the page (${hdr.lockMid.toFixed(1)}), links home as "${hdr.aria}"`);
  check(Math.abs(hdr.top - 14) < 0.5 && Math.abs(hdr.rowH - (lk.m + 28)) < 0.5, `${w}×${h} header row ${hdr.rowH}px: 14px above and below the mascot (top ${hdr.top.toFixed(1)})`);
  const offs = [...hdr.others.map(([t, y]) => [t, y - hdr.rowMid]), ...hdr.icons.map((y) => ['icon', y - hdr.rowMid])].filter(([, d]) => Math.abs(d) > 1.5);
  check(!offs.length, `${w}×${h} the rest of the header stays centred on the row (${hdr.others.length + hdr.icons.length} items) ${offs.map(([t, d]) => t + ' ' + d.toFixed(1)).join('; ')}`);
  check(Math.abs(hdr.foot[0] - 64) < 0.5 && Math.abs(hdr.foot[1] - 22) < 0.5 && /244, 238, 226/.test(hdr.footCream), `${w}×${h} footer lockup: mascot ${hdr.foot[0]}px, cap ${hdr.foot[1]}px, "SKYLIGHT" in ${hdr.footCream}`);
  if (w < 1024) {
    check(hdr.menu && hdr.call && hdr.menu[0] < w / 3 && hdr.call[0] > (2 * w) / 3, `${w}×${h} header: menu left, lockup centred, call right`);
    check(hdr.menu[1] >= 44 && hdr.menu[2] >= 44 && hdr.call[1] >= 44 && hdr.call[2] >= 44, `${w}×${h} header buttons ≥ 44px (${hdr.menu.slice(1)} / ${hdr.call.slice(1)})`);
  }

  // scroll through so every reveal has played, then measure the whole page
  const H = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < H + h; y += Math.round(h * 0.6)) {
    await page.mouse.wheel(0, Math.round(h * 0.6));
    await page.waitForTimeout(200);
  }
  await page.waitForTimeout(1500);
  const res = await page.evaluate(({ mobile, w }) => {
    const out = { overflow: [document.documentElement.scrollWidth, innerWidth], small: [], body: [], taps: [], contrast: [], checked: { text: 0, body: 0, taps: 0, contrast: 0 } };
    const visible = (el) => {
      if (el.closest('[aria-hidden="true"], [inert], .sr-only, .skip-link, [data-sticky-call]')) return false;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    const describe = (el) => `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : ''} "${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 30)}"`;
    // text size: every element with its own visible text
    for (const el of document.querySelectorAll('body *')) {
      if (!Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      if (!visible(el)) continue;
      out.checked.text++;
      const fs = parseFloat(getComputedStyle(el).fontSize);
      if (fs < 12) out.small.push(`${describe(el)} ${fs}px`);
    }
    // body text
    const minBody = w >= 768 ? 17 : 16;
    for (const el of document.querySelectorAll('.type-body, .type-body-lg, .hero-sub')) {
      if (!visible(el)) continue;
      out.checked.body++;
      const cs = getComputedStyle(el);
      const fs = parseFloat(cs.fontSize);
      if (fs < minBody - 0.05) out.body.push(`${describe(el)} ${fs}px`);
      const lh = parseFloat(cs.lineHeight) / fs;
      if (el.matches('.type-body, .type-body-lg') && Math.abs(lh - 1.55) > 0.02) out.body.push(`${describe(el)} line-height ${lh.toFixed(2)}`);
      if (el.tagName === 'P' && parseFloat(cs.maxWidth) > fs * 0.62 * 62 * 1.2) out.body.push(`${describe(el)} max-width ${cs.maxWidth}`);
    }
    // tap targets (mobile)
    if (mobile) {
      for (const el of document.querySelectorAll('a[href], button, [role="tab"], input, select, textarea, summary')) {
        if (!visible(el)) continue;
        if (el.closest('#mobile-menu')) continue; // checked with the menu open
        out.checked.taps++;
        const r = el.getBoundingClientRect();
        if (r.height < 44 - 0.5 || r.width < 44 - 0.5) out.taps.push(`${describe(el)} ${r.width.toFixed(0)}×${r.height.toFixed(0)}`);
      }
    }
    // contrast: body text and the credentials row, against the first opaque background behind them
    const rgba = (s) => (s.match(/[\d.]+/g) || []).map(Number).concat([1]).slice(0, 4);
    const lum = ([r, g, b]) => {
      const f = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const over = (fg, bg) => [0, 1, 2].map((i) => fg[i] * fg[3] + bg[i] * (1 - fg[3]));
    const bgOf = (el) => {
      for (let e = el; e; e = e.parentElement) {
        const c = rgba(getComputedStyle(e).backgroundColor);
        if (c[3] > 0.95) return c;
        const img = getComputedStyle(e).backgroundImage;
        if (img && img !== 'none' && !img.startsWith('radial-gradient')) return null; // a picture / gradient band
        if (e.matches('[data-hero], article')) return null; // text over photos / video
      }
      return [249, 244, 238, 1];
    };
    for (const el of document.querySelectorAll('.type-body, .type-body-lg, .trust-item')) {
      if (!visible(el)) continue;
      const bg = bgOf(el);
      if (!bg) continue;
      out.checked.contrast++;
      const cs = getComputedStyle(el);
      const fg = rgba(cs.color);
      fg[3] *= parseFloat(cs.opacity);
      const a = lum(over(fg, bg)), b = lum(bg);
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (ratio < 4.5) out.contrast.push(`${describe(el)} ${ratio.toFixed(2)}:1`);
      else if (el.matches('.trust-item')) out.trust = Math.min(out.trust ?? 99, ratio);
    }
    // credentials row spacing (desktop row): equal cell widths
    const cells = Array.from(document.querySelectorAll('[data-trust] .trust-item')).filter((e) => visible(e) && e.closest('.max-md\\:hidden'));
    if (cells.length) {
      const ws = cells.map((c) => c.getBoundingClientRect().width);
      out.trustSpread = Math.max(...ws) - Math.min(...ws);
      out.trustSize = parseFloat(getComputedStyle(cells[0]).fontSize);
    }
    return out;
  }, { mobile: isMobile(w), w });
  check(res.overflow[0] <= res.overflow[1], `${w}×${h} no horizontal overflow (scrollWidth ${res.overflow[0]} ≤ ${res.overflow[1]})`);
  check(!res.small.length, `${w}×${h} no text under 12px (${res.checked.text} elements) ${res.small.slice(0, 8).join('; ')}`);
  check(!res.body.length, `${w}×${h} body text ≥ ${w >= 768 ? 17 : 16}px, line-height 1.55, ≤ ~62ch (${res.checked.body} blocks) ${res.body.slice(0, 8).join('; ')}`);
  if (isMobile(w)) check(!res.taps.length, `${w}×${h} tap targets ≥ 44px (${res.checked.taps}) ${res.taps.slice(0, 10).join('; ')}`);
  check(!res.contrast.length, `${w}×${h} contrast ≥ 4.5:1 for body text and credentials (${res.checked.contrast} checked, credentials worst ${res.trust?.toFixed(2)}:1) ${res.contrast.slice(0, 6).join('; ')}`);
  if (res.trustSize) check(res.trustSize === 13 && res.trustSpread < 1, `${w}×${h} credentials row: 13px, even cells (width spread ${res.trustSpread.toFixed(1)}px)`);

  // tablet (768–899px): every section that keeps two columns gives its text ≥ 300px and lines of
  // body copy ≥ 38 characters (spaces counted); sections that cannot are stacked at 768–899px
  if (w >= 768 && w < 900) {
    const narrow = await page.evaluate(() => {
      const bad = [];
      const perLine = (el) => {
        const lines = new Map();
        let last = null;
        const wk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        for (let n; (n = wk.nextNode()); ) {
          for (let i = 0; i < n.length; i++) {
            if (!n.data[i].trim()) {
              if (last !== null) lines.set(last, lines.get(last) + 1);
              continue;
            }
            const r = document.createRange();
            r.setStart(n, i);
            r.setEnd(n, i + 1);
            const q = r.getClientRects()[0];
            if (!q) continue;
            last = Math.round(q.top / 4);
            lines.set(last, (lines.get(last) || 0) + 1);
          }
        }
        return [...lines.values()];
      };
      for (const el of document.querySelectorAll('main .type-body, main .type-body-lg, footer .type-body')) {
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || el.closest('.sr-only, article')) continue;
        const r = el.getBoundingClientRect();
        if (!r.width || r.width > innerWidth * 0.6) continue; // full-width (stacked) text is fine
        const lines = perLine(el);
        const short = lines.length > 1 ? Math.min(...lines.slice(0, -1)) : Infinity;
        if (r.width < 300 || short < 38) bad.push(`"${el.textContent.trim().slice(0, 28)}" ${r.width.toFixed(0)}px, shortest line ${short}`);
      }
      return bad;
    });
    check(!narrow.length, `${w}×${h} two-column text ≥ 300px wide, body lines ≥ 38 characters ${narrow.join('; ')}`);
  }

  // full-page screenshot (top of page, nothing scrolled)
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(900);
  const file = `${OUT}/${w}x${h}-full.png`;
  await page.screenshot({ path: file, fullPage: true });
  saved.push(file);

  // ---------------------------------------------------------------------------- 4. menu
  if (w < 1024) {
    await page.click('.site-header button[aria-controls="mobile-menu"]');
    await page.waitForTimeout(1500);
    const open = await page.evaluate(() => {
      const m = document.getElementById('mobile-menu');
      const r = m.getBoundingClientRect();
      const links = Array.from(m.querySelectorAll('[data-menu-link]'));
      const targets = Array.from(m.querySelectorAll('a[href], button')).map((e) => e.getBoundingClientRect()).filter((r) => r.width);
      return {
        full: r.width === innerWidth && r.height === innerHeight && getComputedStyle(m).visibility === 'visible',
        locked: getComputedStyle(document.documentElement).overflow === 'hidden',
        focusIn: m.contains(document.activeElement),
        linkSize: links.length ? parseFloat(getComputedStyle(links[0]).fontSize) : 0,
        phone: !!m.querySelector('a[href^="tel:"]'),
        quote: !!Array.from(m.querySelectorAll('a')).find((a) => /quote/i.test(a.textContent)),
        smallTargets: targets.filter((r) => r.height < 44 - 0.5 || r.width < 44 - 0.5).length,
      };
    });
    check(open.full && open.locked && open.focusIn, `${w}×${h} menu: full-screen ${open.full}, scroll locked ${open.locked}, focus inside ${open.focusIn}`);
    check(open.linkSize >= 32 && open.phone && open.quote && open.smallTargets === 0, `${w}×${h} menu: large links (${open.linkSize}px), phone ${open.phone}, quote button ${open.quote}, ${open.smallTargets} targets under 44px`);
    const file2 = `${OUT}/${w}x${h}-menu.png`;
    await page.screenshot({ path: file2 });
    saved.push(file2);
    let trapped = true;
    for (let i = 0; i < 14; i++) {
      await page.keyboard.press(i % 5 === 4 ? 'Shift+Tab' : 'Tab');
      trapped &&= await page.evaluate(() => document.getElementById('mobile-menu').contains(document.activeElement));
    }
    check(trapped, `${w}×${h} menu: focus stays inside over 14 Tab / Shift+Tab presses`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1000);
    const esc = await page.evaluate(() => ({ hidden: document.getElementById('mobile-menu').hasAttribute('inert'), unlocked: getComputedStyle(document.documentElement).overflow !== 'hidden' }));
    check(esc.hidden && esc.unlocked, `${w}×${h} menu: Escape closes and unlocks scroll`);
    await page.click('.site-header button[aria-controls="mobile-menu"]');
    await page.waitForTimeout(1300);
    await page.click('#mobile-menu [data-menu-close]');
    await page.waitForTimeout(1000);
    const cls = await page.evaluate(() => document.getElementById('mobile-menu').hasAttribute('inert'));
    check(cls, `${w}×${h} menu: the Close button closes it`);
  }
  await ctx.close();
}

// ---------------------------------------------------------------------- 5. reduced motion
async function noFlight(w, h) {
  for (const [label, opts, repeat] of [
    ['reduced motion', { reducedMotion: 'reduce' }, false],
    ['repeat visit', {}, true],
  ]) {
    const ctx = await ctxFor(w, h, opts);
    if (repeat) await repeatVisit(ctx);
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      window.__flyer = false;
      new MutationObserver(() => {
        if (document.querySelector('[data-logo-flyer]')) window.__flyer = true;
      }).observe(document, { subtree: true, childList: true });
    });
    await page.goto(base + '/', { waitUntil: 'load' });
    await page.waitForTimeout(2500);
    const r = await page.evaluate(() => ({
      flyer: window.__flyer,
      pieces: Array.from(document.querySelectorAll('.site-header [data-logo-piece]')).map((e) => getComputedStyle(e).visibility),
      op: getComputedStyle(document.querySelector('.site-header')).opacity,
    }));
    check(!r.flyer && r.pieces.every((v) => v === 'visible') && r.op === '1', `${w}×${h} ${label}: no flight, header logo shown (${JSON.stringify(r)})`);
    await ctx.close();
  }
}

for (const [w, h] of SIZES) {
  log(`\n== ${w}×${h}`);
  await intro(w, h);
  await spread(w, h);
  await pageChecks(w, h);
  if (w === 390 || w === 1440) await noFlight(w, h);
}
// under 360px: the header shows the mascot alone
{
  const ctx = await ctxFor(340, 700);
  await repeatVisit(ctx);
  const page = await ctx.newPage();
  await page.goto(base + '/', { waitUntil: 'load' });
  await page.waitForTimeout(800);
  const r = await page.evaluate(() => ({
    words: getComputedStyle(document.querySelector('.site-header .logo-lockup-words')).display,
    mascot: document.querySelector('.site-header [data-logo-piece="mascot"] svg').getBoundingClientRect().height,
    overflow: document.documentElement.scrollWidth <= innerWidth,
  }));
  check(r.words === 'none' && r.mascot === 40 && r.overflow, `340×700 header: mascot only under 360px (${JSON.stringify(r)})`);
  await ctx.close();
}
await browser.close();
log(`\n${fails ? fails + ' FAILED' : 'ALL PASSED'}`);
log('\nsaved:\n' + saved.map((s) => '  ' + s).join('\n'));
await fs.writeFile(`${OUT}/results.txt`, lines.join('\n') + '\n');
process.exit(fails ? 1 : 0);
