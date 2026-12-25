'use client';

import { useEffect } from 'react';
import { DUR, EASE } from './motion-tokens';

/**
 * The opening, on two scroll-linked moves (scroll timeline, transform and opacity only):
 * - the headline's "Priyansh" shrinks along with the scroll and docks as the header's label, which waits for it;
 * - project No. 01 peeks into the first screen as a small ink sheet, keeps still while the hero leaves, then
 *   opens to its real size in its real place.
 * Positions are layout offsets (transforms never skew them), measured on load and resize, never while scrolling.
 * Without scroll timelines, with reduced motion or while motion is paused, the page simply stands as it is laid out.
 */
const PEEK = 94;        // px of the small sheet that show on the first screen
const SMALL = .3;       // its scale where the row beside the heading has room for it
const SMALLEST = .2;    // below this it would only be a chip: the sheet grows on entry instead
const COMPACT = .7;     // the scale it enters at on narrow screens

type Point = { x: number; y: number };
/** An element's layout position in the document, ignoring transforms. */
function place(element: HTMLElement): Point {
  let x = 0, y = 0;
  for (let at: HTMLElement | null = element; at; at = at.offsetParent as HTMLElement | null) { x += at.offsetLeft; y += at.offsetTop; }
  return { x, y };
}
const px = (n: number) => `${n.toFixed(1)}px`;

