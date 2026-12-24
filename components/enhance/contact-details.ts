// The contact form's drafting details. They only matter once someone is at the form, so components/contact.tsx loads
// this file as the section comes near, outside the home page's CSS budget. The rules travel in the script: Next puts a
// stylesheet that is imported this late on the page through React, which then holds back every other update (the
// voice tour's caption too) until the file has arrived.
const RULES = `
/* Drafting lamp: a soft accent light under the pointer, or on the focused field. */
[data-form-lamp] { display:none; position:absolute; left:-260px; top:-260px; width:520px; height:520px; border-radius:50%; background:radial-gradient(closest-side,color-mix(in srgb,var(--accent) 14%,transparent),transparent); opacity:0; z-index:-1; pointer-events:none; transition:opacity var(--dur-base) var(--ease-out),transform var(--dur-quick) var(--ease-out); }
@media (hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference) { html:not([data-motion=paused]) [data-form-lamp] { display:block; } form:is(:hover,:focus-within) > [data-form-lamp] { opacity:1; } }
/* Crop marks around the focused field. */
[data-control]::before { --a:linear-gradient(var(--accent),var(--accent)); content:''; position:absolute; inset:-7px; pointer-events:none; opacity:0; transform:scale(1.03); transition:opacity var(--dur-quick),transform var(--dur-base) var(--ease-out);
  background:var(--a) 0 0/12px 1.5px,var(--a) 0 0/1.5px 12px,var(--a) 100% 0/12px 1.5px,var(--a) 100% 0/1.5px 12px,var(--a) 0 100%/12px 1.5px,var(--a) 0 100%/1.5px 12px,var(--a) 100% 100%/12px 1.5px,var(--a) 100% 100%/1.5px 12px; background-repeat:no-repeat; }
[data-control]:focus-within::before { opacity:1; transform:none; }`;

/** Adds the rules once; the home page can come and go. */
function dress() {
  if (document.head.querySelector('style[data-contact-details]')) return;
  const style = document.createElement('style');
  style.dataset.contactDetails = ''; style.textContent = RULES;
  document.head.append(style);
}

/** The form's drafting lamp follows a fine pointer over the sheet, or sits on the focused field. Only its own transform is written, at most once a frame. */
export function formLamp(sheet: HTMLFormElement): () => void {
  dress();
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
