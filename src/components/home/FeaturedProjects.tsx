import { Section } from '@/components/layout/Section';
import { ProjectPanel } from '@/components/projects/ProjectPanel';
import { Button } from '@/components/ui/Button';
import { SectionLabel } from '@/components/ui/SectionLabel';
import { RevealText } from '@/components/motion/RevealText';
import { projects, projectsSection } from '@/content/projects';

/**
 * Dark. Placement: SPLIT. One left-aligned heading, "Rooms Transformed by Light", with the "View all
 * projects" link on the right of the same row (bottom-aligned with the heading's last line).
 * Phones: the link drops under the heading.
 * Projects are full-bleed image panels with the title small on the image: bottom-left, then a
 * two-up row with bottom-left and bottom-right.
 */
export function FeaturedProjects() {
  const [lead, second, third] = projects;
  return (
    <Section align="split" tone="ink" glow="tr" aria-labelledby="work-title" className="pt-section">
      <div className="grid-site">
        <SectionLabel className="col-span-full">{projectsSection.label}</SectionLabel>
      </div>
      <div className="mt-6 flex flex-col items-start gap-6 px-gutter md:flex-row md:items-end md:justify-between md:gap-u-48">
        <RevealText as="h2" id="work-title" className="type-display-xl max-w-[14em]">
          {projectsSection.headline.join(" ")}
        </RevealText>
        <div data-reveal="fade-up" className="shrink-0">
          <Button href="/projects" label={projectsSection.allLabel} variant="text" tone="light" arrow className="min-h-11" />
        </div>
      </div>

      {/* Pass 3: grid-gap gutters between cards, and the right card of the pair drops ~120px
          (editorial spread) so the two never read as one image */}
      <div className="mt-8 flex flex-col gap-grid md:mt-u-64">
        <ProjectPanel project={lead} titleAt="bottom-left" aspect="aspect-[4/5] md:aspect-[16/8]" sizes="100vw" />
        <div className="grid grid-cols-1 items-start gap-grid md:grid-cols-2">
          <ProjectPanel project={second} titleAt="bottom-left" aspect="aspect-[4/5]" sizes="(min-width: 768px) 50vw, 100vw" />
          <div className="md:mt-[120px]">
            <ProjectPanel project={third} titleAt="bottom-right" aspect="aspect-[4/5]" sizes="(min-width: 768px) 50vw, 100vw" />
          </div>
        </div>
      </div>
    </Section>
  );
}
