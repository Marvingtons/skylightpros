'use client';
import { useRef } from 'react';
import { Section } from '@/components/layout/Section';
import { ShadowOverlay } from '@/components/motion/ShadowOverlay';
import { Button } from '@/components/ui/Button';
import { SectionLabel } from '@/components/ui/SectionLabel';
import { SplitHeadline } from '@/components/ui/SplitHeadline';
import { sunSection } from '@/content/home';
import { gsap, prefersReducedMotion } from '@/lib/gsap';
import { useIsoLayoutEffect } from '@/lib/useIsoLayoutEffect';

/**
 * Cream + grain, with a faint skylight shadow on the right only. Placement: CENTER-RIGHT (text
 * centred within cols 8–12). Pass 3: the drawing IS the decoration here, so no olive overlay; it
 * spans cols 1–7, bleeds off the left edge and fills ~75% of the section height (the SVG's
 * viewBox is cropped to the drawing). It is drawn on as you scroll. The SVG is made of filled
 * shapes (not strokes), so the reveal is a scrubbed left→right clip-path wipe rather than a
 * stroke-dashoffset draw. Recoloured to an ink ramp, shown at 70% with multiply.
 */
export function SunSection() {
  const wipe = useRef<HTMLDivElement>(null);

  useIsoLayoutEffect(() => {
    const el = wipe.current;
    if (!el || prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { clipPath: 'inset(0% 100% 0% 0%)' },
        { clipPath: 'inset(0% 0% 0% 0%)', ease: 'none', scrollTrigger: { trigger: el, start: 'top 80%', end: 'center 55%', scrub: 0.6 } },
      );
    }, el);
    return () => ctx.revert();
  }, []);

  return (
    <Section align="center-right" aria-labelledby="sun-title" className="py-section">
      {/* right side only, faded out toward the drawing */}
      <ShadowOverlay variant="skylight" opacity={0.16} className="!left-[50%] [mask-image:linear-gradient(to_right,transparent,#000_35%)]" />
      <div className="grid-site relative items-center gap-y-u-64">
        {/* 768–899px: stacked (the text column would be under 300px, lines under 38 characters) */}
        <div className="col-span-full -ml-[6vw] md:col-span-7 md:col-start-1 md:-ml-[11vw] md:max-[899px]:col-span-full md:max-[899px]:mx-auto md:max-[899px]:w-[80%]">
          <div ref={wipe} className="relative opacity-70 mix-blend-multiply">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={sunSection.sketch}
              alt={sunSection.sketchAlt}
              width={1260}
              height={990}
              loading="lazy"
              decoding="async"
              className="h-auto w-full"
            />
          </div>
        </div>

        <div className="col-span-full flex flex-col items-start md:col-span-5 md:col-start-8 md:items-center md:text-center md:max-[899px]:col-span-full md:max-[899px]:col-start-1">
          <SectionLabel>{sunSection.label}</SectionLabel>
          <SplitHeadline
            id="sun-title"
            className="type-display-xl mt-u-24 w-full"
            textAlign="center"
            lines={sunSection.headline.map((text) => ({ text, colStart: 1 }))}
          />
          <p data-reveal="fade-up" className="type-body-lg mt-8 max-w-[40ch]">{sunSection.text}</p>
          <div data-reveal="fade-up" className="mt-u-32">
            <Button href={sunSection.link.href} label={sunSection.link.label} variant="text" tone="dark" arrow />
          </div>
        </div>
      </div>
    </Section>
  );
}
