// Shared by page-to-page View Transitions between project drawings (components/sheet-link.tsx).
// The cover decode and its 450 ms budget follow components/project-link.tsx (decodeCovers), so a
// transition never captures a destination whose plate has not been decoded yet.
import { DUR, EASE } from '../motion-tokens';
import type { PlateWarm } from './meta';

/** ms the new view may wait for its plate before it is captured anyway */
export const BUDGET = 450;
/** ms before a slow route skips the transition */
export const GIVE_UP = 1200;

export const within = (ms: number, work: Promise<unknown>) =>
  Promise.race([work, new Promise(done => setTimeout(done, Math.max(0, ms)))]);

/** The project's hero plate in a page (or any scope): the figure the home card morphs into. */
export const heroPlate = (scope: ParentNode | null) => scope?.querySelector<HTMLElement>('figure.project-visual') ?? null;

/** Decode the hero plate of the arriving page before the new view is captured. */
export function decodeHeroPlate(target: Element) {
  const images = Array.from(heroPlate(target)?.querySelectorAll<HTMLImageElement>('img[data-project-image]') ?? []);
  return Promise.all(images.map(image => { image.loading = 'eager'; return image.decode().catch(() => {}); }));
}

/**
 * Fetch and decode a project's hero plate ahead of the click (hover, focus or the link coming into view).
 * A detached <picture> picks the same source the hero will (same srcset and sizes), so the later decode
 * at arrival is a cache hit.
 */
const warmed = new Set<string>();
export function warmPlate(plate: PlateWarm | undefined) {
  if (!plate || warmed.has(plate.src)) return;
  warmed.add(plate.src);
  const picture = document.createElement('picture');
  const source = document.createElement('source');
  source.type = 'image/avif'; source.srcset = plate.avif; source.sizes = plate.sizes;
  const image = document.createElement('img');
  image.sizes = plate.sizes; image.srcset = plate.srcSet; image.src = plate.src;
  picture.append(source, image);
  void image.decode().catch(() => {});
}

/** Plate → hero morph: the page under the plate lifts away fast, the next drawing settles in, its name wipes in. */
export function animateMorph() {
  const root = document.documentElement;
  root.animate({ opacity: [1, 0], transform: ['none', 'scale(.985)'] },
    { duration: DUR.quick, easing: EASE.exit, fill: 'both', pseudoElement: '::view-transition-old(root)' });
  root.animate({ opacity: [0, 1], transform: ['translateY(20px)', 'none'] },
    { duration: DUR.base, delay: DUR.instant, easing: EASE.out, fill: 'both', pseudoElement: '::view-transition-new(root)' });
  root.animate({ clipPath: ['inset(-10% 100% -10% 0)', 'inset(-10% 0 -10% 0)'], transform: ['translateX(-12px)', 'none'] },
    { duration: DUR.enter, delay: DUR.base, easing: EASE.out, fill: 'both', pseudoElement: '::view-transition-new(project-name)' });
}

/** No shared plate (index, previous, tour hand-offs): the drawing slides off the table while the next is drawn up from its bottom edge. */
export function animateSheets() {
  const root = document.documentElement;
  root.animate({ opacity: [1, .25], transform: ['none', 'translateY(-32px) scale(.985)'] },
    { duration: DUR.base + 120, easing: EASE.out, fill: 'both', pseudoElement: '::view-transition-old(root)' });
  root.animate({ clipPath: ['inset(100% 0 0 0)', 'inset(0 0 0 0)'] },
    { duration: DUR.enter, easing: EASE.out, fill: 'both', pseudoElement: '::view-transition-new(root)' });
}
