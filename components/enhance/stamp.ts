// "Open project": a round paper stamp that trails a mouse over a project's picture and names its number. It grows in
// with a spring, its lettering turns only while the hand moves, a press squashes it like a rubber stamp, and it steps
// aside while the page scrolls. One fixed element, transforms only, no work while the pointer rests.
import '../lazy-tailwind.css';
import { DUR, EASE, LERP, springEase } from '../motion-tokens';

const SIZE = 104;
const OFFSET = 46; // px from the pointer to the stamp's centre, so the cursor never covers the arrow

export function openStamp(stopped: () => boolean): () => void {
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const steps = Array.from(document.querySelectorAll<HTMLElement>('#work [data-project-step]'));
  if (!steps.length) return () => {};
  const stamp = document.createElement('div');
  stamp.setAttribute('aria-hidden', 'true');
  stamp.dataset.stamp = '';
  stamp.className = 'pointer-events-none fixed left-0 top-0 z-[60] -ml-[52px] -mt-[52px] h-[104px] w-[104px]';
  stamp.innerHTML = `<div class="relative h-full w-full rounded-full border border-solid border-[#315f47]/40 bg-[#f8f8f2] text-[#315f47] opacity-0 [box-shadow:0_18px_36px_-18px_#0b1a14b3]">
    <svg data-turn viewBox="0 0 104 104" class="absolute inset-0 h-full w-full"><defs><path id="stamp-ring" d="M52 14a38 38 0 1 1-.01 0"/></defs>
      <text class="fill-current font-heading text-[10.5px] font-semibold"><textPath href="#stamp-ring" textLength="232" lengthAdjust="spacing"></textPath></text></svg>
    <span class="absolute inset-[29px] grid place-items-center rounded-full bg-[#315f47] text-[#f8f8f2]"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M8 7h9v9"/></svg></span></div>`;
  document.body.append(stamp);
  const disc = stamp.firstElementChild as HTMLElement, ring = stamp.querySelector<SVGElement>('[data-turn]')!, label = stamp.querySelector('textPath')!;
  let shown = false, frame = 0, x = 0, y = 0, tx = 0, ty = 0, turn = 0, lastX = 0, lastY = 0, lastScroll = 0;

  const paint = () => {
    frame = 0;
    x += (tx - x) * LERP; y += (ty - y) * LERP;
    stamp.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
    ring.style.transform = `rotate(${turn.toFixed(1)}deg)`;
    if (Math.abs(tx - x) + Math.abs(ty - y) > .3) frame = requestAnimationFrame(paint);
  };
  const show = (on: boolean) => {
    if (on === shown) return;
    shown = on;
    const now = getComputedStyle(disc), from = { opacity: now.opacity, transform: now.transform === 'none' ? 'scale(1)' : now.transform };
    disc.getAnimations().forEach(animation => animation.cancel());
    disc.animate([on && from.opacity === '0' ? { opacity: 0, transform: 'scale(.2) rotate(-50deg)' } : from, on ? { opacity: 1, transform: 'none' } : { opacity: 0, transform: 'scale(.4) rotate(30deg)' }],
      { duration: on ? DUR.enter : DUR.quick, easing: on ? springEase() : EASE.exit, fill: 'forwards' });
  };
  const move = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse' || !fine.matches) return;
    if (stopped()) return show(false);
    const art = (event.target as Element).closest?.('#work [data-lamp-shift]');
    if (!art) return show(false);
    const index = steps.indexOf(art.closest<HTMLElement>('[data-project-step]')!);
    // Below right of the pointer, or on the side that has room.
    tx = event.clientX + (event.clientX + OFFSET + SIZE / 2 > innerWidth ? -OFFSET : OFFSET);
    ty = event.clientY + (event.clientY + OFFSET + SIZE / 2 > innerHeight ? -OFFSET : OFFSET);
    if (!shown) {
      x = tx; y = ty; lastX = event.clientX; lastY = event.clientY; lastScroll = scrollY;
    }
    const text = `OPEN PROJECT · NO. ${String(index + 1).padStart(2, '0')} · `;
    if (label.textContent !== text) label.textContent = text;
    turn += Math.hypot(event.clientX - lastX, event.clientY - lastY) * .35;
    lastX = event.clientX; lastY = event.clientY;
    show(true);
    if (!frame) frame = requestAnimationFrame(paint);
  };
  const press = () => { if (shown) disc.animate([{ scale: '1' }, { scale: '1.1 .86', offset: .4 }, { scale: '.97 1.04', offset: .7 }, { scale: '1' }], { duration: DUR.base, easing: EASE.out }); };
  const onScroll = () => { if (shown && Math.abs(scrollY - lastScroll) > 24) show(false); };
  const hide = () => show(false);

  const prefs = new MutationObserver(() => { if (stopped()) hide(); });
  prefs.observe(root(), { attributes: true, attributeFilter: ['data-motion'] });
  document.addEventListener('pointermove', move, { passive: true });
  document.addEventListener('pointerdown', press, { passive: true });
  root().addEventListener('pointerleave', hide);
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('blur', hide);
  return () => {
    cancelAnimationFrame(frame); prefs.disconnect();
    document.removeEventListener('pointermove', move); document.removeEventListener('pointerdown', press);
    root().removeEventListener('pointerleave', hide);
    removeEventListener('scroll', onScroll); removeEventListener('blur', hide);
    stamp.remove();
  };
}
const root = () => document.documentElement;
