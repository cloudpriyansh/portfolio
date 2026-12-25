// Motion that loads after the page is interactive: line-mask heading reveals,
// the green Contact sheet, the cover stamp and magnetic primary buttons. All of it stays off with reduced motion or
// the header's pause control.
import '../lazy-tailwind.css';
import { belowFold } from './below-fold';
import { greenSheet, headerBand } from './sheets';
import { drawPrinciples } from './principles';
import { openStamp } from './stamp';
import { sheetTable } from './table';
import { rollYears } from './years';
import { DUR, EASE, LERP, REVEAL_MARGIN, STAGGER } from '../motion-tokens';

type Cleanup = () => void;
const SPLIT = '#work-title, #more-work-title, #about-title, #skills-title, #experience-title, #contact-title, #footer-line';

const root = () => document.documentElement;
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)');
const stopped = () => reduce().matches || root().dataset.motion === 'paused';
const finePointer = () => matchMedia('(hover: hover) and (pointer: fine)').matches;

/** Wraps each word in a clipping mask so it can rise into place. Spacing stays as text. */
function maskWords(element: HTMLElement) {
  const words: HTMLElement[] = [];
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  while (walker.nextNode()) texts.push(walker.currentNode as Text);
  for (const text of texts) {
    const fragment = document.createDocumentFragment();
    for (const part of (text.textContent ?? '').split(/(\s+)/)) {
      if (!part) continue;
      if (/^\s+$/.test(part)) { fragment.append(part); continue; }
      const mask = document.createElement('span');
      mask.className = 'inline-block overflow-y-clip pb-[.08em] -mb-[.08em] align-bottom';
      mask.dataset.mask = '';
      const word = document.createElement('span');
      word.dataset.mask = '';
      word.className = 'inline-block';
      word.textContent = part;
      mask.append(word);
      fragment.append(mask);
      words.push(word);
    }
    text.replaceWith(fragment);
  }
  return words;
}

function revealHeadings(): Cleanup {
  if (stopped()) return () => {};
  // Only headings still below the fold, so nothing visible ever disappears.
  const groups = Array.from(document.querySelectorAll<HTMLElement>(SPLIT))
    .filter(heading => belowFold(heading))
    .map(heading => ({ heading, words: maskWords(heading) }));
  // Two beats: the plain words set the line, then the accent words swing up off the baseline as the answer to it.
  const accent = (word: HTMLElement) => !!word.closest('.accent-serif, .serif');
  const hidden = (word: HTMLElement) => ({ transform: accent(word) ? 'translateY(110%) rotate(8deg)' : 'translateY(105%)' });
  groups.forEach(({ words }) => words.forEach(word => { if (accent(word)) word.style.transformOrigin = '0 100%'; Object.assign(word.style, hidden(word)); }));
  const show = (words: HTMLElement[], animate: boolean) => {
    const plain = words.filter(word => !accent(word)).length;
    words.forEach((word, index) => {
      word.style.transform = '';
      const delay = index < plain ? index * STAGGER * .7 : DUR.base + (index - plain) * STAGGER;
      if (animate) word.animate([hidden(word), { transform: 'none' }], { duration: DUR.hero, delay, easing: EASE.out, fill: 'backwards' });
    });
  };
  const observer = new IntersectionObserver(entries => entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    observer.unobserve(entry.target);
    const group = groups.find(item => item.heading === entry.target);
    if (group) show(group.words, !stopped());
  }), { rootMargin: REVEAL_MARGIN });
  groups.forEach(({ heading }) => observer.observe(heading));
  // Fail-safe: a heading resting in the viewport after a scroll is always shown, and so is one that a jump has passed.
  const settle = () => groups.forEach(group => {
    if (group.words[0]?.style.transform === '') return;
    const box = group.heading.getBoundingClientRect();
    if (box.top < innerHeight) { observer.unobserve(group.heading); show(group.words, box.bottom > 0 && !stopped()); }
  });
  addEventListener('scrollend', settle);
  // Pausing motion reveals everything still waiting.
  const prefs = new MutationObserver(() => { if (stopped()) { observer.disconnect(); groups.forEach(({ words }) => show(words, false)); } });
  prefs.observe(root(), { attributes: true, attributeFilter: ['data-motion'] });
  return () => { removeEventListener('scrollend', settle); observer.disconnect(); prefs.disconnect(); groups.forEach(({ words }) => show(words, false)); };
}

