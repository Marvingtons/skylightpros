'use client';
import { useEffect } from 'react';
import { gsap, prefersReducedMotion } from './gsap';

/**
 * Desktop-only magnetic pull: the element drifts up to `max` px toward the cursor while it is
 * over it, and eases back on leave. Off for touch / coarse pointers and reduced motion.
 */
export function useMagnetic(ref: React.RefObject<HTMLElement | null>, enabled = true, max = 6) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled || prefersReducedMotion() || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const xTo = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'power3.out' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'power3.out' });
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
      const dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
      xTo(gsap.utils.clamp(-1, 1, dx) * max);
      yTo(gsap.utils.clamp(-1, 1, dy) * max);
    };
    const leave = () => {
      xTo(0);
      yTo(0);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
      gsap.set(el, { clearProps: 'transform' });
    };
  }, [ref, enabled, max]);
}
