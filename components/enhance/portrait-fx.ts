// A moving ribbon projected onto the space behind the portrait.
// Use one low-resolution surface. Letter transforms are only written when the page scrolls.
import { motionReduced } from '../tour/motion';
import { saveData } from '../studio/hooks';
export function startPortraitFx(hero: HTMLElement, portrait: HTMLElement) {
  const surface = portrait.querySelector<HTMLCanvasElement>('.current-field')!;
  const ctx = surface.getContext('2d');
  const html = document.documentElement;
  const title = hero.querySelector('h1')!;
  const letters = Array.from(title.querySelectorAll<HTMLElement>('.glyph'));
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  let t = 0,
    last = 0,
    frame = 0,
    active = false,
    w = 0,
    h = 0,
    dx = 0,
    dy = 0,
    x = 0,
    y = 0;
  let still = false,
    dark = false,
    travel = 0,
    first = 0,
    amount = -1;
  const clamp = (v: number) => Math.max(0, Math.min(1, v));
  const { sin, cos, PI } = Math;
  function measure() {
    w = surface.clientWidth;
    h = surface.clientHeight;
    const d = Math.min(1.75, devicePixelRatio);
    if (w && h) {
      surface.width = Math.round(w * d);
      surface.height = Math.round(h * d);
      ctx?.setTransform(surface.width / 600, 0, 0, surface.height / 534, surface.width / 2, surface.height * 0.51);
    }
    const rect = title.getBoundingClientRect();
    first = Math.max(0, scrollY + rect.top - 220);
    travel = Math.max(220, rect.height * 0.9);
    amount = -1;
    redraw();
  }
  function split() {
    const p = still || !active ? 0 : clamp((scrollY - first) / travel);
    if (p === amount) return;
    amount = p;
    title.classList.toggle('parting', !!p);
    letters.forEach((l, i) => {
      if (!p) {
        l.style.removeProperty('transform');
        l.style.removeProperty('opacity');
        return;
      }
      const bottom = i >= 8;
      const a = bottom ? i - 12 : i - 3.5;
      const k = clamp((p - (bottom ? 0.13 : 0) - 0.032 * Math.abs(a)) / 0.75);
      const z = k * k;
      l.style.transform =
        'translate(' +
        a * 95 * z +
        '%, ' +
        -z * (65 + 8 * a) +
        '%) rotate(' +
        a * (bottom ? -6 : 6) * z +
        'deg) scale(' +
        (1 + 2.25 * z) +
        ')';
      l.style.opacity = String(1 - clamp((z - 0.05) * 2.08));
    });
  }
  function trace(c: CanvasRenderingContext2D) {
    c.clearRect(-300, -280, 600, 550);
    const phase = t * 0.57 + x * 0.67;
    const ink = c.createLinearGradient(-290, -150, 265, 177);
    const palette = dark
      ? ['#75c6c3', '#cdfaa8', '#def1ff', '#f8b080', '#a3f5dc']
      : ['#176255', '#277b65', '#77a069', '#dd713b', '#995028'];
    palette.forEach((color, i) => ink.addColorStop(i / 4, color));
    const light = c.createRadialGradient(x * 220, y * 180, 0, x * 220, y * 180, 229);
    light.addColorStop(0, dark ? '#83fadb36' : '#ffd77c75');
    light.addColorStop(1, '#76dbc500');
    c.fillStyle = light;
    c.fillRect(-300, -270, 600, 546);
    c.strokeStyle = ink;
    const n = w < 460 ? 30 : 47,
      segments = w < 460 ? 94 : 136;
    const spin = amount * 0.7 + 0.09 * sin(phase);
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1),
        f = u - 0.5;
      c.beginPath();
      c.lineWidth = i % 9 === 0 ? 1.32 : 0.82;
      c.globalAlpha = 0.23 + 0.44 * (1 - Math.abs(f) * 1.43);
      for (let j = 0; j <= segments; j++) {
        const a = (2 * PI * j) / segments,
          twist = a * 3 + phase;
        const z = sin(twist) * 47 + f * 128 * cos(twist + phase * 0.48);
        const radius = 199 + 23 * cos(a * 3 - phase) + f * (72 + 67 * sin(twist)) + 7 * sin(phase + a * 5);
        const k = ((1 + amount * 0.38) * 650) / (650 - z);
        const X = radius * cos(a + spin) + 25 * cos(phase + a * 2) + x * z * 0.36;
        const Y = radius * sin(a + spin) * 0.84 + 33 * sin(a * 2 + phase) + 13 * y + z * 0.14;
        c.lineTo(X * k, Y * k);
      }
      c.closePath();
      c.stroke();
    }
    c.globalAlpha = 1;
    for (let i = 0; i < 17; i++) {
      const a = t * (0.21 + (i % 5) * 0.039) + i * 2.4,
        r = 209 + sin(i * 7 + a * 3) * 38;
      const X = cos(a) * r,
        Y = sin(a) * r * 0.89;
      c.beginPath();
      c.arc(X + x * 9, Y + y * 12, i % 4 === 0 ? 3.6 : 1.42, 0, 2 * PI);
      c.fillStyle = i % 3 === 0 ? '#ee6b30' : palette[1];
      c.fill();
    }
  }
  function draw(now: number) {
    frame = 0;
    if (!active || document.hidden) return;
    split();
    if (!last || now - last >= 32) {
      t += last ? Math.min(60, now - last) / 1000 : 0;
      last = now;
      x += (dx - x) * 0.1;
      y += (dy - y) * 0.1;
      if (ctx && w && h) trace(ctx);
    }
    if (!still && ctx) frame = requestAnimationFrame(draw);
  }
  function redraw() {
    last = 0;
    if (!frame && active) frame = requestAnimationFrame(draw);
  }
  function move(e: PointerEvent) {
    if (still || e.pointerType === 'touch') return;
    const rect = portrait.getBoundingClientRect();
    dx = 2 * clamp((e.clientX - rect.x) / rect.width) - 1;
    dy = 2 * clamp((e.clientY - rect.y) / rect.height) - 1;
  }
  const leave = () => {
    dx = dy = 0;
  };
  function settings() {
    still = motionReduced() || saveData() || !!html.dataset.tour;
    dark = html.dataset.theme === 'dark';
    if (still) leave();
    split();
    redraw();
  }
  const size = new ResizeObserver(measure);
  size.observe(surface);
  size.observe(title);
  const observer = new IntersectionObserver(([e]) => {
    active = e.isIntersecting;
    if (active) redraw();
    else split();
  });
  observer.observe(hero);
  const watch = new MutationObserver(settings);
  watch.observe(html, { attributes: true, attributeFilter: ['data-theme', 'data-motion', 'data-tour'] });
  media.addEventListener('change', settings);
  hero.addEventListener('pointermove', move);
  hero.addEventListener('pointerleave', leave);
  document.addEventListener('visibilitychange', redraw);
  settings();
  return () => {
    watch.disconnect();
    observer.disconnect();
    size.disconnect();
    cancelAnimationFrame(frame);
    document.removeEventListener('visibilitychange', redraw);
    hero.removeEventListener('pointermove', move);
    hero.removeEventListener('pointerleave', leave);
    media.removeEventListener('change', settings);
  };
}