/** The About lead starts as pencil and is inked word by word as it is read past (scroll-linked opacity). */
function pencilToInk(): Cleanup {
  const lead = document.querySelector<HTMLElement>('[data-pencil]');
  if (!lead || stopped() || !('ViewTimeline' in window) || !('rangeStart' in Animation.prototype) || !belowFold(lead)) return () => {};
  const text = lead.textContent ?? '';
  const Timeline = (window as unknown as { ViewTimeline: new (options: { subject: Element }) => AnimationTimeline }).ViewTimeline;
  const timeline = new Timeline({ subject: lead });
  const words = text.split(' ').map(word => Object.assign(document.createElement('span'), { textContent: word }));
  lead.replaceChildren(...words.flatMap((word, i) => i ? [' ', word] : [word]));
  const animations = words.map((word, i) => word.animate([{ opacity: .5 }, { opacity: 1 }], { timeline, fill: 'both',
    rangeStart: `cover ${(11 + i / words.length * 23).toFixed(1)}%`, rangeEnd: `cover ${(17 + i / words.length * 23).toFixed(1)}%` } as KeyframeAnimationOptions));
  const plain = () => { animations.forEach(animation => animation.cancel()); lead.textContent = text; };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)'), calm = () => { if (reduce.matches) plain(); };
  reduce.addEventListener('change', calm);
  // The narrated tour reads the lead out loud: it shows inked then too.
  const prefs = new MutationObserver(() => { if (stopped() || root().dataset.tour !== undefined) { prefs.disconnect(); plain(); } });
  prefs.observe(root(), { attributes: true, attributeFilter: ['data-motion', 'data-tour'] });
  return () => { prefs.disconnect(); reduce.removeEventListener('change', calm); plain(); };
}

/** Primary buttons drift a few pixels toward the pointer and spring back. */
function magnetic(): Cleanup {
  const cleanups = Array.from(document.querySelectorAll<HTMLElement>('.button-primary, .header-tools .nav-contact, [data-magnetic]')).map(element => {
    let frame = 0, tx = 0, ty = 0, x = 0, y = 0;
    const step = () => {
      x += (tx - x) * LERP; y += (ty - y) * LERP;
      element.style.translate = `${x.toFixed(2)}px ${y.toFixed(2)}px`;
      frame = Math.abs(tx - x) + Math.abs(ty - y) > .05 ? requestAnimationFrame(step) : 0;
      if (!frame && !tx && !ty) element.style.translate = '';
    };
    const kick = () => { if (!frame) frame = requestAnimationFrame(step); };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || !finePointer() || stopped()) return;
      const rect = element.getBoundingClientRect();
      const dx = event.clientX - (rect.left + rect.width / 2), dy = event.clientY - (rect.top + rect.height / 2);
      tx = Math.max(-4, Math.min(4, dx * .16)); ty = Math.max(-4, Math.min(4, dy * .22)); // --drift-max
      kick();
    };
    const leave = () => { tx = ty = 0; kick(); };
    element.addEventListener('pointermove', move, { passive: true });
    element.addEventListener('pointerleave', leave);
    return () => { cancelAnimationFrame(frame); element.style.translate = ''; element.removeEventListener('pointermove', move); element.removeEventListener('pointerleave', leave); };
  });
  return () => cleanups.forEach(cleanup => cleanup());
}

export function startEnhancers(): Cleanup {
  // One effect a browser cannot run must not take the others with it.
  const cleanups = [revealHeadings, pencilToInk, drawPrinciples, rollYears, sheetTable, headerBand, greenSheet, openStamp, magnetic]
    .map(effect => { try { return effect(stopped); } catch { return () => {}; } });
  return () => cleanups.forEach(cleanup => cleanup());
}
