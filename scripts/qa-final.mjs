// Final polish QA. Usage: node scripts/qa-final.mjs [baseUrl] [--only=390x844,...]  → qa/final/
// Run against a production build (npm run build && npx next start -p 3130).
// Sizes: 360×740, 390×844, 430×932, 768×1024 (mobile) and 1440×900, 1920×1080.
//  1. intro (fresh session, real clock): frames at 700 / 1900 / 2950 / 3400 / 3900 / 9000 ms; the
//     flying head's end box vs the header mark (≤ 1px); after landing the flyer is gone and the mark shows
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
const FRAMES = [700, 1900, 2950, 3400, 3900, 9000];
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
      // mid-flight: jump the flyer's animations to their end, measure, put them back
      await at(3260);
      landing = await page.evaluate(() => {
        const fl = document.querySelector('[data-head-flyer]');
        const mark = document.querySelector('[data-header-mark] svg');
        if (!fl || !mark) return null;
        const an = [fl, ...fl.querySelectorAll('*')].flatMap((e) => e.getAnimations());
        an.forEach((a) => a.pause());
        const keep = an.map((a) => a.currentTime);
        an.forEach((a) => (a.currentTime = a.effect.getComputedTiming().endTime - 0.01));
        const f = fl.querySelector('svg').getBoundingClientRect();
        const m = mark.getBoundingClientRect();
        an.forEach((a, i) => {
          a.currentTime = keep[i];
          a.play();
        });
        return { dx: f.x - m.x, dy: f.y - m.y, dw: f.width - m.width, dh: f.height - m.height, animations: an.length };
      });
    }
    await at(ms);
    const file = `${OUT}/intro/${w}x${h}-${String(ms).padStart(4, '0')}ms.png`;
    await page.screenshot({ path: file });
    saved.push(file);
  }
  const d = landing ? Math.max(...['dx', 'dy', 'dw', 'dh'].map((k) => Math.abs(landing[k]))) : Infinity;
  check(d <= 1, `${w}×${h} head lands on the header mark: worst edge ${landing ? d.toFixed(2) + 'px' : 'no flyer found mid-flight'}`);
  const after = await page.evaluate(() => ({
    flyer: !!document.querySelector('[data-head-flyer]'),
    pending: document.documentElement.classList.contains('sp-mark-pending'),
    vis: getComputedStyle(document.querySelector('[data-header-mark]')).visibility,
    // the wordmark's fade has finished (the "SAN DIEGO" line is styled at 0.75)
    words: Array.from(document.querySelectorAll('.site-header [data-logo-word]')).map((e) => e.getAnimations().filter((a) => a.playState === 'running').length + ':' + getComputedStyle(e).opacity),
  }));
  check(!after.flyer && !after.pending && after.vis === 'visible' && after.words.every((o) => o.startsWith('0:') && parseFloat(o.slice(2)) >= 0.75), `${w}×${h} after landing: flyer gone, real mark and wordmark showing (${JSON.stringify(after)})`);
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

  // header layout + marks
  const hdr = await page.evaluate(() => {
    const r = (el) => el && el.getBoundingClientRect();
    const mark = r(document.querySelector('[data-header-mark] svg'));
    const word = r(document.querySelector('.site-header .logo-word'));
    const lockup = r(document.querySelector('.site-header .logo-lockup'));
    const menu = r(document.querySelector('.site-header button[aria-controls="mobile-menu"]'));
    const call = r(document.querySelector('.site-header a[data-header-side]'));
    const sub = document.querySelector('.site-header .logo-sub');
    const foot = r(document.querySelector('footer .logo-mark'));
    return {
      markH: mark.height, gap: word.left - mark.right, dy: mark.top + mark.height / 2 - (word.top + word.height / 2),
      lockMid: lockup.left + lockup.width / 2,
      menu: menu && menu.width ? [menu.left, menu.width, menu.height] : null,
      call: call && call.width ? [call.right, call.width, call.height] : null,
      sub: !!sub && getComputedStyle(sub).display !== 'none',
      footH: foot.height,
      footColor: getComputedStyle(document.querySelector('footer .logo-mark')).color,
    };
  });
  const markWant = w < 768 ? 24 : 28;
  check(Math.abs(hdr.markH - markWant) < 0.5 && Math.abs(hdr.gap - 10) < 0.5 && Math.abs(hdr.dy) < 0.75, `${w}×${h} header mark ${hdr.markH}px (want ${markWant}), ${hdr.gap.toFixed(1)}px from the wordmark, centred on its line (Δ${hdr.dy.toFixed(2)})`);
  check(Math.abs(hdr.footH - 40) < 0.5, `${w}×${h} footer mark ${hdr.footH}px in ${hdr.footColor}`);
  if (w < 1024) {
    check(hdr.menu && hdr.call && hdr.menu[0] < w / 3 && hdr.call[0] > (2 * w) / 3 && Math.abs(hdr.lockMid - w / 2) <= 1, `${w}×${h} header: menu left, lockup centred (${hdr.lockMid.toFixed(1)}), call right`);
    check(hdr.menu[1] >= 44 && hdr.menu[2] >= 44 && hdr.call[1] >= 44 && hdr.call[2] >= 44, `${w}×${h} header buttons ≥ 44px (${hdr.menu.slice(1)} / ${hdr.call.slice(1)})`);
    if (w < 768) check(hdr.sub === w >= 380, `${w}×${h} "SAN DIEGO" ${hdr.sub ? 'shown' : 'hidden'} (hidden under 380px)`);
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
        if (document.querySelector('[data-head-flyer]')) window.__flyer = true;
      }).observe(document, { subtree: true, childList: true });
    });
    await page.goto(base + '/', { waitUntil: 'load' });
    await page.waitForTimeout(2500);
    const r = await page.evaluate(() => ({ flyer: window.__flyer, vis: getComputedStyle(document.querySelector('[data-header-mark]')).visibility, op: getComputedStyle(document.querySelector('.site-header')).opacity }));
    check(!r.flyer && r.vis === 'visible' && r.op === '1', `${w}×${h} ${label}: no flight, header mark shown (${JSON.stringify(r)})`);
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
await browser.close();
log(`\n${fails ? fails + ' FAILED' : 'ALL PASSED'}`);
log('\nsaved:\n' + saved.map((s) => '  ' + s).join('\n'));
await fs.writeFile(`${OUT}/results.txt`, lines.join('\n') + '\n');
process.exit(fails ? 1 : 0);
