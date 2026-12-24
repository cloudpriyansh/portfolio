// The years roll back. A giant outlined year stands behind the Journey and turns from now to 2021 like a counter,
// at the same points of the page as the survey tag that rides the rail (globals.css "Journey": --e1, --e2), so the two
// always read the same. It spins up out of blank as the section arrives. Transforms only; nothing runs while the page
// rests, and no digit ever rests half turned. Without scroll timelines, with reduced motion or while paused there is no year: the scale shows the span.
import { EASE } from '../motion-tokens';

type Cleanup = () => void;
const FIRST = 2021, JOINED = 2023;
/** Rows a wheel spins through before it shows the current year. */
const SPIN = [3, 4, 5, 6];
const ROW = .96; // em, one digit's window

export function rollYears(stopped: () => boolean): Cleanup {
  const section = document.getElementById('experience');
  const [first, second] = Array.from(section?.querySelectorAll<HTMLElement>('.timeline-entry') ?? []);
  if (!section || !second || !('ViewTimeline' in window) || !('rangeStart' in Animation.prototype)) return () => {};
  const Timeline = (window as unknown as { ViewTimeline: new (options: { subject: Element; inset?: unknown }) => AnimationTimeline }).ViewTimeline;
  let clear: Cleanup = () => {};

  const setup = () => {
    clear(); clear = () => {};
    if (stopped()) return;
    // The tag's own first reading: the page may be older than the visitor's calendar.
    const now = Number(section.querySelector('.survey-roll')?.textContent?.match(/20\d\d/)?.[0]) || new Date().getFullYear();
    const years = Array.from({ length: now - FIRST + 1 }, (_, i) => String(now - i));
    const layer = document.createElement('div');
    layer.setAttribute('aria-hidden', 'true');
    layer.dataset.years = '';
    layer.style.position = 'absolute'; // never a row of the section's grid, not even for a frame
    layer.className = 'pointer-events-none absolute inset-x-0 bottom-0 top-[72px] z-[-1] select-none [container-type:inline-size] [overflow-anchor:none]';
    // Each wheel: a window, then a strip that spins up, then one that counts. The fill is solid and painted over the
    // outline's inner half, which hides the joins inside a 2.
    layer.innerHTML = `<div class="sticky flex justify-center gap-[.03em] font-heading font-extrabold leading-none tabular-nums [font-size:min(35cqw,66vh)] [mask-image:linear-gradient(transparent,#000_11%,#000_89%,transparent)]" style="height:${ROW}em;top:calc(52vh - ${ROW / 2}em);color:color-mix(in srgb,var(--accent) 4%,var(--bg));paint-order:stroke fill;-webkit-text-stroke:2px color-mix(in srgb,var(--accent) 20%,var(--bg))">${
      [0, 1, 2, 3].map(place => {
        const digits = years.map(value => value[place]), still = digits.every(digit => digit === digits[0]);
        const wheel = [...Array.from({ length: SPIN[place] }, (_, i) => i ? String((Number(digits[0]) + SPIN[place] - i) % 10) : ''), ...(still ? digits.slice(0, 1) : digits)];
        return `<span class="block h-full overflow-clip"><span class="block" data-wheel="${place}"><span class="block">${wheel.map(digit => `<span class="block text-center" style="height:${ROW}em;line-height:${ROW}em">${digit}</span>`).join('')}</span></span></span>`;
      }).join('')}</div>`;
    section.style.isolation = 'isolate'; section.style.position = 'relative'; // its own ground, whether or not the page is rendered whole
    section.prepend(layer);

    const inset = '0px';
    /** How far along a stretch of the page is: read from a scroll timeline, so nothing is measured while scrolling. */
    const probe = (subject: Element, rangeStart: string, rangeEnd: string) => {
      const animation = subject.animate(null, { timeline: new Timeline({ subject, inset }), rangeStart, rangeEnd, fill: 'both' } as KeyframeAnimationOptions);
      return { animation, at: () => animation.effect?.getComputedTiming().progress ?? null };
    };
    const arrived = probe(section, 'cover 0vh', 'cover 100vh');
    const one = probe(first, 'cover 45vh', 'cover calc(100% - 55vh)'), two = probe(second, 'cover 45vh', 'cover calc(100% - 55vh)');
    const wheels = Array.from(layer.querySelectorAll<HTMLElement>('[data-wheel]')), counter = wheels[3].firstElementChild as HTMLElement;
    const up = (rows: number) => `translateY(${(-rows * ROW).toFixed(3)}em)`;
    let frame = 0, spun = false, row = -1;
    // The page decides which year it is, at the very points where the tag changes; the wheel then always finishes its turn.
    const read = () => {
      frame = 0;
      const here = arrived.at(), a = one.at(), b = two.at();
      // It spins up once a third of the screen shows the section, and is put back only when the section has left.
      if (here !== null && spun !== here > (spun ? .01 : .34)) {
        spun = !spun;
        wheels.forEach((wheel, place) => { wheel.style.transition = spun ? `transform ${1000 + place * 130}ms ${EASE.out}` : 'none'; wheel.style.transform = spun ? up(SPIN[place]) : ''; });
      }
      if (a === null || b === null) return;
      const next = Math.min(years.length - 1, Math.floor(a * (now - JOINED) + 1e-6) + Math.floor(b * 2 + 1e-6));
      if (next === row) return;
      counter.style.transition = row < 0 ? 'none' : `transform 460ms ${EASE.out}`;
      counter.style.transform = up(row = next);
    };
    const ask = () => { frame ||= requestAnimationFrame(read); };
    // Elsewhere on the page scrolling costs nothing.
    const near = new IntersectionObserver(entries => {
      if (entries[entries.length - 1].isIntersecting) addEventListener('scroll', ask, { passive: true }); else removeEventListener('scroll', ask);
      ask();
    }, { rootMargin: '10% 0px' });
    near.observe(section);
    // The page can also move under a resting reader: another section draws for the first time, or the window changes.
    const moved = new ResizeObserver(ask);
    moved.observe(document.getElementById('main') ?? section); moved.observe(first);
    void two.animation.ready.then(ask, () => {});
    clear = () => {
      near.disconnect(); removeEventListener('scroll', ask); moved.disconnect(); cancelAnimationFrame(frame);
      [arrived, one, two].forEach(({ animation }) => animation.cancel());
      layer.remove(); section.style.isolation = section.style.position = '';
    };
  };
  setup();
  const prefs = new MutationObserver(setup);
  prefs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] });
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  reduce.addEventListener('change', setup);
  return () => { prefs.disconnect(); reduce.removeEventListener('change', setup); clear(); };
}
