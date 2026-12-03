'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { LogoLockup } from '@/components/ui/Logo';
import { useLenis } from '@/components/motion/SmoothScroll';
import { cta, nav, site } from '@/content/site';
import { gsap, prefersReducedMotion } from '@/lib/gsap';
import { useUI } from './UIContext';

const CLOSED = 'circle(0% at 32px 36px)';
const OPEN = 'circle(150% at 32px 36px)';

/**
 * Full-screen solid-ink overlay (Lenval's computed menu: solid ink panel + 60% black dimmer,
 * no backdrop blur). Large serif links stagger in. Traps focus; Escape closes.
 */
export function MobileMenu() {
  const { menuOpen, setMenuOpen } = useUI();
  const lenis = useLenis();
  const root = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const returnFocus = useRef<HTMLElement | null>(null);

  // open / close animation
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const reduced = prefersReducedMotion();
    if (menuOpen) {
      returnFocus.current = document.activeElement as HTMLElement;
      setMounted(true);
      lenis?.stop();
      document.documentElement.style.overflow = 'hidden';
      const tl = gsap.timeline();
      tl.set(el, { autoAlpha: 1 });
      if (reduced) {
        tl.from(el, { autoAlpha: 0, duration: 0.2, ease: 'none' });
      } else {
        // Pass 4: a slow circle reveal from the MENU button (top-right)
        tl.fromTo(el, { clipPath: CLOSED }, { clipPath: OPEN, duration: 0.8, ease: 'lux' })
          .fromTo(el.querySelectorAll('[data-menu-link]'), { yPercent: 110 }, { yPercent: 0, duration: 1.2, stagger: 0.08, ease: 'power4.out' }, 0.3)
          .fromTo(el.querySelectorAll('[data-menu-fade]'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.6, ease: 'none' }, 0.6);
      }
      // focus first link
      requestAnimationFrame(() => el.querySelector<HTMLElement>('[data-menu-close]')?.focus());
      return () => {
        tl.kill();
      };
    } else if (mounted) {
      lenis?.start();
      document.documentElement.style.overflow = '';
      const tween = reduced
        ? gsap.to(el, { autoAlpha: 0, duration: 0.2, ease: 'none' })
        : gsap.to(el, { clipPath: CLOSED, duration: 0.7, ease: 'lux', onComplete: () => void gsap.set(el, { autoAlpha: 0 }) });
      returnFocus.current?.focus?.();
      return () => {
        tween.kill();
      };
    }
  }, [menuOpen, lenis, mounted]);

  // inert keeps hidden links out of the tab order and the a11y tree
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    if (menuOpen) el.removeAttribute('inert');
    else el.setAttribute('inert', '');
  }, [menuOpen]);

  // Escape + focus trap
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setMenuOpen(false);
        return;
      }
      if (e.key !== 'Tab' || !root.current) return;
      const focusables = Array.from(root.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'));
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menuOpen, setMenuOpen]);

  const close = () => setMenuOpen(false);

  return (
    <div
      ref={root}
      id="mobile-menu"
      role="dialog"
      aria-modal="true"
      aria-label="Menu"
      aria-hidden={!menuOpen}
      className="invisible fixed inset-0 z-[60] flex flex-col bg-ink text-cream opacity-0 lg:hidden"
    >
      {/* mirrors the mobile header: close where the menu button was, logo centred */}
      <div className="grid h-[68px] grid-cols-[1fr_auto_1fr] items-center px-gutter md:h-20">
        <button type="button" data-menu-close className="link-draw type-nav flex min-h-11 items-center justify-self-start" onClick={close}>
          Close
        </button>
        <LogoLockup tone="dark" className="logo-lockup--header" />
      </div>

      <nav aria-label="Mobile" className="px-gutter pt-u-64">
        <ul className="flex flex-col gap-1">
          {[{ label: 'Home', href: '/' }, ...nav].map((item) => (
            <li key={item.href} className="line-mask">
              <Link href={item.href} data-menu-link className="type-display-xl flex min-h-[52px] items-center" onClick={close}>
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div data-menu-fade className="mt-auto px-gutter pb-u-32">
        <Button href={cta.quote.href} label={cta.quote.label} tone="light" arrow className="mb-u-48 w-full" onClick={close} />
        <div className="grid grid-cols-2 gap-x-grid border-t border-cream-30 pt-u-16">
          <div>
            <p className="type-label-muted text-cream-70">Call</p>
            <a href={site.phone.href} className="type-body mt-1 flex min-h-11 items-center tabular-nums">
              {site.phone.display}
            </a>
          </div>
          <div>
            <p className="type-label-muted text-cream-70">Email</p>
            <a href={'mailto:' + site.email} className="type-body mt-1 flex min-h-11 items-center break-all">
              {site.email}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
