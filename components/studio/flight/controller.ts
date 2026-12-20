import { motionReduced } from '../../tour/motion';
import { saveData } from '../hooks';
import { cue } from '../sound';
import { clamp, mix, type FilmCue } from './course';
import { pageRoute, type Guide } from './route';
import { makePaper } from './paper';

const wrap = (n: number) => Math.atan2(Math.sin(n), Math.cos(n));

function ripple() {
  const lifted = new Map<HTMLElement, number>();
  return (strip?: HTMLElement, x = 0, y = 0) => {
    const nearby = new Map<HTMLElement, number>();
    strip?.querySelectorAll('button').forEach((button) => {
      const r = button.getBoundingClientRect();
      const distance = Math.hypot(x - r.left - r.width / 2, y - r.top - r.height / 2);
      const amount = clamp(1 - distance / 139);
      if (amount) nearby.set(button, amount);
    });
    lifted.forEach((_, b) => {
      if (!nearby.has(b)) {
        b.style.removeProperty('translate');
        b.style.removeProperty('rotate');
        lifted.delete(b);
      }
    });
    nearby.forEach((amount, b) => {
      if (lifted.get(b) === amount) return;
      b.style.translate = '0 ' + (-15 * amount).toFixed(1) + 'px';
      b.style.rotate = (-7 * amount).toFixed(1) + 'deg';
      lifted.set(b, amount);
    });
  };
}

