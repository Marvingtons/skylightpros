// All global copy + contact data. Client edits happen here.

export const site = {
  name: 'Skylight Pros',
  // TODO(replace): real logo SVG. Until then the wordmark is set in the `label` text style.
  wordmark: 'SKYLIGHT PROS',
  wordmarkIsPlaceholder: true,
  phone: {
    display: '(619) 339-9850',
    href: 'tel:+16193399850',
    e164: '+16193399850',
  },
  email: 'carlton@skylightpros.com',
  address: {
    street: '4848 Ronson Court, Unit E',
    city: 'San Diego',
    region: 'CA',
    postalCode: '92111',
    country: 'US',
  },
  serviceArea: 'Serving all of San Diego County',
  areaServed: 'San Diego County, CA',
  // Source: the client's current contact page, https://skylightpros.com/contact ("Hours: Monday –
  // Friday, 8:00am – 4:00pm"), read 2026-12-03. Weekend hours are not stated there.
  hours: 'Monday – Friday, 8:00am – 4:00pm',
  // TODO(client): years in business. Current site says both "20+" and "30+" (open question 1).
  // Leave null to hide every years mention across the site.
  yearsInBusiness: null as number | null,
  tagline: 'Let the light in.',
} as const;

export const nav = [
  { label: 'Services', href: '/services' },
  { label: 'Projects', href: '/projects' },
  { label: 'About', href: '/about' },
  { label: 'Contact', href: '/contact' },
] as const;

export const cta = {
  quote: { label: 'Get a Free Quote', href: '/contact' },
  quoteShort: { label: 'Get a Quote', href: '/contact' },
  stickyQuote: { label: 'Free Quote', href: '/contact' },
  stickyCall: { label: 'Call' },
};

// Trust signals. Text badges until real logo files exist (open question 3).
/**
 * Footer credentials. `confirmed: false` badges stay hidden until the client confirms them; then set
 * their `confirmed` to true (or SHOW_UNCONFIRMED_BADGES to true to preview them all).
 */
export const SHOW_UNCONFIRMED_BADGES = false;
const badges = [
  { label: 'Certified VELUX Specialist', confirmed: true },
  { label: 'BBB Accredited', confirmed: true },
  // TODO(client): confirm these three before showing them
  { label: 'Google Reviews', confirmed: false },
  { label: 'Angi', confirmed: false },
  { label: 'Award Winning', confirmed: false },
];
export const trust = {
  // TODO(replace): swap text badges for real VELUX / BBB logo files
  badgesArePlaceholders: true,
  badges,
  /** the badges the footer shows */
  footerBadges: badges.filter((b) => b.confirmed || SHOW_UNCONFIRMED_BADGES).map((b) => b.label),
  strip: [
    { label: 'Certified VELUX Specialist' },
    { label: 'BBB Accredited' },
    // TODO(client): confirm years, then this item renders automatically (see site.yearsInBusiness)
    { label: 'YEARS', years: true },
    { label: 'Residential & Commercial' },
    { label: 'San Diego County' },
  ],
};

export const footer = {
  // Pass 3: the closing CTA directly above already says "Let the Light In", so the footer leads
  // with the phone number alone, large
  lead: 'Talk to the team',
  legal: [
    // TODO(replace): placeholder legal pages, need real policy text
    { label: 'Privacy', href: '/privacy' },
    { label: 'Terms', href: '/terms' },
  ],
};

export const closingCta = {
  label: 'FREE CONSULTATION',
  headline: ['Ready to', 'Let the Light In?'],
  subline: 'Free consultations across San Diego County.',
  image: '10-cta-dusk',
  imageAlt: 'A hillside home at dusk with warm light glowing through its skylights',
};

// Home hero (components/home/HeroIntro). Dark text: the footage is pale plaster.
export const homeHero = {
  eyebrow: 'San Diego County',
  headline: ['Bringing Light', 'Into Every Space'],
  subline: 'Custom skylight design, installation and repair. Planned, built and finished by our own team.',
  primaryCta: { label: 'Get a Free Quote', href: '/contact' },
  phoneCtaPrefix: 'Call',
  videoLabel: 'Looking up through a plaster light well to a skylight, then into a bright bedroom, a coffee mug in the sun and a living room',
};
