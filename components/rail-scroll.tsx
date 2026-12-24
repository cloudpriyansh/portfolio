'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { lamp } from './lamp';
import styles from './project-showcase.module.css';

const PIN = 3.2; // screens the pinned rail lasts, at most
const clamp = (value: number) => Math.max(0, Math.min(1, value));
const pad = (n: number) => String(n).padStart(2, '0');

/**
 * "More systems": the drafting table. On wide screens the section pins and
 * vertical scrolling pans the rail sideways; the pan, the sheets' 3D turn and
 * the meter are CSS scroll-driven animations on the section's view timeline
 * (this script only measures, and paints them itself where scroll timelines are
 * missing). The focused sheet gets [data-current]: its loop plays and its
 * dimension line shows. The rail pins only when its stage fits the screen
 * below the floating header (measured); otherwise, and with reduced motion or
 * the pause control, wide screens get a grid. Phones and tablets swipe
 * natively, with the snapped sheet focused. Keyboard focus and /#slug links
 * scroll the page to the right card.
 * The counter uses the cards' own project numbers (`first` to `total`).
 */
export function RailScroll({ count, first, total, ticks, children }: { count: number; first: number; total: number; ticks: ReactNode; children: ReactNode }) {
  const section = useRef<HTMLElement>(null);

  useEffect(() => {
    const outer = section.current;
    const track = outer?.querySelector<HTMLElement>('[data-rail-track]');
    const meter = outer?.querySelector<HTMLElement>('[data-rail-meter]');
    const bar = outer?.querySelector<HTMLElement>('[data-rail-progress]');
    if (!outer || !track || !meter || !bar) return;
    const items = Array.from(track.querySelectorAll<HTMLElement>('[data-rail-item]'));
    const root = document.documentElement;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const timeline = CSS.supports('animation-timeline: view()');
    const from = (first - 1) / Math.max(1, total - 1);
    let mode: 'pinned' | 'swipe' | 'grid' = 'swipe', visible = false, frame = 0, measureFrame = 0, distance = 0, range = 1, current = -1, outerTop = 0;
    const progressOf = (index: number) => items.length > 1 ? index / (items.length - 1) : 0;

    const setCurrent = (index: number) => {
      if (index === current) return;
      items[current]?.removeAttribute('data-current');
      current = index;
      items[index]?.setAttribute('data-current', '');
      meter.style.setProperty('--k', String(Math.max(0, index)));
    };
    // Pinned: the focus travels from the first sheet to the last across the pin. Only the
    // focused index is written, and only when it changes; scroll timelines move everything else.
    const paint = () => {
      frame = 0;
      if (mode !== 'pinned' || !visible) return;
      // From the page offset kept by measure()/the view observer: no layout read per frame.
      const progress = clamp((scrollY - outerTop) / range);
      if (!timeline) {
        track.style.transform = `translate3d(${(-progress * distance).toFixed(1)}px,0,0)`;
        bar.style.transform = `scaleX(${(from + progress * (1 - from)).toFixed(4)})`;
      }
      setCurrent(Math.round(progress * (items.length - 1)));
    };
    const schedule = () => { if (!frame && mode === 'pinned' && visible) frame = requestAnimationFrame(paint); };
    // Swiping without scroll timelines: keep the meter's bar in step with the track.
    const onSwipe = () => {
      if (mode !== 'swipe' || timeline) return;
      const max = track.scrollWidth - track.clientWidth;
      bar.style.transform = `scaleX(${(from + (max > 0 ? track.scrollLeft / max : 0) * (1 - from)).toFixed(4)})`;
    };
    // The pinned stage (heading, sheets, dimension lines) must fit between the header and the screen's bottom edge.
    const table = track.parentElement!, stage = table.parentElement!;
    const fits = () => {
      const style = getComputedStyle(stage);
      return parseFloat(style.paddingTop) + parseFloat(style.paddingBottom) + parseFloat(style.rowGap)
        + (stage.firstElementChild as HTMLElement).offsetHeight + table.offsetHeight <= stage.clientHeight;
    };
    const measure = () => {
      measureFrame = 0;
      const still = reduced.matches || root.dataset.motion === 'paused';
      mode = innerWidth <= 900 ? 'swipe' : still ? 'grid' : 'pinned';
      outer.dataset.mode = mode;
      if (mode === 'pinned' && !fits()) outer.dataset.mode = mode = 'grid';
      track.style.transform = '';
      bar.style.transform = '';
      if (mode !== 'pinned') {
        outer.style.height = '';
        if (mode === 'grid') setCurrent(-1);
        onSwipe();
        return;
      }
      // The track bleeds to both screen edges. At the start the first card sits on the page margin;
      // at the end the last card sits on the opposite one.
      // Measured without the pan: the scroll timeline may already be translating the track.
      const rect = track.getBoundingClientRect(), last = items[items.length - 1];
      const left = rect.left - (parseFloat(getComputedStyle(track).translate) || 0), right = left + rect.width;
      const visibleLeft = Math.max(0, left), visibleRight = Math.min(root.clientWidth, right);
      const gap = left + items[0].offsetLeft - visibleLeft;
      distance = Math.max(0, left + last.offsetLeft + last.offsetWidth - (visibleRight - gap));
      track.style.setProperty('--rail-x', `${distance.toFixed(1)}px`);
      // The edge fades start no wider than the page margin, so the first and last sheets rest unfaded.
      outer.style.setProperty('--fade0', clamp((gap - 8) / (innerWidth * .11)).toFixed(3));
      // Pan up to 2.2 screens of travel in at most 3.2 screens of pin (1:1 when the rail is short).
      range = Math.max(1, Math.min(distance, innerHeight * (PIN - 1)));
      outer.style.height = `${Math.round(innerHeight + range)}px`;
      outerTop = outer.getBoundingClientRect().top + scrollY;
      current = -1;
      schedule();
    };
    const scheduleMeasure = () => { if (!measureFrame) measureFrame = requestAnimationFrame(measure); };

    // Scroll the page so `index` is the focused sheet of the pinned rail.
    const reveal = (index: number) => {
      if (mode !== 'pinned' || index < 0) return false;
      window.scrollTo({ top: outer.getBoundingClientRect().top + scrollY + progressOf(index) * range, behavior: 'instant' });
      return true;
    };
    const onFocus = (event: FocusEvent) => {
      const target = event.target as HTMLElement;
      if (target.matches(':focus-visible')) reveal(items.findIndex(item => item.contains(target)));
    };
    const onHash = (event?: Event) => {
      if (event && root.style.scrollBehavior === 'auto') return; // Back or Forward: the browser has done it (project-scroll.tsx)
      const index = items.findIndex(item => `#${item.id}` === location.hash);
      if (index < 0) return;
      // Synchronous, like the stack: a returning view transition captures before the next frame.
      if (measureFrame) { cancelAnimationFrame(measureFrame); measure(); }
      if (!reveal(index)) items[index].scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
      if (mode === 'pinned') paint();
    };
    const toHash = () => onHash();

    // Swipe mode: the sheet crossing the middle of the track is the focused one.
    const centre = new IntersectionObserver(entries => {
      if (mode !== 'swipe') return;
      const hit = entries.filter(entry => entry.isIntersecting).pop();
      if (hit) setCurrent(items.indexOf(hit.target as HTMLElement));
    }, { root: track, rootMargin: '0px -45% 0px -45%' });
    items.forEach(item => centre.observe(item));
    // Each time the rail comes near, refresh its page offset (sections above may have rendered since measure()).
    const view = new IntersectionObserver(entries => { const entry = entries[entries.length - 1]; visible = entry.isIntersecting; outerTop = entry.boundingClientRect.top + scrollY; schedule(); }, { rootMargin: '100px' });
    const size = new ResizeObserver(scheduleMeasure);
    const prefs = new MutationObserver(scheduleMeasure);
    const stopLamp = lamp(outer);
    view.observe(outer);
    size.observe(track);
    prefs.observe(root, { attributes: true, attributeFilter: ['data-motion'] });
    reduced.addEventListener('change', scheduleMeasure);
    addEventListener('scroll', schedule, { passive: true });
    addEventListener('resize', scheduleMeasure, { passive: true });
    addEventListener('hashchange', onHash);
    addEventListener('portfolio:to-hash', toHash);
    track.addEventListener('scroll', onSwipe, { passive: true });
    outer.addEventListener('focusin', onFocus);
    measure();
    onHash();
    return () => {
      cancelAnimationFrame(frame); cancelAnimationFrame(measureFrame);
      centre.disconnect(); view.disconnect(); size.disconnect(); prefs.disconnect();
      stopLamp();
      reduced.removeEventListener('change', scheduleMeasure);
      removeEventListener('scroll', schedule);
      removeEventListener('resize', scheduleMeasure);
      removeEventListener('hashchange', onHash);
      removeEventListener('portfolio:to-hash', toHash);
      track.removeEventListener('scroll', onSwipe);
      outer.removeEventListener('focusin', onFocus);
    };
  }, [count, first, total]);

  const numbers = Array.from({ length: count }, (_, i) => pad(first + i));
  return <section ref={section} id="more-work" className={styles.rail} data-rail aria-labelledby="more-work-title"
    style={{ '--from': ((first - 1) / Math.max(1, total - 1)).toFixed(4), '--first': first - 1, '--span': total - 1 } as React.CSSProperties}>
    <div className={styles.railSticky}>
      <div className={`container ${styles.railHead}`}>
        <div>
          <div className="eyebrow">MORE SYSTEMS</div>
          <h3 id="more-work-title">{count} more, <span className="serif">end to end.</span></h3>
        </div>
        <div className={styles.railMeter} data-rail-meter aria-hidden="true">
          <span className={styles.meterCount}>
            <span className={styles.roll}><span>{numbers.map(n => <b key={n}>{n}</b>)}</span></span>
            <small>/ {pad(total)}</small>
          </span>
          <span className={styles.meterScale}>{ticks}<i><b data-rail-progress/></i><span className={styles.mark}><i/></span></span>
          <span className={styles.swipe}>Swipe <ArrowRight size={14}/></span>
        </div>
      </div>
      <div className={styles.railView}><ol className={styles.railTrack} data-rail-track>{children}</ol></div>
    </div>
  </section>;
}
