# Launch checklist

Every unverified or placeholder item still in the site, with where it lives. In development the
browser console lists the live ones on load (`src/content/placeholders.ts`).

## Must fix before launch

- [ ] **Hero video host is the bucket's r2.dev URL.** r2.dev is rate-limited and not meant for production.
      Add a custom domain to the R2 bucket (e.g. `media.skylightpros.com`), then change
      `NEXT_PUBLIC_MEDIA_BASE` to it in `.env.production` (and `.env.local`) and redeploy.
- [ ] **Project photos and projects.** The three projects are placeholders on AI-generated images, shown as
      "Inspiration" (room type + one general line, no links, no detail pages). Replace with real jobs
      (`isPlaceholder: false`, plus location, spec, story, gallery).
      `src/content/projects.ts`, images `03-project-kitchen-REPLACE-real-photo`,
      `04-project-living-REPLACE-real-photo`, `05-project-commercial-REPLACE-real-photo` (`src/content/image-manifest.json`)
- [ ] **Placeholder project image reused on Services.** The Replacement service shows
      `04-project-living-REPLACE-real-photo`. `src/content/services.ts:31`
- [ ] **Privacy policy text.** Placeholder page. `src/app/privacy/page.tsx`
- [ ] **Terms text.** Placeholder page. `src/app/terms/page.tsx`
- [ ] **Social share image.** Points at the old placeholder hero still. `src/lib/seo.ts:5`
- [ ] **Services copy.** General, invented descriptions of each service. `src/content/services.ts`

## Confirm with client

- [ ] **Unconfirmed badges: "Google Reviews", "Angi", "Award Winning".** Hidden behind a flag; set
      `confirmed: true` (or `SHOW_UNCONFIRMED_BADGES`) once confirmed. `src/content/site.ts` (`badges`)
- [ ] **"Certified VELUX Specialist" and "BBB Accredited".** Shown as text; confirm both are current
      and send the logo files. `src/content/site.ts` (`trust`), footer `src/components/layout/Footer.tsx`
- [ ] **Reviews.** Four quotes (Jessica Ramirez, Joe Duncan, Michael R., Heather) copied from the current
      skylightpros.com; confirm they are genuine and where they were posted (no source shown).
      `src/content/testimonials.ts`
- [ ] **Years in business.** The current site says both "20+" and "30+"; hidden everywhere until set.
      `src/content/site.ts` (`yearsInBusiness`), `src/content/about.ts:11`
- [ ] **Hours.** Taken from skylightpros.com/contact (Monday – Friday, 8:00am – 4:00pm); confirm, and
      whether there are weekend hours. `src/content/site.ts` (`hours`)
- [ ] **Response time promise** on the contact page (neutral wording until confirmed).
      `src/content/contact.ts:10`
- [ ] **Hero video and posters.** Source not recorded; confirm the footage may be used.
      `src/lib/media.ts`, R2 bucket (`hero-desktop-v1.mp4`, `hero-mobile-v1.mp4`), `public/images/hero-poster-*.jpg`,
      `_source/Skylight_Pros_San_Diego.mp4`

## Nice to have

- [ ] **AI-generated supporting images** (not presented as real jobs): about `02-about`, process
      `06-process-01-consultation` … `09-process-04-finish`, closing `10-cta-dusk`, shadow overlays and
      `public/videos/shadow-olive.mp4`. Swap for real photography when available.
      `src/content/home.ts`, `src/content/process.ts`, `src/content/site.ts`, `src/content/about.ts`, `src/content/services.ts`
- [ ] **Credential logos** instead of text badges. `src/content/site.ts` (`badgesArePlaceholders`)
- [ ] **Licensed fonts** (Financier Display / Helvetica Now) instead of the free stand-ins. `src/lib/fonts.ts`
