import type { Metadata } from 'next';
import { ClosingCTA } from '@/components/home/ClosingCTA';
import { FeaturedProjects } from '@/components/home/FeaturedProjects';
import { HeroIntro } from '@/components/home/HeroIntro';
import { Intro } from '@/components/home/Intro';
import { Process } from '@/components/home/Process';
import { SunSection } from '@/components/home/SunSection';
import { Testimonials } from '@/components/home/Testimonials';
import { TrustStrip } from '@/components/home/TrustStrip';
import { HeroMediaHints } from '@/components/home/HeroMediaHints';
import { JsonLd } from '@/components/seo/JsonLd';
import { localBusinessJsonLd, pageMetadata } from '@/lib/seo';

export const metadata: Metadata = {
  ...pageMetadata({
    description:
      'Custom skylight design, installation, replacement and repair across San Diego County. Family-run, certified VELUX specialist, with every step done by our own team.',
    path: '/',
  }),
  title: { absolute: 'Skylight Installation, Replacement & Repair | Skylight Pros San Diego' },
};

export default function HomePage() {
  return (
    <>
      <HeroMediaHints />
      <JsonLd data={localBusinessJsonLd()} />
      <main id="main">
        <HeroIntro />
        <Intro />
        <TrustStrip />
        <FeaturedProjects />
        <SunSection />
        <Process />
        <Testimonials />
        <ClosingCTA />
      </main>
    </>
  );
}
