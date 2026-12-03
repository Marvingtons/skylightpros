// Home intro + hero video QA. Usage: node scripts/qa-hero-intro.mjs [baseUrl]  → qa/hero-intro/
// Run against a production build (npm run build && npx next start -p 3110), real clock.
//  - screenshots at 700 / 1400 / 1900 / 2900 / 3600 / 9000 ms from intro start, 1440×900, 390×844, 360×740
//  - intro background is #050505 (bottom centre pixel) at 700 and 1400ms; fade and text sit at opacity 0
//  - stacking: poster < video < fade < intro overlay < hero text
//  - no cream-fade pixels above the 38% line (≥1024px) / 56% line (below)
//  - phones: logo inside the screen with ≥24px clear each side, copy inside the bottom 44%, 44px
//    targets, two-line headline, nothing overflowing horizontally
//  - hand-off: top 30% of the frame (no UI there) compared just before and after the overlay leaves,
//    minus the boxes of the logo pieces still flying to the header
//  - video still playing at 9000 ms; scroll locked during the intro; header hidden until hand-off
//  - readability: headline, eyebrow, subline and call link contrast against the darkest 5% of the
//    pixels behind the words (their text extent, not the block box), on every shot of the video
import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import sharp from 'sharp';

const base = process.argv[2] || 'http://localhost:3110';
const OUT = 'qa/hero-intro';
const TIMES = [700, 1400, 1900, 2900, 3600, 9000];
const SHOTS = [
  ['skylight', 2.5],
  ['bedroom', 7],
  ['coffee mug', 11.5],
  ['living room', 16],
  ['carafe', 20.5],
];
const SIZES = [
  [1440, 900],
  [390, 844],
  [360, 740],
];
const worst = {}; // `${size} ${selector}` → { ratio, shot }
await fs.mkdir(OUT, { recursive: true });

