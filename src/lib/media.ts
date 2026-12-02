// Hero video files live on the media host (Cloudflare R2). NEXT_PUBLIC_MEDIA_BASE is inlined at
// build time; unset, it falls back to /video/ (files copied into public/video/ for local dev).
const raw = process.env.NEXT_PUBLIC_MEDIA_BASE?.trim();
export const MEDIA_BASE = (raw || '/video').replace(/\/+$/, '') + '/';

/** origin of the media host, for <link rel="preconnect">; null when served from this site */
export const MEDIA_ORIGIN = /^https?:\/\//.test(MEDIA_BASE) ? new URL(MEDIA_BASE).origin : null;

export const mediaUrl = (file: string) => MEDIA_BASE + file;

/** one media check for the video source, the poster and the SVG crop (do not use <source media>) */
export const PORTRAIT_QUERY = '(max-aspect-ratio: 1/1)';

export const heroMedia = {
  desktop: { video: mediaUrl('hero-desktop-v1.mp4'), poster: '/images/hero-poster-desktop.jpg' },
  mobile: { video: mediaUrl('hero-mobile-v1.mp4'), poster: '/images/hero-poster-mobile.jpg' },
} as const;
