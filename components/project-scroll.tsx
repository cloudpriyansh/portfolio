'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import styles from './project-showcase.module.css';

// Layout changes establish each card's place in the stack. Scrolling needs
// just the section position, even when many cards have accumulated.
export function ProjectScroll({ children }: { children: ReactNode }) {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stack = container.current;
    if (!stack) return;
    const root = document.documentElement;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const steps = Array.from(stack.querySelectorAll<HTMLElement>('[data-project-step]'));
    const cards = steps.map(step => step.querySelector<HTMLElement>('[data-project-card]')!);
    let frame = 0, measureFrame = 0, anchorFrame = 0, visible = false, enabled = false, top = 24;
    let offsets: number[] = [];

    const paint = () => {
      frame = 0;
      if (!visible || !enabled) return;
      const start = stack.getBoundingClientRect().top - top;
      const viewport = innerHeight;
      cards.forEach((card, i) => {
        const progress = i === cards.length - 1 ? 0 : Math.max(0, Math.min(1,
          1 - (start + offsets[i + 1]) / Math.min(viewport * .65, 500)));
        card.style.setProperty('--covered', progress.toFixed(3));
      });
    };
    const schedule = () => { if (!frame && visible && enabled) frame = requestAnimationFrame(paint); };
    const measure = () => {
      measureFrame = 0;
      const heights = cards.map(card => card.offsetHeight);
      const height = Math.max(...heights);
      // Cards stack below the floating header (16 + 76 px, or 10 + 66 px on
      // tablets) plus 12 px. Phones, short screens and enlarged text scroll normally.
      const header = innerWidth > 900 ? 104 : 88;
      enabled = !reduced.matches && root.dataset.motion !== 'paused' && innerWidth > 760 && height + header + 24 <= innerHeight;
      top = Math.max(header, Math.round((innerHeight - height) / 2 + 30));
      stack.style.setProperty('--stack-top', `${top}px`);
      stack.dataset.stacked = String(enabled);
      const gap = parseFloat(getComputedStyle(stack).rowGap) || 0;
      let offset = 0;
      offsets = heights.map(height => {
        const start = offset;
        offset += height + gap;
        return start;
      });
      cards.forEach(card => card.style.removeProperty('--covered'));
      schedule();
    };
    // ResizeObserver and viewport changes can arrive together. Measure once,
    // outside the observer callback, before writing the sticky layout styles.
    const scheduleMeasure = () => {
      if (!measureFrame) measureFrame = requestAnimationFrame(measure);
    };
    const scrollToStep = (index: number, behavior: ScrollBehavior = 'instant') => {
      if (index < 0) return;
      if (measureFrame || !offsets.length) {
        cancelAnimationFrame(measureFrame);
        measure();
      }
      window.scrollTo({ top: stack.getBoundingClientRect().top + scrollY + offsets[index] - (enabled ? top : 40), behavior });
      schedule();
    };
    const onFocus = (event: FocusEvent) => {
      const target = event.target as HTMLElement;
      if (!enabled || !target.matches(':focus-visible')) return;
      // Bring a keyboard-focused card above overlapping cards in either direction.
      scrollToStep(steps.findIndex(step => step.contains(target)));
    };
    const onHash = () => {
      const index = steps.findIndex(step => `#${step.id}` === window.location.hash);
      const anchor = document.getElementById(window.location.hash.slice(1));
      // The "More systems" rail handles its own anchors (components/rail-scroll.tsx).
      if (!anchor || anchor.closest('[data-rail]')) return;
      cancelAnimationFrame(anchorFrame);
      // Account for sticky spacing added after hydration, including return links.
      anchorFrame = requestAnimationFrame(() => {
        if (index >= 0) scrollToStep(index);
        else anchor.scrollIntoView({ block: 'start', behavior: 'instant' });
      });
    };
    // The narrated home tour asks for a card by index (see components/tour/home-tour.tsx).
    const onShow = (event: Event) => {
      const { index, behavior } = (event as CustomEvent<{ index: number; behavior?: ScrollBehavior }>).detail;
      scrollToStep(index, behavior);
    };
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) schedule();
    }, { rootMargin: '100px' });
    const size = new ResizeObserver(scheduleMeasure);
    const preferences = new MutationObserver(scheduleMeasure);
    cards.forEach(card => size.observe(card));
    visibility.observe(stack);
    preferences.observe(root, { attributes: true, attributeFilter: ['data-motion'] });
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', scheduleMeasure, { passive: true });
    window.addEventListener('hashchange', onHash);
    window.addEventListener('portfolio:show-project', onShow);
    reduced.addEventListener('change', scheduleMeasure);
    stack.addEventListener('focusin', onFocus);
    scheduleMeasure();
    onHash();
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(measureFrame);
      cancelAnimationFrame(anchorFrame);
      visibility.disconnect(); size.disconnect(); preferences.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', scheduleMeasure);
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('portfolio:show-project', onShow);
      reduced.removeEventListener('change', scheduleMeasure);
      stack.removeEventListener('focusin', onFocus);
    };
  }, []);

  return <div ref={container} className={styles.stack} data-project-stack>{children}</div>;
}
