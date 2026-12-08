'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import styles from './project-showcase.module.css';

const clamp = (value: number) => Math.max(0, Math.min(1, value));

/**
 * "More systems": on wide screens the section pins and vertical scrolling
 * moves the rail sideways, with the card nearest the center in focus. Phones
 * get a native swipe rail; reduced motion and the pause control get a grid.
 * Keyboard focus and /#slug links scroll the page to the right card. The
 * counter uses the cards' own project numbers (`first` to `total`).
 */
export function RailScroll({ count, first, total, children }: { count: number; first: number; total: number; children: ReactNode }) {
  const section = useRef<HTMLElement>(null);

  useEffect(() => {
    const outer = section.current;
    const sticky = outer?.querySelector<HTMLElement>('[data-rail-sticky]');
    const track = outer?.querySelector<HTMLElement>('[data-rail-track]');
    const bar = outer?.querySelector<HTMLElement>('[data-rail-progress]');
    const counter = outer?.querySelector<HTMLElement>('[data-rail-count]');
    if (!outer || !sticky || !track || !bar || !counter) return;
    const items = Array.from(track.querySelectorAll<HTMLElement>('[data-rail-item]'));
    const root = document.documentElement;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let enabled = false, visible = false, frame = 0, measureFrame = 0, distance = 0, current = -1;
    let centers: number[] = [], spacing = 1;
    const pad = (n: number) => String(n).padStart(2, '0');
    // The focus travels from the first card to the last across the pin, so
    // both ends get their moment in the center of attention.
    const progressOf = (index: number) => centers.length > 1 ? (centers[index] - centers[0]) / (centers[centers.length - 1] - centers[0]) : 0;

    const paint = () => {
      frame = 0;
      if (!enabled || !visible) return;
      const rect = outer.getBoundingClientRect();
      const progress = clamp(-rect.top / Math.max(1, rect.height - innerHeight));
      const x = progress * distance;
      track.style.transform = `translate3d(${(-x).toFixed(1)}px,0,0)`;
      bar.style.transform = `scaleX(${progress.toFixed(4)})`;
      const focusAt = centers[0] + progress * (centers[centers.length - 1] - centers[0]);
      let nearest = 0, best = Infinity;
      items.forEach((item, i) => {
        const offset = Math.abs(centers[i] - focusAt) / spacing;
        if (offset < best) { best = offset; nearest = i; }
        item.style.setProperty('--focus', (1 - Math.min(1, offset * .85)).toFixed(3));
      });
      if (nearest !== current) { current = nearest; counter.textContent = `${pad(first + nearest)} / ${pad(total)}`; }
    };
    const schedule = () => { if (!frame && enabled && visible) frame = requestAnimationFrame(paint); };
    const measure = () => {
      measureFrame = 0;
      enabled = !reduced.matches && root.dataset.motion !== 'paused' && innerWidth > 900 && innerHeight >= 620;
      track.style.transform = '';
      items.forEach(item => item.style.removeProperty('--focus'));
      outer.dataset.pinned = String(enabled);
      if (!enabled) { outer.style.height = ''; bar.style.transform = ''; return; }
      // The track bleeds to both screen edges. At the start the first card sits
      // on the page margin; at the end the last card sits on the opposite one.
      const rect = track.getBoundingClientRect(), last = items[items.length - 1];
      const visibleLeft = Math.max(0, rect.left), visibleRight = Math.min(root.clientWidth, rect.right);
      const gap = rect.left + items[0].offsetLeft - visibleLeft;
      distance = Math.max(0, rect.left + last.offsetLeft + last.offsetWidth - (visibleRight - gap));
      centers = items.map(item => item.offsetLeft + item.offsetWidth / 2);
      spacing = Math.max(1, centers.length > 1 ? centers[1] - centers[0] : 1);
      outer.style.height = `${Math.round(innerHeight + distance)}px`;
      current = -1;
      schedule();
    };
    const scheduleMeasure = () => { if (!measureFrame) measureFrame = requestAnimationFrame(measure); };

    // Scroll the page so `index` sits in the middle of the pinned rail.
    const reveal = (index: number) => {
      if (!enabled || index < 0) return false;
      const top = outer.getBoundingClientRect().top + scrollY;
      window.scrollTo({ top: top + progressOf(index) * (outer.offsetHeight - innerHeight), behavior: 'instant' });
      return true;
    };
    const onFocus = (event: FocusEvent) => {
      const target = event.target as HTMLElement;
      if (target.matches(':focus-visible')) reveal(items.findIndex(item => item.contains(target)));
    };
    const onHash = () => {
      const index = items.findIndex(item => `#${item.id}` === location.hash);
      if (index < 0) return;
      requestAnimationFrame(() => {
        if (measureFrame) { cancelAnimationFrame(measureFrame); measure(); }
        if (!reveal(index)) items[index].scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
      });
    };

    const view = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); }, { rootMargin: '100px' });
    const size = new ResizeObserver(scheduleMeasure);
    const prefs = new MutationObserver(scheduleMeasure);
    view.observe(outer);
    size.observe(track);
    prefs.observe(root, { attributes: true, attributeFilter: ['data-motion'] });
    reduced.addEventListener('change', scheduleMeasure);
    addEventListener('scroll', schedule, { passive: true });
    addEventListener('resize', scheduleMeasure, { passive: true });
    addEventListener('hashchange', onHash);
    outer.addEventListener('focusin', onFocus);
    measure();
    onHash();
    return () => {
      cancelAnimationFrame(frame); cancelAnimationFrame(measureFrame);
      view.disconnect(); size.disconnect(); prefs.disconnect();
      reduced.removeEventListener('change', scheduleMeasure);
      removeEventListener('scroll', schedule);
      removeEventListener('resize', scheduleMeasure);
      removeEventListener('hashchange', onHash);
      outer.removeEventListener('focusin', onFocus);
    };
  }, [count, first, total]);

  return <section ref={section} id="more-work" className={styles.rail} data-rail aria-labelledby="more-work-title">
    <div className={styles.railSticky} data-rail-sticky>
      <div className={`container ${styles.railHead}`}>
        <div>
          <div className="eyebrow">MORE SYSTEMS</div>
          <h3 id="more-work-title">{count} more, <span className="serif">end to end.</span></h3>
        </div>
        <div className={styles.railMeter} aria-hidden="true">
          <span data-rail-count>{String(first).padStart(2, '0')} / {String(total).padStart(2, '0')}</span>
          <i><b data-rail-progress/></i>
        </div>
      </div>
      <ol className={styles.railTrack} data-rail-track>{children}</ol>
    </div>
  </section>;
}
