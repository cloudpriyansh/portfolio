'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { belowFold } from './enhance/below-fold';
import { REVEAL_MARGIN } from './motion-tokens';
import { backTo, cameToSection, savedPlace, savePlace, whereNow, type Place } from './hold-place';

type Connection = { saveData?: boolean };

/** The dark sheets on paper: dark ink on white. */
const PRINT_INK = { '--bg': '#fff', '--surface': '#fff', '--card': '#fff', '--ink': '#202c28', '--muted': '#686e67', '--line': '#c9ccc0', '--accent': '#315f47' };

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
        // What a jump has passed is simply there: scrolling back up must not find it blank.
        if (box.top < innerHeight) { show(el, box.bottom > 0 ? index++ : 0); pending.delete(el); }
      });
    };
    let place: Place | null = null;
    const onScrollEnd = () => { settle(); place = whereNow(); };
    // A turned phone lays the page out anew: the same offset is another section then. The end of the page keeps its own
    // place (enhance/table.ts), and so does the tour.
    let upright = innerHeight > innerWidth, across = innerWidth;
    const onTurn = () => {
      const turned = innerHeight > innerWidth !== upright && innerWidth !== across;
      upright = innerHeight > innerWidth; across = innerWidth;
      if (turned && place?.end === undefined && root.dataset.tour === undefined) backTo(place);
    };

    // A link within the page adds a history entry without the router's state. Next ignores Back to such an entry, and
    // the project page would stay on screen: the entry gets the state of the page it belongs to.
    let routed = history.state;
    const onHash = () => { if (history.state?.__NA) routed = history.state; else if (routed?.__NA) history.replaceState(routed, ''); };

    // Sections that have not rendered yet (.defer-render) only have a placeholder
    // height, so a smooth in-page jump past them would land in the wrong place.
    // The first in-page link renders them all before the scroll starts, and the
    // target's reveals start at once so the landing never replays an entrance.
    const renderAll = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest('a') : null;
      // Leaving for another page: with a section in its address, Back would jump to that section instead of the place left.
      if (link && link.origin === location.origin && link.pathname !== location.pathname && location.hash && !link.target && !event.button && !event.metaKey && !event.ctrlKey && !event.shiftKey)
        return history.replaceState(history.state, '', location.pathname + location.search);
      if (!link?.hash || link.pathname !== location.pathname) return;
      if (history.state?.__NA) routed = history.state;
      smooth();
      root.dataset.rendered = 'all';
      const target = link.hash.length > 1 ? document.getElementById(decodeURIComponent(link.hash.slice(1))) : null;
      target?.querySelectorAll('.will-reveal:not(.revealed)').forEach((el, index) => show(el, index));
    };
    document.addEventListener('click', renderAll, true);

    // Smooth scrolling is for links on the page. The browser would also apply it when it puts a visitor back where they
    // were (Back, Forward, reload), racing through the whole page: hold it off until that jump has happened.
    let settleTimer = 0;
    const smooth = () => { clearTimeout(settleTimer); root.style.removeProperty('scroll-behavior'); };
    const jumpBack = () => { root.style.scrollBehavior = 'auto'; clearTimeout(settleTimer); settleTimer = window.setTimeout(smooth, 800); };
    const navigation = (window as Window & { navigation?: EventTarget }).navigation;
    const onNavigate = (event: Event) => { if ((event as Event & { navigationType?: string }).navigationType === 'traverse') jumpBack(); };
    if (root.style.scrollBehavior) jumpBack();
    navigation?.addEventListener('navigate', onNavigate);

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

    // Plate loops: the source loads only when a plate is about to play.
    // `view` loops play while mostly on screen and not under another sheet ([data-covered]);
    // `rail` loops while their card is the focused sheet ([data-current], after the rail settles)
    // or, in the wide grid, while hovered; `hover` loops on hover or focus. Losing a condition
    // pauses in place: the loop keeps .playing and holds its frame, so poster and video never
    // show at once. Only a plate that leaves the screen rewinds (to frame 0, the poster).
    const videos = Array.from(document.querySelectorAll<HTMLVideoElement>('video[data-plate-video]'));
    const seen = new Map<HTMLVideoElement, number>();
    const hovered = new Set<HTMLVideoElement>();
    const settling = new Map<HTMLVideoElement, number>();
    const wanted = (video: HTMLVideoElement) => {
      if (stopped() || saveData || document.hidden) return false;
      const ratio = seen.get(video) ?? 0;
      if (video.dataset.plateVideo === 'view') return ratio >= .6 && !video.closest('[data-covered]');
      if (video.dataset.plateVideo === 'rail') return ratio > 0 && (!!video.closest('[data-current]') || (hovered.has(video) && !!video.closest('[data-mode=grid]')));
      return ratio > 0 && hovered.has(video);
    };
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
        clearTimeout(settling.get(video)); settling.delete(video);
        if (!video.paused) video.pause();
        return;
      }
      if (!video.paused || settling.has(video)) return;
      // The focused rail sheet waits for the rail to come to rest before it decodes its loop.
      if (video.dataset.plateVideo !== 'rail' || hovered.has(video)) return play(video);
      settling.set(video, window.setTimeout(() => { settling.delete(video); if (wanted(video)) play(video); }, 250));
    });
    const inView = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        const video = entry.target as HTMLVideoElement;
        seen.set(video, entry.isIntersecting ? entry.intersectionRatio : 0);
        if (!entry.isIntersecting) rewind(video);
      });
      sync();
    }, { threshold: [0, .6] });
    // Sheets covering each other and the rail's focus arrive as attributes (project-scroll.tsx, rail-scroll.tsx).
    const marks = new MutationObserver(sync);
    marks.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['data-covered', 'data-current', 'data-mode'] });
    const hoverCleanups = videos.map(video => {
      inView.observe(video);
      if (video.dataset.plateVideo === 'view') return () => {};
      const card = video.closest<HTMLElement>('a') ?? video.parentElement!;
      let intent = 0;
      const start = () => { intent = 0; hovered.add(video); sync(); };
      // A real pointer movement that rests on the card. Cards sliding under a
      // still cursor while the page scrolls never load their loop.
      const move = (event: PointerEvent) => {
        if (!hover.matches || hovered.has(video) || intent || (!event.movementX && !event.movementY)) return;
        intent = window.setTimeout(start, 220);
      };
      const leave = () => { clearTimeout(intent); intent = 0; if (hovered.delete(video)) sync(); };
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
    hoverCleanups.push(() => { marks.disconnect(); settling.forEach(timer => clearTimeout(timer)); });

    const onPreference = () => {
      if (stopped()) document.querySelectorAll('.will-reveal').forEach(el => el.classList.add('revealed'));
      sync();
      onScroll();
    };
    // The system setting changed: the new layout is already there, so go back to the last resting place.
    const onReduce = () => { onPreference(); backTo(place); };
    // Paper has no scroll position, so scroll-driven scenes would print at their first frame: print the finished page.
    let afterPrint = () => {};
    const onBeforePrint = () => {
      const from = whereNow(), { motion, theme, rendered } = root.dataset;
      const dark = Array.from(document.querySelectorAll<HTMLElement>('#toolkit, #contact'));
      root.dataset.motion = 'paused'; root.dataset.theme = 'light'; root.dataset.rendered = 'all';
      dark.forEach(sheet => Object.entries(PRINT_INK).forEach(([name, value]) => sheet.style.setProperty(name, value)));
      afterPrint = () => {
        afterPrint = () => {};
        dark.forEach(sheet => Object.keys(PRINT_INK).forEach(name => sheet.style.removeProperty(name)));
        for (const [key, value] of Object.entries({ motion, theme, rendered })) { if (value === undefined) delete root.dataset[key]; else root.dataset[key] = value; }
        backTo(from);
      };
    };
    const onAfterPrint = () => afterPrint();
    const onPageVisibility = () => {
      root.dataset.pageHidden = String(document.hidden);
      if (document.hidden) videos.forEach(video => video.pause()); else sync();
    };
    const preferences = new MutationObserver(onPreference);
    preferences.observe(root, { attributes: true, attributeFilter: ['data-motion'] });
    reduce.addEventListener('change', onReduce);
    addEventListener('beforeprint', onBeforePrint); addEventListener('afterprint', onAfterPrint);
    if (!cssProgress) window.addEventListener('scroll', onScroll, { passive: true });
    addEventListener('scrollend', onScrollEnd); addEventListener('resize', onTurn, { passive: true }); addEventListener('hashchange', onHash);
    // Reloading: the browser puts the visitor back before the pinned scenes have their height, so the same offset is
    // another section by the time the page is complete. Go back to the section itself each time the page grows, until
    // it has settled or the visitor moves on. The same goes for a link from elsewhere straight to a section: the
    // sections know where their own anchors are (components/project-scroll.tsx, components/rail-scroll.tsx).
    let returning = savedPlace(), aiming = !returning && cameToSection();
    const settleIn = () => { if (returning) backTo(returning); else if (aiming) dispatchEvent(new Event('portfolio:to-hash')); };
    const moveOn = () => { returning = null; aiming = false; clearTimeout(returnTimer); inputs.forEach(type => removeEventListener(type, moveOn)); };
    const inputs = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
    const returnTimer = window.setTimeout(moveOn, 2500);
    if (returning || aiming) { inputs.forEach(type => addEventListener(type, moveOn, { passive: true })); settleIn(); }
    addEventListener('pagehide', savePlace);
    // The page grows and shrinks as deferred sections render: keep the bar's maximum current.
    const resized = new ResizeObserver(() => { onResize(); settleIn(); }); resized.observe(document.body);
    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('visibilitychange', onPageVisibility);
    onPageVisibility();
    onPreference();
    return () => {
      document.removeEventListener('click', renderAll, true);
      navigation?.removeEventListener('navigate', onNavigate); clearTimeout(settleTimer);
      moveOn(); removeEventListener('pagehide', savePlace);
      document.removeEventListener('visibilitychange', onPageVisibility);
      reveal.disconnect(); inView.disconnect(); preferences.disconnect();
      hoverCleanups.forEach(cleanup => cleanup());
      videos.forEach(video => video.pause());
      cancelAnimationFrame(scrollFrame);
      reduce.removeEventListener('change', onReduce);
      removeEventListener('beforeprint', onBeforePrint); removeEventListener('afterprint', onAfterPrint);
      window.removeEventListener('scroll', onScroll);
      removeEventListener('scrollend', onScrollEnd); removeEventListener('resize', onTurn); removeEventListener('hashchange', onHash); resized.disconnect();
      window.removeEventListener('resize', onResize);
    };
  }, [pathname]);

  return <div ref={progressBar} className="reading-progress" aria-hidden="true"/>;
}
