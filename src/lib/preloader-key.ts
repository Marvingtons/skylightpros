// Plain module (no 'use client'): imported by the server layout's inline <head> script as well.
/** sessionStorage key marking that this session has already seen the preloader */
export const SESSION_KEY = 'sp-preloaded';
/** class on <html> while the preloader is showing (set before first paint) */
export const PRELOADING_CLASS = 'sp-preloading';

/**
 * Runs in <head> before first paint. The Home intro (components/home/HeroIntro) plays once per
 * session, and only when the session starts on Home (an inner-page landing marks the session as
 * seen). Reduced motion never arms it: the poster and hero UI show at once.
 */
export const preloaderHeadScript = `try{var s=sessionStorage;if(location.pathname!=='/'){s.setItem('${SESSION_KEY}','1')}else if(!s.getItem('${SESSION_KEY}')&&!matchMedia('(prefers-reduced-motion: reduce)').matches){document.documentElement.classList.add('${PRELOADING_CLASS}')}}catch(e){}`;
