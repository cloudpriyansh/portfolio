'use client';

// "The cover becomes the page": a card's cover lifts off the home page and grows
// into the project page's hero (and back). The plate is the one shared element
// (`project-art`); both sides show it at 8:5 (4:3 on phones), so the morph never
// stretches. The page under it lifts away fast while the next sheet settles in,
// and the destination name wipes in as a new-only layer, so it is never doubled.
// The loop's playhead is handed across, and covers are decoded before the new
// view is captured. Paused motion, reduced motion and browsers without View
// Transitions navigate normally.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, type ComponentProps } from 'react';
import { DUR, EASE } from './motion-tokens';

type Props = Omit<ComponentProps<typeof Link>, 'href' | 'onNavigate'> & {
  slug: string;
  returning?: boolean;
};

const BUDGET = 450;   // ms the new view may wait for covers and the loop hand-off
const GIVE_UP = 1200; // ms before a slow route skips the transition

const plateIn = (scope: Element | null) => scope?.querySelector<HTMLElement>('figure.project-visual,[data-film-art],.space-world figure') ?? null;
// Rendering (and so requestAnimationFrame) is suspended while a view transition waits for
// its update callback: poll with timers until the work selector has scrolled the card on screen.
const onScreen = (target: Element, ms: number) => new Promise<void>(done => {
  const until = performance.now() + ms;
  const check = () => {
    const { top, bottom } = target.getBoundingClientRect();
    if ((top < innerHeight && bottom > 0) || performance.now() > until) done(); else setTimeout(check, 16);
  };
  setTimeout(check, 0);
});
const within = (ms: number, work: Promise<unknown>) => Promise.race([work, new Promise(done => setTimeout(done, Math.max(0, ms)))]);

/** Covers in and around the destination are decoded before the new view is captured. */
function decodeCovers(target: Element) {
  const images=Array.from(target.querySelectorAll<HTMLImageElement>('img[data-project-image]'));
  return Promise.all(images.map(image => { image.loading = 'eager'; return image.decode().catch(() => {}); }));
}

/** The destination loop picks up where the source loop was, already on its frame when captured. */
function handOff(source: Element | null, target: Element | null) {
  const from = source?.querySelector<HTMLVideoElement>('video.playing');
  const to = target?.querySelector<HTMLVideoElement>('video[data-plate-video]');
  if (!from || !to || !from.currentTime || !to.dataset.src) return Promise.resolve();
  const time = from.currentTime;
  return new Promise<void>(done => {
    const seeked = () => {
      // Shown at once (no fade): the new view is captured on this frame.
      to.style.transition = 'none';
      to.classList.add('playing');
      requestAnimationFrame(() => to.style.removeProperty('transition'));
      done();
    };
    const seek = () => { to.addEventListener('seeked', seeked, { once: true }); to.currentTime = time; };
    if (!to.src) { to.preload = 'auto'; to.src = to.dataset.src!; }
    if (to.readyState >= 1) seek(); else to.addEventListener('loadedmetadata', seek, { once: true });
  });
}

function animatePages() {
  const root = document.documentElement;
  root.animate({ opacity: [1, 0], transform: ['none', 'scale(.985)'] },
    { duration: DUR.quick, easing: EASE.exit, fill: 'both', pseudoElement: '::view-transition-old(root)' });
  root.animate({ opacity: [0, 1], transform: ['translateY(20px)', 'none'] },
    { duration: DUR.base, delay: DUR.instant, easing: EASE.out, fill: 'both', pseudoElement: '::view-transition-new(root)' });
  root.animate({ clipPath: ['inset(-10% 100% -10% 0)', 'inset(-10% 0 -10% 0)'], transform: ['translateX(-12px)', 'none'] },
    { duration: DUR.enter, delay: DUR.base, easing: EASE.out, fill: 'both', pseudoElement: '::view-transition-new(project-name)' });
}

export function ProjectLink({ slug, returning = false, onPointerEnter, ...props }: Props) {
  const router = useRouter();
  const navigating = useRef(false);
  const href = returning ? '/?work=' + encodeURIComponent(slug) + '#work' : '/projects/' + slug + '/';
  const card = '#' + slug + '[data-project-step],#work-stage[data-selected="' + slug + '"]';
  const detail = 'main[data-project-detail="' + slug + '"]';

  return <Link {...props} href={href} onPointerEnter={event => { router.prefetch(href); onPointerEnter?.(event); }} onNavigate={event => {
    if (!document.startViewTransition || document.documentElement.dataset.motion === 'paused' ||
        matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (navigating.current) { event.preventDefault(); return; }
    const source = document.querySelector(returning ? detail : card);
    const plate = plateIn(source);
    if (!plate) return;
    event.preventDefault();
    navigating.current = true;
    const named: HTMLElement[] = [];
    const name = (element: HTMLElement | null, value: string) => {
      if (!element) return;
      element.style.viewTransitionName = value;
      named.push(element);
    };
    const adjacent=Array.from(source?.closest('.covers')?.querySelectorAll<HTMLElement>('figure')||[]);
    if(adjacent.length){
      const rect=plate.getBoundingClientRect();
      for(const neighbor of adjacent){
        if(neighbor===plate)continue;
        const box=neighbor.getBoundingClientRect();
        if(box.bottom<0||box.top>innerHeight)continue;
        neighbor.animate([{transform:'none'},{transform:'translate('+((box.left-rect.left)*.1)+'px,'+((box.top-rect.top)*.1)+'px) scale(.94)',opacity:.3}],{duration:260,easing:EASE.out});
      }
    }
    name(plate, 'project-art');
    // The header is the same on both pages: keep it still instead of crossfading it with the page.
    name(document.querySelector<HTMLElement>('.site-header'), 'site-header');

    const transition = document.startViewTransition(() => new Promise<void>(resolve => {
      const started = performance.now();
      let arrived = false;
      const arrive = async (target: Element) => {
        arrived = true;
        observer.disconnect();
        // Home: let the work selector scroll the card into place before measuring and capturing.
        if (returning) await onScreen(target, 200);
        await within(BUDGET - (performance.now() - started), Promise.all([decodeCovers(target), handOff(source, target)]));
        name(plateIn(target), 'project-art');
        name(target.querySelector<HTMLElement>('[data-project-name]'), 'project-name');
        name(document.querySelector<HTMLElement>('.site-header'), 'site-header');
        window.clearTimeout(timeout);
        resolve();
      };
      // The router commits asynchronously: capture the new view once its elements exist.
      const observer = new MutationObserver(() => {
        const target = !arrived && document.querySelector(returning ? card : detail);
        if (target) void arrive(target);
      });
      observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['id','data-selected'] });
      // A slow route should never leave the current screen frozen.
      const timeout = window.setTimeout(() => {
        observer.disconnect();
        transition.skipTransition();
        resolve();
      }, GIVE_UP);
      router.push(href);
    }));
    transition.ready.then(animatePages, () => {});
    void transition.finished.finally(() => {
      named.forEach(element => {
        element.style.removeProperty('view-transition-name');
        const id=element.closest('.covers article')?.id;
        if(id)element.style.viewTransitionName='cover-'+id;
      });
      navigating.current = false;
    });
  }} />;
}
