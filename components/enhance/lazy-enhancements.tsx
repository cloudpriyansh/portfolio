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

/** Resolves once lazy-tailwind.css is in effect: a script can arrive before its styles, and what it builds would show bare. */
async function styled() {
  const probe = document.createElement('i');
  probe.className = 'aspect-[8/5]'; probe.style.cssText = 'position:absolute;visibility:hidden';
  document.body.append(probe);
  for (const end = performance.now() + 4000; !getComputedStyle(probe).aspectRatio.includes('8') && performance.now() < end;) await new Promise(resolve => setTimeout(resolve, 30));
  probe.remove();
}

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
        import('./sketch'),
        'WebGLRenderingContext' in window ? import('./hero-shader') : Promise.resolve(null),
      ]).then(([fx, sketch, shader]) => {
        if (cancelled) return;
        const effects = fx.startPortraitFx(hero, portrait);
        cleanups.push(effects.stop, sketch.photoToSketch(portrait, () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'paused'));
        if (shader) cleanups.push(shader.startHeroShader(hero, effects.print)); else effects.print();
      });
    };
    const start = () => {
      disarm();
      if (started || cancelled) return;
      started = true;
      heroTimer = window.setTimeout(startHero, Math.max(0, ENTRANCE_MS - performance.now()));
      void import('./motion-enhancers').then(async ({ startEnhancers }) => { await styled(); if (!cancelled) cleanups.push(startEnhancers()); });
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
