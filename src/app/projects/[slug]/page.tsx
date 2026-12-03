import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ClosingCTA } from '@/components/home/ClosingCTA';
import { Picture } from '@/components/media/Picture';
import { Parallax } from '@/components/motion/Parallax';
import { RevealText } from '@/components/motion/RevealText';
import { Gallery } from '@/components/projects/Gallery';
import { Button } from '@/components/ui/Button';
import { TextRoll } from '@/components/ui/TextRoll';
import { realProjects as projects } from '@/content/projects';
import { cta, site } from '@/content/site';
import { pageMetadata } from '@/lib/seo';

type Params = { params: Promise<{ slug: string }> };

// real projects only: placeholders (isPlaceholder) have no detail page until real jobs replace them
export function generateStaticParams() {
  return projects.map((p) => ({ slug: p.slug }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const p = projects.find((x) => x.slug === slug);
  if (!p) return {};
  const where = p.location ?? '';
  const loc = where.charAt(0) + where.slice(1).toLowerCase().replace(/ (\w)/g, (m) => m.toUpperCase());
  return pageMetadata({ title: `${p.name}, ${loc}`, description: p.summary, path: '/projects/' + p.slug });
}

export default async function ProjectPage({ params }: Params) {
  const { slug } = await params;
  const i = projects.findIndex((x) => x.slug === slug);
  if (i === -1) notFound();
  const p = projects[i];
  const next = projects[(i + 1) % projects.length];

  return (
    <main id="main">

      {/* full-bleed hero image */}
      <section data-hero data-align="bottom-left" aria-labelledby="project-title" className="relative flex min-h-[100svh] flex-col justify-end overflow-hidden bg-ink text-cream">
        <div className="absolute inset-0 overflow-hidden">
          <Parallax>
            <Picture name={p.image} alt={p.imageAlt} priority sizes="100vw" className="block h-full w-full" imgClassName="h-full w-full object-cover" />
          </Parallax>
        </div>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-shade-60 via-[rgba(0,0,0,0.2)] to-[rgba(0,0,0,0.3)]" />
        <div className="grid-site relative pb-u-96 pt-40">
          <div className="col-span-full md:col-span-9">
            <p data-reveal="fade-up" data-reveal-delay="0.5" className="type-label">{p.location}</p>
            <RevealText as="h1" id="project-title" immediate className="type-display-xl mt-u-24">
              {p.name}
            </RevealText>
          </div>
        </div>
      </section>

      {/* spec + story */}
      <section data-align="split" aria-label="Project details" className="relative bg-cream py-section text-ink">
        <div className="grid-site gap-y-u-64">
          <dl data-reveal="stagger" className="col-span-full md:col-span-4">
            {[...(p.location ? [{ label: 'Location', value: p.location.charAt(0) + p.location.slice(1).toLowerCase() }] : []), ...(p.spec ?? [])].map((row) => (
              <div key={row.label} className="grid grid-cols-2 gap-x-grid border-t border-ink-10 py-3 last:border-b">
                <dt className="type-label-muted text-ink-60">{row.label}</dt>
                <dd className="type-body capitalize">{row.value}</dd>
              </div>
            ))}
          </dl>
          <div className="col-span-full md:col-span-6 md:col-start-7">
            <RevealText as="p" className="type-display-md">
              {p.summary}
            </RevealText>
            {p.story && <p data-reveal="fade-up" className="type-body-lg mt-u-48 max-w-[52ch]">{p.story}</p>}
            <div data-reveal="stagger" className="mt-u-48 flex flex-wrap items-center gap-x-u-32 gap-y-u-16">
              <Button href={cta.quote.href} label="Plan a project like this" tone="dark" arrow />
              <Button href={site.phone.href} label={'Call ' + site.phone.display} variant="text" tone="dark" />
            </div>
          </div>
        </div>
      </section>

      <Gallery images={p.gallery} label="GALLERY" />

      {/* next project */}
      <section data-align="left" aria-label="Next project" className="relative bg-cream text-ink">
        <Link href={'/projects/' + next.slug} className="roll-trigger group grid-site items-end gap-y-u-32 py-u-128">
          <div className="col-span-full md:col-span-8">
            <p data-reveal="fade-up" className="type-label text-ink-60">Next project · {next.location}</p>
            <p data-reveal="fade-up" className="type-display-xl mt-u-24">
              <TextRoll>{next.name}</TextRoll>
            </p>
          </div>
          <div className="col-span-full md:col-span-3 md:col-start-10">
            <div data-reveal="image" data-cursor="view" className="aspect-[4/3] w-full overflow-hidden">
              <Picture name={next.image} alt="" sizes="(min-width: 768px) 25vw, 100vw" className="block h-full w-full" imgClassName="h-full w-full object-cover transition-transform duration-[1.2s] ease-lux group-hover:scale-105" />
            </div>
          </div>
        </Link>
      </section>

      <ClosingCTA />
    </main>
  );
}
