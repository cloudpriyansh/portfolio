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

type Point = { x: number; y: number };
const centre = (box: DOMRect): Point => ({ x: box.left + box.width / 2, y: box.top + box.height / 2 });

/**
 * The colour the next project's sheet floods the screen with. It joins the page being captured as its own snapshot
 * layer (`project-flood`), so only a flat colour is ever clipped. Remove it when the transition has finished.
 */
export function floodLayer(cell: Element) {
  const palette = getComputedStyle(cell);
  const layer = document.createElement('div');
  layer.setAttribute('aria-hidden', 'true');
  layer.style.cssText = `position:fixed;inset:0;z-index:90;pointer-events:none;view-transition-name:project-flood;background:radial-gradient(circle at 50% 42%,color-mix(in srgb,${palette.getPropertyValue('--p-glow')} 38%,${palette.getPropertyValue('--p-bg')}),${palette.getPropertyValue('--p-bg')} 70%)`;
  return layer;
}

/**
 * Next cell → its page: the cell's circle keeps growing until its colour fills the screen, the pages change under it,
 * then the colour drains into the plate, which has landed in the hero meanwhile. The name writes itself in last.
 * Returns its animations: cancel them when the transition has finished, or they take hold of the next one's pictures.
 */
export function animateFlood(from: DOMRect, to: DOMRect | undefined) {
  const root = document.documentElement, running: Animation[] = [];
  const on = (name: string, frames: PropertyIndexedKeyframes, options: KeyframeAnimationOptions) =>
    running.push(root.animate(frames, { fill: 'both', ...options, pseudoElement: `::view-transition-${name}` }));
  const cover = ({ x, y }: Point) => Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const start = centre(from), end = to ? centre(to) : start;
  const circle = (radius: number, { x, y }: Point) => `circle(${radius}px at ${x}px ${y}px)`;
  const grow = DUR.base + 80, drain = DUR.enter;
  // Bottom to top: pages and the arriving name, the colour, the plate, the header.
  ['project-flood', 'project-art', 'site-header'].forEach((name, i) => on(`group(${name})`, { zIndex: [i + 1, i + 1] }, { duration: 1 }));
  on('old(root)', { opacity: [1, 0] }, { duration: 1, delay: grow });
  on('new(root)', { opacity: [0, 1] }, { duration: 1, delay: grow });
  on('new(project-flood)', { opacity: [1, 1] }, { duration: 1 });
  on('new(project-flood)', { clipPath: [circle(from.height / 2, start), circle(cover(start), start)] }, { duration: grow, easing: EASE.inout });
  on('new(project-flood)', { clipPath: [circle(cover(end), end), circle(0, end)] }, { duration: drain, delay: grow, easing: EASE.inout, fill: 'forwards' });
  on('new(project-name)', { clipPath: ['inset(-10% 100% -10% 0)', 'inset(-10% 0 -10% 0)'], transform: ['translateX(-12px)', 'none'] },
    { duration: DUR.enter, delay: grow + DUR.base, easing: EASE.out });
  return running;
}

/** No shared plate (index, previous, tour hand-offs): the drawing slides off the table while the next is drawn up from its bottom edge. */
export function animateSheets() {
  const root = document.documentElement;
  return [
    root.animate({ opacity: [1, .25], transform: ['none', 'translateY(-32px) scale(.985)'] },
      { duration: DUR.base + 120, easing: EASE.out, fill: 'both', pseudoElement: '::view-transition-old(root)' }),
    root.animate({ clipPath: ['inset(100% 0 0 0)', 'inset(0 0 0 0)'] },
      { duration: DUR.enter, easing: EASE.out, fill: 'both', pseudoElement: '::view-transition-new(root)' }),
  ];
}
