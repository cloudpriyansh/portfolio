'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { belowFold } from './enhance/below-fold';

type Connection = { saveData?: boolean };

/**
 * Site-wide motion that has to run on every page: the reading-progress bar,
 * one-time reveals for content below the fold, and the project plates' motion
 * loops. Everything stops with reduced motion or the header's pause control.
 */
export function Effects() {
  const pathname = usePathname();
  const progressBar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const hover = matchMedia('(hover: hover) and (pointer: fine)');
    const saveData = Boolean((navigator as Navigator & { connection?: Connection }).connection?.saveData);
    const stopped = () => reduce.matches || root.dataset.motion === 'paused';
    let scrollFrame = 0;

    // Reveals: only for elements still below the fold, so nothing visible blinks.
    const reveal = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add('revealed'); reveal.unobserve(entry.target); }
    }), { rootMargin: '0px 0px -6% 0px' });
    const toReveal = stopped() ? [] : Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'))
      .filter(el => belowFold(el, .92));
    toReveal.forEach(el => { el.classList.add('will-reveal'); reveal.observe(el); });

    // Sections that have not rendered yet (.defer-render) only have a placeholder
    // height, so a smooth in-page jump past them would land in the wrong place.
    // The first in-page link renders them all before the scroll starts.
    const renderAll = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest('a') : null;
      if (link?.hash && link.pathname === location.pathname) root.dataset.rendered = 'all';
    };
    document.addEventListener('click', renderAll, true);

    const paintScroll = () => {
      scrollFrame = 0;
      const max = root.scrollHeight - innerHeight;
      // A local transform: an inherited root variable would restyle the whole page.
      if (progressBar.current) progressBar.current.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
    };
    const onScroll = () => { if (!scrollFrame) scrollFrame = requestAnimationFrame(paintScroll); };

    // Plate loops: the source loads only when a plate is about to play.
    const videos = Array.from(document.querySelectorAll<HTMLVideoElement>('video[data-plate-video]'));
    const wanted = new Set<HTMLVideoElement>();
    const play = (video: HTMLVideoElement) => {
      if (stopped() || saveData || document.hidden) return;
      if (!video.src) video.src = video.dataset.src!;
      video.play().then(() => video.classList.add('playing'), () => {});
    };
    const stop = (video: HTMLVideoElement, rewind = false) => {
      video.pause();
      if (rewind) video.classList.remove('playing');
    };
    const sync = () => videos.forEach(video => (wanted.has(video) && !stopped() ? play(video) : stop(video, stopped())));
    const inView = new IntersectionObserver(entries => entries.forEach(entry => {
      const video = entry.target as HTMLVideoElement;
      if (entry.isIntersecting) { wanted.add(video); play(video); } else { wanted.delete(video); stop(video); }
    }), { threshold: .35 });
    const hoverCleanups = videos.map(video => {
      if (video.dataset.plateVideo === 'view') { inView.observe(video); return () => {}; }
      const card = video.closest<HTMLElement>('a') ?? video.parentElement!;
      let intent = 0;
      const start = () => { intent = 0; wanted.add(video); play(video); };
      // A real pointer movement that rests on the card. Cards sliding under a
      // still cursor while the page scrolls never load their loop.
      const move = (event: PointerEvent) => {
        if (!hover.matches || wanted.has(video) || intent || (!event.movementX && !event.movementY)) return;
        intent = window.setTimeout(start, 220);
      };
      const leave = () => { clearTimeout(intent); intent = 0; wanted.delete(video); stop(video, true); };
      card.addEventListener('pointermove', move, { passive: true });
      card.addEventListener('pointerleave', leave);
      card.addEventListener('focusin', start);
      card.addEventListener('focusout', leave);
      return () => {
        clearTimeout(intent);
        card.removeEventListener('pointermove', move); card.removeEventListener('pointerleave', leave);
        card.removeEventListener('focusin', start); card.removeEventListener('focusout', leave);
      };
    });

    const onPreference = () => {
      if (stopped()) document.querySelectorAll('.will-reveal').forEach(el => el.classList.add('revealed'));
      sync();
      onScroll();
    };
    const onPageVisibility = () => {
      root.dataset.pageHidden = String(document.hidden);
      if (document.hidden) videos.forEach(video => video.pause()); else sync();
    };
    const preferences = new MutationObserver(onPreference);
    preferences.observe(root, { attributes: true, attributeFilter: ['data-motion'] });
    reduce.addEventListener('change', onPreference);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onPageVisibility);
    onPageVisibility();
    onPreference();
    return () => {
      document.removeEventListener('click', renderAll, true);
      document.removeEventListener('visibilitychange', onPageVisibility);
      reveal.disconnect(); inView.disconnect(); preferences.disconnect();
      hoverCleanups.forEach(cleanup => cleanup());
      videos.forEach(video => video.pause());
      cancelAnimationFrame(scrollFrame);
      reduce.removeEventListener('change', onPreference);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [pathname]);

  return <div ref={progressBar} className="reading-progress" aria-hidden="true"/>;
}
