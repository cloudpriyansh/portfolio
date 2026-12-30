'use client';

// Page-to-page View Transition between project drawings (the sheet close's index, previous and next links,
// and the tour hand-offs). A link that carries the destination's plate (img[data-next-plate], the "Next"
// cell) morphs that plate into the next page's hero while the cell's colour floods the screen and drains into it
// (project-sheet/transition.ts). Without one,
// the current page lifts away like a drawing slid off the table while the next is drawn in from the bottom
// edge. Either way the header holds still (its own `site-header` layer) and the arriving hero plate is
// decoded before the new view is captured. Hover, focus or coming into view prefetches the route and
// decodes its plate ahead of the click. Paused motion, reduced motion and browsers without View
// Transitions navigate normally.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, type ComponentProps } from 'react';
import { track, type Events } from './analytics/track';
import type { PlateWarm } from './project-sheet/meta';
import { BUDGET, GIVE_UP, animateFlood, animateSheets, decodeHeroPlate, floodLayer, heroPlate, warmPlate, within } from './project-sheet/transition';

type Props = Omit<ComponentProps<typeof Link>, 'href' | 'onNavigate'> & {
  /** Destination project slug; the transition waits for its page to mount. */
  slug: string;
  /** Query string to append, e.g. "?play=1". */
  query?: string;
  /** The destination's hero plate: fetched and decoded on hover, focus or when the link comes into view. */
  warm?: PlateWarm;
  /** Where the link stands, for the visit report. */
  from?: Events['project_opened']['from'];
};

const header = () => document.querySelector<HTMLElement>('.site-header');

const onScreen = (element: Element) => {
  const { top, bottom, width } = element.getBoundingClientRect();
  return width > 0 && top < innerHeight && bottom > 0;
};

export function SheetLink({ slug, query = '', warm, from = 'index', onPointerEnter, onFocus, onClick, onAuxClick, ...props }: Props) {
  const router = useRouter();
  const navigating = useRef(false);
  const link = useRef<HTMLAnchorElement>(null);
  const href = `/projects/${slug}/${query}`;

  // Coming into view (with a margin) warms the destination once; no scroll handlers.
  useEffect(() => {
    const element = link.current;
    if (!warm || !element) return;
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      router.prefetch(href);
      warmPlate(warm);
    }, { rootMargin: '0px 0px 300px 0px' });
    observer.observe(element);
    return () => observer.disconnect();
  }, [warm, href, router]);

  const prepare = () => { router.prefetch(href); warmPlate(warm); };
  const opened = () => { if (!navigating.current) track('project_opened', { project: slug, from }); };

  return <Link {...props} ref={link} href={href}
    onPointerEnter={event => { prepare(); onPointerEnter?.(event); }}
    onFocus={event => { prepare(); onFocus?.(event); }}
    onClick={event => { if (event.detail < 2) opened(); /* a double click opens it once */ onClick?.(event); }}
    onAuxClick={event => { if (event.button === 1) opened(); onAuxClick?.(event); }}
    onNavigate={event => {
      if (!document.startViewTransition || document.documentElement.dataset.motion === 'paused' ||
          matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      event.preventDefault();
      if (navigating.current) return;
      navigating.current = true;
      const named: HTMLElement[] = [];
      const name = (element: HTMLElement | null, value: string) => {
        if (!element) return;
        element.style.viewTransitionName = value;
        named.push(element);
      };
      const unname = (element: HTMLElement | null) => element?.style.removeProperty('view-transition-name');
      // The plate this link carries flies into the next hero, but only if it is on screen to fly from.
      const plate = link.current?.querySelector<HTMLElement>('img[data-next-plate]') ?? null;
      const morph = !!plate && onScreen(plate);
      const start = plate?.getBoundingClientRect(), flood = morph ? floodLayer(plate) : null;
      let to: DOMRect | undefined;
      if (morph) name(plate, 'project-art');
      // The header is the same on both pages: keep it still instead of letting it ride away with the old page.
      name(header(), 'site-header');

      const transition = document.startViewTransition(() => new Promise<void>(resolve => {
        const started = performance.now();
        let arrived = false;
        const arrive = async (target: Element) => {
          arrived = true;
          observer.disconnect();
          await within(BUDGET - (performance.now() - started), decodeHeroPlate(target));
          if (morph) {
            // One element per name: the old plate gives the name up if it is somehow still mounted.
            unname(plate);
            name(heroPlate(target), 'project-art');
            name(target.querySelector<HTMLElement>('[data-project-name]'), 'project-name');
            to = heroPlate(target)?.getBoundingClientRect();
            document.body.append(flood!);
            // The band above the header is paper: let the colour through while it floods.
            header()?.style.setProperty('--band', 'transparent');
          }
          name(header(), 'site-header');
          window.clearTimeout(timeout);
          resolve();
        };
        // The router commits asynchronously: capture the new view once its page exists.
        const observer = new MutationObserver(() => {
          const target = !arrived && document.querySelector(`main[data-project-detail="${slug}"]`);
          if (target) void arrive(target);
        });
        observer.observe(document.body, { childList: true, subtree: true });
        // A slow route should never leave the current screen frozen.
        const timeout = window.setTimeout(() => {
          observer.disconnect();
          transition.skipTransition();
          resolve();
        }, GIVE_UP);
        router.push(href);
      }));
      let running: Animation[] = [];
      transition.ready.then(() => { running = morph ? animateFlood(start!, to) : animateSheets(); }, () => {});
      void transition.finished.finally(() => {
        running.forEach(animation => animation.cancel());
        named.forEach(unname);
        if (flood) { flood.remove(); header()?.style.removeProperty('--band'); }
        navigating.current = false;
      });
    }} />;
}
