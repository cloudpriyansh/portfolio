'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { belowFold } from './enhance/below-fold';
import { REVEAL_MARGIN } from './motion-tokens';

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
    const saveData = Boolean((navigator as Navigator & { connection?: Connection }).connection?.saveData);
    const stopped = () => reduce.matches || root.dataset.motion === 'paused';
    let scrollFrame = 0;

    // Reveals: only for elements still below the fold, so nothing visible blinks.
    // Blocks that arrive in the same frame stagger by --stagger (at most six steps).
    const show = (el: Element, index = 0) => {
      (el as HTMLElement).style.setProperty('--reveal-delay', `calc(var(--stagger) * ${Math.min(index, 5)})`);
      el.classList.add('revealed'); reveal.unobserve(el);
    };
    const reveal = new IntersectionObserver(entries => entries.filter(entry => entry.isIntersecting)
      .forEach((entry, index) => show(entry.target, index)), { rootMargin: REVEAL_MARGIN });
    const toReveal = stopped() ? [] : Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'))
      .filter(el => belowFold(el, .92));
    toReveal.forEach(el => { el.classList.add('will-reveal'); reveal.observe(el); });
    // Fail-safe: after any scroll settles, whatever sits in the viewport is shown,
    // even if a fast jump skipped the observer's trigger band.
    // Only the blocks still waiting are measured (once per settled scroll, not per frame).
    const pending = new Set<Element>(toReveal);
    const settle = () => {
      if (!pending.size) return;
      let index = 0;
      pending.forEach(el => {
        if (el.classList.contains('revealed')) { pending.delete(el); return; }
        const box = el.getBoundingClientRect();
        if (box.top < innerHeight && box.bottom > 0) { show(el, index++); pending.delete(el); }
      });
    };
    const onScrollEnd = () => settle();

    // Sections that have not rendered yet (.defer-render) only have a placeholder
    // height, so a smooth in-page jump past them would land in the wrong place.
    // The first in-page link renders them all before the scroll starts, and the
    // target's reveals start at once so the landing never replays an entrance.
    const renderAll = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest('a') : null;
      if (!link?.hash || link.pathname !== location.pathname) return;
      root.dataset.rendered = 'all';
      const target = link.hash.length > 1 ? document.getElementById(decodeURIComponent(link.hash.slice(1))) : null;
      target?.querySelectorAll('.will-reveal:not(.revealed)').forEach((el, index) => show(el, index));
    };
    document.addEventListener('click', renderAll, true);
    // A native anchor creates an entry with null state. Let the App Router
    // register that same entry so Back from a project restores the home route.
    const registerAnchor = () => {
      if (history.state === null && location.pathname === pathname) {
        history.replaceState({}, '', location.href);
      }
    };
    window.addEventListener('hashchange', registerAnchor);

    // The header's ruler draws reading progress in CSS where scroll timelines exist (the bar is hidden there),
    // so this fallback only runs elsewhere. The page height is measured on resize, never per scroll frame:
    // reading it during a scroll forces a layout.
    const cssProgress = CSS.supports('animation-timeline: scroll()');
    let maxScroll = 0;
    const paintScroll = () => {
      scrollFrame = 0;
      // A local transform: an inherited root variable would restyle the whole page.
      if (progressBar.current) progressBar.current.style.transform = `scaleX(${maxScroll > 0 ? Math.min(1, scrollY / maxScroll) : 0})`;
    };
    const onScroll = () => { if (!cssProgress && !scrollFrame) scrollFrame = requestAnimationFrame(paintScroll); };
    const onResize = () => { maxScroll = root.scrollHeight - innerHeight; onScroll(); };

    // Project page plate, suspended when the interactive sample covers it.
    const videos = Array.from(document.querySelectorAll<HTMLVideoElement>('video[data-plate-video]'));
    const seen = new Map<HTMLVideoElement, number>();
    const wanted=(video:HTMLVideoElement)=>!stopped()&&!saveData&&!document.hidden&&!video.hasAttribute('data-covered')&&(seen.get(video)??0)>=.6;
    const play = (video: HTMLVideoElement) => {
      if (!video.src) video.src = video.dataset.src!;
      // A loop that is not showing starts from frame 0, the poster (a hand-off from another page keeps its time).
      else if (!video.classList.contains('playing') && video.currentTime) video.currentTime = 0;
      video.play().then(() => video.classList.add('playing'), () => {});
    };
    const rewind = (video: HTMLVideoElement) => {
      video.pause();
      video.classList.remove('playing');
      if (video.currentTime) video.currentTime = 0;
    };
    const sync = () => videos.forEach(video => {
      if (stopped()) return rewind(video);
      if (!wanted(video)) {
        if (!video.paused) video.pause();
        return;
      }
      if(video.paused)play(video);
    });
    const inView = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        const video = entry.target as HTMLVideoElement;
        seen.set(video, entry.isIntersecting ? entry.intersectionRatio : 0);
        if (!entry.isIntersecting) rewind(video);
      });
      sync();
    }, { threshold: [0, .6] });
    const marks=new MutationObserver(sync);
    videos.forEach(video=>{
      inView.observe(video);
      marks.observe(video,{attributes:true,attributeFilter:['data-covered']});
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
    if (!cssProgress) window.addEventListener('scroll', onScroll, { passive: true });
    addEventListener('scrollend', onScrollEnd);
    // The page grows and shrinks as deferred sections render: keep the bar's maximum current.
    const resized = new ResizeObserver(onResize); resized.observe(document.body);
    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('visibilitychange', onPageVisibility);
    onPageVisibility();
    onPreference();
    return () => {
      document.removeEventListener('click', renderAll, true);
      window.removeEventListener('hashchange', registerAnchor);
      document.removeEventListener('visibilitychange', onPageVisibility);
      reveal.disconnect(); inView.disconnect(); preferences.disconnect();
      marks.disconnect();
      videos.forEach(video => video.pause());
      cancelAnimationFrame(scrollFrame);
      reduce.removeEventListener('change', onPreference);
      window.removeEventListener('scroll', onScroll);
      removeEventListener('scrollend', onScrollEnd); resized.disconnect();
      window.removeEventListener('resize', onResize);
    };
  }, [pathname]);

  return <div ref={progressBar} className="reading-progress" aria-hidden="true"/>;
}
