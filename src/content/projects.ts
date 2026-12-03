// Projects. The three entries below are PLACEHOLDERS (isPlaceholder: true): AI-generated imagery
// standing in for real jobs, shown as "Inspiration". Their invented locations, stories and specs
// were removed; each keeps only a room type (name) and one line of general copy (summary).
// When real projects arrive, add them with isPlaceholder: false and a location, spec and story:
// cards then link to a detail page, and detail pages + sitemap entries exist only for real projects.

export type ProjectType = 'residential' | 'commercial';

export type Project = {
  slug: string;
  /** the project name, or for a placeholder its room type */
  name: string;
  /** real projects only, e.g. "DEL MAR" */
  location?: string;
  type: ProjectType;
  /** real projects only */
  spec?: { label: string; value: string }[];
  /** one line of copy */
  summary: string;
  /** real projects only */
  story?: string;
  image: string;
  imageAlt: string;
  gallery: { image: string; alt: string }[];
  /** placeholder content: no location, story, spec or detail page; listed in the dev console */
  isPlaceholder: boolean;
};

export const projects: Project[] = [
  {
    // TODO(replace): real project
    slug: 'kitchen-skylights',
    name: 'Kitchen',
    type: 'residential',
    summary: 'Light from above can reach a kitchen that has no outside wall to borrow it from.',
    image: '03-project-kitchen-REPLACE-real-photo',
    imageAlt: 'A modern kitchen with two skylights above a travertine island',
    gallery: [{ image: '03-project-kitchen-REPLACE-real-photo', alt: 'Kitchen island lit by two skylights' }],
    isPlaceholder: true,
  },
  {
    // TODO(replace): real project
    slug: 'vaulted-living-room',
    name: 'Living Room',
    type: 'residential',
    summary: 'A vaulted ceiling is a natural place for soft, even daylight.',
    image: '04-project-living-REPLACE-real-photo',
    imageAlt: 'A serene vaulted living room with two skylights',
    gallery: [{ image: '04-project-living-REPLACE-real-photo', alt: 'Vaulted living room with skylights' }],
    isPlaceholder: true,
  },
  {
    // TODO(replace): real project
    slug: 'showroom-ridge-light',
    name: 'Showroom',
    type: 'commercial',
    summary: 'Even daylight across a retail floor, without glare or hot spots.',
    image: '05-project-commercial-REPLACE-real-photo',
    imageAlt: 'An upscale showroom lit by a linear ridge skylight',
    gallery: [{ image: '05-project-commercial-REPLACE-real-photo', alt: 'Showroom with ridge skylight' }],
    isPlaceholder: true,
  },
];

/** real projects: the only ones with a detail page, a link and a sitemap entry */
export const realProjects = projects.filter((p) => !p.isPlaceholder);

export const projectsSection = {
  // "INSPIRATION" until real project photos arrive (then back to e.g. 'SELECTED WORK')
  label: realProjects.length ? 'SELECTED WORK' : 'INSPIRATION',
  headline: ['Rooms', 'Transformed', 'by Light'],
  allLabel: 'View all projects',
  cardLink: 'View project',
};

export const projectsPage = {
  label: realProjects.length ? 'PROJECTS' : 'INSPIRATION',
  headline: ['Work in', 'Daylight'],
  // placeholder-safe intro: makes no claim that these rooms are our jobs
  intro: realProjects.length
    ? 'A selection of homes and businesses across San Diego County where the right opening changed how a room feels.'
    : 'Rooms where the right opening changes how the space feels.',
  filters: [
    { id: 'all', label: 'All' },
    { id: 'residential', label: 'Residential' },
    { id: 'commercial', label: 'Commercial' },
  ] as const,
};