export function Opening() {
  useEffect(() => {
    if (!('ScrollTimeline' in window) || !('rangeStart' in Animation.prototype)) return;
    const root = document.documentElement;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const Timeline = (window as unknown as { ScrollTimeline: new (options: { source: Element }) => AnimationTimeline }).ScrollTimeline;
    const timeline = new Timeline({ source: root });
    let running: Animation[] = [], undo: (() => void)[] = [], frame = 0, first = true;

    /** Plays `keyframes` over the scroll span `from`..`to` (px). */
    const scrub = (element: Element, keyframes: Keyframe[], from: number, to: number, fill: FillMode = 'both') => {
      running.push(element.animate(keyframes, { timeline, rangeStart: `${from}px`, rangeEnd: `${to}px`, fill } as KeyframeAnimationOptions));
    };
    const clear = () => { running.forEach(animation => animation.cancel()); undo.forEach(step => step()); running = []; undo = []; };

    const dock = () => {
      const line = document.querySelector<HTMLElement>('#hero-title .line'), word = line?.firstElementChild as HTMLElement | null;
      const copy = document.querySelector<HTMLElement>('.nav-brand-copy'), mark = document.querySelector<HTMLElement>('.nav-brand'), text = copy?.firstChild;
      if (!line || !word || !copy || !mark || !text) return;
      // Where the header has no room for the label, the word goes home to the logo and dissolves into it.
      const named = copy.offsetWidth > 0, goal = named ? copy : mark;
      const range = document.createRange();
      if (named) { range.setStart(text, 0); range.setEnd(text, text.textContent!.trimEnd().length); } else range.selectNode(mark);
      const label = range.getBoundingClientRect(), box = goal.getBoundingClientRect(), at = place(goal), from = place(word);
      const k = label.width / word.offsetWidth;
      // The header rises 6px over the first 160px of scroll (globals.css "header-tight").
      const x = at.x + label.left - box.left, rest = at.y - scrollY + label.top - box.top + (label.height - word.offsetHeight * k) / 2;
      const y = rest - 6 * Math.min(1, (from.y - rest) / 160), travel = from.y - y;
      if (travel < 80 || !(k > 0 && k < 1)) return;
      // The travelling word is a fixed copy above the header: it keeps the page's own speed, so it never seems to let go.
      const flyer = document.createElement('span');
      const style = getComputedStyle(word);
      flyer.textContent = word.textContent;
      flyer.setAttribute('aria-hidden', 'true');
      flyer.dataset.dock = '';
      flyer.hidden = !!document.querySelector('#main-navigation.is-open');
      flyer.style.cssText = `position:fixed;left:0;top:0;z-index:81;pointer-events:none;user-select:none;white-space:nowrap;opacity:0;transform-origin:0 0;color:var(--ink);font:${style.fontWeight} ${style.fontSize}/${style.lineHeight} ${style.fontFamily};letter-spacing:${style.letterSpacing}`;
      document.body.append(flyer);
      undo.push(() => flyer.remove());
      const start = `translate(${px(from.x)},${px(from.y)}) scale(1)`, end = `translate(${px(x)},${px(y)}) scale(${k.toFixed(4)})`;
      // It lands a little early, then the label takes over in place, so the two never show side by side.
      scrub(flyer, [{ transform: start }, { transform: end, offset: .9 }, { transform: end }], 0, travel);
      // Without a name in the header the word would land on the logo: it is gone before it gets there.
      scrub(flyer, [{ opacity: 0 }, { opacity: 1, offset: .004 }, { opacity: 1, offset: named ? .92 : .5 }, { opacity: 0, offset: named ? 1 : .8 }, { opacity: 0 }], 0, travel);
      scrub(word, [{ opacity: 1 }, { opacity: 0, offset: .004 }, { opacity: 0 }], 0, travel);
      if (named) scrub(copy, [{ opacity: 0 }, { opacity: 0, offset: .9 }, { opacity: 1 }], 0, travel);
    };

    const grow = () => {
      const work = document.getElementById('work'), step = work?.querySelector<HTMLElement>('[data-project-step]');
      const stack = step?.parentElement, base = document.querySelector<HTMLElement>('.hero-bottom');
      const heading = document.getElementById('work-title')?.parentElement, lede = work?.querySelector<HTMLElement>('.section-lede');
      if (!work || !step || !stack || !base || !heading || !lede) return;
      const vh = innerHeight, { x, y: top } = place(stack), width = step.offsetWidth;
      step.style.transformOrigin = '50% 0';
      undo.push(() => { step.style.transformOrigin = ''; });
      // The small sheet passes between the heading and the note beside it.
      const left = place(heading).x + heading.offsetWidth + 28, right = place(lede).x - 28;
      const small = Math.min(SMALL, (right - left) / width);
      if (innerWidth <= 760 || small < SMALLEST) {
        const from = Math.max(0, top - vh);
        scrub(step, [{ transform: `scale(${COMPACT})`, easing: 'ease-out' }, { transform: 'none' }], from, from + Math.min(320, vh * .45));
        return;
      }
      const half = width * small / 2, centre = Math.min(Math.max(x + width / 2, left + half), right - half) - (x + width / 2);
      const peek = Math.max(vh - PEEK, place(base).y + 8), open = Math.max(top - vh * .55, 260);
      const at = (y: number) => `translate(${px(centre)},${px(y)}) scale(${small.toFixed(3)})`;
      // Above the hero while it is small, under the header.
      work.style.position = 'relative'; work.style.zIndex = '4';
      undo.push(() => { work.style.position = ''; work.style.zIndex = ''; });
      scrub(step, [{ transform: at(Math.min(0, peek - top)) }, { transform: at(-14), offset: .46, easing: 'cubic-bezier(.4,0,.5,1)' }, { transform: 'none' }], 0, open);
      // A sliver of it at the bottom of a low screen looks like a mistake: there it comes in with the first scroll.
      if (vh - peek < 40) scrub(step, [{ opacity: 0 }, { opacity: 1 }], 8, 60);
      // The drafting grid shows from the start; the card's own entrance takes it over (project-showcase.module.css "draft-grid").
      const grid = step.querySelector('[data-sheet-grid]');
      if (grid) scrub(grid, [{ opacity: 1 }, { opacity: 1 }], 0, Math.max(1, top - vh + 60), 'backwards');
      // Small as it is, the sheet already carries its picture (in place it would only develop near full size).
      const picture = step.querySelector<HTMLElement>('figure');
      if (picture) { picture.style.animation = 'none'; undo.push(() => { picture.style.animation = ''; }); }
      if (first && scrollY < 20) running.push(step.firstElementChild!.animate([{ opacity: 0 }, { opacity: 1 }], { duration: DUR.enter, delay: DUR.enter, easing: EASE.out, fill: 'backwards' }));
    };

    const setup = () => {
      frame = 0;
      clear();
      if (reduce.matches || root.dataset.motion === 'paused') return;
      if (!root.dataset.tour) dock(); // the tour's captions would lie under the travelling word
      grow();
      first = false;
    };
    const queue = () => { if (!frame) frame = requestAnimationFrame(setup); };
    let size = `${innerWidth}`;
    // Phones resize the viewport as their address bar hides: only a new width moves anything there.
    const onResize = () => { const next = innerWidth > 760 ? `${innerWidth}x${innerHeight}` : `${innerWidth}`; if (next !== size) { size = next; queue(); } };
    size = innerWidth > 760 ? `${innerWidth}x${innerHeight}` : size;
    // Pausing (and printing, which pauses) puts everything in place at once, not a frame later.
    const prefs = new MutationObserver(() => { if (root.dataset.motion === 'paused') { cancelAnimationFrame(frame); setup(); } else queue(); });
    prefs.observe(root, { attributes: true, attributeFilter: ['data-motion', 'data-tour'] });
    addEventListener('resize', onResize, { passive: true });
    reduce.addEventListener('change', queue);
    void document.fonts?.ready.then(queue);
    return () => {
      cancelAnimationFrame(frame); clear(); prefs.disconnect();
      removeEventListener('resize', onResize); reduce.removeEventListener('change', queue);
    };
  }, []);
  return null;
}
