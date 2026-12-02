'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Logo } from '@/components/ui/Logo';
import { cta, nav, site } from '@/content/site';
import { MobileMenu } from './MobileMenu';
import { isDarkHeroPath, useUI } from './UIContext';

/**
 * Pass 4. `1fr auto 1fr` grid so the logo is truly centred whatever the side widths:
 * links left · serif logo centre · phone + outline quote button right.
 * Mobile: menu button left · wordmark centre · call icon button right (44px targets, no text nav).
 * Transparent (88px) at the top; past 80px it eases to 68px of ink glass. Hides on scroll down,
 * shows on scroll up, both eased (see globals.css → .site-header).
 */
export function Header() {
  const pathname = usePathname();
  const { menuOpen, setMenuOpen } = useUI();
  const [glass, setGlass] = useState(false);
  const [hidden, setHidden] = useState(false);
  const darkHero = isDarkHeroPath(pathname);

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
        <div className="site-header-row grid grid-cols-[1fr_auto_1fr] items-center px-gutter">
          <button
            type="button"
            className="nav-link -ml-2.5 flex h-11 w-11 items-center justify-center justify-self-start md:hidden"
            aria-label="Open menu"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            onClick={() => setMenuOpen(true)}
          >
            <svg aria-hidden="true" width="22" height="10" viewBox="0 0 22 10" fill="none" stroke="currentColor" strokeWidth="1.4">
              <path d="M0 1h22M0 9h22" />
            </svg>
          </button>
          <nav aria-label="Main" className="hidden md:block">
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

          <Link href="/" className="justify-self-center transition-opacity duration-500 hover:opacity-80" aria-label={site.name + ' San Diego home'}>
            <Logo />
          </Link>

          <div className="flex items-center justify-end gap-u-32">
            <a href={site.phone.href} className="nav-link link-draw type-nav hidden pt-1.5 tabular-nums md:inline-flex" aria-label={'Call ' + site.phone.display}>
              {site.phone.display}
            </a>
            <Button href={cta.quoteShort.href} label={cta.quoteShort.label} tone={inkText ? 'dark' : 'light'} size="nav" className="!hidden md:!inline-flex" />
            <a
              href={site.phone.href}
              className="nav-link -mr-2.5 flex h-11 w-11 items-center justify-center md:hidden"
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
