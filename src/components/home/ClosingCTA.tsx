import { Picture } from '@/components/media/Picture';
import { Aperture } from '@/components/motion/Aperture';
import { ConstructionLines } from '@/components/motion/ConstructionLines';
import { RevealText } from '@/components/motion/RevealText';
import { Button } from '@/components/ui/Button';
import { SectionLabel } from '@/components/ui/SectionLabel';
import { closingCta, cta, site } from '@/content/site';

/** Full-bleed dusk image revealed through the skylight aperture as it scrolls in. Used on every page. */
export function ClosingCTA() {
  return (
    <section data-align="right-half" aria-labelledby="closing-title" className="bg-ink text-cream">
      <Aperture
        className="min-h-[100svh]"
        overlay={
          // Pass 2 placement: RIGHT-HALF (like Lenval's quote over a full-bleed photo); gradient leans right for AA
          <div className="relative z-10 flex min-h-[100svh] flex-col justify-end bg-gradient-to-t from-shade-60 via-[rgba(0,0,0,0.25)] to-[rgba(0,0,0,0.05)] md:bg-gradient-to-l md:from-[rgba(0,0,0,0.62)] md:via-[rgba(0,0,0,0.28)] md:to-transparent">
            {/* the opening marked like a window on a plan: a cross through the centre, where the
                aperture starts, and both diagonals corner to corner (gutter to gutter) */}
            <ConstructionLines
              tone="cream"
              h={[{ at: '50%', span: 'grid' }]}
              v={[{ d: 6, m: 2 }]}
              x={[
                { from: 0, to: 12, mFrom: 0, mTo: 4, dir: 'up' },
                { from: 0, to: 12, mFrom: 0, mTo: 4, dir: 'down' },
              ]}
            />
            <div className="grid-site relative py-section">
              {/* 768–899px: full width (the half column would be under 300px, lines under 38 characters) */}
              <div className="col-span-full flex flex-col items-start md:col-span-5 md:col-start-8 md:max-[899px]:col-span-full md:max-[899px]:col-start-1">
                <SectionLabel>{closingCta.label}</SectionLabel>
                <RevealText as="h2" id="closing-title" className="type-display-xl mt-u-24">
                  {closingCta.headline[0]}
                  <br />
                  {closingCta.headline[1]}
                </RevealText>
                <p data-reveal="fade-up" className="type-body-lg mt-8">{closingCta.subline}</p>
                <div data-reveal="stagger" className="mt-u-32 flex flex-wrap items-center gap-x-u-32 gap-y-u-16">
                  <Button href={cta.quote.href} label={cta.quote.label} tone="light" arrow />
                  <Button href={site.phone.href} label={'Call ' + site.phone.display} variant="text" tone="light" />
                </div>
              </div>
            </div>
          </div>
        }
      >
        <Picture name={closingCta.image} alt={closingCta.imageAlt} sizes="100vw" className="block h-full w-full" imgClassName="h-full w-full object-cover" />
      </Aperture>
    </section>
  );
}
