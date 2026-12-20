import { useLayoutEffect, useRef, useState } from 'react';
import type { WorkItem } from '@/lib/scenes';
import { motionReduced } from '../../tour/motion';
import { cue } from '../sound';
import { saveData } from '../hooks';
import { readTime, fit, toTime, clipPosition, span } from './sequence';
import type { director, Frame } from './render';

type View = { index: number; step: number };
type Control = { jump: (index: number, t: number, instant?: boolean) => void };
export type Guide = { slug: string; progress: number; mode?: string };

// Native scrolling, buttons and narration all address the same timeline.
export function useFilm(items: WorkItem[], archive: boolean) {
  const root = useRef<HTMLDivElement>(null),
    stage = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  const controls = useRef<Control | null>(null);
  const [view, change] = useState<View>({ index: 0, step: 0 });
  const last = useRef(0);
  useLayoutEffect(() => {
    if (archive) return;
    const host = root.current!,
      box = stage.current!,
      target = canvas.current!;
    const html = document.documentElement,
      media = matchMedia('(prefers-reduced-motion: reduce)');
    const count = items.length,
      max = span(count);
    let frame = 0,
      active = false,
      dead = false,
      loading = false,
      dirty = true,
      still = motionReduced() || saveData();
    let projection: ReturnType<typeof director> | undefined;
    let serial = '',
      was = '',
      previous = -1,
      guide: Guide | undefined;
    let travel = 0,
      top = 0,
      height = 0;
    let manualT = last.current || toTime(0, 1);
    function measure() {
      travel = (host.offsetHeight - box.offsetHeight) / max;
      height = box.offsetHeight;
      const offset = parseFloat(getComputedStyle(host).getPropertyValue('--rail')) || 0;
      top = host.getBoundingClientRect().top + scrollY - offset;
      projection?.resize();
      dirty = true;
    }
    function invalidate() {
      dirty = true;
      queue();
    }
    function queue() {
      if (!dead && !frame && !document.hidden) frame = requestAnimationFrame(render);
    }
    let previousFrame = 0,
      playhead = 0;
    function render(now: number) {
      frame = 0;
      if ((!active && !guide) || document.hidden) return;
      const dist = scrollY - top;
      let pos = still || travel <= 1 ? manualT : clipPosition(dist / travel, count);
      let intro = still || travel < 1 ? 1 : fit(1 + dist / (height * 0.54));
      if (guide) {
        const slug = guide.slug;
        const n = items.findIndex((i) => i.id === slug);
        if (n >= 0) pos = toTime(n, still ? 1 : guide.progress);
        intro = guide.mode === 'intro' && !still ? 0 : 1;
      }
      // Smooth wheel notches in time units. Narration, large seeks and still frames are exact.
      const dt = previousFrame ? now - previousFrame : Infinity;
      previousFrame = now;
      if (!guide && !still && travel > 1 && dt < 150 && Math.abs(pos - playhead) < 0.36) {
        const delta = pos - playhead;
        if (Math.abs(delta) > 0.0002) {
          pos -= delta * Math.exp(-dt / 46);
          queue();
        }
      }
      playhead = pos;
      const { index, n, progress, transition } = readTime(pos, count);
      const id = items[n].id,
        next = items[(n + 1) % count].id;
      const t = transition >= 0.5 ? 0 : progress;
      const step = t < 0.31 ? 0 : t < 0.7 ? 1 : 2;
      const key = index + '-' + step;
      if (key !== was) {
        was = key;
        change({ index, step });
      }
      const stamp = [id, progress.toFixed(4), transition.toFixed(4), intro.toFixed(4), still].join('/');
      if (!dirty && stamp === serial) return;
      dirty = false;
      serial = stamp;
      last.current = pos;
      const reveal = fit((intro - 0.7) / 0.29);
      box.style.setProperty('--reveal', String(reveal));
      box.style.setProperty('--fill', String(t));
      box.style.setProperty('--pan', String(progress));
      box.style.setProperty('--bend', String(Math.sin(Math.PI * transition)));
      if (previous !== index) {
        if (previous >= 0 && Math.abs(index - previous) === 1 && !still && active && !guide) cue('paper');
        previous = index;
        box.dataset.project = items[index].id;
      }
      const f: Frame = { id, next, t: progress, mix: transition, intro, still };
      projection?.render(f);
      // The paper plane uses the same time as the illustration, including narrated seeks.
      box.dispatchEvent(new CustomEvent('portfolio:film-frame', { bubbles: true, detail: f }));
    }
    function init() {
      if (loading) return;
      loading = true;
      void import('./render')
        .then(({ director }) => {
          if (dead) return;
          projection = director(target, items, invalidate, !still);
          measure();
          box.dataset.loaded = '';
          queue();
        })
        .catch(() => {
          loading = false;
          delete box.dataset.loaded;
        });
    }
    function jump(index: number, t: number, instant = false) {
      guide = undefined;
      measure();
      const time = toTime((index + count) % count, t);
      manualT = time;
      if (html.dataset.tour || still || travel < 1) {
        invalidate();
        return;
      }
      const y = top + travel * time;
      scrollTo({ top: y, behavior: instant || Math.abs(y - scrollY) > 1.4 * innerHeight ? 'instant' : 'smooth' });
      queue();
    }
    controls.current = { jump };
    const show = (e: Event) => {
      const detail = (e as CustomEvent<Guide>).detail;
      if (!detail || !items.some((i) => i.id === detail.slug)) return;
      guide = detail;
      init();
      queue();
    };
    function release() {
      const inFrame = box.getBoundingClientRect();
      const shouldPin = !!guide && inFrame.top < innerHeight * 0.48 && inFrame.bottom > innerHeight * 0.35;
      guide = undefined;
      measure();
      if (shouldPin) manualT = last.current;
      if (shouldPin && !still && travel > 1) scrollTo({ top: top + last.current * travel, behavior: 'instant' });
      invalidate();
    }
    function pref() {
      const next = motionReduced() || saveData();
      // Keep the same project (or the same point on the page below it) as scroll distance changes.
      const flip = next !== still && !html.dataset.tour;
      const past = scrollY - top - travel * max;
      const inScene = active && scrollY >= top - 40;
      if (next !== still) {
        const { index, progress } = readTime(last.current, count);
        manualT = toTime(index, Math.min(1, progress));
        still = next;
      }
      host.toggleAttribute('data-static', still);
      measure();
      if (flip && past > 1) scrollTo({ top: top + travel * max + past, behavior: 'instant' });
      else if (flip && inScene) scrollTo({ top: top + manualT * travel, behavior: 'instant' });
      invalidate();
    }
    const resize = new ResizeObserver(() => {
      measure();
      queue();
    });
    resize.observe(host);
    resize.observe(box);
    resize.observe(target);
    resize.observe(document.body);
    const proximity = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) init();
      },
      { rootMargin: '950px' },
    );
    proximity.observe(host);
    const onScreen = new IntersectionObserver(([e]) => {
      active = e.isIntersecting;
      if (active) {
        previousFrame = 0;
        measure();
        queue();
      }
    });
    onScreen.observe(host);
    const prefs = new MutationObserver(pref);
    prefs.observe(html, { attributes: true, attributeFilter: ['data-tour', 'data-motion'] });
    const update = () => {
      if (active && !guide) queue();
    };
    const takeover = () => {
      if (guide) manualT = last.current;
    };
    media.addEventListener('change', pref);
    addEventListener('portfolio:show-project', show);
    addEventListener('portfolio:tour-end', release);
    addEventListener('portfolio:takeover', takeover);
    addEventListener('scroll', update, { passive: true });
    document.addEventListener('visibilitychange', invalidate);
    void document.fonts.ready.then(invalidate);
    pref();
    return () => {
      dead = true;
      controls.current = null;
      projection?.destroy();
      cancelAnimationFrame(frame);
      delete box.dataset.loaded;
      resize.disconnect();
      proximity.disconnect();
      onScreen.disconnect();
      prefs.disconnect();
      media.removeEventListener('change', pref);
      removeEventListener('portfolio:show-project', show);
      removeEventListener('portfolio:tour-end', release);
      removeEventListener('portfolio:takeover', takeover);
      removeEventListener('scroll', update);
      document.removeEventListener('visibilitychange', invalidate);
    };
  }, [archive, items]);
  return { root, stage, canvas, controls, last, ...view };
}
