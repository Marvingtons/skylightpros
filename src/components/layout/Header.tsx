'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { LogoLockup } from '@/components/ui/Logo';
import { useIsoLayoutEffect } from '@/lib/useIsoLayoutEffect';
import { cta, nav, site } from '@/content/site';
import { MobileMenu } from './MobileMenu';
import { isDarkHeroPath, useUI } from './UIContext';

/**
 * Pass 4. `1fr auto 1fr` grid so the logo lockup (mark + wordmark, centred as one unit) is truly
 * centred whatever the side widths: links left · lockup centre · phone + outline quote button right.
 * Phones: if the lockup would come within LOCKUP_CLEAR px of the menu or call button, the
 * "SAN DIEGO" line is dropped.
 * Below 1024px: menu button left · lockup centre · call icon button right (44px targets, no text
 * nav; the four links do not fit beside the centred lockup on tablets).
 * Transparent (88px) at the top; past 80px it eases to 68px of ink glass. Hides on scroll down,
 * shows on scroll up, both eased (see globals.css → .site-header).
 */
const LOCKUP_CLEAR = 12;

export function Header() {
  const pathname = usePathname();
  const { menuOpen, setMenuOpen } = useUI();
  const [glass, setGlass] = useState(false);
  const [hidden, setHidden] = useState(false);
  const darkHero = isDarkHeroPath(pathname);
  const row = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(false);

  useIsoLayoutEffect(() => {
    const el = row.current;
    if (!el) return;
    const measure = () => {
      const lockup = el.querySelector<HTMLElement>('.logo-lockup');
      const sides = Array.from(el.querySelectorAll<HTMLElement>('[data-header-side]'))
        .filter((s) => s.offsetParent !== null)
        .map((s) => s.getBoundingClientRect());
      if (!lockup) return;
      const r = lockup.getBoundingClientRect();
      const tight = sides.some((s) => (s.right <= r.left ? r.left - s.right : s.left - r.right) < LOCKUP_CLEAR);
      setCompact(tight);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    document.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    let last = window.scrollY;
    let raf = 0;
    const update = () => {
      raf = 0;
      const y = window.scrollY;
      setGlass(y > 80);
      if (Math.abs(y - last) > 6) {
        setHidden(y > last && y > 240);
        last = y;
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(raf);
    };
  }, [pathname]);

  // close the menu on navigation
  useEffect(() => setMenuOpen(false), [pathname, setMenuOpen]);

  // ink text only while transparent over a light (cream) page top; the glass is always dark
  const inkText = !darkHero && !glass;

  return (
    <>
      <header
        data-glass={glass}
        data-hidden={hidden && !menuOpen}
        className={'site-header fixed inset-x-0 top-0 z-50 ' + (inkText ? 'text-ink' : 'text-cream')}
      >
        <div ref={row} className="site-header-row grid grid-cols-[1fr_auto_1fr] items-center px-gutter">
          <button
            type="button"
            data-header-side
            className="nav-link -ml-2.5 flex h-11 w-11 items-center justify-center justify-self-start lg:hidden"
            aria-label="Open menu"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            onClick={() => setMenuOpen(true)}
          >
            <svg aria-hidden="true" width="22" height="10" viewBox="0 0 22 10" fill="none" stroke="currentColor" strokeWidth="1.4">
              <path d="M0 1h22M0 9h22" />
            </svg>
          </button>
          <nav aria-label="Main" className="hidden lg:block">
            <ul className="flex gap-u-32">
              {nav.map((item) => {
                const active = pathname === item.href || pathname.startsWith(item.href + '/');
                return (
                  <li key={item.href}>
                    <Link href={item.href} className="nav-link link-draw type-nav pt-1.5" aria-current={active ? 'page' : undefined}>
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <LogoLockup header compact={compact} className="logo-lockup--header justify-self-center transition-opacity duration-500 hover:opacity-80" />

          <div className="flex items-center justify-end gap-u-32">
            <a href={site.phone.href} className="nav-link link-draw type-nav hidden whitespace-nowrap pt-1.5 tabular-nums lg:inline-flex" aria-label={'Call ' + site.phone.display}>
              {site.phone.display}
            </a>
            <Button href={cta.quoteShort.href} label={cta.quoteShort.label} tone={inkText ? 'dark' : 'light'} size="nav" className="!hidden whitespace-nowrap lg:!inline-flex" />
            <a
              href={site.phone.href}
              data-header-side
              className="nav-link -mr-2.5 flex h-11 w-11 items-center justify-center lg:hidden"
              aria-label={'Call ' + site.phone.display}
            >
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2Z" />
              </svg>
            </a>
          </div>
        </div>
      </header>
      <MobileMenu />
    </>
  );
}
