import './contact-details.css';

/** The form's drafting lamp follows a fine pointer over the sheet, or sits on the focused field. Only its own transform is written, at most once a frame. */
export function formLamp(sheet: HTMLFormElement): () => void {
  const light = sheet.querySelector<HTMLElement>('[data-form-lamp]');
  if (!light) return () => {};
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const usable = () => fine.matches && !reduce.matches && document.documentElement.dataset.motion !== 'paused';
  let frame = 0, x = 0, y = 0;
  const paint = () => { frame = 0; light.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; };
  const aim = (px: number, py: number) => {
    const box = sheet.getBoundingClientRect();
    x = px - box.left; y = py - box.top;
    if (!frame) frame = requestAnimationFrame(paint);
  };
  const move = (event: PointerEvent) => { if (event.pointerType === 'mouse' && usable()) aim(event.clientX, event.clientY); };
  const focus = (event: FocusEvent) => {
    if (!usable() || !(event.target instanceof HTMLElement)) return;
    const box = (event.target.closest('[data-control]') ?? event.target).getBoundingClientRect();
    aim(box.left + box.width / 2, box.top + box.height / 2);
  };
  sheet.addEventListener('pointermove', move, { passive: true });
  sheet.addEventListener('focusin', focus);
  return () => { cancelAnimationFrame(frame); sheet.removeEventListener('pointermove', move); sheet.removeEventListener('focusin', focus); };
}
