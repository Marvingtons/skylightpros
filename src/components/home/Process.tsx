'use client';
import { useCallback, useRef, useState } from 'react';
import { Picture } from '@/components/media/Picture';
import { useLenis } from '@/components/motion/SmoothScroll';
import { RevealText } from '@/components/motion/RevealText';
import { Button } from '@/components/ui/Button';
import { SectionLabel } from '@/components/ui/SectionLabel';
import { processSection, processSteps } from '@/content/process';
import { gsap, prefersReducedMotion, ScrollTrigger, SplitText } from '@/lib/gsap';
import { useIsoLayoutEffect } from '@/lib/useIsoLayoutEffect';
import { ConstructionLines } from '@/components/motion/ConstructionLines';

const N = processSteps.length;
/** pinned desktop: the section holds for this much extra scroll (Pass 3: ~300vh) */
const PIN = '+=300%';
const PINNED_MQ = '(min-width: 768px) and (prefers-reduced-motion: no-preference)';

/**
 * Plain cream (no shadow overlay). Placement: RIGHT (headline right-aligned).
 *
 * Desktop (≥768px, motion OK): ONE pinned viewport for ~300vh of scroll. Image and step content
 * side by side, 64px apart; the heading sits directly above the tabs and number. Left: a single image
 * frame where the four process images replace each other with a scrubbed bottom→top clip-path
 * wipe. Right: the step number rolls 01→04 vertically, and the title + paragraph swap with a
 * line reveal. The 01–04 tabs are the progress indicator and scroll to their step on click.
 *
 * Phones and reduced motion: no pin. 44px step tabs over a swipeable scroll-snap carousel (image
 * above text below 768px), tabs and swipes kept in sync.
 */
