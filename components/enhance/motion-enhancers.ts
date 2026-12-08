// Motion that loads after the page is interactive: line-mask heading reveals
// and magnetic primary buttons. All of it stays off with reduced motion or
// the header's pause control.
import '../lazy-tailwind.css';
import { belowFold } from './below-fold';

type Cleanup = () => void;
const SPLIT = '#work-title, #more-work-title, #skills-title, #experience-title, #contact-title';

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
      mask.className = 'inline-block overflow-clip pb-[.08em] -mb-[.08em] align-bottom';
      const word = document.createElement('span');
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
  const HIDDEN = { transform: 'translateY(105%)' };
  groups.forEach(({ words }) => words.forEach(word => Object.assign(word.style, HIDDEN)));
  const show = (words: HTMLElement[], animate: boolean) => words.forEach((word, index) => {
    word.style.transform = '';
    if (animate) word.animate([HIDDEN, { transform: 'none' }], { duration: 900, delay: index * 60, easing: 'cubic-bezier(.2,.75,.2,1)', fill: 'backwards' });
  });
  const observer = new IntersectionObserver(entries => entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    observer.unobserve(entry.target);
    const group = groups.find(item => item.heading === entry.target);
    if (group) show(group.words, !stopped());
  }), { rootMargin: '0px 0px -12% 0px' });
  groups.forEach(({ heading }) => observer.observe(heading));
  // Pausing motion reveals everything still waiting.
  const prefs = new MutationObserver(() => { if (stopped()) { observer.disconnect(); groups.forEach(({ words }) => show(words, false)); } });
  prefs.observe(root(), { attributes: true, attributeFilter: ['data-motion'] });
  return () => { observer.disconnect(); prefs.disconnect(); groups.forEach(({ words }) => show(words, false)); };
}

/** Primary buttons drift a few pixels toward the pointer and spring back. */
function magnetic(): Cleanup {
  const cleanups = Array.from(document.querySelectorAll<HTMLElement>('.button-primary, .header-tools .nav-contact')).map(element => {
    let frame = 0, tx = 0, ty = 0, x = 0, y = 0;
    const step = () => {
      x += (tx - x) * .2; y += (ty - y) * .2;
      element.style.translate = `${x.toFixed(2)}px ${y.toFixed(2)}px`;
      frame = Math.abs(tx - x) + Math.abs(ty - y) > .05 ? requestAnimationFrame(step) : 0;
      if (!frame && !tx && !ty) element.style.translate = '';
    };
    const kick = () => { if (!frame) frame = requestAnimationFrame(step); };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || !finePointer() || stopped()) return;
      const rect = element.getBoundingClientRect();
      const dx = event.clientX - (rect.left + rect.width / 2), dy = event.clientY - (rect.top + rect.height / 2);
      tx = Math.max(-8, Math.min(8, dx * .22)); ty = Math.max(-6, Math.min(6, dy * .3));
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
  const cleanups = [revealHeadings(), magnetic()];
  return () => cleanups.forEach(cleanup => cleanup());
}
