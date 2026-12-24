// Built, then drafted: as the hero scrolls away, the photo goes back to its drawing from the shoulders up. The drawing
// is the line art made from the same photo (public/hero/portrait-lines.webp), in the same box. At the top of the page
// the photo is whole, exactly as it loads.
// Only transforms and opacity move, on the page's own scroll timeline: the <picture> rises with its soft bottom edge
// while the <img> inside sinks by as much, so the face stands still and only the edge travels; the drawing does the
// same with a window. Nothing runs while the page rests; without scroll timelines or with motion off the photo stays.
type Cleanup = () => void;

/** The photo's own mask fades it out between 66% and 97% of its height (globals.css ".portrait-photo"). */
const GONE = .98;
/** Where in that fade the drawing starts and the plotter line runs. */
const SEAM = .83;

export function photoToSketch(portrait: HTMLElement, stopped: () => boolean): Cleanup {
  const photo = portrait.querySelector<HTMLElement>('.portrait-photo'), image = photo?.querySelector('img');
  if (!photo || !image || !('ScrollTimeline' in window) || !('rangeStart' in Animation.prototype)) return () => {};
  const root = document.documentElement;
  const timeline = new (window as unknown as { ScrollTimeline: new (options: { source: Element }) => AnimationTimeline }).ScrollTimeline({ source: root });
  let clear: Cleanup = () => {}, size = '', gone = false, fresh = true;
  const measure = () => innerWidth > 760 ? `${innerWidth}x${innerHeight}` : `${innerWidth}`;

  let unseen = () => true;
  const wait = () => { if (unseen()) setup(); };
  const setup = () => {
    clear(); clear = () => {};
    removeEventListener('scroll', wait);
    size = measure();
    if (stopped()) return;
    if (root.dataset.tour !== undefined) { fresh = true; return; } // the tour introduces him with his face
    const height = photo.offsetHeight;
    let top = 0;
    for (let at: HTMLElement | null = photo; at; at = at.offsetParent as HTMLElement | null) top += at.offsetTop;
    if (!height) return;
    // From the first scroll, or once the whole face has come up the screen where it starts below (phones);
    // done as the hair reaches the header.
    const from = Math.max(24, top + height - innerHeight * .8), to = Math.max(from + 240, top + height * .16);
    // Someone who scrolled before this was ready keeps the photo they are looking at: it never changes by itself.
    unseen = () => scrollY <= from || scrollY > top + height;
    if (fresh && !unseen()) { addEventListener('scroll', wait, { passive: true }); return; }
    fresh = false;

    const box = document.createElement('div');
    box.setAttribute('aria-hidden', 'true');
    box.dataset.sketch = '';
    box.className = '[left:-6cqw] [width:112cqw] bottom-0 aspect-[640/615] [translate:calc(var(--px)*7px)_calc(var(--py)*5px)]';
    box.innerHTML = `<div class="absolute inset-0 overflow-clip [mask-image:linear-gradient(#000_74%,transparent_98%),linear-gradient(90deg,transparent_5%,#000_18%,#000_82%,transparent_95%)] [mask-composite:intersect]">
        <div data-window class="absolute inset-0 overflow-clip"><div data-art class="absolute inset-0 bg-[var(--draft)] [mask:url(/hero/portrait-lines.webp)_0_0/100%_100%_no-repeat]"></div></div></div>
      <i data-seam class="absolute left-[12%] right-[12%] top-0 h-[var(--stroke-ink)] bg-[var(--draft)] [box-shadow:0_0_12px_1px_color-mix(in_srgb,var(--draft)_45%,transparent)]"></i>`;
    photo.after(box);
    const part = (name: string) => box.querySelector<HTMLElement>(`[data-${name}]`)!;
    const animations: Animation[] = [];
    const scrub = (element: Element, keyframes: Keyframe[]) =>
      animations.push(element.animate(keyframes, { timeline, rangeStart: `${from.toFixed(0)}px`, rangeEnd: `${to.toFixed(0)}px`, fill: 'both' } as KeyframeAnimationOptions));
    const y = (share: number) => ({ transform: `translateY(${(share * height).toFixed(2)}px)` });
    scrub(photo, [y(0), y(-GONE)]);
    scrub(image, [y(0), y(GONE)]);
    // The drawing's window opens along the seam until it reaches the top of the picture.
    const open = SEAM / GONE;
    scrub(part('window'), [{ ...y(SEAM), opacity: 0 }, { ...y(SEAM - GONE * .1), opacity: 1, offset: .1 }, { ...y(0), opacity: 1, offset: open }, { ...y(0), opacity: 1 }]);
    scrub(part('art'), [y(-SEAM), { ...y(0), offset: open }, y(0)]);
    scrub(part('seam'), [{ ...y(SEAM), opacity: 0 }, { ...y(SEAM - GONE * .08), opacity: .8, offset: .08 }, { ...y(SEAM - GONE * .78), opacity: .8, offset: .78 }, { ...y(SEAM - GONE * .9), opacity: 0, offset: .9 }, { ...y(SEAM - GONE * .9), opacity: 0 }]);
    clear = () => { animations.forEach(animation => animation.cancel()); box.remove(); };
  };

  const prefs = new MutationObserver(setup);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const onResize = () => { if (measure() !== size) setup(); };
  // The drawing is there before the photo starts to give way to it.
  const lines = new Image();
  lines.crossOrigin = 'anonymous'; // as a mask asks for it, so it is fetched once
  lines.src = '/hero/portrait-lines.webp';
  void lines.decode().then(() => {
    if (gone) return;
    setup();
    prefs.observe(root, { attributes: true, attributeFilter: ['data-motion', 'data-tour'] });
    reduce.addEventListener('change', setup);
    addEventListener('resize', onResize, { passive: true });
  }, () => {});
  return () => { gone = true; prefs.disconnect(); reduce.removeEventListener('change', setup); removeEventListener('resize', onResize); removeEventListener('scroll', wait); clear(); };
}
