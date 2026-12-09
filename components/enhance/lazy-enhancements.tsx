'use client';

import { useEffect } from 'react';

// Heavy effects wait until the page has loaded and the visitor interacts (or
// the browser is idle a few seconds later), so they never compete with the
// first paint, LCP or early input. Reduced motion skips them entirely.
const TRIGGERS = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'] as const;

export function LazyEnhancements() {
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let cancelled = false, started = false, timer = 0;
    const cleanups: (() => void)[] = [];
    const start = () => {
      disarm();
      if (started || cancelled) return;
      started = true;
      const hero = document.querySelector<HTMLElement>('#main .hero');
      if (hero && 'WebGLRenderingContext' in window) void import('./hero-shader').then(({ startHeroShader }) => { if (!cancelled) cleanups.push(startHeroShader(hero)); });
      const portrait = hero?.querySelector<HTMLElement>('.portrait');
      if (hero && portrait) void import('./portrait-fx').then(({ startPortraitFx }) => { if (!cancelled) cleanups.push(startPortraitFx(hero, portrait)); });
      void import('./motion-enhancers').then(({ startEnhancers }) => { if (!cancelled) cleanups.push(startEnhancers()); });
    };
    const idle = () => ('requestIdleCallback' in window ? requestIdleCallback(start, { timeout: 2500 }) : start());
    const arm = () => {
      TRIGGERS.forEach(type => addEventListener(type, start, { once: true, passive: true }));
      timer = window.setTimeout(idle, 3500);
    };
    const disarm = () => { TRIGGERS.forEach(type => removeEventListener(type, start)); clearTimeout(timer); };
    if (document.readyState === 'complete') arm(); else addEventListener('load', arm, { once: true });
    return () => { cancelled = true; disarm(); removeEventListener('load', arm); cleanups.forEach(cleanup => cleanup()); };
  }, []);
  return null;
}
