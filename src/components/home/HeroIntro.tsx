'use client';
import { useEffect, useRef, useState } from 'react';
import { useLenis } from '@/components/motion/SmoothScroll';
import { Button } from '@/components/ui/Button';
import { homeHero, site } from '@/content/site';
import { gsap, prefersReducedMotion } from '@/lib/gsap';
import { heroMedia, PORTRAIT_QUERY } from '@/lib/media';
import { releasePreloader } from '@/lib/pageReady';
import { PRELOADING_CLASS, SESSION_KEY } from '@/lib/preloader-key';
import { useIsoLayoutEffect } from '@/lib/useIsoLayoutEffect';
import { LOGO_BOX, LogoFull, LogoLines } from './LogoArt.generated';

/*
 * Home hero: the intro (line drawing → lit glass → light spreads) and the hero video in one
 * component, so the hand-off from the overlay's poster to the video's poster is exact.
 * Port of _source/preloader-reference.html (behaviour and timing).
 *
 * Layers, bottom to top: poster <picture> · <video> (object-fit cover) · cream fade · SVG overlay
 * (xMidYMid slice, crops exactly like the video) · hero text · (site header, fixed). The fade and
 * the text belong to the hero UI: both stay at opacity 0 through the intro and rise in at hand-off.
 * All geometry is in the source frame's 1926×1076 coordinates.
 *
 * The <head> script (lib/preloader-key) adds html.sp-preloading before first paint on a session's
 * first Home visit (never with reduced motion). The server HTML always contains the overlay; CSS
 * shows it only under that class, so the first paint is already the black state.
 */

const W = 1926;
const H = 1076;
const VIEWBOX = { desktop: `0 0 ${W} ${H}`, mobile: '660.5 0 605 1076' } as const;
const FRAME = { x0: 546, y0: 293, x1: 1388, y1: 793 };
const GLASS = { x0: 600, y0: 338, x1: 1338, y1: 742 };
/** where the lit rect ends: beyond all four screen edges (blur included) */
const SPREAD = { x0: -260, y0: -260, x1: 2186, y1: 1336 };
const CREASES = [
  [546, 293, 82, 0],
  [1388, 293, 1822, 0],
  [546, 793, 195, 1076],
  [1388, 793, 1725, 1076],
] as const;
// logo: 430 units wide, centred on (969, 538). Narrow portrait screens get a smaller logo (see fitLogo).
const LOGO = { cx: 969, cy: 538, width: 430 };
/** clear space, in CSS px, between the logo and each side of the visible frame */
const LOGO_CLEAR = 28;
const logoTransform = (width: number) => {
  const k = width / LOGO_BOX.width;
  return `translate(${(LOGO.cx - k * (LOGO_BOX.x + LOGO_BOX.width / 2)).toFixed(2)} ${(LOGO.cy - k * (LOGO_BOX.y + LOGO_BOX.height / 2)).toFixed(2)}) scale(${k.toFixed(5)})`;
};
/** the logo's width (frame units) so it sits inside the part of the frame this screen shows */
function fitLogo(mode: Mode, w: number, h: number) {
  const [vx, , vw, vh] = VIEWBOX[mode].split(' ').map(Number);
  const s = Math.max(w / vw, h / vh); // slice
  const visible = w / s;
  const cx = vx + vw / 2;
  const half = Math.min(LOGO.cx - (cx - visible / 2), cx + visible / 2 - LOGO.cx) - LOGO_CLEAR / s;
  return Math.min(LOGO.width, Math.floor(2 * half));
}

/** ms. Phase A (0 → T.glass) always plays; phase B is timed from when it actually starts. */
const T = { glass: 1500, spread: 2450, handoff: 3500 };
/** after phase A, wait at most this long for the poster */
const MAX_HOLD = 4000;
const DRAW = 'cubic-bezier(0.65, 0, 0.35, 1)';
const RISE = 'cubic-bezier(0.16, 1, 0.3, 1)';
const LINE_OPACITY = 0.75;
const LOGO_LINE_WIDTH = 7;
const LOGO_LINE_OPACITY = 0.92;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const cubicInOut = (t: number) => {
  t = Math.max(0, Math.min(1, t));
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};

type Mode = keyof typeof VIEWBOX;

