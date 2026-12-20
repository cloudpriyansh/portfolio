// Motion that loads after the page is interactive: line-mask heading reveals
// and magnetic primary buttons. All of it stays off with reduced motion or
// the header's pause control.
import '../lazy-tailwind.css';
import { belowFold } from './below-fold';
import { DUR, EASE, LERP, REVEAL_MARGIN, STAGGER } from '../motion-tokens';

type Cleanup = () => void;
const SPLIT = '#about-title, #skills-title, #experience-title, #contact-title, #footer-line';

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
  const HIDDEN = { transform: 'translateY(105%)' }; // --mask
  groups.forEach(({ words }) => words.forEach(word => Object.assign(word.style, HIDDEN)));
  const show = (words: HTMLElement[], animate: boolean) => words.forEach((word, index) => {
    word.style.transform = '';
    if (animate) word.animate([HIDDEN, { transform: 'none' }], { duration: DUR.hero, delay: Math.min(index, 8) * STAGGER, easing: EASE.out, fill: 'backwards' });
  });
  const observer = new IntersectionObserver(entries => entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    observer.unobserve(entry.target);
    const group = groups.find(item => item.heading === entry.target);
    if (group) show(group.words, !stopped());
  }), { rootMargin: REVEAL_MARGIN });
  groups.forEach(({ heading }) => observer.observe(heading));
  // Fail-safe: a heading resting in the viewport after a scroll is always shown.
  const settle = () => groups.forEach(group => {
    if (group.words[0]?.style.transform === '') return;
    const box = group.heading.getBoundingClientRect();
    if (box.top < innerHeight && box.bottom > 0) { observer.unobserve(group.heading); show(group.words, !stopped()); }
  });
  addEventListener('scrollend', settle);
  // Pausing motion reveals everything still waiting.
  const prefs = new MutationObserver(() => { if (stopped()) { observer.disconnect(); groups.forEach(({ words }) => show(words, false)); } });
  prefs.observe(root(), { attributes: true, attributeFilter: ['data-motion'] });
  return () => { removeEventListener('scrollend', settle); observer.disconnect(); prefs.disconnect(); groups.forEach(({ words }) => show(words, false)); };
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

function hints(){
  if(!finePointer())return ()=>{};
  const tag=document.createElement('span');
  tag.className='pointer-caption';tag.hidden=true;tag.ariaHidden='true';
  const hide=()=>{tag.hidden=true;};
  const move=(e:PointerEvent)=>{
    const el=(e.target as HTMLElement).closest<HTMLElement>('[data-hint]');
    if(!el||stopped()||e.pointerType!=='mouse')return hide();
    const parent=el.closest('dialog')||document.body;
    if(tag.parentNode!==parent)parent.append(tag);
    tag.textContent=el.dataset.hint||'';
    tag.hidden=false;
    tag.style.translate=(e.clientX+16)+'px '+(e.clientY+18)+'px';
  };
  document.addEventListener('pointermove',move,{passive:true});
  document.addEventListener('pointerout',hide);
  document.addEventListener('scroll',hide);
  return ()=>{tag.remove();document.removeEventListener('pointermove',move);document.removeEventListener('pointerout',hide);document.removeEventListener('scroll',hide);};
}
export function startEnhancers(): Cleanup {
  const cleanups = [revealHeadings(), magnetic(), hints()];
  return () => cleanups.forEach(cleanup => cleanup());
}
