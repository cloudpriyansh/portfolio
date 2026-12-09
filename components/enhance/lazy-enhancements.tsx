'use client';

import { useEffect } from 'react';
import { DUR } from '../motion-tokens';

// Heavy effects wait until the page has loaded and the visitor interacts (or
// the browser is idle a few seconds later), so they never compete with the
// first paint, LCP or early input. Reduced motion skips them entirely.
// The hero's own effects also wait for its entrance to finish, then run in
// sequence: the WebGL sheet inks in, then the blueprint plate prints, once.
const TRIGGERS = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'] as const;
/** The hero entrance (globals.css "Hero") ends by about here, measured from navigation start. */
const ENTRANCE_MS = DUR.scene + DUR.enter;

export function LazyEnhancements() {
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let cancelled = false, started = false, timer = 0, heroTimer = 0;
    const cleanups: (() => void)[] = [];
    const startHero = () => {
      const hero = document.querySelector<HTMLElement>('#main .hero');
      const portrait = hero?.querySelector<HTMLElement>('.portrait');
      if (!hero || !portrait) return;
      void Promise.all([
        import('./portrait-fx'),
        'WebGLRenderingContext' in window ? import('./hero-shader') : Promise.resolve(null),
      ]).then(([fx, shader]) => {
        if (cancelled) return;
        const effects = fx.startPortraitFx(hero, portrait);
        cleanups.push(effects.stop);
        if (shader) cleanups.push(shader.startHeroShader(hero, effects.print)); else effects.print();
      });
    };
    const start = () => {
      disarm();
      if (started || cancelled) return;
      started = true;
      heroTimer = window.setTimeout(startHero, Math.max(0, ENTRANCE_MS - performance.now()));
      void import('./motion-enhancers').then(({ startEnhancers }) => { if (!cancelled) cleanups.push(startEnhancers()); });
    };
    const idle = () => ('requestIdleCallback' in window ? requestIdleCallback(start, { timeout: 2500 }) : start());
    const arm = () => {
      TRIGGERS.forEach(type => addEventListener(type, start, { once: true, passive: true }));
      timer = window.setTimeout(idle, 3500);
    };
    const disarm = () => { TRIGGERS.forEach(type => removeEventListener(type, start)); clearTimeout(timer); };
    if (document.readyState === 'complete') arm(); else addEventListener('load', arm, { once: true });
    return () => { cancelled = true; disarm(); clearTimeout(heroTimer); removeEventListener('load', arm); cleanups.forEach(cleanup => cleanup()); };
  }, []);
  return null;
}
