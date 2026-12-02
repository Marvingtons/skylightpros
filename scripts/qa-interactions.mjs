// Interaction QA for the Section 14 checklist. Usage: node scripts/qa-interactions.mjs [baseUrl] [outDir]
// Run against `npm run dev` (dev-only badge/banner/test route are part of the checks).
import { chromium } from 'playwright';
import fs from 'node:fs/promises';

const base = process.argv[2] || 'http://localhost:3100';
const out = process.argv[3] || 'qa/interactions';
await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const results = [];
const check = (name, ok, detail = '') => {
  results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
  console.log(results[results.length - 1]);
};
const skipPreloader = (page) => page.addInitScript(() => sessionStorage.setItem('sp-preloaded', '1'));
const wait = (page, ms) => page.waitForTimeout(ms);
const PAGES = ['/', '/services', '/projects', '/projects/kitchen-skylights', '/about', '/contact'];

// ---------- desktop ----------
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await skipPreloader(page);
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

  await page.goto(base + '/', { waitUntil: 'load' });
  await wait(page, 1500);

  // header: transparent at top → solid after scroll; hides on scroll down, shows on scroll up
  const hdr = page.locator('header').first();
  const bgTop = await hdr.evaluate((h) => getComputedStyle(h).backgroundColor);
  await page.mouse.wheel(0, 600);
  await wait(page, 1200);
  const hiddenDown = await hdr.evaluate((h) => h.getBoundingClientRect().bottom <= 1);
  await page.mouse.wheel(0, -200);
  await wait(page, 1200);
  const shownUp = await hdr.evaluate((h) => h.getBoundingClientRect().top >= 0);
  const bgSolid = await hdr.evaluate((h) => getComputedStyle(h).backgroundColor);
  check('header transparent over hero', /rgba\(0, 0, 0, 0\)|transparent/.test(bgTop), bgTop);
  check('header hides on scroll down', hiddenDown);
  check('header reappears on scroll up and is solid', shownUp && !/rgba\(0, 0, 0, 0\)/.test(bgSolid), bgSolid);

  // client-side navigation through every page: no console errors (ScrollTrigger etc.)
  for (const p of PAGES.slice(1)) {
    const link = page.locator(`a[href="${p}"]`).first();
    if (await link.count()) {
      // header may be hidden (scrolled down) — click the Next <Link> programmatically
      await link.evaluate((a) => a.click());
    } else {
      await page.evaluate((href) => {
        const a = document.createElement('a');
        a.href = href;
        document.body.appendChild(a);
        a.click();
      }, p);
    }
    await page.waitForURL('**' + p);
    await wait(page, 1200);
    await page.mouse.wheel(0, 3000);
    await wait(page, 800);
  }
  await page.goBack();
  await wait(page, 800);
  await page.goto(base + '/', { waitUntil: 'load' });
  await wait(page, 800);
  check('no console errors after client navigation across all pages', errors.length === 0, errors.slice(0, 3).join(' | '));

  // every page: tap-to-call link + quote CTA
  for (const p of PAGES) {
    await page.goto(base + p, { waitUntil: 'load' });
    const tel = await page.locator('main a[href^="tel:"], header a[href^="tel:"]').count();
    const quote = await page.locator('main a[href="/contact"], header a[href="/contact"], main form').count();
    check(`${p}: tap-to-call + quote CTA present`, tel > 0 && quote > 0, `tel=${tel} quote=${quote}`);
  }

  // reveals fire once: scroll down/up/down, transforms on revealed lines stay 0
  await page.goto(base + '/', { waitUntil: 'load' });
  await wait(page, 1000);
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 700), await wait(page, 350);
  await wait(page, 1600);
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, -700), await wait(page, 250);
  await wait(page, 800);
  const hiddenLines = await page.evaluate(() =>
    [...document.querySelectorAll('.rt-line')].filter((l) => {
      const r = l.getBoundingClientRect();
      return r.top < innerHeight * 3 && /matrix\(1, 0, 0, 1, 0, [1-9]/.test(getComputedStyle(l).transform);
    }).length,
  );
  check('revealed lines stay revealed after scrolling back up (fire once)', hiddenLines === 0, `still-offset lines=${hiddenLines}`);

  // projects filter: Flip
  await page.goto(base + '/projects', { waitUntil: 'load' });
  await wait(page, 1200);
  await page.click('button:has-text("Commercial")');
  await wait(page, 150);
  const midFlip = await page.evaluate(() => [...document.querySelectorAll('[data-flip]')].some((el) => getComputedStyle(el).transform !== 'none' || el.style.position === 'absolute'));
  await wait(page, 1400);
  const visibleCards = await page.evaluate(() => [...document.querySelectorAll('[data-flip]')].filter((el) => getComputedStyle(el).display !== 'none').length);
  await page.screenshot({ path: `${out}/projects-filter-commercial.png` });
  check('projects filter animates with Flip and filters to 1 commercial card', midFlip && visibleCards === 1, `animating=${midFlip} visible=${visibleCards}`);
  await page.click('button:has-text("All")');
  await wait(page, 1400);
  const allCards = await page.evaluate(() => [...document.querySelectorAll('[data-flip]')].filter((el) => getComputedStyle(el).display !== 'none').length);
  check('filter back to All shows 3 cards', allCards === 3);

  // project detail dev banner
  await page.goto(base + '/projects/kitchen-skylights', { waitUntil: 'load' });
  check('project detail shows dev placeholder banner', (await page.locator('text=PLACEHOLDER PROJECT').count()) === 1);

  // keyboard: skip link + visible focus
  await page.goto(base + '/', { waitUntil: 'load' });
  await page.keyboard.press('Tab');
  const skip = await page.evaluate(() => document.activeElement?.textContent?.trim());
  const outline = await page.evaluate(() => getComputedStyle(document.activeElement).outlineColor);
  check('first Tab focuses "Skip to content"', skip === 'Skip to content');
  await page.keyboard.press('Tab');
  const ring = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle + ' ' + getComputedStyle(document.activeElement).outlineColor);
  check('focus ring visible (daylight outline)', /solid rgb\(232, 201, 160\)/.test(ring), ring);
  await ctx.close();
}

