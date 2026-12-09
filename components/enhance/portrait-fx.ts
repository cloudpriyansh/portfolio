// Hero portrait effects, loaded after the page is interactive:
// - a blueprint scan sweeps the photo once, then every 12 s while the hero is
//   on screen, and when the pointer comes back after a pause. The line art (a
//   mask) is only fetched here, with the blueprint plate it prints behind the
//   arch on the first pass.
// - the portrait layers drift at different depths with the pointer.
// Never runs with reduced motion or while motion is paused.

const SCAN_GAP = 6000, SCAN_EVERY = 12000;

/** Starts the scan and parallax on `portrait` inside `hero`. Returns a cleanup function. */
export function startPortraitFx(hero: HTMLElement, portrait: HTMLElement): () => void {
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const stopped = () => reduce.matches || root.dataset.motion === 'paused';
  let lastScan = -Infinity, frame = 0, timer = 0, visible = true, cancelled = false;
  let x = 0, y = 0, tx = 0, ty = 0;

  const scan = () => {
    if (stopped() || cancelled || performance.now() - lastScan < SCAN_GAP) return;
    lastScan = performance.now();
    portrait.classList.remove('is-scanning');
    void portrait.offsetWidth; // restart the CSS animation
    portrait.classList.add('is-scanning');
  };
  const scanEnd = (event: AnimationEvent) => { if (event.animationName === 'scan-band') portrait.classList.remove('is-scanning'); };
  const repeat = () => {
    clearTimeout(timer);
    timer = window.setTimeout(() => { if (visible && !document.hidden) scan(); repeat(); }, SCAN_EVERY);
  };

  // Fetch and decode both masks first, so the band never sweeps across nothing.
  const decode = (src: string) => { const image = new Image(); image.src = src; return image.decode().catch(() => {}); };
  void Promise.all([decode('/hero/portrait-lines.webp'), decode('/hero/portrait-plate.webp')]).then(() => {
    if (cancelled) return;
    portrait.classList.add('fx-ready');
    requestAnimationFrame(scan);
    repeat();
  });

  const step = () => {
    x += (tx - x) * .08; y += (ty - y) * .08;
    portrait.style.setProperty('--px', x.toFixed(3));
    portrait.style.setProperty('--py', y.toFixed(3));
    frame = Math.abs(tx - x) + Math.abs(ty - y) > .001 ? requestAnimationFrame(step) : 0;
  };
  const kick = () => { if (!frame) frame = requestAnimationFrame(step); };
  const onMove = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse' || !fine.matches || stopped()) return;
    const box = portrait.getBoundingClientRect();
    const half = Math.max(box.width, 1);
    tx = Math.max(-1, Math.min(1, (event.clientX - (box.left + box.width / 2)) / half));
    ty = Math.max(-1, Math.min(1, (event.clientY - (box.top + box.height / 2)) / half));
    kick();
  };
  const onLeave = () => { tx = ty = 0; kick(); };
  const onEnter = (event: PointerEvent) => { if (event.pointerType === 'mouse') scan(); };
  const view = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
  const prefs = new MutationObserver(() => { if (stopped()) { tx = ty = 0; kick(); portrait.classList.remove('is-scanning'); } });

  hero.addEventListener('pointermove', onMove, { passive: true });
  hero.addEventListener('pointerleave', onLeave);
  portrait.parentElement?.addEventListener('pointerenter', onEnter);
  portrait.addEventListener('animationend', scanEnd);
  prefs.observe(root, { attributes: true, attributeFilter: ['data-motion'] });
  view.observe(portrait);

  return () => {
    cancelled = true;
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    view.disconnect();
    hero.removeEventListener('pointermove', onMove);
    hero.removeEventListener('pointerleave', onLeave);
    portrait.parentElement?.removeEventListener('pointerenter', onEnter);
    portrait.removeEventListener('animationend', scanEnd);
    prefs.disconnect();
    portrait.classList.remove('fx-ready', 'is-scanning');
    portrait.style.removeProperty('--px');
    portrait.style.removeProperty('--py');
  };
}
