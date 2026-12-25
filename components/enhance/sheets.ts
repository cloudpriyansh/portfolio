// The two coloured sheets of the home page, night (Stack) and green (Contact), and what they need around them:
// - the green rises behind "Have an idea?" as Contact scrolls in: one finished layer (solid green under a disc cut
//   along three compass arcs) slides up on Contact's view timeline, transform only. Without this script the sheet is
//   simply green;
// - as the last sheet leaves, it lifts off the table: it draws back a little so the title block shows under it;
// - the header's band (globals.css ".site-header::before") takes the colour of the sheet under it.
import { EASE } from '../motion-tokens';

const ARCS = ['M20 400A480 352 0 0 1 980 400', 'M-6 400A506 374 0 0 1 1006 400', 'M-32 400A532 396 0 0 1 1032 400'];
const DISC = 'radial-gradient(50% 100% at 50% 100%,var(--bg) 99.6%,transparent 100%)';

type Cleanup = () => void;
const root = document.documentElement;

/** The header's band follows the sheet that crosses the top of the screen. */
export function headerBand(): Cleanup {
  const header = document.querySelector<HTMLElement>('.site-header');
  const sheets: Element[] = ['toolkit', 'contact'].map(id => document.getElementById(id)).filter(sheet => !!sheet);
  if (!header || !sheets.length) return () => {};
  const under = new Set<Element>();
  const paint = () => {
    // Behind Contact as it draws back lies the table (table.ts).
    const sheet = sheets.find(item => under.has(item) && !item.hasAttribute('data-away')) ?? [...under].filter(item => item.isConnected).sort((a, b) => Number(b.matches('[data-table]')) - Number(a.matches('[data-table]')))[0];
    if (sheet) header.style.setProperty('--band', getComputedStyle(sheet).getPropertyValue('--bg')); else header.style.removeProperty('--band');
  };
  // A line two percent down the screen, inside the band.
  const line = new IntersectionObserver(entries => { entries.forEach(entry => { if (entry.isIntersecting) under.add(entry.target); else under.delete(entry.target); }); paint(); }, { rootMargin: '-2% 0px -97.9% 0px' });
  const watch = () => [...sheets, ...document.querySelectorAll('[data-table]')].forEach(sheet => line.observe(sheet));
  watch();
  const tables = new MutationObserver(() => { watch(); paint(); });
  tables.observe(document.getElementById('main')!, { childList: true });
  sheets.forEach(sheet => tables.observe(sheet, { attributes: true, attributeFilter: ['data-away'] }));
  const theme = new MutationObserver(paint);
  theme.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  return () => { line.disconnect(); tables.disconnect(); theme.disconnect(); header.style.removeProperty('--band'); };
}

/** Contact's green bloom and its exit. */
export function greenSheet(stopped: () => boolean): Cleanup {
  const sheet = document.getElementById('contact');
  if (!sheet || !('ViewTimeline' in window) || !('rangeStart' in Animation.prototype)) return () => {};
  const header = document.querySelector('.site-header');
  let clear: Cleanup = () => {}, width = 0;
  const setup = () => {
    clear(); clear = () => {};
    width = root.clientWidth;
    if (stopped()) return;
    const Timeline = (window as unknown as { ViewTimeline: new (options: { subject: Element; axis?: string }) => AnimationTimeline }).ViewTimeline;
    const timeline = new Timeline({ subject: sheet, axis: 'block' });
    const layer = document.createElement('div');
    layer.setAttribute('aria-hidden', 'true');
    // Not quite opaque: Chrome would otherwise count the green as covering the sheet's rounded corners and leave them black.
    layer.style.cssText = 'position:absolute;inset:0;z-index:-1;pointer-events:none;opacity:.999';
    layer.innerHTML = `<div style="position:absolute;left:-60%;width:220%;bottom:100%;height:62vh;background:${DISC}"></div>
      <svg viewBox="0 0 1000 400" preserveAspectRatio="none" fill="none" stroke="var(--rule)" style="position:absolute;left:-60%;width:220%;bottom:100%;height:74vh;overflow:visible">${ARCS.map((d, i) => `<path d="${d}" vector-effect="non-scaling-stroke" stroke-width="1.2" stroke-opacity="${[.6, .4, .22][i]}"${i === 1 ? ' stroke-dasharray="5 6"' : ''}/>`).join('')}</svg>
      <div style="position:absolute;left:-15%;width:130%;top:-1px;bottom:-90vh;background:var(--bg)"></div>`;
    sheet.prepend(layer);
    // Until the green arrives the sheet is paper; clip-path keeps the layer inside its rounded corners, and paint
    // containment keeps what is cut off from making the page longer.
    Object.assign(sheet.style, { background: 'none', overflow: 'visible', clipPath: 'inset(0 round 28px)', contain: 'paint' });
    const scrub = (element: Element, keyframes: Keyframe[], rangeStart: string, rangeEnd: string) =>
      element.animate(keyframes, { timeline, rangeStart, rangeEnd, fill: 'both' } as KeyframeAnimationOptions);
    const animations = [
      // It widens as it rises: where its top meets the sheet's edge it is so wide that the edge doesn't cut it flat.
      scrub(layer, [{ transform: 'translateY(82vh) scaleX(.56)' }, { transform: `translateY(63vh) scaleX(${width < 700 ? 2.4 : 1.5})`, offset: .27 }, { transform: 'none' }], 'entry 3%', 'entry 92%'),
      // Its title is written in pale ink: it waits for the green to reach the top edge.
      ...[...sheet.querySelectorAll('[data-sheet-rule]')].map(rule => scrub(rule.parentElement!, [{ opacity: 0 }, { opacity: 1 }], 'entry 26%', 'entry 38%')),
    ];
    // The narrated tour frames the form here, so the sheet lies still for it.
    // Where the drafting table ends the page, the sheet draws back all the way (table.ts).
    const lifts = root.dataset.tour === undefined && !document.querySelector('[data-table=camera]');
    if (lifts) sheet.style.transformOrigin = '50% 100%';
    if (lifts) animations.push(scrub(sheet, [{ transform: 'none', easing: EASE.inout }, { transform: 'scale(.94)' }], 'exit 0%', 'exit 60%'));
    // The band above the header narrows with the sheet, or it would stick out on both sides of it.
    const band = (share: number) => `inset(0 calc(50% - ${width * share}px))`;
    if (lifts && header) animations.push(header.animate([{ clipPath: band(.5), easing: EASE.inout }, { clipPath: band(.47) }], { pseudoElement: '::before', timeline, rangeStart: 'exit 0%', rangeEnd: 'exit 60%', fill: 'both' } as KeyframeAnimationOptions));
    clear = () => { animations.forEach(animation => animation.cancel()); layer.remove(); Object.assign(sheet.style, { background: '', overflow: '', clipPath: '', contain: '', ...(lifts && { transformOrigin: '' }) }); };
  };
  setup();
  const prefs = new MutationObserver(setup);
  prefs.observe(root, { attributes: true, attributeFilter: ['data-motion', 'data-theme', 'data-tour'] });
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  reduce.addEventListener('change', setup);
  const onResize = () => { if (root.clientWidth !== width) setup(); };
  addEventListener('resize', onResize, { passive: true });
  addEventListener('portfolio:table', setup);
  return () => { prefs.disconnect(); removeEventListener('resize', onResize); removeEventListener('portfolio:table', setup); reduce.removeEventListener('change', setup); clear(); };
}
