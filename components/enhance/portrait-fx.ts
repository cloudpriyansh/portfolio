// Hero portrait effects, loaded once the hero entrance has finished:
// - `print()` prints the blueprint plate behind the arch once (called after the
//   WebGL sheet has inked in, so the two never run together). Its line art is
//   only fetched here.
// - the portrait layers drift at different depths with the pointer;
// - a drafting crosshair replaces the cursor: guide lines snapped to the 24px
//   sheet grid, an X/Y read-out and a dimension line to the nearest ring. It is
//   drawn inside the portrait, above the photo and below the tags, so it never
//   runs over their labels; its box is moved to cover the whole stage;
// - the orbit's dot turns to point at the pointer, and rests at the top when it leaves;
// - while a fine pointer is over the hero, `.hero[data-live]` lets the dotted ring turn.
//   Leaving, scrolling away or pausing freezes them where they are.
// Pointer work is transforms only, batched into one animation frame, and stops
// when the pointer rests. Never runs with reduced motion or while motion is paused.
import '../lazy-tailwind.css';
import { LERP } from '../motion-tokens';

const GRID = 24;
/** Ring radii in % of the portrait width (dots, orbit, dial ticks); the ring centre sits 63% down it. */
const RINGS = [45, 54, 62.4];
const pad = (value: number) => String(Math.max(0, Math.round(value))).padStart(4, '0');

const CROSSHAIR = `
<i data-h class="absolute left-0 top-0 h-px w-full bg-[color-mix(in_srgb,var(--draft)_70%,transparent)] [mask-image:linear-gradient(90deg,transparent,#000_14%,#000_86%,transparent)] will-change-transform"></i>
<i data-v class="absolute left-0 top-0 h-full w-px bg-[color-mix(in_srgb,var(--draft)_70%,transparent)] [mask-image:linear-gradient(transparent,#000_12%,#000_88%,transparent)] will-change-transform"></i>
<i data-dim class="absolute left-0 top-0 h-px w-px origin-left bg-[var(--draft)] opacity-60 will-change-transform"></i>
<i data-end class="absolute left-0 top-0 -mt-[4.5px] h-[9px] w-px bg-[var(--draft)] opacity-80 will-change-transform"></i>
<i data-box class="absolute left-0 top-0 -ml-[5px] -mt-[5px] h-[11px] w-[11px] border border-solid border-[var(--draft)] will-change-transform"></i>
<output data-read class="absolute left-0 top-0 whitespace-nowrap rounded-[4px] border border-solid border-line bg-[color-mix(in_srgb,var(--surface)_90%,transparent)] px-1.5 py-[3px] font-mono text-[10.5px] leading-none tracking-[.4px] text-muted tabular-nums [contain:layout_style] will-change-transform"></output>
<b data-gap class="absolute left-0 top-0 font-mono text-[10px] font-semibold leading-none tracking-[.4px] text-[var(--draft)] tabular-nums will-change-transform"></b>`;

export type PortraitFx = { stop: () => void; print: () => void };

