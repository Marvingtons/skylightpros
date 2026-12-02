import { site } from './site';

// The home hero's copy lives in content/site.ts (homeHero).

export const intro = {
  label: 'OUR APPROACH',
  // Pass 2: one large serif statement with the label hanging on its first line
  statement:
    'Daylight, designed around how you live. We study how the sun crosses your rooms, then shape the opening so the light feels like it was always part of the house.',
  paragraphs: [
    'A skylight should feel original to the home. We measure, plan the size and placement, and choose the right unit before anything is cut.',
    'Every step is handled in-house, from the first measurement to the final trim, for homes and businesses across San Diego County.',
  ],
  link: { label: 'About us', href: '/about' },
  image: '02-about',
  // Pass 3: Runway loop of the olive shadows (10s, first frame = last frame). Add
  // `webm: '/videos/shadow-olive.webm'` once a WebM encode exists (see BUILD_LOG → Pass 3).
  shadowVideo: { mp4: '/videos/shadow-olive.mp4' },
  alt: 'A soft rectangle of daylight falling across a plaster wall and an oak bench',
  // kept for reference / other pages
  headline: ['Daylight,', 'designed around', 'how you live.'],
  text: 'A skylight should feel like it was always part of the house. We study how sun moves through your rooms, design the right opening, and handle every step in-house, from the first measurement to the final trim.',
};

// Pass 2: new cream section between featured projects and process
export const sunSection = {
  label: 'PLANNED BY THE SUN',
  headline: ['Designed', 'Around', 'the Sun'],
  text: 'Before we cut anything, we look at where the sun travels across your roof through the day and the seasons, the pitch and framing of the roof, and how each room is used. That tells us where an opening will bring soft, even light rather than glare and heat.',
  link: { label: 'How we plan each skylight', href: '/services' },
  sketch: '/images/overlays/sketch-house.svg',
  sketchAlt: 'Line drawing of a single-storey house with a row of skylights along its roof, beside tall slender trees',
};

export const testimonialsSection = { label: 'CLIENT WORDS', prev: 'Previous', next: 'Next' };