// ---------- mobile ----------
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await skipPreloader(page);
  await page.goto(base + '/', { waitUntil: 'load' });
  await wait(page, 1200);
  const bar = page.locator('div.fixed.bottom-0.md\\:hidden');
  const barHiddenAtTop = await bar.evaluate((b) => b.getBoundingClientRect().top >= innerHeight - 1);
  // the hero drifts down at half speed as it scrolls away, so it clears the screen near 1.6 screens
  await page.evaluate(() => window.scrollTo(0, innerHeight * 1.8));
  await wait(page, 900);
  const barShown = await bar.evaluate((b) => b.getBoundingClientRect().bottom <= innerHeight + 1 && b.getBoundingClientRect().top < innerHeight - 10);
  check('sticky call bar hidden over hero, shown after it', barHiddenAtTop && barShown);
  await page.screenshot({ path: `${out}/mobile-sticky-bar.png` });

  // menu: open, focus trap, escape (scroll up a little first: the header hides on scroll down)
  await page.evaluate(() => window.scrollBy(0, -120));
  await wait(page, 700);
  const headerBack = await page.evaluate(() => document.querySelector('header').getBoundingClientRect().top >= 0);
  check('mobile header reappears on scroll up', headerBack);
  await page.click('button[aria-controls="mobile-menu"]');
  await wait(page, 1300);
  const menuOpen = await page.evaluate(() => getComputedStyle(document.getElementById('mobile-menu')).visibility === 'visible');
  const barHiddenWithMenu = await bar.evaluate((b) => b.getBoundingClientRect().top >= innerHeight - 1);
  await page.screenshot({ path: `${out}/mobile-menu-open.png` });
  check('mobile menu opens', menuOpen);
  check('sticky call bar hides while menu is open', barHiddenWithMenu);
  let trapped = true;
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press('Tab');
    const inside = await page.evaluate(() => !!document.activeElement?.closest('#mobile-menu'));
    if (!inside) trapped = false;
  }
  check('focus is trapped inside the menu', trapped);
  await page.keyboard.press('Escape');
  await wait(page, 900);
  const closed = await page.evaluate(() => getComputedStyle(document.getElementById('mobile-menu')).visibility === 'hidden' && document.getElementById('mobile-menu').hasAttribute('inert'));
  check('Escape closes the menu (and it becomes inert)', closed);

  // close button
  await page.click('button[aria-controls="mobile-menu"]');
  await wait(page, 1200);
  await page.click('[data-menu-close]');
  await wait(page, 900);
  check('CLOSE button closes the menu', await page.evaluate(() => document.getElementById('mobile-menu').hasAttribute('inert')));

  // gallery swipe
  await page.goto(base + '/projects/kitchen-skylights', { waitUntil: 'load' });
  await wait(page, 1000);
  const gal = page.locator('.swiper').first();
  await gal.scrollIntoViewIfNeeded();
  await wait(page, 800);
  const box = await gal.boundingBox();
  const before = await page.locator('.swiper ~ *, section:has(.swiper) p[aria-live]').first().textContent();
  // touch swipe via CDP
  const client = await ctx.newCDPSession(page);
  const y = box.y + box.height / 2;
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width * 0.8, y }] });
  for (let i = 1; i <= 8; i++) await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: box.x + box.width * (0.8 - i * 0.08), y }] });
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await wait(page, 1200);
  const after = await page.locator('section:has(.swiper) p[aria-live]').first().textContent();
  check('gallery swipes on mobile', before !== after, `${before?.trim()} → ${after?.trim()}`);
  await page.screenshot({ path: `${out}/mobile-gallery-after-swipe.png` });
  await ctx.close();
}

await browser.close();
await fs.writeFile(`${out}/results.txt`, results.join('\n') + '\n');
const fails = results.filter((r) => r.startsWith('FAIL')).length;
console.log(`\n${results.length - fails}/${results.length} passed`);
