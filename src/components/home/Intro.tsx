import { Section } from '@/components/layout/Section';
import { Picture } from '@/components/media/Picture';
import { ConstructionLines } from '@/components/motion/ConstructionLines';
import { Parallax } from '@/components/motion/Parallax';
import { RevealImage } from '@/components/motion/RevealImage';
import { ShadowOverlay } from '@/components/motion/ShadowOverlay';
import { Button } from '@/components/ui/Button';
import { InlineLabelParagraph } from '@/components/ui/InlineLabelParagraph';
import { intro } from '@/content/home';

/**
 * Cream + olive shadows. Placement: INLINE-LABEL.
 * Small image top-left (cols 1–3); a large serif statement in cols 6–12 with the label hanging on
 * its first line; two narrow sans paragraphs side by side below it (cols 6–8, 9–11).
 */
export function Intro() {
  return (
    <Section align="inline-label" aria-labelledby="intro-title" className="z-10 py-section shadow-[0_-16px_40px_rgba(0,0,0,0.12)]">
      {/* Pass 3: a radial mask clears the shadow behind the statement + paragraphs (cols 6–12);
          the leaves stay dense in the margins and the empty lower-left */}
      <ShadowOverlay
        variant="olive"
        opacity={0.35}
        videoSrc={intro.shadowVideo}
        className="[mask-image:radial-gradient(ellipse_48%_46%_at_72%_42%,transparent_45%,#000_100%)] max-md:[mask-image:linear-gradient(to_bottom,#000,transparent_30%,transparent_100%)]"
      />
      {/* drafting lines: a rule where the section starts, one on the edge the statement hangs
          from (col 6), and a diagonal rising from the bottom-left corner to it, behind the image */}
      <ConstructionLines h={[{ at: '0%' }]} v={[{ d: 5 }]} x={[{ from: 0, to: 5, dir: 'up' }]} />
      {/* image beside one text column (statement, then the two paragraphs 32px below it): no grid
          rows shared with the tall image, so nothing stretches into an empty band */}
      <div className="grid-site relative items-start gap-y-u-48">
        <div className="col-span-3 md:col-span-3 md:col-start-1">
          <RevealImage className="aspect-[3/4] w-full">
            <Parallax>
              <Picture name={intro.image} alt={intro.alt} sizes="(min-width: 768px) 24vw, 75vw" className="block h-full w-full" imgClassName="h-full w-full object-cover" />
            </Parallax>
          </RevealImage>
        </div>

        <div className="col-span-full flex flex-col gap-8 md:col-span-7 md:col-start-5 lg:col-span-7 lg:col-start-5">
          <InlineLabelParagraph as="h2" id="intro-title" label={intro.label} className="type-display-md" indent={4.4}>
            {intro.statement}
          </InlineLabelParagraph>

          <div data-reveal="stagger" className="grid grid-cols-1 gap-x-u-48 gap-y-4 lg:grid-cols-2">
            <p className="type-body">{intro.paragraphs[0]}</p>
            <p className="type-body">{intro.paragraphs[1]}</p>
            <div className="mt-2 lg:col-span-2">
              <Button href={intro.link.href} label={intro.link.label} variant="text" tone="dark" arrow />
            </div>
          </div>
        </div>
      </div>
    </Section>
  );
}
