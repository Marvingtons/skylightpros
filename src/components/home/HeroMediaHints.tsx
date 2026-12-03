import ReactDOM from 'react-dom';
import { heroMedia, MEDIA_ORIGIN, PORTRAIT_QUERY } from '@/lib/media';

type Hint = (href: string, opts?: Record<string, string>) => void;

/** <head> hints for the home hero: the right poster per aspect, and a preconnect to the media host */
export function HeroMediaHints() {
  const dom = ReactDOM as unknown as { preload?: Hint; preconnect?: Hint };
  dom.preload?.(heroMedia.mobile.poster, { as: 'image', fetchPriority: 'high', media: PORTRAIT_QUERY });
  dom.preload?.(heroMedia.desktop.poster, { as: 'image', fetchPriority: 'high', media: `not all and ${PORTRAIT_QUERY}` });
  // no crossOrigin: the <video> fetches without CORS, so a CORS preconnect would open a socket it can't reuse
  if (MEDIA_ORIGIN) dom.preconnect?.(MEDIA_ORIGIN);
  return null;
}
