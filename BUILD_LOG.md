# Skylight Pros — Build Log

Unattended overnight build from `BRIEF.md` (copied into the repo from `~/Downloads/skylight-pros-brief.md`).

---

## Phase 0 — Repo setup + images

**Built**
- `git init` on `main`, `origin` → `https://github.com/BhChin/skylight-pros.git`. `git fetch` showed the remote was empty (private repo, no branches), so per Section 0 work happens on `main`.
- Unzipped `skylight_runway_images.zip` into `.images-tmp/` (gitignored) and copied into `public/images/`:

| Runway file | → | Size |
|---|---|---|
| Wide-angle architectural interior photograph of a refined mo.png | `01-hero-PLACEHOLDER-replace-with-video.png` | 5504×3072 |
| Quiet editorial detail photograph_ a soft rectangle of dayli.png | `02-about.png` | 1792×2400 |
| Architectural interior photograph of a modern luxury kitchen.png | `03-project-kitchen-REPLACE-real-photo.png` | 2400×1792 |
| Architectural interior photograph of a serene modern living.png | `04-project-living-REPLACE-real-photo.png` | 2400×1792 |
| Architectural interior photograph of an upscale boutique com.png | `05-project-commercial-REPLACE-real-photo.png` | 2400×1792 |
| Overhead still-life photograph on a pale white-oak table_ un.png | `06-process-01-consultation.png` | 1792×2400 |
| Close-up photograph of a white architectural massing model o.png | `07-process-02-layout.png` | 1792×2400 |
| Looking straight up through a deep_ clean_ smooth white-plas.png | `08-process-03-installation.png` | 1792×2400 |
| Detail photograph of a finished flat skylight set into a slo.png | `09-process-04-finish.png` | 1792×2400 |
| Cinematic dusk architectural photograph of a modern Southern.png | `10-cta-dusk.png` | 2752×1536 |

All ten matched by filename prefix; every pixel size matches Section 2a. No gradient fallbacks needed.

**Decisions**
- The brief was not in the project folder; found it at `~/Downloads/skylight-pros-brief.md` and committed a copy as `BRIEF.md` so the repo is self-describing.
- `.gitignore` excludes the zip, `.images-tmp/`, and `public/images/*.png`.

**Couldn't do** — nothing.

---

## Phase 1 — Lenval reference capture

**Built**
- `scripts/capture-reference.mjs` (Playwright driving the system Google Chrome). Captures:
  - `reference/preloader/` — 28 frames, ~150–250 ms apart, 0 → 6.8 s
  - `reference/desktop/` (1440×900) and `reference/mobile/` (390×844): home, about, projects, contact, one project detail, viewport by viewport after a slow full-page scroll (so scroll animations have fired); cookie banner declined first
  - `reference/mobile/menu-open.png` (Lenval's desktop has inline nav and no menu overlay, so there's no desktop menu shot)
  - `reference/raw/tokens.json` + `motion.json` — computed styles at both breakpoints, `:root` custom properties, colour frequencies, and GSAP values parsed from their custom script
- `design-tokens.md` — the full measured token set (type, spacing, grid, images, buttons, colours, menu, motion) with the clamp() values we use.
- `scripts/fetch-testimonials.mjs` pulled the four real reviews from skylightpros.com (used in Phase 4).

**Key findings**
- Lenval's whole system is fluid (Webflow fluid rem; 1600px desktop canvas, 448px mobile canvas). 12 columns / 14.4px gap / 7.2px side padding on desktop; 4 columns on mobile. No container max-width.
- Real eases found: `Out` `0.25,1,0.5,1` (main), `InOut` `0.75,0,0.25,1`, `In` `0.5,0,0.75,0`; durations 0.4/0.8/1.2s; stagger 0.1; reveal delay 0.3. Line reveal = yPercent 110 → 0, 1.2s. Hover roll = per-character, 0.8s, 0.02s stagger, with opacity. Lenis `duration 1.2` + expo easing.
- Images: radius 0 everywhere; ratios 1.6 / 0.75 / 1.333.
- Extra colours found and added: `ink-50` (muted labels on cream), `white`, `error #E23D3D`.

