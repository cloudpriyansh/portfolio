// The principles draw themselves (components/principle-art.tsx): once, as the row arrives, their lines are drawn; the
// parts then move with the page: the gears turn in mesh, the three plates come apart, the compass swings on its needle
// and its pencil leaves the arc. No extra scrolling, nothing runs while the page rests, and without scroll timelines,
// with reduced motion or while paused the drawings are simply finished.
import { DUR, EASE } from '../motion-tokens';

type Cleanup = () => void;

export function drawPrinciples(stopped: () => boolean): Cleanup {
  const drawings = Array.from(document.querySelectorAll<SVGSVGElement>('[data-principle]'));
  if (!drawings.length || !('ViewTimeline' in window) || !('rangeStart' in Animation.prototype)) return () => {};
  const Timeline = (window as unknown as { ViewTimeline: new (options: { subject: Element; inset?: unknown }) => AnimationTimeline }).ViewTimeline;
  let animations: Animation[] = [];
  const drawn = new Set<Element>(), pens = new Map<Element, Animation[]>();
  const arrive = new IntersectionObserver(entries => entries.forEach(({ target, isIntersecting }) => {
    if (!isIntersecting) return;
    arrive.unobserve(target); drawn.add(target);
    pens.get(target)?.forEach(pen => pen.play());
  }), { rootMargin: '0px 0px -12% 0px' });
  const clear = () => { arrive.disconnect(); pens.clear(); animations.forEach(animation => animation.cancel()); animations = []; };
  const setup = () => {
    clear();
    if (stopped()) return;
    drawings.forEach(drawing => {
      const timeline = new Timeline({ subject: drawing, inset: '0px' });
      // Ranges are screens of travel from the moment the drawing's top edge enters at the bottom.
      const scrub = (element: Element | null, keyframes: Keyframe[], from: number, to: number) => {
        if (element) animations.push(element.animate(keyframes, { timeline, rangeStart: `cover ${from}vh`, rangeEnd: `cover ${to}vh`, fill: 'both' } as KeyframeAnimationOptions));
      };
      // Whatever is on screen already stays as it is.
      const box = drawing.getBoundingClientRect();
      if (box.top < innerHeight * .88 && box.bottom > 0) drawn.add(drawing);
      if (!drawn.has(drawing)) {
        const lines = Array.from(drawing.querySelectorAll('[pathLength]:not([data-arc])'));
        pens.set(drawing, lines.map((line, i) => {
          const pen = line.animate([{ strokeDasharray: '1 2', strokeDashoffset: 1.03 }, { strokeDasharray: '1 2', strokeDashoffset: 0 }], { duration: DUR.hero, delay: i / lines.length * DUR.enter, easing: EASE.inout, fill: 'backwards' });
          pen.pause();
          animations.push(pen);
          return pen;
        }));
        arrive.observe(drawing);
      }
      drawing.querySelectorAll('[data-late]').forEach(guide => scrub(guide, [{ opacity: 0 }, {}], 30, 44));
      // Meshed wheels turn by their tooth counts, each against its neighbour.
      drawing.querySelectorAll<SVGGElement>('[data-gear]').forEach(gear => scrub(gear, [{ transform: 'rotate(0deg)' }, { transform: `rotate(${(Number(gear.dataset.gear) * 210).toFixed(2)}deg)` }], 0, 116));
      const apart = (name: string, by: number) => scrub(drawing.querySelector(`[data-plate=${name}]`), [{ transform: `translateY(${by}px)`, easing: EASE.inout }, { transform: 'none' }], 32, 58);
      apart('top', 33); apart('low', -33);
      const compass = drawing.querySelector<SVGGElement>('[data-compass]');
      if (compass) {
        scrub(compass, [{ transform: `rotate(${compass.dataset.compass}deg)` }, { transform: 'none' }], 36, 64);
        scrub(drawing.querySelector('[data-arc]'), [{ strokeDasharray: '1 2', strokeDashoffset: 1.03 }, { strokeDasharray: '1 2', strokeDashoffset: 0 }], 36, 64);
        scrub(drawing.querySelector('[data-square]'), [{ transform: 'translateX(16px)', easing: EASE.inout }, { transform: 'none' }], 36, 64);
      }
    });
  };
  setup();
  const prefs = new MutationObserver(setup);
  prefs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] });
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  reduce.addEventListener('change', setup);
  return () => { prefs.disconnect(); reduce.removeEventListener('change', setup); clear(); };
}