export function Process() {
  const root = useRef<HTMLElement>(null);
  const st = useRef<ScrollTrigger | null>(null);
  const [active, setActive] = useState(0);
  const lenis = useLenis();

  useIsoLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();
      mm.add(PINNED_MQ, () => {
        const pinned = el.querySelector<HTMLElement>('[data-pinned]');
        const layers = gsap.utils.toArray<HTMLElement>('[data-layer]', el);
        if (!pinned) return;
        // timeline in "step units": wipe i runs from i-0.8 to i-0.2, so each image holds a while
        const tl = gsap.timeline({ defaults: { ease: 'none' } });
        layers.forEach((layer, i) => {
          if (i === 0) return;
          tl.fromTo(layer, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.6 }, i - 0.8);
          tl.fromTo(layer.firstElementChild, { scale: 1.12 }, { scale: 1, duration: 0.8 }, i - 0.8);
        });
        tl.set({}, {}, N - 1); // pad to exactly N-1 units
        // Created one frame late, then a full refresh: a pin created in the same commit as the
        // page's other (timeline-based, `once`) triggers trips a GSAP refresh-order bug
        // ("reading 'end' of undefined"). refreshPriority keeps it measured before the
        // triggers below it, so their positions include the 300vh pin spacer.
        const raf = requestAnimationFrame(() => {
          st.current = ScrollTrigger.create({
            trigger: pinned,
            start: 'top top',
            end: PIN,
            pin: true,
            scrub: 0.6,
            refreshPriority: 1,
            animation: tl,
            onUpdate: (self) => {
              const i = Math.min(N - 1, Math.floor(self.progress * (N - 1) + 0.5));
              setActive((prev) => (prev === i ? prev : i));
            },
          });
          ScrollTrigger.sort();
          ScrollTrigger.refresh();
        });
        return () => {
          cancelAnimationFrame(raf);
          st.current?.kill(true);
          st.current = null;
          tl.kill();
        };
      });
    }, el);
    return () => ctx.revert();
  }, []);

  // number roll + line reveal of the title and paragraph whenever the step changes
  const first = useRef(true);
  useIsoLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const ctx = gsap.context(() => {
      gsap.to('[data-roll]', { yPercent: (-100 / N) * active, duration: first.current ? 0 : 0.9, ease: 'lux' });
      if (first.current) return;
      const swap = gsap.utils.toArray<HTMLElement>('[data-swap]', el);
      swap.forEach((node, k) => {
        SplitText.create(node, {
          type: 'lines',
          mask: 'lines',
          linesClass: 'rt-line',
          aria: 'none',
          onSplit(self) {
            return gsap.from(self.lines, { yPercent: 110, duration: 1, stagger: 0.08, delay: k * 0.08, ease: 'power4.out' });
          },
        });
      });
    }, el);
    first.current = false;
    return () => ctx.revert();
  }, [active]);

  const goTo = useCallback(
    (i: number) => {
      const t = st.current;
      if (!t) return;
      // land just past the middle of the step's hold so the wipe has finished
      const y = t.start + (t.end - t.start) * (i / (N - 1));
      if (lenis) lenis.scrollTo(y, { duration: 1.2 });
      else window.scrollTo({ top: y, behavior: 'smooth' });
    },
    [lenis],
  );

  const step = processSteps[active];

  // carousel (phones / reduced motion): the visible slide follows the swipe; tabs scroll to theirs
  const track = useRef<HTMLDivElement>(null);
  const [slide, setSlide] = useState(0);
  const onTrackScroll = () => {
    const t = track.current;
    if (!t || !t.clientWidth) return;
    const i = Math.max(0, Math.min(N - 1, Math.round(t.scrollLeft / t.clientWidth)));
    setSlide((prev) => (prev === i ? prev : i));
  };
  const showSlide = (i: number) => {
    const t = track.current;
    if (!t) return;
    setSlide(i);
    t.scrollTo({ left: i * t.clientWidth, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  };

  return (
    <section ref={root} data-align="right" aria-labelledby="process-title" className="relative bg-cream text-ink">
      {/* ---------------------------------------------------------------- pinned (desktop) */}
      <div data-pinned className="relative hidden h-[100svh] min-h-[640px] overflow-clip md:block md:motion-reduce:hidden">
        {/* drafting line: the section edge */}
        <ConstructionLines h={[{ at: '0%' }]} start="top 90%" />
        {/* image and step content side by side, 64px apart: no empty column between them */}
        <div className="relative flex h-full items-center gap-16 px-gutter pb-u-48 pt-28">
          <div className="relative h-full max-h-[calc(100svh-150px)] w-[46%] shrink-0 self-start">
            {processSteps.map((s, i) => (
              <div key={s.n} data-layer className="absolute inset-0 overflow-hidden" style={i ? { clipPath: 'inset(100% 0% 0% 0%)' } : undefined}>
                <div className="h-full w-full origin-bottom">
                  <Picture name={s.image} alt="" sizes="(min-width: 768px) 46vw, 100vw" className="block h-full w-full" imgClassName="h-full w-full object-cover" />
                </div>
              </div>
            ))}
          </div>

          {/* the heading sits directly above the step it introduces, left-aligned with the number */}
          <div className="min-w-0 flex-1">
            <SectionLabel>{processSection.label}</SectionLabel>
            <RevealText as="h2" id="process-title" className="type-display-lg mt-6">
              {processSection.headline[0]} {processSection.headline[1]}
            </RevealText>

            <ol data-reveal="stagger" className="mt-8 flex gap-2" aria-label="Process steps">
              {processSteps.map((s, i) => (
                <li key={s.n}>
                  <button
                    type="button"
                    onClick={() => goTo(i)}
                    aria-current={i === active ? 'step' : undefined}
                    aria-label={`Step ${s.n}: ${s.title}`}
                    className={'process-tab ' + (i === active ? 'is-active' : '')}
                  >
                    {s.n}
                  </button>
                </li>
              ))}
            </ol>

            {/* visual panel; the sr-only list below carries the content for assistive tech */}
            <div aria-hidden="true">
              <div className="mt-u-24 h-[1.04em] overflow-hidden font-display text-[clamp(88px,8.5vw,144px)] leading-[1.04] tracking-[-0.032em] tabular-nums">
                <div data-roll>
                  {processSteps.map((s) => (
                    <p key={s.n} className="h-[1.04em]">
                      {s.n}
                    </p>
                  ))}
                </div>
              </div>
              <p key={'t' + active} data-swap className="type-display-md mt-6">
                {step.title}
              </p>
              <p key={'p' + active} data-swap className="type-body-lg mt-4">
                {step.text}
              </p>
            </div>
            <ol className="sr-only">
              {processSteps.map((s) => (
                <li key={s.n}>
                  {s.n}. {s.title}: {s.text}
                </li>
              ))}
            </ol>
            <div data-reveal="fade-up" className="mt-8">
              <Button href={processSection.linkHref} label={processSection.linkLabel} variant="text" tone="dark" arrow />
            </div>
          </div>
        </div>
      </div>

      {/* ------------------------------------- carousel (phones, tablets portrait, reduced motion)
          A row of 44px step tabs over a swipeable scroll-snap row of steps (image above text;
          side by side from 768px). Tabs and swipes stay in sync. */}
      <div className="relative overflow-clip py-section md:motion-safe:hidden">
        <ConstructionLines h={[{ at: '0%' }]} />
        <div className="relative px-gutter">
          <SectionLabel>{processSection.label}</SectionLabel>
          <h2 data-reveal="lines" className="type-display-lg mt-6">
            {processSection.headline[0]} {processSection.headline[1]}
          </h2>
          <div className="-mx-gutter mt-8 overflow-x-auto px-gutter [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div role="tablist" aria-label="Process steps" className="flex w-max gap-2">
              {processSteps.map((s, i) => (
                <button
                  key={s.n}
                  type="button"
                  role="tab"
                  id={'step-tab-' + i}
                  aria-selected={i === slide}
                  aria-controls={'step-panel-' + i}
                  tabIndex={i === slide ? 0 : -1}
                  onClick={() => showSlide(i)}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                      e.preventDefault();
                      const n = (i + (e.key === 'ArrowRight' ? 1 : N - 1)) % N;
                      showSlide(n);
                      (e.currentTarget.parentElement?.children[n] as HTMLElement | undefined)?.focus();
                    }
                  }}
                  className={'process-tab ' + (i === slide ? 'is-active' : '')}
                >
                  <span className="sr-only">Step </span>
                  {s.n}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div
          ref={track}
          onScroll={onTrackScroll}
          data-lenis-prevent
          className="mt-6 flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {processSteps.map((s, i) => (
            <div
              key={s.n}
              id={'step-panel-' + i}
              role="tabpanel"
              aria-labelledby={'step-tab-' + i}
              className="flex w-full shrink-0 snap-start flex-col gap-6 px-gutter md:flex-row md:items-center md:gap-16"
            >
              <div className="aspect-[4/3] w-full overflow-hidden md:w-[46%] md:shrink-0">
                <Picture name={s.image} alt={s.alt} sizes="(min-width: 768px) 46vw, 100vw" className="block h-full w-full" imgClassName="h-full w-full object-cover" />
              </div>
              <div className="min-w-0">
                <p className="font-display text-[56px] leading-[0.9] tracking-[-0.032em] tabular-nums" aria-hidden="true">
                  {s.n}
                </p>
                <h3 className="type-display-md mt-4">{s.title}</h3>
                <p className="type-body mt-3">{s.text}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="relative mt-8 px-gutter">
          <Button href={processSection.linkHref} label={processSection.linkLabel} variant="text" tone="dark" arrow />
        </div>
      </div>
    </section>
  );
}