/** Starts the parallax, crosshair and live rings on `portrait` inside `hero`. */
export function startPortraitFx(hero: HTMLElement, portrait: HTMLElement): PortraitFx {
  const root = document.documentElement;
  const stage = portrait.closest<HTMLElement>('.hero-stage') ?? hero;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const stopped = () => reduce.matches || root.dataset.motion === 'paused';
  const orbit = portrait.querySelector<HTMLElement>('.ring-orbit .ring-spin');
  let frame = 0, cancelled = false, onScreen = true, inside = false;
  // The orbit's dot points at the pointer; both angles in degrees, 0 at the top.
  let angle = 0, aim = 0;
  if (orbit) orbit.style.animation = 'none';
  let x = 0, y = 0, tx = 0, ty = 0;
  let pointer: { x: number; y: number } | null = null;
  let cx = -1, cy = -1;

  // The plate prints once, after its art has been fetched and decoded.
  let printed = false;
  const print = () => {
    if (printed || cancelled) return;
    printed = true;
    const image = new Image();
    image.src = '/hero/portrait-plate.webp';
    void image.decode().catch(() => {}).then(() => { if (!cancelled) portrait.classList.add('fx-ready'); });
  };

  const crosshair = document.createElement('div');
  crosshair.setAttribute('aria-hidden', 'true');
  crosshair.className = 'pointer-events-none absolute z-[1] opacity-0 transition-opacity duration-[var(--dur-quick)] ease-[var(--ease-out)]';
  crosshair.innerHTML = CROSSHAIR;
  const part = <T extends HTMLElement>(name: string) => crosshair.querySelector<T>(`[data-${name}]`)!;
  const [h, v, dim, end, box, read, gap] = ['h', 'v', 'dim', 'end', 'box', 'read', 'gap'].map(name => part(name));
  portrait.insertBefore(crosshair, portrait.querySelector('.portrait-tags'));
  // The crosshair box covers the stage: the portrait's layout offset in it, negated (layout only changes on resize).
  // The tags' boxes (stage px) too, so the read-out can sit clear of them.
  let tags: DOMRect[] = [];
  const cover = () => {
    Object.assign(crosshair.style, { left: `${-portrait.offsetLeft}px`, top: `${-portrait.offsetTop}px`, width: `${stage.clientWidth}px`, height: `${stage.clientHeight}px` });
    const origin = stage.getBoundingClientRect();
    tags = Array.from(portrait.querySelectorAll('.portrait-tags li'), tag => { const box = tag.getBoundingClientRect(); return new DOMRect(box.x - origin.x - 8, box.y - origin.y - 8, box.width + 16, box.height + 16); });
  };
  const showCrosshair = (on: boolean) => { if (on && !crosshair.style.opacity) cover(); crosshair.style.opacity = on ? '1' : ''; };

  const setLive = (on: boolean) => { if (on) hero.dataset.live = ''; else delete hero.dataset.live; };
  const sync = () => setLive(inside && onScreen && fine.matches && !stopped() && !document.hidden);

  const paintCrosshair = () => {
    if (!pointer) return;
    const heroBox = hero.getBoundingClientRect(), stageBox = stage.getBoundingClientRect(), art = portrait.getBoundingClientRect();
    // Snap to the WebGL sheet: lines every 24px from the hero's corner, drifting 90px over the hero's height.
    const drift = Math.max(0, Math.min(1, -heroBox.top / Math.max(1, heroBox.height))) * 90;
    const gx = Math.round((pointer.x - heroBox.left) / GRID) * GRID;
    const gy = Math.round((pointer.y - heroBox.top + drift) / GRID) * GRID - drift;
    const sx = heroBox.left + gx - stageBox.left, sy = heroBox.top + gy - stageBox.top;
    if (cx < 0) { cx = sx; cy = sy; }
    cx += (sx - cx) * LERP * 2.5; cy += (sy - cy) * LERP * 2.5;
    if (Math.abs(sx - cx) < .3) cx = sx;
    if (Math.abs(sy - cy) < .3) cy = sy;
    h.style.transform = `translate3d(0,${cy.toFixed(1)}px,0)`;
    v.style.transform = `translate3d(${cx.toFixed(1)}px,0,0)`;
    box.style.transform = `translate3d(${cx.toFixed(1)}px,${cy.toFixed(1)}px,0)`;
    read.textContent = `X ${pad(gx)} · Y ${pad(gy + drift)}`;
    // The read-out (about 120 × 18) goes below right of the cross, else the first corner clear of the tags and the stage edge.
    const spots: [number, number][] = [[cx + 12, cy + 12], [cx - 132, cy + 12], [cx + 12, cy - 30], [cx - 132, cy - 30]];
    const [rx, ry] = spots.find(([sx, sy]) => sx > 0 && sx + 124 < stageBox.width && !tags.some(tag => sx < tag.right && sx + 124 > tag.left && sy < tag.bottom && sy + 20 > tag.top)) ?? spots[cx > stageBox.width - 150 ? 1 : 0];
    read.style.transform = `translate3d(${rx.toFixed(1)}px,${ry.toFixed(1)}px,0)`;
    // Dimension line from the crosshair to the nearest ring, along the radius.
    const ox = art.left + art.width / 2 - stageBox.left, oy = art.top + art.width * .63 - stageBox.top;
    const dx = cx - ox, dy = cy - oy, distance = Math.hypot(dx, dy) || 1;
    const radius = RINGS.map(r => r * art.width / 100).reduce((best, r) => Math.abs(r - distance) < Math.abs(best - distance) ? r : best);
    const length = radius - distance, angle = Math.atan2(dy, dx);
    const ex = ox + Math.cos(angle) * radius, ey = oy + Math.sin(angle) * radius;
    const near = Math.abs(length) > 6 && Math.abs(length) < art.width * .4;
    dim.style.opacity = end.style.opacity = gap.style.opacity = near ? '' : '0';
    if (near) {
      const degrees = (angle * 180) / Math.PI + (length < 0 ? 180 : 0);
      dim.style.transform = `translate3d(${cx.toFixed(1)}px,${cy.toFixed(1)}px,0) rotate(${degrees.toFixed(2)}deg) scaleX(${Math.abs(length).toFixed(1)})`;
      end.style.transform = `translate3d(${ex.toFixed(1)}px,${ey.toFixed(1)}px,0) rotate(${((angle * 180) / Math.PI).toFixed(2)}deg)`;
      gap.textContent = `Δ ${Math.round(Math.abs(length))}`;
      gap.style.transform = `translate3d(${((cx + ex) / 2 + 8).toFixed(1)}px,${((cy + ey) / 2 - 14).toFixed(1)}px,0)`;
    }
    return Math.abs(sx - cx) + Math.abs(sy - cy) > .3;
  };

  const step = () => {
    frame = 0;
    x += (tx - x) * LERP; y += (ty - y) * LERP;
    if (Math.abs(tx - x) + Math.abs(ty - y) < .001) { x = tx; y = ty; }
    portrait.style.setProperty('--px', x.toFixed(3));
    portrait.style.setProperty('--py', y.toFixed(3));
    // The short way round, a little slower than the hand.
    const turn = ((aim - angle + 540) % 360 + 360) % 360 - 180;
    angle += Math.abs(turn) < .1 ? turn : turn * LERP * .6;
    if (orbit) orbit.style.rotate = `${angle.toFixed(2)}deg`;
    const moving = paintCrosshair() || x !== tx || y !== ty || Math.abs(turn) >= .1;
    if (moving) frame = requestAnimationFrame(step);
  };
  const kick = () => { if (!frame) frame = requestAnimationFrame(step); };

  const onMove = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse' || !fine.matches || stopped()) return;
    if (!inside) { inside = true; sync(); }
    const art = portrait.getBoundingClientRect();
    const half = Math.max(art.width, 1);
    tx = Math.max(-1, Math.min(1, (event.clientX - (art.left + art.width / 2)) / half));
    ty = Math.max(-1, Math.min(1, (event.clientY - (art.top + art.height / 2)) / half));
    aim = Math.atan2(event.clientX - (art.left + art.width / 2), (art.top + art.width * .63) - event.clientY) * 180 / Math.PI;
    const area = stage.getBoundingClientRect();
    const over = event.clientX >= area.left && event.clientX <= area.right && event.clientY >= area.top && event.clientY <= area.bottom;
    pointer = over ? { x: event.clientX, y: event.clientY } : null;
    if (!over) cx = cy = -1;
    showCrosshair(over);
    kick();
  };
  const onLeave = () => { inside = false; tx = ty = aim = 0; pointer = null; cx = cy = -1; showCrosshair(false); sync(); kick(); };
  const view = new IntersectionObserver(entries => { onScreen = entries[entries.length - 1].isIntersecting; sync(); });
  const prefs = new MutationObserver(() => { if (stopped()) { tx = ty = aim = 0; pointer = null; showCrosshair(false); kick(); } sync(); });

  hero.addEventListener('pointermove', onMove, { passive: true });
  hero.addEventListener('pointerleave', onLeave);
  document.addEventListener('visibilitychange', sync);
  prefs.observe(root, { attributes: true, attributeFilter: ['data-motion'] });
  view.observe(hero);

  const stop = () => {
    cancelled = true;
    cancelAnimationFrame(frame);
    view.disconnect(); prefs.disconnect();
    hero.removeEventListener('pointermove', onMove);
    hero.removeEventListener('pointerleave', onLeave);
    document.removeEventListener('visibilitychange', sync);
    crosshair.remove();
    setLive(false);
    if (orbit) orbit.style.animation = orbit.style.rotate = '';
    portrait.classList.remove('fx-ready');
    portrait.style.removeProperty('--px');
    portrait.style.removeProperty('--py');
  };
  return { stop, print };
}