export function HeroIntro() {
  const root = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const art = useRef<SVGSVGElement>(null);
  const lit = useRef<SVGRectElement>(null);
  const ui = useRef<HTMLDivElement>(null);
  const fade = useRef<HTMLDivElement>(null);
  const shade = useRef<HTMLDivElement>(null);
  const lenis = useLenis();
  const lenisRef = useRef(lenis);
  // same on server and first client render; the layout effect picks the real one before paint
  const [mode, setMode] = useState<Mode>('desktop');
  const [logoWidth, setLogoWidth] = useState(LOGO.width);
  // 'intro' while the overlay is mounted (the server HTML always has it; CSS hides it unless armed)
  const [phase, setPhase] = useState<'intro' | 'done'>('intro');
  /** the video may play (false during the intro and with reduced motion) */
  const wantPlay = useRef(false);

  // Lenis is created in SmoothScroll's effect (after ours): stop it whenever it arrives mid-intro
  useEffect(() => {
    lenisRef.current = lenis;
    if (lenis && document.documentElement.classList.contains('sp-locked')) lenis.stop();
  }, [lenis]);

  const play = () => {
    const v = video.current;
    if (!v || !wantPlay.current) return;
    const p = v.play();
    // autoplay refused (Low Power Mode, data saver…): the poster stays, nothing throws
    if (p && typeof p.catch === 'function') p.catch(() => {});
  };

  useIsoLayoutEffect(() => {
    const html = document.documentElement;
    const v = video.current!;
    const m: Mode = window.matchMedia(PORTRAIT_QUERY).matches ? 'mobile' : 'desktop';
    setMode(m);
    const box = root.current!.getBoundingClientRect();
    setLogoWidth(fitLogo(m, box.width, box.height));
    const media = heroMedia[m];
    v.poster = media.poster;
    const reduce = prefersReducedMotion();
    const intro = html.classList.contains(PRELOADING_CLASS) && !reduce;

    if (reduce) {
      // poster + hero UI, no autoplay (and no download)
      setPhase('done');
      return;
    }
    v.src = media.video;
    if (!intro) {
      setPhase('done');
      wantPlay.current = true;
      play();
      return;
    }

    // ---------- intro ----------
    html.classList.add('sp-intro-js', 'sp-locked'); // sp-intro-js cancels the CSS failsafe
    lenisRef.current?.stop();
    try {
      sessionStorage.setItem(SESSION_KEY, '1');
    } catch {}

    const svg = art.current!;
    const rect = lit.current!;
    const q = (s: string) => Array.from(svg.querySelectorAll<SVGElement>(s));
    const roomlines = svg.querySelector<SVGGElement>('[data-roomlines]')!;
    const logolines = svg.querySelector<SVGGElement>('[data-logolines]')!;
    const logofull = svg.querySelector<SVGGElement>('[data-logofull]')!;
    const header = document.querySelector<HTMLElement>('.site-header');
    const callBar = document.querySelector<HTMLElement>('[data-sticky-call]');

    const anims: Animation[] = [];
    const timers: number[] = [];
    let raf = 0;
    let cancelled = false;
    const A = (el: Element, frames: Keyframe[], opts: KeyframeAnimationOptions) => {
      const a = el.animate(frames, { fill: 'both', ...opts });
      anims.push(a);
      return a;
    };
    const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms));
    const draw = (sel: string, dur: number, delay: number, stagger: number, cap = Infinity) =>
      q(sel).forEach((p, i) => A(p, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: dur, easing: DRAW, delay: delay + Math.min(i * stagger, cap) }));
    const setLit = (a: number, b: number) => {
      const x0 = lerp(GLASS.x0, SPREAD.x0, b);
      const y0 = lerp(GLASS.y0, SPREAD.y0, b);
      const x1 = lerp(GLASS.x1, SPREAD.x1, b);
      const y1 = lerp(GLASS.y1, SPREAD.y1, b);
      rect.setAttribute('x', x0.toFixed(1));
      rect.setAttribute('y', y0.toFixed(1));
      rect.setAttribute('width', (x1 - x0).toFixed(1));
      rect.setAttribute('height', (y1 - y0).toFixed(1));
      rect.setAttribute('opacity', a.toFixed(3));
    };
    setLit(0, 0);

    // real loading: the poster must be decoded before the glass lights (never wait on the video)
    let posterReady = false;
    const img = new Image();
    img.src = media.poster;
    (img.decode ? img.decode() : Promise.resolve())
      .catch(() => {})
      .then(() => {
        posterReady = true;
        maybeLight();
      });

    let lineDone = false;
    let lit0 = 0;
    // phase A: line drawing, always plays (0 → 1500). Started on the first frame after hydration
    // (hydration is one long task), so the WAAPI animations and the JS timers share one t = 0.
    let startRaf = requestAnimationFrame(() => {
      startRaf = 0;
      svg.setAttribute('data-playing', String(performance.now())); // t = 0 for scripts/qa-hero-intro.mjs
      draw('.hi-frame', 900, 0, 120);
      draw('.hi-logo', 1050, 300, 4, 200);
      draw('.hi-crease', 650, 550, 50);
      later(() => {
        lineDone = true;
        later(() => {
          posterReady = true; // nothing loaded 4s after the line phase: proceed anyway
          maybeLight();
        }, MAX_HOLD);
        maybeLight();
      }, T.glass);
    });

    function maybeLight() {
      if (cancelled || !lineDone || !posterReady || lit0) return;
      lit0 = performance.now();
      const b = (ms: number) => ms - T.glass; // phase B offsets
      // glass lights, then the logo lines leave the full-colour logo on the sky
      A(logolines, [{ opacity: LOGO_LINE_OPACITY }, { opacity: 0 }], { duration: 450, delay: 250, fill: 'forwards' });
      // light spreads, room lines fade
      A(roomlines, [{ opacity: LINE_OPACITY }, { opacity: 0 }], { duration: 800, easing: 'ease-in', delay: b(T.spread), fill: 'forwards' });
      A(logofull, [{ opacity: 1 }, { opacity: 0 }], { duration: 600, easing: 'ease-in-out', delay: b(T.handoff - 550), fill: 'forwards' });
      const tick = (now: number) => {
        const t = now - lit0 + T.glass;
        setLit(cubicInOut((t - T.glass) / 750), cubicInOut((t - T.spread) / 1000));
        if (t < T.spread + 1100) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      later(handoff, b(T.handoff));
    }

    function handoff() {
      svg.setAttribute('data-handoff', String(performance.now()));
      // the video's poster is frame 0 and pixel-identical to the overlay's poster, so the fade is
      // invisible; if the video is not ready yet, play() resolves once it is (poster until then)
      wantPlay.current = true;
      play();
      releasePreloader();
      html.classList.remove('sp-locked');
      lenisRef.current?.start();
      A(svg, [{ opacity: 1 }, { opacity: 0 }], { duration: 350, easing: 'linear', fill: 'forwards' }).onfinish = () => {
        if (!cancelled) setPhase('done');
      };
      later(() => {
        // UI (and the site header) rise in. WAAPI holds them at 0 before the class lets go.
        const rise: Keyframe[] = [
          { opacity: 0, transform: 'translateY(10px)' },
          { opacity: 1, transform: 'translateY(0)' },
        ];
        const els = [ui.current, header?.querySelector('.site-header-row')].filter(Boolean) as Element[];
        els.forEach((el) => A(el, rise, { duration: 800, easing: RISE }));
        if (fade.current) A(fade.current, [{ opacity: 0 }, { opacity: 1 }], { duration: 800, easing: RISE });
        if (header) A(header, [{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: 'linear' });
        if (callBar) A(callBar, [{ opacity: 0 }, { opacity: 1 }], { duration: 800, easing: RISE });
        html.classList.remove(PRELOADING_CLASS);
        // drop the finished fills so later styles (header hide-on-scroll, parallax) own the elements
        later(() => {
          anims.forEach((a) => a.playState === 'finished' && a.cancel());
        }, 900);
      }, 150);
    }

    return () => {
      // React StrictMode runs this effect twice in dev: undo everything so the rerun starts clean
      cancelled = true;
      cancelAnimationFrame(startRaf);
      timers.forEach(clearTimeout);
      cancelAnimationFrame(raf);
      anims.forEach((a) => a.cancel());
      svg.removeAttribute('data-playing');
      html.classList.remove('sp-locked');
      lenisRef.current?.start();
      // a real unmount mid-intro (not the StrictMode rerun): let the rest of the site show
      const section = root.current;
      window.setTimeout(() => {
        if (section?.isConnected) return;
        html.classList.remove(PRELOADING_CLASS);
        releasePreloader();
      }, 0);
    };
  }, []);

  // pause when the hero is fully off screen, resume when it returns
  useEffect(() => {
    const el = root.current;
    const v = video.current;
    if (!el || !v || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) play();
      else v.pause();
    });
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // the section scrolls at about half speed as the Intro rises over it, dimming slightly, and its
  // copy drifts and fades (scrubbed, no pin)
  useIsoLayoutEffect(() => {
    const el = root.current;
    if (!el || prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      const st = { trigger: el, start: 'top top', end: 'bottom top', scrub: true };
      gsap.fromTo(el, { yPercent: 0 }, { yPercent: 50, ease: 'none', scrollTrigger: st });
      gsap.fromTo(shade.current, { opacity: 0 }, { opacity: 0.35, ease: 'none', scrollTrigger: st });
    }, el);
    return () => ctx.revert();
  }, []);

  const media = heroMedia[mode];
  const isMobile = mode === 'mobile';
  const logoT = logoTransform(logoWidth);

  return (
    <section
      ref={root}
      data-hero
      aria-labelledby="hero-title"
      className="relative isolate h-[100svh] min-h-[480px] overflow-hidden bg-[#050505] text-[#1E1B16]"
    >
      {/* poster first paint (no JS needed): the same files the video uses, chosen by aspect */}
      <picture>
        <source media={PORTRAIT_QUERY} srcSet={heroMedia.mobile.poster} />
        <img
          src={heroMedia.desktop.poster}
          alt=""
          aria-hidden="true"
          fetchPriority="high"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
        />
      </picture>
      <video
        ref={video}
        className="absolute inset-0 h-full w-full object-cover"
        muted
        playsInline
        loop
        preload="auto"
        aria-label={homeHero.videoLabel}
      />

      {/* cream fade behind the text (hero UI: hidden until hand-off). Bottom 30% on desktop, 48% on
          phones, 0 at its top edge easing to 0.7 at the bottom (see globals.css → .hero-fade) */}
      <div ref={fade} data-hero-fade aria-hidden="true" className="hero-fade pointer-events-none absolute inset-x-0 bottom-0 z-[1]" />
      {/* darkens as the next section covers the hero */}
      <div ref={shade} className="pointer-events-none absolute inset-0 z-[2] bg-black opacity-0" />

      {phase === 'intro' && (
        <svg
          ref={art}
          className="hero-intro-art absolute inset-0 z-10 h-full w-full"
          viewBox={VIEWBOX[mode]}
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <defs>
            <filter id="hi-soft" filterUnits="userSpaceOnUse" x="-300" y="-300" width={W + 600} height={H + 600}>
              <feGaussianBlur stdDeviation="20" />
            </filter>
            <mask id="hi-lit" maskUnits="userSpaceOnUse" x="0" y="0" width={W} height={H}>
              <rect ref={lit} x={GLASS.x0} y={GLASS.y0} width={GLASS.x1 - GLASS.x0} height={GLASS.y1 - GLASS.y0} fill="#fff" opacity="0" filter="url(#hi-soft)" />
            </mask>
          </defs>
          <rect x="-1" y="-1" width={W + 2} height={H + 2} fill="#050505" />
          <g mask="url(#hi-lit)">
            {isMobile ? (
              <image href={media.poster} x="660.5" y="0" width="605" height={H} preserveAspectRatio="none" />
            ) : (
              <image href={media.poster} x="0" y="0" width={W} height={H} preserveAspectRatio="none" />
            )}
            <g data-logofull transform={logoT}>
              <LogoFull />
            </g>
          </g>
          <g data-roomlines fill="none" stroke="#E9DFCB" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" opacity={LINE_OPACITY}>
            <path className="hi-draw hi-frame" pathLength={1} d={`M${FRAME.x0},${FRAME.y0} H${FRAME.x1} V${FRAME.y1} H${FRAME.x0} Z`} />
            <path className="hi-draw hi-frame" pathLength={1} d={`M${GLASS.x0},${GLASS.y0} H${GLASS.x1} V${GLASS.y1} H${GLASS.x0} Z`} />
            {CREASES.map(([x0, y0, x1, y1]) => (
              <path key={`${x0}-${y0}`} className="hi-draw hi-crease" pathLength={1} d={`M${x0},${y0} L${x1},${y1}`} />
            ))}
          </g>
          <g data-logolines transform={logoT} fill="none" stroke="#F2C879" strokeWidth={LOGO_LINE_WIDTH} strokeLinejoin="round" strokeLinecap="round" opacity={LOGO_LINE_OPACITY}>
            <LogoLines className="hi-draw hi-logo" />
          </g>
        </svg>
      )}

      {/* hero text. Phones: one bottom-aligned column inside the bottom 42% of the screen. */}
      <div ref={ui} data-hero-ui className="absolute inset-x-0 bottom-0 z-20">
        <div className="grid-site hero-copy items-end md:gap-y-u-32 md:pb-u-64">
          <div className="hero-plate col-span-full w-fit md:col-span-7">
            <p className="type-label hero-glow font-semibold text-[#3D3420]">{homeHero.eyebrow}</p>
            <h1 id="hero-title" className="type-display-xl hero-title hero-glow mt-2.5 md:mt-u-16">
              {homeHero.headline[0]}
              <br />
              {homeHero.headline[1]}
            </h1>
          </div>
          <div className="hero-plate col-span-full mt-3.5 flex flex-col items-stretch gap-3.5 md:col-span-4 md:col-start-9 md:mt-0 md:items-start md:gap-u-24">
            <p className="type-body hero-sub hero-glow max-w-[34ch] text-[#1E1B16]">{homeHero.subline}</p>
            <div className="flex flex-col items-stretch md:flex-row md:flex-wrap md:items-center md:gap-x-u-24 md:gap-y-u-16">
              <Button href={homeHero.primaryCta.href} label={homeHero.primaryCta.label} tone="dark" className="btn--solid min-h-12 max-md:w-full" arrow />
              <Button
                href={site.phone.href}
                label={`${homeHero.phoneCtaPrefix} ${site.phone.display}`}
                variant="text"
                tone="dark"
                className="hero-call hero-glow min-h-11 self-center !text-[#1E1B16] md:self-auto"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
