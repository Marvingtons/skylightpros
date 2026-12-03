'use client';
import { useEffect } from 'react';
import { gsap, isRendered, prefersReducedMotion, ScrollTrigger, SplitText } from './gsap';
import { motion } from './motion';
import { whenPageReady } from './pageReady';

/**
 * Global reveal system. Mark elements with
 *   data-reveal="fade-up"  — fade + 16px rise (labels, paragraphs, buttons)
 *   data-reveal="lines"    — masked line reveal (plain headlines / large serif text)
 *   data-reveal="image"    — clip-path wipe up + the first child scales 1.15 → 1
 *   data-reveal="stagger"  — each direct child fades up in turn (lists, footer columns, button rows)
 * optional data-reveal-delay="0.2" (seconds).
 * Every reveal fires once at `top 85%` and uses power4.out. Reduced motion → plain fades.
 * Only opacity is animated (never autoAlpha): visibility:hidden would drop not-yet-revealed
 * content from the accessibility tree.
 * Elements are hidden by CSS until wired (`.js [data-reveal]:not([data-reveal-on])`, with a CSS
 * fallback that shows them after 3s if scripts never run), so nothing "just appears".
 */
export function useReveals(scope: React.RefObject<HTMLElement | null> | (() => HTMLElement | null), deps: unknown[] = []) {
  useEffect(() => {
    const root = typeof scope === 'function' ? scope() : scope.current;
    if (!root) return;
    let ctx: gsap.Context | null = null;
    const cancel = whenPageReady(() => {
      ctx = gsap.context(() => setup(root), root);
      // positions shift as fonts / images settle; one refresh after wiring keeps starts accurate
      requestAnimationFrame(() => ScrollTrigger.refresh());
    });
    return () => {
      cancel();
      ctx?.revert();
      root.querySelectorAll('[data-reveal-on]').forEach((el) => el.removeAttribute('data-reveal-on'));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

function setup(root: HTMLElement) {
  const reduced = prefersReducedMotion();
  const els = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]'));
  if (root.hasAttribute('data-reveal')) els.unshift(root);
  for (const el of els) {
    if (el.hasAttribute('data-reveal-on')) continue; // owned by an outer scope already
    el.setAttribute('data-reveal-on', '');
    if (!isRendered(el)) continue;
    const kind = el.dataset.reveal;
    const delay = parseFloat(el.dataset.revealDelay || '0') || 0;
    // clamp(): elements near the very bottom of the page (footer) still fire at max scroll
    const st = { trigger: el, start: `clamp(${motion.trigger.start})`, toggleActions: 'play none none none' };

    if (reduced) {
      gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.6, delay, ease: 'none', scrollTrigger: st });
      continue;
    }
    switch (kind) {
      case 'lines':
        SplitText.create(el, {
          type: 'lines',
          mask: 'lines',
          linesClass: 'rt-line',
          aria: 'none',
          autoSplit: true,
          onSplit: (self) =>
            gsap.from(self.lines, { yPercent: motion.line.from, duration: motion.line.duration, stagger: motion.line.stagger, delay, ease: motion.reveal, scrollTrigger: st }),
        });
        break;
      case 'image': {
        const inner = el.firstElementChild as HTMLElement | null;
        const tl = gsap.timeline({ delay, scrollTrigger: st });
        tl.fromTo(el, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: motion.image.duration, ease: 'luxInOut' });
        if (inner) tl.fromTo(inner, { scale: motion.image.scaleFrom }, { scale: 1, duration: motion.image.duration + 0.4, ease: motion.reveal }, 0);
        break;
      }
      case 'stagger': {
        const kids = Array.from(el.children) as HTMLElement[];
        gsap.set(el, { opacity: 1 });
        gsap.fromTo(
          kids,
          { opacity: 0, y: motion.fade.y },
          { opacity: 1, y: 0, duration: motion.fade.duration, stagger: motion.fade.stagger, delay, ease: motion.reveal, scrollTrigger: st },
        );
        break;
      }
      default:
        gsap.fromTo(el, { opacity: 0, y: motion.fade.y }, { opacity: 1, y: 0, duration: motion.fade.duration, delay, ease: motion.reveal, scrollTrigger: st });
    }
  }
}
