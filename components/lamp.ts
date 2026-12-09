import { LERP } from './motion-tokens';

const MAX_TILT = 3;    // degrees, either axis
const SHIFT = [10, 7]; // px the cover drifts against the tilt

/**
 * The drafting lamp: a card under a fine pointer tilts up to 3° toward the
 * cursor, its cover drifts the other way, and a soft accent light follows the
 * pointer. Cards opt in with [data-lamp]; inside them [data-lamp-shift] drifts
 * and [data-lamp-light] is the light. Only those three elements get inline
 * transforms (no inherited variables), and only while a card is lit.
 * Returns a cleanup function.
 */
export function lamp(root: HTMLElement) {
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let card: HTMLElement | null = null, shift: HTMLElement | null = null, light: HTMLElement | null = null;
  let frame = 0, tx = 0, ty = 0, x = 0, y = 0, px = 0, py = 0;

  const paint = () => {
    frame = 0;
    if (!card) return;
    x += (tx - x) * LERP; y += (ty - y) * LERP;
    card.style.transform = `perspective(1400px) rotateX(${(-y * MAX_TILT * 2).toFixed(2)}deg) rotateY(${(x * MAX_TILT * 2).toFixed(2)}deg)`;
    if (shift) shift.style.translate = `${(-x * SHIFT[0]).toFixed(1)}px ${(-y * SHIFT[1]).toFixed(1)}px`;
    if (light) light.style.translate = `${px.toFixed(0)}px ${py.toFixed(0)}px`;
    if (Math.abs(tx - x) > .002 || Math.abs(ty - y) > .002) frame = requestAnimationFrame(paint);
    else if (!card.classList.contains('lit')) release();
  };
  const release = () => {
    card?.style.removeProperty('transform');
    shift?.style.removeProperty('translate');
    card = shift = light = null;
  };
  const schedule = () => { if (!frame) frame = requestAnimationFrame(paint); };

  const move = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse' || !fine.matches || reduce.matches || document.documentElement.dataset.motion === 'paused') return;
    const target = (event.target as Element).closest<HTMLElement>('[data-lamp]');
    if (!target) return;
    if (target !== card) {
      if (card) { card.classList.remove('lit'); release(); }
      card = target; x = y = 0;
      shift = card.querySelector('[data-lamp-shift]');
      light = card.querySelector('[data-lamp-light]');
      card.classList.add('lit');
    }
    const box = card.getBoundingClientRect();
    px = event.clientX - box.left; py = event.clientY - box.top;
    tx = Math.max(-.5, Math.min(.5, px / box.width - .5));
    ty = Math.max(-.5, Math.min(.5, py / box.height - .5));
    schedule();
  };
  const leave = (event: PointerEvent) => {
    if (!card || (event.relatedTarget instanceof Node && card.contains(event.relatedTarget))) return;
    card.classList.remove('lit');
    tx = ty = 0;
    schedule();
  };

  root.addEventListener('pointermove', move, { passive: true });
  root.addEventListener('pointerout', leave, { passive: true });
  return () => {
    cancelAnimationFrame(frame);
    root.removeEventListener('pointermove', move);
    root.removeEventListener('pointerout', leave);
    card?.classList.remove('lit');
    release();
  };
}
