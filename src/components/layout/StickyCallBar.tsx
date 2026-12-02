'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { cta, site } from '@/content/site';
import { useUI } from './UIContext';

/** Mobile only (<768px). Appears once the page hero ([data-hero]) has scrolled out of view. */
export function StickyCallBar() {
  const pathname = usePathname();
  const { menuOpen } = useUI();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(false);
    const hero = document.querySelector('[data-hero]');
    if (!hero) {
      const onScroll = () => setVisible(window.scrollY > window.innerHeight * 0.6);
      onScroll();
      window.addEventListener('scroll', onScroll, { passive: true });
      return () => window.removeEventListener('scroll', onScroll);
    }
    const io = new IntersectionObserver(([entry]) => setVisible(!entry.isIntersecting), { threshold: 0 });
    io.observe(hero);
    return () => io.disconnect();
  }, [pathname]);

  const show = visible && !menuOpen;

  return (
    <div
      data-sticky-call className={`fixed inset-x-0 bottom-0 z-40 grid grid-cols-2 gap-px border-t border-cream-30 bg-cream-30 pb-[env(safe-area-inset-bottom)] transition-transform duration-500 ease-lux md:hidden ${
        show ? 'translate-y-0' : 'translate-y-full'
      }`}
      aria-hidden={!show}
    >
      <a href={site.phone.href} tabIndex={show ? 0 : -1} className="type-button flex h-14 items-center justify-center gap-2 bg-ink text-cream" aria-label={'Call ' + site.phone.display}>
        <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
          <path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2Z" />
        </svg>
        {cta.stickyCall.label}
      </a>
      <Link href={cta.stickyQuote.href} tabIndex={show ? 0 : -1} className="type-button flex h-14 items-center justify-center bg-cream text-ink">
        {cta.stickyQuote.label}
      </Link>
    </div>
  );
}
