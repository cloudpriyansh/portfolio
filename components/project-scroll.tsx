'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { lamp } from './lamp';
import { DUR } from './motion-tokens';
import styles from './project-showcase.module.css';

const TAB = 28;              // px of a covered sheet that stays visible: its labelled tab
const CARD = [480, 600];     // card height range where the sheets stack

/**
 * The featured sheets. On wide, tall-enough screens they stack: each sheet pins
 * one tab lower than the last, so covered sheets keep a labelled tab that
 * scrolls back to them. The last sheet dwells on a spacer, and every sheet's
 * margin box ends on the same line, so the stack leaves as one with its tabs
 * intact (see the module). Everything that moves is CSS (scroll-driven, see the
 * module); this only measures on layout changes, marks covered sheets for the
 * plate loops (an IntersectionObserver, never per frame), and falls back to an
 * IntersectionObserver "drafted, then built" reveal where scroll timelines are
 * missing.
 */
export function ProjectScroll({ children }: { children: ReactNode }) {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stack = container.current;
    if (!stack) return;
    const root = document.documentElement;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const steps = Array.from(stack.querySelectorAll<HTMLElement>('[data-project-step]'));
    const still = () => reduced.matches || root.dataset.motion === 'paused';
    let measureFrame = 0, enabled = false, top = 128;
    let offsets: number[] = [];
    // Whether each sheet reaches into the top half of the screen: then the one before it is covered.
    const over = steps.map(() => false);

    // Covered sheets pause their loops (components/effects.tsx) and, without scroll timelines, recede.
    const markCovered = () => steps.forEach((step, i) => step.toggleAttribute('data-covered', enabled && over[i + 1] === true));
    const measure = () => {
      measureFrame = 0;
      // Sheets pin below the floating header (16 + 76 px, or 10 + 66 px on tablets) with room to breathe.
      const header = innerWidth > 900 ? 128 : 104;
      const card = Math.min(CARD[1], innerHeight - header - 3 * TAB - 24);
      enabled = !still() && innerWidth > 760 && card >= CARD[0];
      top = Math.max(header, Math.round((innerHeight - card - 3 * TAB) / 2));
      stack.style.setProperty('--stack-top', `${top}px`);
      stack.style.setProperty('--card-h', `${card}px`);
      stack.dataset.stacked = String(enabled);
      const gap = parseFloat(getComputedStyle(stack).rowGap) || 0;
      let offset = 0;
      offsets = steps.map(step => {
        const start = offset;
        offset += step.offsetHeight + (parseFloat(getComputedStyle(step).marginBottom) || 0) + gap;
        return start;
      });
      markCovered();
    };
    // ResizeObserver and viewport changes can arrive together: measure once, outside the observer callback.
    const scheduleMeasure = () => { if (!measureFrame) measureFrame = requestAnimationFrame(measure); };
    /** Where the page stands when sheet `index` has just come to the top of the stack. */
    const stepTop = (index: number) => {
      if (measureFrame || !offsets.length) { cancelAnimationFrame(measureFrame); measure(); }
      const pinned = enabled ? top + index * TAB : 84; // clear of the phone header
      return stack.getBoundingClientRect().top + scrollY + offsets[index] - pinned;
    };
    const scrollToStep = (index: number, behavior: ScrollBehavior = 'instant') => { if (index >= 0) window.scrollTo({ top: stepTop(index), behavior }); };

    const onFocus = (event: FocusEvent) => {
      const target = event.target as HTMLElement;
      if (!enabled || !target.matches(':focus-visible')) return;
      // Bring a keyboard-focused card above overlapping cards in either direction.
      scrollToStep(steps.findIndex(step => step.contains(target)));
    };
    // A covered sheet's tab brings it back to the top of the stack.
    const onClick = (event: MouseEvent) => {
      const tab = (event.target as Element).closest<HTMLElement>('[data-sheet-tab]');
      if (tab) scrollToStep(Number(tab.dataset.sheetTab), still() ? 'instant' : 'smooth');
    };
    const onHash = (event?: Event) => {
      // Back and Forward (components/effects.tsx marks them): the browser has already put the visitor where they were.
      if (event && root.style.scrollBehavior === 'auto') return;
      const index = steps.findIndex(step => `#${step.id}` === window.location.hash);
      const anchor = document.getElementById(window.location.hash.slice(1));
      // The "More systems" rail handles its own anchors (components/rail-scroll.tsx).
      if (!anchor || anchor.closest('[data-rail]')) return;
      // Synchronous: a returning view transition captures the home page before the next frame
      // (scrollToStep measures first, so sticky spacing added after hydration is accounted for).
      if (index >= 0) return scrollToStep(index);
      // A Stack card inside its pinned scene: land where the whole row has been dealt and turned.
      const deck = anchor.closest('[data-deck]'), stage = deck?.firstElementChild;
      if (deck && stage) {
        root.dataset.rendered = 'all';
        if (getComputedStyle(stage).position === 'sticky') return scrollTo({ top: deck.getBoundingClientRect().bottom + scrollY - innerHeight - 2, behavior: 'instant' });
      }
      anchor.scrollIntoView({ block: 'start', behavior: 'instant' });
    };
    const toHash = () => onHash(); // a link from elsewhere, each time the page grows (components/effects.tsx)
    // The narrated home tour asks where a sheet comes to the top (components/tour/camera.ts): the answer goes into the event.
    const onAsk = (event: Event) => { const { detail } = event as CustomEvent<{ index: number; top?: number }>; detail.top = stepTop(detail.index); };

    const halves = new IntersectionObserver(entries => {
      entries.forEach(entry => { over[steps.indexOf(entry.target as HTMLElement)] = entry.isIntersecting; });
      markCovered();
    }, { rootMargin: '0px 0px -50% 0px' });
    steps.slice(1).forEach(step => halves.observe(step));

    // "Drafted, then built": each sheet's lines draw once as it arrives. Stroke drawing is paint work on the
    // main thread, so it plays once on a clock instead of following every scroll frame. Without scroll timelines
    // the rest of the sheet's entrance plays the same way (data-draft=io).
    let drafts: IntersectionObserver | undefined, drawFirst = 0;
    if (!still()) {
      drafts = new IntersectionObserver(entries => entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.setAttribute('data-drawn', '');
        drafts?.unobserve(entry.target);
      }), { threshold: .2 });
      steps.forEach((step, i) => {
        // The first sheet peeks into the first screen (components/opening.tsx): the pen draws it once the hero has settled.
        if (i === 0 && scrollY < 20) drawFirst = window.setTimeout(() => step.setAttribute('data-drawn', ''), DUR.hero);
        else if (step.getBoundingClientRect().top < innerHeight * .9) step.setAttribute('data-drawn', '');
        else drafts?.observe(step);
      });
      stack.dataset.ink = 'io';
      if (!CSS.supports('animation-timeline: view()')) stack.dataset.draft = 'io';
    }

    const size = new ResizeObserver(scheduleMeasure);
    const preferences = new MutationObserver(scheduleMeasure);
    const stopLamp = lamp(stack);
    steps.forEach(step => size.observe(step));
    preferences.observe(root, { attributes: true, attributeFilter: ['data-motion'] });
    window.addEventListener('resize', scheduleMeasure, { passive: true });
    window.addEventListener('hashchange', onHash);
    window.addEventListener('portfolio:to-hash', toHash);
    window.addEventListener('portfolio:project-top', onAsk);
    reduced.addEventListener('change', scheduleMeasure);
    stack.addEventListener('focusin', onFocus);
    stack.addEventListener('click', onClick);
    measure();
    onHash();
    return () => {
      cancelAnimationFrame(measureFrame); clearTimeout(drawFirst);
      halves.disconnect(); drafts?.disconnect(); size.disconnect(); preferences.disconnect();
      stopLamp();
      window.removeEventListener('resize', scheduleMeasure);
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('portfolio:to-hash', toHash);
      window.removeEventListener('portfolio:project-top', onAsk);
      reduced.removeEventListener('change', scheduleMeasure);
      stack.removeEventListener('focusin', onFocus);
      stack.removeEventListener('click', onClick);
    };
  }, []);

  return <div ref={container} className={styles.stack} data-project-stack>{children}</div>;
}
