import Link from 'next/link';
import { Picture } from '@/components/media/Picture';
import { Parallax } from '@/components/motion/Parallax';
import { RevealImage } from '@/components/motion/RevealImage';
import type { Project } from '@/content/projects';
import { projectsSection } from '@/content/projects';

type Props = {
  project: Project;
  /** where the small title block sits on the image */
  titleAt?: 'bottom-left' | 'bottom-right';
  aspect?: string;
  sizes?: string;
};

/**
 * Full-bleed project image with a small title block laid over it (Lenval's project panels).
 * A bottom gradient (shade-60) keeps the cream text AA over any photo.
 * Real project: location, name and "View project", the whole panel links to its page.
 * Placeholder (isPlaceholder): room type and one line of copy, no link.
 */
export function ProjectPanel({ project, titleAt = 'bottom-left', aspect = 'aspect-[4/5] md:aspect-[16/8]', sizes = '100vw' }: Props) {
  const right = titleAt === 'bottom-right';
  const real = !project.isPlaceholder;
  const inner = (
    <>
        <RevealImage className={aspect + ' w-full'}>
          <Parallax>
            <Picture
              name={project.image}
              alt={project.imageAlt}
              sizes={sizes}
              className="block h-full w-full"
              imgClassName="h-full w-full object-cover transition-transform duration-[1.2s] ease-lux group-hover:scale-105"
            />
          </Parallax>
        </RevealImage>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[rgba(0,0,0,0.62)] via-[rgba(0,0,0,0.12)] to-transparent" />
        <div data-reveal="fade-up" className={'absolute bottom-0 flex max-w-[90%] flex-col gap-2 p-u-16 text-cream md:p-u-24 ' + (right ? 'right-0 items-end text-right' : 'left-0 items-start')}>
          {real && project.location && <p className="type-label">{project.location}</p>}
          <h3 className="type-display-md">{project.name}</h3>
          {real ? <span className="link-line type-button mt-1">{projectsSection.cardLink}</span> : <p className="type-body max-w-[36ch]">{project.summary}</p>}
        </div>
    </>
  );
  return (
    <article className="group relative">
      {real ? (
        <Link href={'/projects/' + project.slug} data-cursor="view" className="relative block">
          {inner}
        </Link>
      ) : (
        <div className="relative">{inner}</div>
      )}
    </article>
  );
}