// One piece of paper. Reparent it at the two depth changes so native stacking
// lets it pass behind the portrait and the canvas without duplicating either.
export function startFlight(hero: HTMLElement) {
  const work = document.querySelector<HTMLElement>('.work-studio');
  const dock = document.querySelector<HTMLElement>('[data-paper-dock]');
  if (!work || !dock) return () => {};
  const form = dock.closest('form')!;
  const html = document.documentElement;
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const { root, place, clear } = makePaper();
  const route = pageRoute(hero, work, dock),
    react = ripple();
  const start = performance.now();
  let flight: FilmCue = { id: 'urecruits', next: 'growstack', t: 0, mix: 0, intro: 0, still: false };
  let guide: Guide | undefined,
    guideTarget = 0,
    launch = 0;
  let tick = 0,
    previousTime = 0,
    previousX = 0,
    previousY = 0,
    heading = -0.6,
    target = -0.6,
    bank = 0,
    speed = 0;
  let folding = scrollY < 24,
    rolling = false,
    landed = false;
  function queue() {
    if (!tick && !document.hidden) tick = requestAnimationFrame(draw);
  }
  function hide() {
    root.remove();
    clear();
    react();
    delete html.dataset.flight;
    previousTime = 0;
    speed = bank = 0;
  }
  function draw(now: number) {
    tick = 0;
    if (document.hidden || motionReduced() || saveData()) {
      hide();
      folding = false;
      launch = 0;
      return;
    }
    if (html.dataset.touring === 'paused' && !launch) return;
    if (launch && (now - launch >= 1720 || (form.dataset.messageState !== 'success' && now - launch > 100)))
      launch = 0;
    const sent = launch ? clamp((now - launch) / 1720) : null;
    const entrance = folding ? clamp((now - start - 110) / 1120) : 1;
    if (entrance === 1 || scrollY > 28) folding = false;
    const dt = Math.max(1, Math.min(64, now - previousTime));
    const alpha = 1 - Math.exp(-dt / 58);
    // Some narration modes report only word boundaries. Ease those larger
    // steps while still using the film clock directly inside the project stage.
    if (guide && guide.id !== 'work' && guide.progress !== guideTarget) {
      guide.progress =
        Math.abs(guideTarget - guide.progress) < 0.0005 ? guideTarget : mix(guide.progress, guideTarget, alpha);
      queue();
    }
    const pose = route(flight, guide, entrance, sent);
    if (!pose) {
      hide();
      return;
    }
    const {
      at: [x, y, size],
      parent = document.body,
      roll = 0,
      letter = 0,
      fold = 1,
    } = pose;
    const local = parent !== document.body;
    const r = local ? parent.getBoundingClientRect() : null;
    const dx = x - previousX,
      dy = y - previousY;
    const dist = Math.hypot(dx, dy);
    const jump = !previousTime || dist > Math.max(innerWidth * 0.49, innerHeight * 0.59);
    if (pose.heading !== undefined) target = pose.heading;
    else if (!jump && dist > 0.32) target = Math.atan2(dy, dx);
    else if (jump) target = x > innerWidth * 0.5 ? -2.55 : -0.59;
    const turn = wrap(target - heading);
    heading = jump || fold === 0 ? target : wrap(heading + turn * alpha);
    const velocity = jump ? 0 : clamp((dist / dt) * 0.66);
    bank = mix(bank, Math.max(-0.73, Math.min(0.73, turn * 1.5)) * velocity, alpha);
    speed = mix(speed, velocity, alpha);
    if (jump || parent !== root.parentElement) clear();
    previousX = x;
    previousY = y;
    previousTime = now;
    const barrel = roll > 0.12 && roll < Math.PI * 1.95;
    if (!jump && barrel && !rolling) cue('wind');
    if (!jump && letter === 1 && !landed) cue('paper');
    rolling = barrel;
    landed = letter === 1;
    const scale = r && r.width ? parent.offsetWidth / r.width : 1;
    react(pose.strip, x, y);
    if (root.parentElement !== parent) {
      if (local) parent.prepend(root);
      else parent.append(root);
    }
    if (!html.hasAttribute('data-flight')) html.dataset.flight = '';
    root.classList.toggle('is-local', local);
    root.classList.toggle('is-behind', !!pose.behind);
    root.classList.toggle('is-sent', sent !== null);
    root.classList.toggle('is-cruising', fold === 1 && sent === null);
    root.style.clipPath = pose.cutout || '';
    place(
      (x - (r?.left || 0)) * scale,
      (y - (r?.top || 0)) * scale,
      size * scale,
      heading,
      bank + roll,
      fold,
      letter,
      now,
      speed * fold,
    );
    // Sleep when the fold and inertial banking have settled. Idle lift is CSS.
    if (
      folding ||
      (sent !== null && sent < 1) ||
      speed > 0.003 ||
      Math.abs(bank) > 0.003 ||
      Math.abs(turn) > 0.003
    )
      queue();
  }
  const abort = new AbortController();
  const opts = { signal: abort.signal, passive: true };
  window.addEventListener('scroll', queue, opts);
  window.addEventListener('resize', queue, opts);
  document.addEventListener('visibilitychange', queue, opts);
  media.addEventListener('change', queue, opts);
  work.addEventListener(
    'portfolio:film-frame',
    (e) => {
      flight = (e as CustomEvent<FilmCue>).detail;
      queue();
    },
    opts,
  );
  window.addEventListener(
    'portfolio:flight-guide',
    (e) => {
      const next = (e as CustomEvent<Guide>).detail;
      if (next.id !== guide?.id) guide = { ...next };
      guideTarget = next.progress;
      queue();
    },
    opts,
  );
  window.addEventListener(
    'portfolio:tour-end',
    () => {
      guide = undefined;
      queue();
    },
    opts,
  );
  window.addEventListener(
    'portfolio:message-sent',
    () => {
      launch = performance.now();
      queue();
    },
    opts,
  );
  const watch = new MutationObserver(queue);
  watch.observe(html, { attributeFilter: ['data-motion', 'data-tour', 'data-touring'] });
  watch.observe(form, { attributeFilter: ['data-message-state'] });
  watch.observe(work, { attributeFilter: ['class', 'data-static'] });
  const resize = new ResizeObserver(queue);
  for (const element of [document.body, work, form, hero]) resize.observe(element);
  queue();
  return () => {
    abort.abort();
    watch.disconnect();
    resize.disconnect();
    cancelAnimationFrame(tick);
    hide();
  };
}