const lines = [];
const log = (s) => (lines.push(s), console.log(s));
let fails = 0;
const check = (ok, msg) => (ok || fails++, log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required'] });

async function region(buf, w, h, top, height) {
  return sharp(buf).resize(w, h).extract({ left: 0, top, width: w, height }).greyscale().raw().toBuffer();
}
const meanDiff = (a, b, w = 0, skip = []) => {
  // skip: screen rects (the logo still in flight to the header) left out of the comparison
  let d = 0;
  let n = 0;
  for (let i = 0; i < a.length; i++) {
    if (skip.length) {
      const x = i % w;
      const y = Math.floor(i / w);
      if (skip.some((r) => x >= r.x0 && x < r.x1 && y >= r.y0 && y < r.y1)) continue;
    }
    d += Math.abs(a[i] - b[i]);
    n++;
  }
  return d / Math.max(n, 1);
};

for (const [w, h] of SIZES) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  const videoHits = []; // every hero MP4 response: [status, url]
  page.on('response', (r) => /\/hero-(desktop|mobile)-v\d+\.mp4/.test(r.url()) && videoHits.push([r.status(), r.url()]));
  // t0 = the moment the intro starts drawing (data-playing is set right before the first animate)
  // the intro stamps its own clock: data-playing = performance.now() at t = 0, data-handoff likewise
  await page.addInitScript(() => {
    new MutationObserver(() => {
      const svg = document.querySelector('svg[data-playing]');
      if (!svg) return;
      if (window.__t0 === undefined) window.__t0 = Number(svg.getAttribute('data-playing'));
      if (svg.hasAttribute('data-handoff')) window.__handoff = Number(svg.getAttribute('data-handoff')) - window.__t0;
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-playing', 'data-handoff'] });
  });
  await page.goto(base + '/', { waitUntil: 'commit' });
  await page.waitForFunction(() => window.__t0 !== undefined, null, { timeout: 15000 });
  const now = () => page.evaluate(() => performance.now() - window.__t0);
  const at = async (ms) => {
    const t = await now();
    if (ms > t) await sleep(ms - t);
    const actual = Math.round(await now());
    return actual;
  };

  const state = async () =>
    page.evaluate(() => {
      const v = document.querySelector('section[data-hero] video');
      const hdr = document.querySelector('.site-header');
      return {
        locked: document.documentElement.classList.contains('sp-locked'),
        header: hdr ? Number(getComputedStyle(hdr).opacity) : null,
        overlay: !!document.querySelector('.hero-intro-art'),
        paused: v.paused,
        time: v.currentTime,
        src: v.currentSrc,
      };
    });

  const shots = {};
  let pre = null;
  let flying = [];
  const phone = w < 768;
  for (const t of [700, 1400, 1900, 2900, 3470, 3600, 9000]) {
    const actual = await at(t);
    const buf = await page.screenshot();
    shots[t] = buf;
    if (TIMES.includes(t)) await fs.writeFile(`${OUT}/${w}x${h}-${String(t).padStart(4, '0')}ms.png`, buf);
    const s = await state();
    log(`${w}x${h} @${t}ms (actual ${actual}): overlay=${s.overlay} locked=${s.locked} header=${s.header} video ${s.paused ? 'paused' : 'playing'} t=${s.time.toFixed(2)}`);
    if (t === 700 || t === 1400) {
      const { data, info } = await sharp(buf).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      const o = ((h - 2) * info.width + Math.round(w / 2)) * 3;
      const px = [data[o], data[o + 1], data[o + 2]];
      check(px.every((c) => Math.abs(c - 5) <= 2), `${w}x${h} @${t}ms: intro background at bottom centre is rgb(${px.join(',')}) (target #050505 ±2)`);
      const st = await page.evaluate(() => {
        const z = (sel) => Number(getComputedStyle(document.querySelector(sel)).zIndex) || 0;
        const op = (sel) => Number(getComputedStyle(document.querySelector(sel)).opacity);
        const order = [...document.querySelector('section[data-hero]').children].map((e) => e.matches('picture') ? 'poster' : e.matches('video') ? 'video' : e.matches('[data-hero-fade]') ? 'fade' : e.matches('.hero-intro-art') ? 'overlay' : e.matches('[data-hero-ui]') ? 'text' : null).filter(Boolean);
        const lg = document.querySelector('[data-logolines]').getBoundingClientRect();
        return { order, zFade: z('[data-hero-fade]'), zArt: z('.hero-intro-art'), zUi: z('[data-hero-ui]'), fade: op('[data-hero-fade]'), ui: op('[data-hero-ui]'), logo: { l: lg.left, r: lg.right, t: lg.top, b: lg.bottom } };
      });
      if (t === 700) {
        check(st.order.join(' < ') === 'poster < video < fade < overlay < text' && st.zFade < st.zArt && st.zArt < st.zUi, `${w}x${h}: stacking ${st.order.join(' < ')} (z ${st.zFade} / ${st.zArt} / ${st.zUi})`);
        check(st.fade === 0 && st.ui === 0, `${w}x${h}: fade and hero text at opacity 0 during the intro (${st.fade}, ${st.ui})`);
      }
      if (t === 1400) {
        const clear = Math.min(st.logo.l, w - st.logo.r);
        check(clear >= 24 && st.logo.t >= 0 && st.logo.b <= h, `${w}x${h}: logo inside the screen, ${clear.toFixed(1)}px clear at the nearer side (min 24)`);
      }
    }
    if (t === 1900) {
      check(s.locked, `${w}x${h}: scroll locked during the intro`);
      check(s.header === 0, `${w}x${h}: header hidden during the intro`);
      check(s.paused, `${w}x${h}: video not playing before hand-off`);
    }
    if (t === 9000) {
      await sleep(400);
      const s2 = await state();
      check(!s.paused && s2.time > s.time, `${w}x${h}: video playing at 9000ms (${s.time.toFixed(2)}s → ${s2.time.toFixed(2)}s), ${s.src.split('/').pop()}`);
      check(!s.overlay && !s.locked && s.header === 1, `${w}x${h}: overlay unmounted, scroll restored, header shown`);
      // media host: pass EXPECT_MEDIA=<NEXT_PUBLIC_MEDIA_BASE> to require the video to come from it
      const want = process.env.EXPECT_MEDIA?.replace(/\/+$/, '');
      const okHits = videoHits.length > 0 && videoHits.every(([st, u]) => (st === 200 || st === 206) && (!want || u.startsWith(want + '/')) && !/[^:]\/\//.test(u));
      check(okHits, `${w}x${h}: video requests ${[...new Set(videoHits.map(([st, u]) => st + ' ' + u))].join(', ') || 'none'}`);
    }
    if (t === 3470) {
      pre = buf;
      // the logo pieces fly to the header across the hand-off (on phones through the top 30%):
      // their boxes, padded, are not part of the poster-vs-frame comparison
      flying = await page.evaluate(() =>
        [...document.querySelectorAll('[data-flyer-piece], svg[data-playing] [data-logofull]')].map((e) => {
          const r = e.getBoundingClientRect();
          return { x0: Math.floor(r.left) - 6, y0: Math.floor(r.top) - 6, x1: Math.ceil(r.right) + 6, y1: Math.ceil(r.bottom) + 6 };
        }).filter((r) => r.x1 - r.x0 > 12 && r.y1 - r.y0 > 12),
      );
    }
  }
  const handoff = await page.evaluate(() => window.__handoff);
  check(Math.abs(handoff - 3500) < 60, `${w}x${h}: hand-off at ${Math.round(handoff)}ms (target 3500)`);
  // no jump: the overlay just before hand-off (fully lit poster) vs the video's own frame 0 with
  // everything above it hidden. Top 30% only: the logo is still fading out lower down at 3470.
  await page.evaluate(async () => {
    document.querySelector('[data-hero-ui]').style.visibility = 'hidden';
    document.querySelector('.site-header').style.visibility = 'hidden';
    const v = document.querySelector('section[data-hero] video');
    v.pause();
    await new Promise((r) => {
      v.addEventListener('seeked', r, { once: true });
      v.currentTime = 0;
    });
  });
  const frame0 = await page.screenshot();
  await fs.writeFile(`${OUT}/${w}x${h}-handoff-overlay.png`, pre);
  await fs.writeFile(`${OUT}/${w}x${h}-handoff-video-frame0.png`, frame0);
  await page.evaluate(() => {
    document.querySelector('[data-hero-ui]').style.visibility = '';
    document.querySelector('.site-header').style.visibility = '';
    document.querySelector('section[data-hero] video').play();
  });
  const top = Math.round(h * 0.3);
  const d = meanDiff(await region(pre, w, h, 0, top), await region(frame0, w, h, 0, top), w, flying);
  check(d < 2, `${w}x${h}: no jump at hand-off (overlay poster vs video frame 0, top 30% mean abs diff ${d.toFixed(2)}/255, ${flying.length} logo box(es) excluded)`);
  // pre-existing: the Intro section's shadow-olive.mp4 is an untracked local file (see BUILD_LOG)
  const known = errors.filter((e) => /shadow-olive|Failed to load resource/.test(e));
  const real = errors.filter((e) => !known.includes(e));
  if (known.length) log(`NOTE  ${w}x${h}: known missing file: ${known.filter((e) => /shadow-olive/.test(e)).join(' | ')}`);
  check(real.length === 0, `${w}x${h}: no console errors${real.length ? ': ' + real.join(' | ') : ''}`);

  // the cream fade: nothing above its line. Same frame with and without the fade must match exactly
  // above 70% (desktop) / 52% (phones) of the hero, and differ below it.
  {
    await page.evaluate(async () => {
      const v = document.querySelector('section[data-hero] video');
      v.pause();
      await new Promise((r) => {
        v.addEventListener('seeked', r, { once: true });
        v.currentTime = 2.5;
      });
      document.querySelector('[data-hero-ui]').style.visibility = 'hidden';
    });
    const withFade = await page.screenshot();
    await page.evaluate(() => (document.querySelector('[data-hero-fade]').style.visibility = 'hidden'));
    const noFade = await page.screenshot();
    const band = await page.evaluate(() => {
      const f = document.querySelector('[data-hero-fade]').getBoundingClientRect();
      const s = document.querySelector('section[data-hero]').getBoundingClientRect();
      document.querySelector('[data-hero-fade]').style.visibility = '';
      document.querySelector('[data-hero-ui]').style.visibility = '';
      document.querySelector('section[data-hero] video').play();
      return { top: f.top, share: f.height / s.height };
    });
    const line = Math.floor(band.top);
    const a = await sharp(withFade).extract({ left: 0, top: 0, width: w, height: line }).raw().toBuffer();
    const b = await sharp(noFade).extract({ left: 0, top: 0, width: w, height: line }).raw().toBuffer();
    let max = 0;
    for (let i = 0; i < a.length; i++) max = Math.max(max, Math.abs(a[i] - b[i]));
    const below = meanDiff(await region(withFade, w, h, h - 20, 20), await region(noFade, w, h, h - 20, 20));
    const want = w < 1024 ? 0.56 : 0.38;
    check(Math.abs(band.share - want) < 0.005 && max === 0 && below > 5, `${w}x${h}: fade is the bottom ${(band.share * 100).toFixed(1)}% (want ${want * 100}%), max diff above its line ${max}, mean diff in the bottom 20px ${below.toFixed(1)}`);
  }

  // layout: no horizontal overflow; phones: copy in the bottom 44%, 44px targets, two-line headline
  {
    const L = await page.evaluate(() => {
      const r = (e) => e.getBoundingClientRect();
      const vis = (e) => getComputedStyle(e).display !== 'none' && r(e).width > 0;
      const els = [...document.querySelectorAll('.site-header *, [data-hero-ui] *')].filter(vis);
      const over = els.filter((e) => r(e).left < -0.5 || r(e).right > innerWidth + 0.5).map((e) => e.tagName + '.' + String(e.className).slice(0, 30));
      const h1 = document.querySelector('#hero-title');
      const lh = parseFloat(getComputedStyle(h1).lineHeight);
      const copy = document.querySelector('[data-hero-ui] .hero-copy');
      const btn = document.querySelector('[data-hero-ui] .btn');
      const call = document.querySelector('[data-hero-ui] .hero-call');
      const hdr = [...document.querySelectorAll('.site-header a, .site-header button')].filter(vis);
      return {
        scroll: document.documentElement.scrollWidth,
        over,
        h1: { fs: parseFloat(getComputedStyle(h1).fontSize), lh, lines: Math.round(r(h1).height / lh), clip: h1.scrollWidth > h1.clientWidth + 0.5 },
        copyTop: r(copy).top + parseFloat(getComputedStyle(copy).paddingTop),
        hero: r(document.querySelector('section[data-hero]')).height,
        btn: { h: r(btn).height, w: r(btn).width, l: r(btn).left },
        call: { h: r(call).height, c: r(call).left + r(call).width / 2 },
        hdr: hdr.map((e) => ({ label: e.getAttribute('aria-label') || e.textContent.trim().slice(0, 20), h: r(e).height, w: r(e).width, x: r(e).left + r(e).width / 2 })),
      };
    });
    check(L.scroll <= w && L.over.length === 0, `${w}x${h}: nothing overflows horizontally (scrollWidth ${L.scroll}${L.over.length ? '; ' + L.over.join(', ') : ''})`);
    check(L.h1.lines === 2 && !L.h1.clip, `${w}x${h}: headline ${L.h1.fs.toFixed(1)}px / line-height ${(L.h1.lh / L.h1.fs).toFixed(2)}, ${L.h1.lines} lines, not clipped`);
    if (phone) {
      check(L.copyTop >= L.hero * 0.56, `${w}x${h}: copy starts at ${((L.copyTop / L.hero) * 100).toFixed(1)}% of the hero (inside the bottom 44%: ≥ 56%)`);
      check(L.btn.h >= 44 && Math.abs(L.btn.l - 20) < 1 && Math.abs(L.btn.w - (w - 40)) < 1, `${w}x${h}: button full width (${L.btn.w}px at x ${L.btn.l}), ${L.btn.h}px tall`);
      check(L.call.h >= 44 && Math.abs(L.call.c - w / 2) < 1, `${w}x${h}: call link centred, ${L.call.h}px tall`);
      const [menu, logo, callIcon] = L.hdr;
      check(L.hdr.length === 3 && menu.h >= 44 && menu.w >= 44 && callIcon.h >= 44 && callIcon.w >= 44 && Math.abs(logo.x - w / 2) < 1, `${w}x${h}: header is menu · centred logo lockup · call icon, 44px targets (${L.hdr.map((e) => `${e.label} ${Math.round(e.w)}×${Math.round(e.h)}`).join(' · ')})`);
    }
  }

  // the intro plays once per session
  await page.reload();
  await sleep(600);
  const again = await state();
  check(!again.overlay && !again.locked, `${w}x${h}: reload in the same session skips the intro`);

  // readability on each shot (repeat visit: video + UI at once)
  const els = ['#hero-title', '[data-hero-ui] .hero-eyebrow', '[data-hero-ui] .hero-sub', '[data-hero-ui] .hero-call'];
  const MIN = { '#hero-title': 3, '[data-hero-ui] .hero-eyebrow': 4.5, '[data-hero-ui] .hero-sub': 4.5, '[data-hero-ui] .hero-call': 4.5 };
  for (const [name, sec] of SHOTS) {
    await page.evaluate(async (sec) => {
      const v = document.querySelector('section[data-hero] video');
      v.pause();
      await new Promise((r) => {
        v.addEventListener('seeked', r, { once: true });
        v.currentTime = sec;
      });
    }, sec);
    const full = await page.screenshot();
    await fs.writeFile(`${OUT}/${w}x${h}-shot-${name.replace(' ', '-')}.png`, full);
    // the same frame with the text hidden (the cream fade stays) to sample what sits behind it
    await page.addStyleTag({ content: '#hero-title, [data-hero-ui] .hero-eyebrow, [data-hero-ui] .hero-sub, [data-hero-ui] .hero-call { color: transparent !important }', }).then((h) => h.evaluate((n) => n.setAttribute('data-qa', '')));
    const bg = await page.screenshot();
    await page.evaluate(() => document.querySelector('style[data-qa]')?.remove());
    const report = [];
    for (const sel of els) {
      const r = await page.evaluate((sel) => {
        const e = document.querySelector(sel);
        // the words' own extent (a block element spans its whole column, far wider than its text)
        const range = document.createRange();
        range.selectNodeContents(e);
        const b = range.getBoundingClientRect();
        return { x: b.x, y: b.y, w: b.width, h: b.height, color: getComputedStyle(e).color };
      }, sel);
      const px = await sharp(bg)
        .extract({ left: Math.max(0, Math.floor(r.x)), top: Math.max(0, Math.floor(r.y)), width: Math.min(w - Math.floor(r.x), Math.ceil(r.w)), height: Math.ceil(r.h) })
        .removeAlpha()
        .raw()
        .toBuffer();
      const lum = [];
      const lin = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
      for (let i = 0; i < px.length; i += 3) lum.push(0.2126 * lin(px[i]) + 0.7152 * lin(px[i + 1]) + 0.0722 * lin(px[i + 2]));
      lum.sort((a, b) => a - b);
      const dark = lum[Math.floor(lum.length * 0.05)];
      const [tr, tg, tb] = r.color.match(/\d+/g).map(Number);
      const tl = 0.2126 * lin(tr) + 0.7152 * lin(tg) + 0.0722 * lin(tb);
      const ratio = (dark + 0.05) / (tl + 0.05);
      report.push(`${sel.replace('[data-hero-ui] ', '')} ${ratio.toFixed(1)}:1`);
      const k = `${w}x${h} ${sel.replace('[data-hero-ui] ', '')}`;
      if (!worst[k] || ratio < worst[k].ratio) worst[k] = { ratio, shot: name };
      check(ratio >= MIN[sel], `${w}x${h} ${name}: ${sel} contrast ${ratio.toFixed(2)}:1 (min ${MIN[sel]}:1, vs darkest 5% behind it)`);
    }
  }
  await ctx.close();
}

// reduced motion: no intro, poster + UI, no autoplay
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto(base + '/');
  await sleep(1500);
  const s = await page.evaluate(() => {
    const v = document.querySelector('section[data-hero] video');
    return { overlay: getComputedStyle(document.querySelector('.hero-intro-art') ?? document.body).display, armed: document.documentElement.classList.contains('sp-preloading'), paused: v.paused, poster: v.poster, ui: getComputedStyle(document.querySelector('[data-hero-ui]')).opacity };
  });
  check(!s.armed && s.paused && s.ui === '1' && /hero-poster-desktop/.test(s.poster), `reduced motion: no intro, UI shown, poster set, video not autoplaying`);
  await ctx.close();
}

// an inner-page landing marks the session, so Home then skips the intro
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(base + '/services');
  await page.goto(base + '/');
  await sleep(800);
  const armed = await page.evaluate(() => !!document.querySelector('.hero-intro-art') || document.documentElement.classList.contains('sp-preloading'));
  check(!armed, 'inner-page landing: Home renders the video and UI at once');
  await ctx.close();
}

await browser.close();
log('\nworst contrast per element (text vs the darkest 5% behind it, over all five shots):');
for (const [k, v] of Object.entries(worst)) log(`  ${k}: ${v.ratio.toFixed(2)}:1 (${v.shot})`);
log(fails ? `\n${fails} FAILED` : '\nALL PASS');
await fs.writeFile(`${OUT}/results.txt`, lines.join('\n') + '\n');
process.exit(fails ? 1 : 0);