**Decisions**
- Playwright's bundled Chromium refuses to install on macOS 13 (`does not support chromium on mac13-arm64`), so the scripts use `channel: 'chrome'` (installed Google Chrome).
- Lenval's JS files are saved to `reference/raw/*.js` only to read the numbers, and are gitignored: we never ship or commit their code.
- `reference/` (screenshots of a third-party site) is committed because the GitHub repo is private and the brief asks for it; if the repo is ever made public, remove `reference/` first.
- Main ease token `lux` = Lenval's measured `Out` curve; the brief's Section 9 defaults were not needed except where noted in `design-tokens.md` (parallax ±8, RevealImage clip direction from the brief with Lenval's timing).

**Couldn't do**
- Lenval has no tablet measurements in this capture (only 390 and 1440, as the brief specified). Tablet values interpolate.

---

## Phase 2 — Scaffold + design system

**Built**
- Next.js 14.2 (App Router), TypeScript strict, Tailwind 3, ESLint (`next/core-web-vitals`). Deps: `gsap` 3.15, `lenis`, `swiper`, `zod`. Dev: `playwright`, `sharp`, `lighthouse`.
- `tailwind.config.ts` built entirely from `design-tokens.md`: colours, `display-xl/lg/md`, `serif-sm`, `body-lg`, `body`, `label` font sizes as `clamp(390 value → 1440 value)`, fluid spacing units `u-8 … u-192`, `gutter`, `gap-grid`, `section`, Lenval's `lux` / `lux-in-out` easings.
- `src/app/globals.css`: composite text styles (`type-display-xl`, `type-label`, `type-label-muted`, …), the `.grid-site` 12/4-column grid, line-mask helper, text-roll CSS, focus ring (`daylight`), skip link, Lenis CSS, reduced-motion overrides.
- `src/lib/fonts.ts` (the one font file), `src/lib/gsap.ts` (registers ScrollTrigger, SplitText, CustomEase, Flip once; creates `lux`, `luxInOut`, `luxIn`), `src/lib/motion.ts` (all motion numbers), `src/lib/seo.ts`.
- All copy and data in `src/content/*.ts` (site, home, services, projects, process, testimonials, about, contact).
- Image pipeline built early (Phase 7 item) because every component needs `<Picture>`: `scripts/optimize-images.mjs` → 56 AVIF/WebP files (3.0 MB total) + `src/content/image-manifest.json` with blur placeholders. `src/components/media/Picture.tsx`.

**Decisions**
- **Display serif: Newsreader** (variable, with the `opsz` axis so large sizes automatically use the display optical size). Compared against Financier in the reference shots: at display sizes Newsreader keeps the sharp, high-contrast feel. Instrument Serif is narrower and more "fashion", further from Financier. Logged as tunable.
- Next 14 has no size-adjust metrics for Newsreader, so `adjustFontFallback` can't do it. I read the font's metrics with fontkit and declared a hand-tuned `Newsreader Fallback` @font-face (Times New Roman, size-adjust 95.1%, ascent 77.29%, descent 27.86%) in `globals.css`. **Swapping fonts is therefore `fonts.ts` + that one @font-face block**; for Financier via `next/font/local` you'd just delete the block and set `adjustFontFallback: 'Times New Roman'`.
- Type sizes clamp between the 390 and 1440 measurements; above 1440 they hold (Lenval keeps scaling with vw). Line-height of `display-xl` is 0.8 on mobile and 0.75 from 768px, as measured.
- `body-lg` has no Lenval counterpart; derived as 18 design units on the same scale (16.2px at 1440).
- Added AA helper tints `ink-60` / `cream-70` for small muted text (Lenval's 50% tints fall below 4.5:1 at 9.9px on cream).
- Header breakpoints: `md` 768, `lg` 1024, `xl` 1440 (Webflow-like).

---

## Phase 3 — Global components

**Built**
- `Preloader` + `PreloaderContext` (`usePreloader()` exposes `done` and `onComplete(cb)`). Aperture (120×80 desktop / 90×60 mobile, 1px `cream-30`), daylight glow tied to progress, zero-padded tabular `000 → 100` counter, "LET THE LIGHT IN" / "SAN DIEGO COUNTY" corners. Progress follows the real hero `<img>` load with a 1.2s minimum and a hard 1.8s maximum. Exit: text fades (0.2s), then a layer holding the hero photo grows from the aperture rect to full-screen via `clip-path` (0.9s, Lenval `InOut`), then the overlay unmounts and the hero headline reveals.
  - Server-rendered on top of fully rendered content (nothing hidden from the HTML). An inline `<head>` script adds `html.sp-skip-preloader` before first paint when `sessionStorage` says this session has already seen it. `<noscript>` hides it, and a CSS failsafe fades it out after 4s if JS fails.
  - Scroll locked with `lenis.stop()` + `html.sp-preloading { overflow: hidden }` (touch devices don't use Lenis).
  - Reduced motion: no counter animation, 300ms fade.
- `Header`: transparent → solid after 80px (ink on dark-hero pages `/` and `/projects/[slug]`, cream on the rest), hides on scroll down past 240px, shows on scroll up. Desktop: wordmark, 4 links (active link gets a daylight hairline), phone, "Get a Quote". Mobile: wordmark + MENU text-roll.
- `MobileMenu`: full-screen solid ink (matches Lenval's computed menu: solid panel, no blur), clip-path wipe in, serif links staggered, quote CTA, phone + email at the bottom, CLOSE text-roll. Focus trap, Escape closes, `inert` when closed, focus returns to the trigger.
- `StickyCallBar` (<768px): Call + Free Quote, slides in once `[data-hero]` leaves the viewport (IntersectionObserver), hidden while the menu is open.
- `Footer`: "Let the light in." line reveal, large phone, nav / contact / service area / credential text badges, © year, Privacy + Terms (stub pages at `/privacy`, `/terms`, `noindex`, marked TODO).
- `Button` + `TextRoll`: per-character roll (0.8s, 0.02s stagger, Lenval `Out`) in pure CSS, triggered by hover or keyboard focus. Solid (cream/ink) and text-with-hairline variants. Reduced motion: no roll; solid buttons change fill, text links dim.
- Motion: `SmoothScroll` (Lenis duration 1.2 + expo easing, ticker-driven, `ScrollTrigger.update` on scroll, refresh after fonts), `RevealText` (SplitText lines + masks, yPercent 110, 1.2s, stagger 0.1, once at `top 85%`; `immediate` mode waits for the preloader), `RevealImage`, `Parallax`, `LightDrift`, `Aperture`, `ScrollReset` (top + refresh on route change). Every effect uses `gsap.context()` and reverts on unmount.
- Skip-to-content link, daylight focus ring.

**Decisions**
- Preloader on non-home first visits reveals a cream fill (not the home hero photo), so inner pages don't flash an unrelated image and don't download the hero.
- Header "solid" colour is decided by route (dark-hero routes listed in `isDarkHeroPath`), simpler and more reliable than sampling the section under the header.
- Text roll is done in CSS rather than GSAP SplitText, so nav links and buttons cost zero JS and work before hydration. Timings match Lenval's GSAP values.

---

## Phase 4 — Homepage

**Built** (`src/app/page.tsx`, `src/components/home/*`)
1. **Hero** (dark, 100svh): `Picture` poster with `fetchpriority="high"` + `<link rel="preload" imagesrcset>` (AVIF) in `<head>`; optional `videoSrc` renders `<video autoPlay muted loop playsInline preload="metadata" poster>`; `// TODO(hero-video)` in place; dev-only "PLACEHOLDER — replace with video" badge. Our layout: headline bottom-left over 8 columns, subline + CTAs bottom-right over 4 columns, scroll cue centred with an animated hairline. After the preloader: media scales 1.08 → 1 over 2.5s, the headline line-reveals, and the copy fades up.
2. **Intro** (cream + LightDrift): sticky headline left (cols 1–6), tall 3:4 image right (cols 8–12, offset down) with RevealImage + Parallax, paragraph and "About us" under it.
3. **TrustStrip**: hairline-ruled row (2×2 on mobile). The years item is filtered out until `site.yearsInBusiness` is set.
4. **FeaturedProjects** (dark): wide lead card (16:8 crop on desktop), then a 6-col card and a 5-col portrait card dropped by `u-192`, magazine-spread style. Whole card is one link with a "View project" roll.
5. **Process** (cream + LightDrift): desktop sticky panel (counter chips with the **active chip in daylight**, giant step number, title, text, one CTA) updates as the four portrait images scroll past. The semantic `<ol>` holds the content (visually hidden on desktop, normal on mobile). Every mobile step ends with "Start with a consultation".
6. **Testimonials** (dark): one serif quote at a time, real text from skylightpros.com, name label, `01 / 04` with the current index in daylight, Prev/Next roll buttons, crossfade out (0.4s, `In`) + SplitText line reveal in; `aria-live="polite"`.
7. **ClosingCTA**: dusk image revealed through the aperture: a centred 3:2 rectangle grows to full-bleed, scrubbed from `top 85%` to `top top`, with the image easing 1.2 → 1. Headline, subline, quote + phone CTAs. Reused on every page.
- JSON-LD `HomeAndConstructionBusiness` on Home (no ratings/reviews).

**Decisions**
- Testimonial source isn't stated on the current site, so the "GOOGLE REVIEW" label is not shown (`source: null` in `testimonials.ts`; set it to show the label).
- Hero label is just "SAN DIEGO COUNTY": years are unconfirmed (current site says both 20+ and 30+).
- The daylight accent on cream fails contrast as text, so the "active step number" is a daylight *chip* with ink text (≈10:1). The giant number itself stays ink.
- LightDrift sections use `overflow: clip` (not `hidden`) so sticky columns keep working.

**Bugs found and fixed while checking screenshots**
- In dev (React StrictMode) the preloader effect ran twice and the guard ref stopped the second run, so it never completed (only the CSS failsafe hid it). That left the page scroll-locked and the hero copy hidden. Rewrote the effect to cancel and restart cleanly.
- `fetchpriority` → `fetchPriority` (React 18.3 warning). Added `app/icon.svg` (favicon 404).

---

## Phase 5 — Inner pages

**Built**
- `PageHero` (cream, ~60svh, one `h1`, line reveal after the preloader, optional LightDrift).
- **/services**: hero (with quote + phone CTAs), six alternating image/copy blocks from `services.ts` (number, serif title, description, hairline bullet list, "Ask about …" link), dark repair band "Leaking or damaged skylight?" with the phone number at ~112px, closing CTA. Each block has an `id` anchor (`/services#repair`, etc.).
- **/projects**: hero, filter row (All / Residential / Commercial, with counts, `aria-pressed`) animating with **GSAP Flip** (0.9s `InOut`, entering cards fade up, leaving cards fade out, ScrollTrigger refresh after). Asymmetric editorial slots (7 / 4-offset / 6-centred …).
- **/projects/[slug]** (static params, `dynamicParams = false`): full-bleed parallax hero, spec table (`<dl>`), serif summary + story, CTAs, **Swiper** gallery (core + A11y + Keyboard modules, drag/swipe, Prev/Next rolls, `01 / 03`), next-project link, closing CTA. Dev-only banner: "PLACEHOLDER PROJECT: replace with real job photos before launch."
- **/about**: hero, story (image + copy: family-run, in-house team, San Diego County, certified VELUX specialist; no years), values (Craft / Clean Work / No Leaks on ink), trust strip, one testimonial (Michael R., the "no leaks" review), closing CTA.
- **/contact**: two columns. Left: "GET IN TOUCH" / "Talk / With Us" (worded away from Lenval's "Get in Touch / Speak Directly"), large phone, email, workshop address, service area, "Hours: TBD". Right: the QuoteForm (see Phase 6).

**Image reuse (logged per brief)**
- Services: Installation → `08-process-03-installation`, Replacement → `04-project-living`, Repair → `09-process-04-finish`, Custom & New-Cut → `07-process-02-layout`, Sun Tunnels → `02-about`, Accessories → `06-process-01-consultation`.
- Project galleries reuse process/about images alongside each project's main image (all placeholders).
- About story reuses `02-about`.

**Decisions**
- Contact page has no closing CTA: the form *is* the CTA, and repeating "Get a Free Quote" under the form would be noise.
- Services "Ask about …" links go to `/contact`; no per-service pre-selection yet (easy follow-up via a `?service=` param).

**Bugs found and fixed**
- The preloader session key was imported from a `'use client'` module into the server layout, so the inline skip script read `sessionStorage['[object Object]']` and never matched. Moved it to `src/lib/preloader-key.ts`.
- Serif caps (e.g. the "T" in "Talk") were clipped by the SplitText line masks: Newsreader's caps rise ~0.13em above Lenval's 0.75 line box. Mask padding raised to 0.2em / 0.22em, with matching negative margins so rhythm is unchanged.
- `next build` and `next dev` shared `.next` and broke each other; dev now uses `.next-dev` (`NEXT_DIST_DIR`).

---

## Phase 6 — Forms, SEO, local schema

**Built**
- `src/lib/quote-schema.ts`: **one zod schema** used by both the form and the API. Name (required), phone (required, US NANP check, any format), email (optional, validated if present), City/ZIP (required), service (Installation / Replacement / Repair / Custom / New-Cut / Sun Tunnel / Not sure), property type (Residential / Commercial), message (optional), honeypot `company` (must be empty).
- `QuoteForm`: labelled fields, `aria-invalid`, errors linked via `aria-describedby`, focus moves to the first error, required markers, underline inputs in Lenval's form style. States: idle → loading (button rolls to "Sending…", disabled) → success (replaces the form, receives focus) / error ("Something went wrong. Please call us at (619) 339-9850.").
- `src/app/api/quote/route.ts`: `runtime = 'edge'`, Web APIs only. Validates with the same schema (422 with field errors). Honeypot → 200, nothing sent. If `RESEND_API_KEY` **and** `QUOTE_TO_EMAIL` exist → sends via Resend's REST API with `fetch` (text + escaped HTML, `reply_to` = customer email). Otherwise it logs the payload and returns success. `.env.example` documents both (+ optional `QUOTE_FROM_EMAIL`, `NEXT_PUBLIC_SITE_URL`).
- Metadata: title template `%s | Skylight Pros San Diego`, per-page descriptions, canonical URLs from `NEXT_PUBLIC_SITE_URL` (default `https://www.skylightpros.com`), Open Graph image = hero (1280 WebP).
- JSON-LD `HomeAndConstructionBusiness` on Home and Contact: name, phone, email, address, `areaServed: "San Diego County, CA"`, url. **No ratings or review counts.**
- `sitemap.ts` (5 pages + 3 projects), `robots.ts` (disallow `/api/`). Legal stubs are `noindex`.
- `scripts/qa-form.mjs`: automated form checks. **11/11 pass** (empty submit focus, aria-invalid, aria-describedby, bad phone, bad email, loading text, success, server-error message, client honeypot sends nothing, server 422, server honeypot 200).

**Decisions**
- Success copy uses the neutral "We'll be in touch shortly." The "within one business day" promise isn't confirmed (open question 7).
- In production with no keys set, the API still returns success (so the UI never breaks) but logs a warning. **Before launch, set the two env vars**, or leads only end up in server logs.
- A filled honeypot shows a normal success message, so bots learn nothing.

---

## Phase 7 — Image pipeline + performance pass

**Image pipeline** (built in Phase 2, see there): `npm run images` → AVIF + WebP at 640/1280/1920/2560 (+3200 for the hero), capped at each source's width, into `public/images/optimized/` (56 files, 3.0 MB). Blur placeholders + intrinsic sizes in `src/content/image-manifest.json`. Skips existing outputs; a missing source prints a warning and keeps the existing outputs; `GENERATE_PLACEHOLDERS=1` writes a cream→sand gradient for a missing source. `npm run build` never touches the raw PNGs. `next.config` `images.unoptimized: true`; `<Picture>` emits `<picture>` + `srcset`/`sizes`, width/height, blur background; hero has `fetchPriority="high"` + `<link rel=preload imagesrcset>`; everything else is lazy.

**Lighthouse (mobile, `npm run build && npm start`, `bash scripts/lighthouse.sh`)**

| Page | Perf | A11y | Best Pr. | SEO | LCP | CLS |
|---|---|---|---|---|---|---|
| / | 98 | 100 | 100 | 100 | 0.9 s | 0.01 |
| /services | 90 | 100 | 100 | 100 | 3.6 s | 0.005 |
| /projects | 90 | 100 | 100 | 100 | 3.7 s | 0.004 |
| /projects/kitchen-skylights | 100 | 100 | 100 | 100 | 0.9 s | 0 |
| /about | 90 | 100 | 100 | 100 | 3.6 s | 0.004 |
| /contact | 100 | 100 | 100 | 100 | 0.8 s | 0.005 |

HTML reports are in `qa/lighthouse/*.report.html`. Services/Projects/About sit right at 90: their LCP is a portrait image below a cream text hero, and Lantern's simulated slow-4G timing is what's left (observed LCP unthrottled is ~0.1–0.2 s). Expect ±2 run-to-run variance.

**First run was Home 72 / A11y 92.** Fixes, in order:
1. **Preloader rebuilt to stop hurting LCP.** It held a duplicate hero `<img>` that only became visible on exit, so it became the LCP element (+1.6 s render delay, 5.4 s simulated). Now the overlay is the box-shadow of the aperture itself; on exit the aperture scales to the viewport and the *real* page shows through. No duplicate image; inner pages reveal themselves the same way. Home LCP 5.4 s → 0.9 s.
2. **Preloader only plays when a session starts on Home.** Landing directly on an inner page (e.g. from search) skips it and marks the session. A contractor visitor arriving on /services shouldn't wait 2.5 s; the brand moment belongs to the homepage. (Logged as a decision; easy to revert in `layout.tsx`'s inline script.)
3. Above-the-fold images on Services/Projects/About: `priority` (eager + high fetch priority), preloaded in `<head>`, and **no clip-path reveal** (they keep the 1.15 → 1 scale-in), so they paint from HTML instead of waiting for JS.
4. Dropped the unused Newsreader italic (−140 KB) and stopped preloading the 129 KB variable serif, so it doesn't compete with the LCP image. The size-adjusted fallback keeps CLS at ~0.
5. LightDrift animated `left`/`top`, which caused a 0.12 CLS on Contact. It's now transform-only.
6. A11y: SplitText `aria: 'none'` (its default put `aria-label` on `<p>`, which isn't allowed); project-card links no longer override their visible text with `aria-label`; Prev → "Previous" so labels contain the visible text; Contact `<dl>` restructured (dt/dd pairs as direct `div` children); footer contact links got ≥24 px tap targets; project filter buttons use `ink-60` instead of 60% opacity (was 4.39:1).
7. While re-checking the preloader frames, found that the hero headline was visible through the opening aperture. `RevealText immediate` now parks its lines below the masks until the preloader completes.

**Preloader timing** (`node scripts/qa-preloader.mjs`): progress 1.2 s min / 1.8 s max (hero image is cached locally, so 1.2 s), then a 0.2 s fade + 0.9 s aperture exit. The overlay is removed ≈2.5 s after navigation. Same-session reload: skipped (no paint). Reduced motion: removed ≈0.5 s after navigation (300 ms fade).

---

## Phase 8 — QA + morning report

**Section 14 checklist**

| Item | Result | Evidence |
|---|---|---|
| Preloader once per session, 1.2–1.8s, smooth aperture; reduced motion → fade | ✅ progress 1.2s (local) then 0.2s fade + 0.9s aperture exit; same-session reload skips with no paint; inner-page landings skip; reduced motion = 300ms fade | `qa/preloader/results.txt`, frame sequences `qa/preloader/1440-*.png`, `390-*.png`, `reduced-*.png` |
| Hero placeholder image + dev badge; `videoSrc` renders the video | ✅ | `qa/interactions/results.txt` (dev-only route `/dev/hero-video`, 404 in production) |
| Header hide/show + solid on scroll; mobile menu open/close, focus trap, Escape | ✅ | `qa/interactions/results.txt`, `qa/interactions/mobile-menu-open.png` |
| Sticky call bar after hero, hidden with menu open | ✅ | `qa/interactions/mobile-sticky-bar.png` |
| Every page has tap-to-call + quote CTA | ✅ all 6 | `qa/interactions/results.txt` |
| Reveals fire once; no ScrollTrigger errors after navigating between pages | ✅ zero console errors across client-side navigation of all pages | `qa/interactions/results.txt`, `qa/screens/console-errors.txt` |
| Projects filter animates with Flip; gallery swipes on mobile | ✅ (`01 / 03 → 02 / 03` via touch swipe) | `qa/interactions/projects-filter-commercial.png`, `mobile-gallery-after-swipe.png` |
| Form validates, all states, honeypot | ✅ 11/11 | `qa/form/results.txt`, `qa/form/*.png` |
| `npm run build` with no TS/ESLint errors | ✅ | — |
| Lighthouse targets | ✅ all pages ≥ 90 / 100 / 100 / 100 (three pages exactly 90) | `qa/lighthouse/*.report.html`, Phase 7 table |
| Placeholder grep copied into MORNING_REPORT | ✅ | `MORNING_REPORT.md` |
| Lenval vs ours side by side | ✅ | `qa/compare/home-desktop.jpg`, `home-mobile.jpg` |

Screenshots at 1440 / 1024 / 768 / 390 for all six pages: `qa/screens/<width>/<page>-NN.jpg` (dev server, so dev badges and banners are visible).

**Where ours deliberately differs from Lenval** (see `qa/compare/`)
- **Hero:** Lenval puts a 3-line title bottom-right over a video with corner metadata. Ours is bottom-left headline + bottom-right subline and two CTAs (quote + phone), because the site has to convert.
- **Header:** Lenval centres a logo with nav links left and "Let's talk" right. Ours is wordmark left, nav, then **phone + Get a Quote** right.
- **Preloader:** Lenval runs ~6s with a 12-column grid, a staggered title and "Loading 31%". Ours is a 1.2–1.8s skylight aperture with daylight glow, then the opening grows onto the page.
- **About/intro:** Lenval puts an inline label inside a big serif paragraph. Ours is a sticky headline left and a tall offset image right, with LightDrift.
- **Projects:** Lenval uses full-bleed video project panels with scrub. Ours is a magazine spread (wide lead, then two offset cards) and a Flip-filtered editorial grid.
- **Services/process:** Lenval uses tabs (1.0–4.0) with a sketch scene. Ours is a sticky step panel with daylight counter chips and scrolling portrait images.
- **Closing CTA:** Lenval's CTA is a quote over imagery. Ours is the dusk image opening through the aperture, with quote + phone CTAs.
- **Mobile:** we add a sticky Call / Free Quote bar. Lenval has none.
- **Shared with Lenval (by design, per brief):** colour tokens, type scale and line-heights, 12/4-column grid and gutters, eases and durations, line-mask reveals, per-character text-roll hovers, square corners, solid-ink menu.

**Decisions**
- QA screenshots are JPEG (q72) to keep the repo small; Lenval references stay PNG.
- `scripts/qa-*.mjs` are kept in the repo so the client's dev can re-run the checklist.

---

# Design Pass 2 (`REDESIGN_PASS_2.md`)

## Assets
- Downloaded from the Runway workspace (raw files in gitignored `.images-tmp/overlays/`):

| Runway file | → | Notes |
|---|---|---|
| Soft natural shadows of olive tree branches… (2752×1536) | `public/images/overlays/shadow-olive.png` | grayscale + levels normalised so the paper is pure white |
| Soft shadow pattern cast onto a perfectly flat, pure white s… (2752×1536) | `public/images/overlays/shadow-skylight.png` | same; the source wall was light gray, which would have grayed every section under multiply |
| Elegant fine-line architectural perspective sketch… (.svg) | `public/images/overlays/sketch-house.svg` | 199 **filled** paths (no strokes); C2PA metadata stripped; every fill re-mapped onto a white→ink ramp by luminance; checked for scripts/handlers (none) |

- `scripts/prepare-overlays.mjs` does the prep. The shadow PNGs go through `npm run images` (WebP only, 960 + 1920 wide: **12 KB / 29 KB** olive, **6 KB / 16 KB** skylight). Raw PNGs are gitignored like the others.

## Fix 4 — Testimonials
Verified: the homepage quote ("Our kitchen used to feel like a cave…") and the other three are copied verbatim from skylightpros.com. They were fetched in Phase 1 and re-fetched today; the exact string still appears on the live site. No placeholder flag needed. No invented reviews anywhere.

## Fix 3 — Header
Desktop: links left (cols 1–5) · `SKYLIGHT PROS` centred (cols 6–7, 0.42em tracking, 400 weight, trailing tracking cancelled so it centres optically) · phone + Get a Quote right (cols 8–12). Hide on scroll down, show on scroll up, solid after 80px all unchanged. Mobile unchanged (wordmark left, MENU right). Fits at 768.

## Fix 2 — Backgrounds with life
- `ShadowOverlay` (`variant="olive|skylight"`, `tone="light|dark"`, `opacity`, `flip`, `videoSrc`, `// TODO(shadow-video)`):
  - **Cream:** multiply at 0.35. **Dark:** `invert(1)` + screen at 0.07–0.09.
  - **Sway:** x ±12px, rotation ±0.6°, scale 1.02↔1.05 over 24s, plus blur 0.5↔1.2px over 19s, both yoyo/infinite.
  - **Parallax:** yPercent −6→6, scrubbed.
  - **Off-screen:** the sway (including the blur, which repaints) pauses whenever the section is off-screen.
  - **Reduced motion:** overlay shown, nothing moves.
- **Grain:** fixed full-screen tiled `feTurbulence` SVG data-URI at 4.5%, `pointer-events: none`, z-49 (under the header and preloader).
- **Dark sections:** `.bg-ink-glow` / `-bl` / `-c`, a radial `#2A2120` toward one corner (projects, testimonials, values, gallery, repair band, footer).
- **Placement:** olive on Intro and Sun; inverted skylight on Testimonials; olive or skylight on the Services, Projects and About heroes; inverted skylight on the Services repair band.

**Decisions**
- **Process has no overlay** (it keeps its LightDrift). The brief places overlays on Sun, Process *and* Testimonials, which are consecutive, but also says "never on more than two sections in a row". Dropping the Process one satisfies both the rule and the section-specific instructions for Sun and Testimonials.
- **Overlays render into `<canvas>` after `load` + idle and fade in.** With a lazy `<img>`, the above-the-fold overlays on inner pages competed with the LCP image. When deferred as `<img>`, the big decorative image became the *new* LCP element (Services went to 81 / LCP 5.0s). Canvas paints aren't LCP candidates. Cover-fit, redrawn on resize, DPR capped at 1.5.
- Brief range for cream opacity is 0.35–0.55. 0.45–0.5 read as heavier than Lenval in side-by-side screenshots, so both olive overlays sit at **0.35**.

## Fix 1 — Composition system
- `Section` (`align="left|center|center-right|right|split|inline-label|right-half|bottom-left"`, cream/ink, glow corner) records `data-align` on every section.
- `SplitHeadline lines={[{ text, colStart, indent }]}`: each line at its own 12-col start (`grid-column: var(--cs) / -1`), em indent (halved on mobile), per-line mask reveal.
- `InlineLabelParagraph`: big serif statement with a small bold label hanging on its first line.
  - **Bug found:** with `text-indent`, SplitText's internal word wrappers each inherited the 4.8em indent, so every line broke after 2–3 words.
  - **Fix:** the indent is now an inline-block spacer at the start of the text.
- `PageHero align="left|right|center"` + optional overlay.

### Homepage placements (desktop) — no two consecutive alike ✅

| # | Section | Placement | Details |
|---|---|---|---|
| 1 | Hero | **right** | headline bottom-right (cols 7–12, ragged-left); small subline + CTAs bottom-left |
| 2 | Intro (cream, olive) | **inline-label** | small 3:4 image cols 1–3; statement cols 6–12 with "OUR APPROACH" hanging; two sans paragraphs cols 6–8 / 9–11 |
| 3 | Trust strip | **center** | centred row, cols 2–11 |
| 4 | Featured projects (ink) | **split** | "Rooms" col 1 / "Transformed" col 7 / "by Light" col 8 +1.2em; full-bleed panels, titles bottom-left, bottom-left, **bottom-right** |
| 5 | Designed Around the Sun (cream, olive) **new** | **center-right** | sketch cols 1–6 with scrubbed **clip-path wipe** (filled shapes, so no stroke-dashoffset), ink ramp at 70% multiply; headline/text centred in cols 7–12 |
| 6 | Process (cream) | **right** | mirrored: images left, sticky panel right; headline right-aligned cols 5–12 |
| 7 | Testimonials (ink, inverted skylight) | **center** | centred quote (display-lg), name + controls centred |
| 8 | Closing CTA | **right-half** | headline + CTAs in cols 8–12 over the dusk image, gradient leaning right |

Mobile: everything stacks left; split-headline indents kept at half size.

### Inner pages (from `scripts/qa-pass2.mjs`, all PASS)
- **/services:** left → right → left → right → left → right → left (alternating blocks) → center (repair band) → right-half
- **/projects:** right → split → right-half
- **/projects/[slug]:** bottom-left → split → center (gallery) → left (next project) → right-half
- **/about:** center → right (story) → center (trust) → split (values, SplitHeadline) → center (testimonial) → right-half. Trust moved between story and values so it never touches the centred testimonial.
- **/contact:** split

## QA
- `qa/pass-2/`: every homepage section at 1440 (`NN-<placement>-<id>.png`) plus `compare-*.jpg` with the closest Lenval reference shot.
- **Contrast over overlays** (`scripts/qa-pass2.mjs` hides all text, screenshots, and checks every text box's colour against the *worst* pixel behind it): 8 overlay sections on 4 pages, **0 failures**, nothing within 1.0 of the AA threshold.
- Interaction suite re-run: **26/26**.
- **Lighthouse mobile (prod):** Home 97, Services 90 (median of 3: 90/90/90), Projects 91, Project detail 100, About 90, Contact 100. A11y/BP/SEO 100 everywhere. Also needed to hold ≥ 90:
  - Inter Tight no longer preloaded (it has Next's size-adjusted fallback).
  - A 960px width added to the image pipeline, so phones (412px @1.75×) don't fetch the 1280 file.

---

# Design Pass 3 (`redesign-pass-3.md`)

One commit per fix (`pass 3 · 1` … `pass 3 · 9`).

## 1. Process — one pinned viewport
- Desktop (≥768px and `prefers-reduced-motion: no-preference`): the section's inner `[data-pinned]` viewport is pinned by ScrollTrigger for `+=300%` (spacer measured at 3600px = 100vh + 300vh). One scrubbed timeline in "step units": image *i* wipes in bottom→top (`clip-path: inset(100% 0 0 0)` → `inset(0)`, plus a 1.12→1 scale) over 0.6 units, so each image holds between wipes. The active step is `round(progress × 3)`. It drives the number roll (a column of 01–04 in a 1.04em mask, `yPercent` by −25% per step) and a SplitText line reveal on the title and paragraph.
- Tabs 01–04 are real buttons (`aria-current="step"`). A click scrolls with Lenis to `start + (end − start) × i/3`. The visual panel is `aria-hidden`; an `sr-only` list carries all four steps for screen readers.
- Mobile and reduced motion: no pin. A compact stacked list (5:7 image / number + title + text), 1365px at 390 wide (was ~4 screens). On desktop with reduced motion the stacked list shows in two columns.
- Skylight shadow overlay at 0.4 multiply behind both layouts. The section had none before.
- **GSAP bug found and fixed:** ScrollTriggers created inside the hidden layout (`display:none`) measure 0. Their `once` triggers fire and remove themselves during another trigger's refresh, and GSAP throws "Cannot read properties of undefined (reading 'end')". `isRendered()` (in `lib/gsap.ts`) now guards RevealText, RevealImage, Parallax and ShadowOverlay. The pin itself is created one frame later with `refreshPriority: 1`, followed by `ScrollTrigger.sort()` and `refresh()`.

## 2. Designed Around the Sun
- `sketch-house.svg`: the viewBox is cropped to the drawing's measured bounding box (`450 110 1260 990`; the paths span x 470–1690, y 134–1073). The old 2048×1509 canvas was mostly empty.
- Cols 1–7 with `-ml-[11vw]` (6vw on mobile), so it bleeds off the left edge: 984×773px in a 1003px section (**77%** of the height). Text moves to cols 8–12. The wipe now ends at `center 55%`, because the drawing is taller.
- Olive overlay removed. Only a skylight overlay at 0.16, right half only, masked to fade toward the drawing (plus the site grain). The olive shadow now appears once on the page (Intro).

## 3. Intro
- Olive overlay masked with `radial-gradient(ellipse 48% 46% at 72% 42%, transparent 45%, #000)`, clear behind the statement and paragraphs. The leaves stay in the margins and the empty lower left. On mobile, a top-only linear mask.
- Contrast: worst-pixel audit below, 0 failures. Worst case maths: ink on cream fully multiplied at 0.35 is still 6.4:1.
- Inline label: it was absolutely placed in a 1em box (and floated above the line). It is now an inline-block inside the first line, `indent` em wide. An inline-block's baseline is its text's baseline, so the label and statement share a baseline at any size. Measured Δ 0.00px with baseline markers (desktop and mobile).

## 4. Type
- `body` 13–13.5px → **15–16px**; `body-lg` 15.7–16.2px → **16–17px**. Fluid between 390 and 1440.
- New `.type-button` / `text-button`: **12–13px**, bold caps, `letter-spacing: 0.08em`. Used by `<Button>` (solid and text), header and menu links, testimonial controls, Process tabs and the sticky call bar. Section labels (`type-label`, 9.9px) unchanged.
- Hero primary CTA: the `!h-10` override is removed, so it's the standard solid cream 48px button.

## 5–7
- Featured projects: `gap-grid` (~16px) between all cards. The right card of the pair sits 120px lower (`md:mt-[120px]`).
- Testimonials: all four reviews re-checked against skylightpros.com (fetched 2026-11-30). Names and text match, there are no others, and none carry a source label. Bottom padding is now `u-64` instead of `section`.
- Footer: "Let the light in." replaced by the phone number alone, large (44–128px serif, TextRoll), under a small "Talk to the team" label. "Daylight, designed." was not used because the Intro statement already opens with it.

## 8. Olive shadow video
- `ShadowOverlay videoSrc` accepts an MP4 string or `{ webm, mp4 }` (WebM listed first). Used on the Intro only, via `intro.shadowVideo` in `content/home.ts`.
- The `<video muted loop playsInline autoPlay preload="none" poster=still>` mounts only after `load` + idle (the existing overlay gate), so neither poster nor video can become LCP. `<source>`s are attached only when the section is within one viewport (IO `rootMargin: 100%`). A second IO pauses the video off screen and plays it on return. The video uses the same multiply and opacity on the overlay root. Sway is off while the video is in use; scroll parallax stays.
- Still image instead on `<768px`, `prefers-reduced-motion`, `navigator.connection.saveData`, and when every source errors (verified by temporarily renaming the file).
- **Seam: plain `loop`, no ping-pong.** Measured in the browser by drawing frames to a 160px canvas (mean abs diff per pixel, 0–255): last→first frame **0.82**, which is between normal frame steps (0.50 near the end, 1.03 at the start). The loop point is no bigger than an ordinary frame change.
- **Not re-encoded. ffmpeg isn't available on this machine.** `brew install ffmpeg` fails on macOS 13 (Tier 3, source build; the opus tarball 404s), and installing a prebuilt binary was blocked. The source (1284×716, 10.04s, no audio track decoded, **4.4 MB**) sits at `public/videos/shadow-olive.mp4`, **untracked** so the oversized file never enters git history. To finish:
  ```
  ffmpeg -i shadow-olive.mp4 -an -vf "scale=1280:-2" -c:v libx264 -crf 28 -preset slow -pix_fmt yuv420p -movflags +faststart public/videos/shadow-olive.mp4
  ffmpeg -i shadow-olive.mp4 -an -vf "scale=1280:-2" -c:v libvpx-vp9 -crf 38 -b:v 0 public/videos/shadow-olive.webm
  ```
  Then add `webm: '/videos/shadow-olive.webm'` to `intro.shadowVideo` and commit both files.
- **Lighthouse (prod build, homepage):** mobile **96** (LCP 0.9s, CLS 0.025, TBT 140ms; no video request, by design). Desktop **98** (LCP 0.2s, TBT 0) *with* the 4.4 MB source loading (3.1 MB transferred during the run). Reports are in `qa/lighthouse/pass-3/`.

## 9. QA — `scripts/qa-pass3.mjs` → `qa/pass-3/` (desktop) and `qa/pass-3/mobile/`
All **PASS**, 0 failures:
- Desktop: pin ~300vh; steps 1–4 each show the right active tab; clicking tab 03 lands on step 03; pinned content fits one viewport; no horizontal overflow; video on the Intro.
- Reduced motion (desktop): stacked, no pin (this caught `md:block` overriding `motion-reduce:hidden`, fixed with `md:motion-reduce:hidden`), and the still instead of the video.
- Mobile 390×844: no pin, no overflow, no video, inline label on baseline. The sticky call bar clears the footer's last line (748 ≤ 787).
- Contrast, worst pixel behind every text box over every visible overlay, desktop and mobile (63 boxes): this caught the inactive Process tabs (ink-60 at 3.3:1 over the darkest skylight shadow). They are now full ink on `cream/85`.
- Placements: right → inline-label → center → split → center-right → right → center → right-half (no repeats).
- Mobile walk-through: split headlines stack with half indents, no overlay sits over body text, and nothing is cut off. The dev-only "PLACEHOLDER — replace with video" badge shows in the screenshots and is not in production.

### Follow-up: Process background
- Per client feedback, the "How we work" section is back to a plain cream background. The skylight shadow overlay from fix 1 is removed from both the pinned and the stacked layout. The tabs keep their full-ink text, which passes AA on plain cream.

### Follow-up: preloader removed, Vercel deploy
- The preloader is gone at the client's request. That covers `Preloader`, `PreloaderContext`, the session key, the before-paint skip script, its CSS and `scripts/qa-preloader.mjs`. The hero's scale-in, its fade and the `immediate` headline reveals now start on mount.
- *(Superseded: the site now deploys to Cloudflare Workers through Workers Builds; see "Cloudflare Workers + hero video on R2" below.)* Deployed to Vercel with the CLI (project `skylight`, team `bhchins-projects`). `.vercelignore` keeps the raw assets, QA output and references out of the upload. The untracked `public/videos/shadow-olive.mp4` (4.4 MB source) is uploaded with the deploy until a compressed encode replaces it. The quote form has no `RESEND_API_KEY` / `QUOTE_TO_EMAIL` set on Vercel, so submissions are only logged.

### Follow-up: hero video
- *(Superseded: the hero videos are served from the R2 bucket; nothing is uploaded by hand. See "Cloudflare Workers + hero video on R2" below.)* `skylightHero.mp4` (1926×1076, 22.8s, 12 MB) is the hero, served from `public/videos/hero.mp4`. Like the shadow video it is untracked and uploaded by CLI deploys; it should be re-encoded (target ≤ 4 MB) before it goes into git.
- The new still `01-hero-video-poster` is the video's first frame, extracted in Chrome and run through the image pipeline. It stays in the server HTML as the priority image (LCP), and the `<video>` mounts after hydration and fades in once playing, so the hand-off is seamless. Reduced motion, Save-Data and a missing file all keep the still.

### Follow-up: hero → Intro hand-off (Lenval-style)
- The hero scrolls at about half speed: the section drifts down by 50% of its height over one viewport of scroll, so the Intro visibly rises over it. A first version pinned the hero completely, which the client found too much. The hero dims to 35% black, and its text drifts up and fades by the time it is half covered (scrubbed). The Intro sits on `z-10` with a soft upward shadow along its top edge. Reduced motion: normal scroll.

# Polish Pass 4

Spec: `polish-pass-4.md` (overrides pass 3's button guidance). Reviewed at 1440×900 and 390×844; screenshots in `qa/pass-4/` (`before/` was captured before any change).

## 1. Gutters
- One token, `--gutter: clamp(20px, 3.5vw, 56px)` on `:root` (20px at 390, 50.4px at 1440). Tailwind's `gutter` spacing now resolves to `var(--gutter)`, so `grid-site`, `px-site`, the header, every section container, the footer, the mobile menu, the gallery's Swiper padding and the skip link all pick it up from one place. It was the measured Lenval `u8` (~7px).
- Full-bleed media is untouched: project panels, the hero, the closing CTA and the gallery slides never used the gutter.
- Dependencies checked: the Sun drawing's bleed (`-ml-[11vw]` / `-ml-[6vw]`) still clears the larger gutter, so it still bleeds off the left edge. Nothing else positioned itself against the old padding.

## 2. Navigation
- `1fr auto 1fr` grid (`site-header-row`, gutter padding), so the logo is centred whatever the side widths. Left: Services, Projects, About, Contact. Right: phone, then the quote button.
- Links: new `type-nav` (11–12px, weight 500, caps, 0.14em), cream/ink at 85% opacity → 100% on hover. Hover is a 1px underline drawn from the left (`scaleX` 0 → 1, 0.5s power3.out) that retracts to the right on leave (`.link-draw`: the transform-origin flips between left and right). The text roll is gone from the nav: the underline replaces it, we don't do both. The current page keeps a permanent daylight underline.
- Logo: `components/ui/Logo.tsx` (the only place to swap in a real logo). "SKYLIGHT PROS" in Newsreader, regular, 18–22px, tracked 0.18em, plus "SAN DIEGO" in the sans at 9px, 0.42em, centred under it. It's now the heaviest thing in the bar.
- Quote: the outline button at the `nav` size (38px). Phone: weight 500, no underline at rest, draws on hover.
- Scroll states (`.site-header`, CSS transitions, 0.6s power3.out): transparent and 88px (72 on mobile) at the top. Past 80px it's 68px (60 on mobile) of `rgba(33,26,25,0.55)` + `blur(18px) saturate(1.1)` with a hairline `rgba(249,244,238,0.08)` border. Hide-on-down / show-on-up uses the same eased transform, so it doesn't snap.
- On cream-topped pages the bar starts with ink text and an ink-outline button, and switches to cream once the dark glass appears.
- Mobile: serif logo left, "MENU" (500) right. The overlay opens with a circle `clip-path` growing from the MENU button (top-right, 0.8s lux) and closes the same way. The staggered serif links stay (now `power4.out`).
- Animating the header row's height is the one layout-property transition on the site. It's a fixed 1-row element, so it has no reflow cost on the page.

## 3. Buttons
- `components/ui/Button.tsx` is now the single system (`variant: 'primary' | 'text'`; `solid` is kept as an alias so nothing breaks). CSS in `globals.css` → "Pass 4 button system".
- **Primary:** transparent, square, 1px border, cream 45% (tone `light`, on dark) or ink 35% (tone `dark`, on cream). 11–12px / 500 / 0.16em caps, 16×30px padding (46px tall). Optional 1px-stroke → arrow, 8px from the label.
  - Hover: a `::before` fill wipes up from the bottom (`scaleY`, origin bottom, 0.6s power3.out). The label crossfades to ink (or to cream on the ink variant), and the arrow moves 4px right.
  - Leave: the origin flips to the top, so the fill exits through the top.
  - Magnetic pull: `lib/useMagnetic.ts`, ≤6px toward the cursor via `gsap.quickTo`. It only runs with `(hover: hover) and (pointer: fine)` and no reduced motion.
  - On cream sections the fill is ink and the label turns cream, the mirror of the spec's on-dark behaviour.
- **Text link** (`.link-line`): the same type with a 30% hairline at rest; a full-opacity line draws over it left → right on hover. Used for the phone links, "View project", "Ask about…", "All projects", testimonial and gallery Previous / Next.
- Hero: "Get a Free Quote →" (primary) + "Call (619) 339-9850" (text link), `gap-x-u-24`, the same gap as label → headline. The closing CTA, Services hero, project pages and the quote form's submit use the same pair or the primary.
- All bold-700 button labels are gone. `type-button` is now `font-medium`, and the footer and legal links moved to it from the bold `type-label`. Focus: global daylight outline kept; the primary also shows its fill on `:focus-visible`.

## 4. Scroll cue
- "SCROLL TO EXPLORE", its line, the `scrollcue` keyframes and `hero.scrollCue` are deleted.
- Side fix: with the bigger gutter, the skip link's `-200%` offset no longer hid it fully (a daylight sliver showed top-left). It now sits at `top-3` and is moved off by `100% + 24px`.

## 5. Motion
**Shared settings** (`lib/motion.ts`):
- CustomEase `lux` is now `0.65, 0, 0.35, 1` (it was Lenval's `0.25,1,0.5,1` out-curve). It's used for wipes, the menu, hover scale, counters and scrubs.
- Every reveal uses `power4.out` (`motion.reveal`). Base durations are 1.1–1.4s with a 0.1 stagger.
- CSS gets matching `--ease-lux` / `--ease-out3` variables and Tailwind `ease-lux` / `ease-out3` / `ease-out4`.
- Only transform, opacity and clip-path are animated. The exceptions are the hero headline's 6px blur and the header row height (§2).

**Global reveals** (`lib/useReveals.ts`):
- `data-reveal="fade-up | lines | image | stagger"`, plus an optional `data-reveal-delay`. Every reveal fires once at `clamp(top 85%)`. The `clamp` was needed: the footer's last row can never reach 85% at max scroll, and QA caught it staying hidden.
- `app/template.tsx` wires everything in `#main` on each route. It re-mounts per navigation, so the old page's triggers are reverted. The footer (in the layout) wires its own.
- Swept across every page: section labels (`SectionLabel` defaults to fade-up), paragraphs, CTA rows, bullet lists, values, spec tables, the trust strip, filter rows, gallery, next project, legal pages and footer columns. Existing headline / image components stay and now use `power4.out`. Counts per page: home 29, services 37, projects 13, project 16, about 16, contact 8, legal 7.
- Targets are hidden by CSS only when JS is running (`html.js` is set by an inline head script). A 3s CSS fallback shows them if scripts never run.
- Reveals animate `opacity`, not `autoAlpha`. Lighthouse's `link-name` audit caught this: `visibility: hidden` was removing not-yet-revealed content from the accessibility tree.

**Page transitions** (`components/motion/PageTransition.tsx`):
- Internal link clicks are intercepted in the capture phase. Next's `<Link>` skips navigation when the event is already `defaultPrevented`.
- The ink panel wipes up (0.7s lux). Then Lenis and the window jump to the top and `router.push` runs. When the new pathname renders, the sequence is two frames, `ScrollTrigger.refresh()`, then the panel leaves off the top (0.7s).
- `lib/pageReady.ts` holds entrance reveals (hero, `RevealText immediate`, the hero sequence, `useReveals`) until the uncover, so they play in view.
- Hash targets are honoured. There's a 5s safety uncover in case a route fails.
- Left alone: modified / new-tab / download / external / same-page clicks, back/forward, and reduced motion (instant).
- The preloader no longer exists (removed earlier at the client's request), so there was nothing to gate.
- GSAP owns the panel transform. A CSS `translateY(100%)` initially doubled with `yPercent`.

**Hero:**
- The media settles 1.08 → 1 over 2.5s. The headline does a masked line reveal with blur 6px → 0. Label, paragraph and CTAs then fade up in sequence (from 0.55s).
- The scroll behaviour stays the client-approved hand-off (the section drifts at half speed and dims to 35%, commit 9acc0bf). It already does the spec's "darken to 0.35". Adding a separate media `yPercent 0 → 15` on top would compound with it, so it was not added.
- The settle scales an inner layer inside a clipping box, so the painted image never grows.

**Section-to-section colour** (`components/motion/BgScrub.tsx` + globals "tone flip"):
- Every cream/ink section has `data-bg`. Once measured, `html.bg-scrub` paints all of them with one `--page-bg`. It's scrubbed (power4.inOut) while each boundary moves from 70% to 50% of the viewport (20vh).
- A single page colour can't keep both neighbours legible: the first QA run measured the ink section's cream label on cream at **1.02:1**. So text switches with the sections. `html[data-tone]` flips every themed text, muted text, rule, accent and outline-button colour at the luminance crossover, the point where ink and cream text have equal contrast on the page colour. Text over photos opts out (`.tone-fixed`: project panel titles, Process tabs).
- Measured every 2px of scroll through each boundary: minimum **4.03:1**. It is under 4.5:1 for at most **4px** of scroll per boundary and never under 3:1. At sampled resting positions the worst is 4.70:1.
- Ink glows moved to a feathered `::before` that fades in with `--page-ink`. Without the feathering the glow drew a visible seam at the section top.
- Server HTML keeps the solid section fills, so there's no flash. Off with reduced motion.

**Images:**
- Inner parallax (−8 → 8 %, scrub) added to project cards and Services images. Project panels, the About story, the Intro and project heroes already had it.
- Project hover: scale 1.05 over 1.2s lux, and the "View project" underline draws.
- `ViewCursor`: an 84px cream disc with `mix-blend-difference`, following via `quickTo` 0.4s and scaling in / out over `[data-cursor="view"]`. It re-checks on scroll. Only on `(hover: hover) and (pointer: fine)` without reduced motion.

**Footer:** content staggers in and drifts up (scrubbed `yPercent −10 → 0`). A fixed "curtain" footer was rejected: the footer is taller than a phone screen, and with the scrubbed page colour it would show through the transparent cream sections above it.

**Testimonials:** the current lines mask out upward (0.6s, staggered) and the meta fades. The new lines mask in from below. The counter is now a column of numbers that rolls (01 → 02).

**Lenis:** unchanged (duration 1.2 and the spec's easing were already set). `ScrollTrigger.refresh()` now also runs after fonts load (`lib/gsap.ts`), after each transition and after reveals are wired.

**Hero video:** it now mounts only after `load` + idle and only at ≥768px. The 12 MB un-re-encoded file was downloading on phones (6.5 MB transferred in Lighthouse). Phones show the poster.

## 6. Smaller polish
- **Trust strip on mobile:** a single 38s marquee (two identical runs, `translateX(-50%)`) separated by 3px dots, in 500-weight label type. Reduced motion gets a stacked list with hairline dividers. Desktop keeps the ruled row.
- **Mobile hero:** a portrait art-direction crop, `01-hero-poster-portrait` (`scripts/make-hero-portrait.mjs`, listed in the image pipeline). The poster is scaled so the whole opening fits the width and placed in the top 52%, fading into ink under the text. It's served through `<picture media="(max-width: 767px)">`.
  - A first version used a 52svh CSS box instead. It looked the same but made the image a non-full-screen element, so it became the LCP: Lighthouse simulated 3.8s and home dropped from 99 to 84. The full-screen portrait keeps it background-like, so the LCP is the subline text again (0.9s).
  - This React build ignores `media` on `ReactDOM.preload`, so desktop also preloads the ~10 KB portrait AVIF.
- **Spacing:** the Intro's bottom padding is `u-64` on mobile (was `section`, 111px + the strip's 42px of dead space). Section padding is otherwise the measured `section` / `u-*` tokens.
- **Type:** `body` is 16–17px everywhere (pass 3 had 15–16px on phones). Bold 700 is gone from every control: the footer and legal links, project filters, gallery and testimonial controls, footer badges, the skip link and the mobile MENU are 500. Only the tiny `type-label` section labels stay bold (QA scans the computed weights on mobile).
- **Focus:** the global daylight `:focus-visible` outline is kept. The primary button also shows its fill on focus, and underline links draw their line on focus.
- Inner-page hero shadow overlays now fade out at the bottom instead of ending on a hard line.

## QA — `scripts/qa-pass4.mjs` → `qa/pass-4/results.txt` (production build): ALL PASS
- Nav 88px transparent → 68px glass, logo centred to 0.0px, gutters 50.4px (desktop) / 20px (mobile), links 12px/500/0.14em, no scroll cue, primary hover fill + ink label.
- All reveals end visible after scrolling on all 8 pages. The wipe covers and uncovers at scroll 0 on 7 client navigations, with no console errors.
- VIEW cursor + 1.05 hover. Reduced motion: no wipe, scrub or cursor; fades only.
- Mobile: portrait crop, no overflow, marquee, no bold outside labels.
- Screenshots: `qa/pass-4/before|after/` (same script, `scripts/qa-pass4-shots.mjs`) and side-by-sides `compare-nav.jpg`, `compare-hero-desktop.jpg`, `compare-hero-mobile.jpg`, `compare-services-desktop.jpg`, `compare-services-mobile.jpg`, plus mid-wipe, mid-scrub, hover and mobile walk-through frames.

**Lighthouse mobile** (prod, `qa/lighthouse/pass-4/`):

| Page | Perf | LCP |
|---|---|---|
| Home | **99** | 0.9s |
| Project | 100 | |
| Contact | 100 | |
| About | 90 | |
| Projects | 90 | |
| Services | **89** | 3.5s |

- Accessibility, best practices and SEO are 100 on every page.
- Services was already 89 before this pass (same LCP). Its LCP is the first service photo; in a real throttled Chrome the LCP entry lands at ~120ms, so the 3.5s is Lantern's slow-4G estimate. It is the one page under 90, and it is not a regression.
- The QA script's `scripts/lighthouse.sh` now takes `OUTDIR`.

### Follow-up: colour scrub removed (client feedback)
- The client didn't like the cream ↔ ink switching, so section backgrounds are static again: each section keeps its own solid cream or ink fill with a normal edge.
- Removed `BgScrub.tsx`, the `bg-scrub` / tone-flip CSS, the `data-bg` attributes and the `.tone-fixed` hooks. Those existed only for the scrub.
- Kept: the ink glow is still drawn by `.bg-ink-glow*` (now via a `--glow` variable), with the same look as before.
- `scripts/qa-pass4.mjs` no longer has the scrub-contrast section.

### "Window" preloader (reference/preloader-window.md, prototype reference/preloader-prototype.html → Window)
- New `components/preloader/Preloader.tsx`: ink cover, "Let the sky → sun → light in", hairline progress + 000→100 counter, then a centre window (clip-path polygon hole) opens. Timeline per spec, `const SPEED = 1` → `tl.timeScale(SPEED)`. Built at full length as approved (~2.6s before the window opens, ~3.9s to fully revealed), above the main brief's 1.8s cap.
- The old aperture preloader was already removed (15ba926). `daylight` is still used elsewhere, so it stays.
- Armed before first paint by an inline `<head>` script (`lib/preloader-key.ts`): once per session, sessions that start on Home only (the earlier decision, kept). Server-rendered `display:none` unless armed; CSS failsafe after 8s; scroll lock via `html.sp-locked` + `lenis.stop()`.
- Hero hand-off: `lib/pageReady` now has two holds (route wipe, preloader). The preloader releases at out+0.45. The hero then runs the prototype choreography: media 1.14→1, headline lines 112→0 at +0.35 (stagger 0.12, no blur), nav / copy+CTAs / label at +0.6 in DOM order, as in the prototype. Cover removed and `sp:preloader-complete` fired at out+1.4.
- The slot word italic is synthesised, as in the prototype (no italic file loaded). Inter Tight 600 added for the corner labels.
- QA `node scripts/qa-preloader.mjs` → `qa/preloader/`, all 48 checks pass in Chromium and WebKit (Safari 26.0) at 1440×900 and 390×844: preloader shows on a fresh session, scroll locked while covered, counter running, cover removed and html classes cleared, hero headline + nav revealed and media settled, scrolling unlocked, same-session reload skips, inner-page landing skips, reduced motion shows "Let the light in" then fades by ~1.0 s, no console errors.
  - Frames and recordings use Playwright's fake clock, installed before load (GSAP captures `Date.now`/rAF at load), stepped 20 ms. Stills at 0.3 / 1.2 / 2.0 / 2.9 / 3.5 s for the prototype's Window (stage pinned full-viewport so cqw = vw) and the site. Side-by-side sheets `compare-<size>.jpg`; 25 fps recordings `proto-*.webm`, `site-*.webm`, `site-webkit-*.webm`.
  - 1440×810 (the prototype's 16:9) matches frame for frame: same word, counter 000 / 038 / 097 / 100, same window size at 3.5 s. At 390 the prototype's cqw type shrinks to ~18px; the site uses the spec's phone values (34px line, 24px corners) instead.
  - Toolchain on this Mac (macOS 13): current Playwright ships no WebKit or ffmpeg for it. The script uses the matching older `playwright-core` from `../norvix-templates` for WebKit (`PW_WEBKIT_CORE` to override) and the cached `ffmpeg-1011` (`FFMPEG`). That build has no pipe input and only decodes MJPEG, so frames go through a temp file.
  - Fixed during QA: the slot words' CSS start state (`translateY(115%)`) merged with GSAP's `yPercent`, so reduced motion showed "sun". Every set now zeroes `y` explicitly.
- **Lighthouse mobile, Home, preloader on** (`npm run build` + `next start`, 3 runs, `qa/lighthouse/preloader/`): Performance **100 / 100 / 100**, Accessibility 100, FCP 0.9 s, LCP 0.9 s, TBT 50–70 ms, CLS 0.026, SI 1.1–1.2 s. Pass-4 baseline without it: 99, LCP 0.9 s, CLS 0.026 (the same shift, from the hero copy block, so not the preloader). `SPEED` left at 1.
  - Caveat: lab LCP doesn't account for occlusion. The hero paints underneath the cover at 0.9 s, but people see it when the window opens (~2.75 s), fully revealed at ~3.9 s, as designed.

### Construction lines (after Lenval's drafting hairlines)
- Reference: lenvalproperties.com/projects/project-s. Every line there is one 1px rule (ink at 10% on light, cream at 5% on dark), and a background layer per section holds rules at column edges, halves and the centre cross, plus corner-to-corner SVG diagonals.
- New `components/motion/ConstructionLines.tsx`. Positions are grid column EDGES (0 = left gutter line, 12 = right; 4 on phones), and interior edges sit mid-gap. The maths is in CSS with `--gutter` and the new `--grid-gap`, so lines land on the real grid at every width. Props: `v` (verticals), `h` (horizontal rules), `x` (diagonals, `up`/`down`), `tone` (ink 10% / cream 12%). Lines draw in once in view (rules scale in, diagonals wipe in with clip-path, "luxInOut"); reduced motion shows them static.
- Placed so they mean something on a skylight site, like a roof plan with the opening marked:
  - **Intro:** a rule where the section starts, a vertical on the edge the statement hangs from (col 6), and a diagonal rising from the bottom-left corner to it, behind the image.
  - **Process (pinned):** the section edge and the vertical between image and text (col 7). The stacked mobile/reduced-motion version gets the top rule.
  - **Closing:** cream lines over the aperture marking the opening as a window on a plan: a centre cross and both diagonals, gutter to gutter, visible on phones too.
- The draw-in uses `toggleActions: 'play none none none'`, not `once: true`. A once-trigger that fires while the page's other triggers are still being created kills itself mid-refresh, and GSAP throws "reading 'end'".
- **Found, not caused by this, then fixed:** on a phone, reloading Home partway down crashed `ShadowOverlay` (Testimonials) with GSAP's "reading 'end'" error; it reproduced on 75935cc, before the preloader and the lines.
  - Cause: creating a ScrollTrigger refreshes the not-yet-measured triggers before it in one loop. The site used `once: true` on its reveals, so those already past their start (scroll restored mid-page) fired and removed themselves inside that loop. Two removals in one pass and the loop reads `undefined`. The throw lands in whichever component is creating a trigger, and React drops the tree.
  - Fix: every `once: true` (RevealText, RevealImage, SplitHeadline, InlineLabelParagraph, Testimonials, useReveals) is now `toggleActions: 'play none none none'`. Visually the same (plays once, forward), but the trigger stays registered. The rule is documented in `lib/gsap.ts`.
  - Checked: reload partway down (35 / 60 / 85% of the page) at 375, 390, 768 and 1440 gives 0 errors in all 12 (was 9 errors at 375). Every reveal on all 6 pages still ends visible after a full scroll at 1440 and 390.

### Cloudflare Workers + hero video on R2
- Deploys run on Cloudflare Workers Builds (OpenNext adapter, `wrangler.jsonc`); `.vercelignore` and the Vercel CLI flow are gone.
- The hero videos (`hero-desktop-v1.mp4` 1600×894, `hero-mobile-v1.mp4` 720×1280) live at the root of the R2 bucket. `NEXT_PUBLIC_MEDIA_BASE` is committed in `.env.production`, so the build needs no dashboard step and no files are uploaded with deploys. `media-upload/` and `public/video/` are retired (left in `.gitignore` so stray copies never get committed); with the variable unset the code still falls back to `/video/` on the site.
- Posters stay on the site (`public/images/hero-poster-*.jpg`) and are each video's frame 0 (BT.709 decode, JPEG q85, mean difference under 1/255 per channel).
- The mobile video is cropped from the source at x=660, width 604, so the intro SVG's portrait viewBox is `660 0 604 1076`.
- Still untracked: the Intro section's `public/videos/shadow-olive.mp4` (see above). It is not on R2 either, so desktop Home requests it and gets a 404 (the still image shows).

