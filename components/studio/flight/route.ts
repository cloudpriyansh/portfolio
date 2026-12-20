import {
  blend,
  clamp,
  curve,
  flightInFilm,
  mix,
  pagePose,
  smooth,
  viewBox,
  type FilmCue,
  type Point,
} from './course';

export type Guide = { id: string; progress: number };
export type Pose = {
  at: Point;
  parent?: HTMLElement;
  behind?: boolean;
  cutout?: string;
  roll?: number;
  heading?: number;
  fold?: number;
  letter?: number;
  strip?: HTMLElement;
};
const tau = Math.PI * 2;
const rect = (el: Element) => el.getBoundingClientRect();
const center = (r: DOMRect) => r.top + r.height / 2;
const midpoint = (r: DOMRect) => r.left + r.width / 2;
const get = (selector: string) => document.querySelector<HTMLElement>(selector)!;

// The front page and plane share the same projection. Clip only the front sheet
// so the wings can actually fly between the stack of sheets and the citation.
function cutPage(t: number, small: boolean, point: Point, scale: number) {
  const p = pagePose(t, small);
  if (p.opacity < 0.5) return;
  const a = Math.cos(p.angle) * p.scale,
    b = Math.sin(p.angle) * p.scale;
  const corners = [
    [-164, -211],
    [164, -211],
    [164, 211],
    [-164, 211],
  ].map(([x, y]) =>
    [scale * (p.x + a * x - b * y - point[0]), scale * (p.y + b * x + a * y - point[1])]
      .map((n) => n.toFixed(1))
      .join(' '),
  );
  return 'path(evenodd, "M-420 -420H420V420H-420ZM' + corners.join('L') + 'Z")';
}

function filmPose(screen: HTMLElement, frame: FilmCue): Pose {
  const r = rect(screen),
    { scale, small } = viewBox(r.width, r.height);
  const p = flightInFilm(frame, small);
  const at: Point = [midpoint(r) + p[0] * scale, center(r) + p[1] * scale, p[2] * scale];
  const paper = frame.id === 'mychatpdf' && screen.dataset.renderer !== 'three';
  const behind = !frame.mix && !paper;
  const cutout = paper && !frame.mix ? cutPage(frame.t, small, p, scale) : undefined;
  return { at, parent: screen, behind, cutout };
}
function takeoff(
  t: number,
  portrait: HTMLElement,
  entrance: number,
  to: Point,
  w: number,
  h: number,
  small: boolean,
): Pose {
  const r = rect(portrait);
  const startY = Math.min(0.82 * h, r.top + scrollY + r.height * 0.71);
  const x = small ? w * 0.16 : r.left - r.width * 0.16;
  const top = Math.max(114, Math.min(h * 0.44, r.top + scrollY + 0.16 * r.height));
  const size = small ? 66 : Math.min(138, w * 0.105);
  const at = curve(t, [
    [x, startY, size],
    [midpoint(r), top - 10, size * 0.62],
    [Math.min(w - size * 0.77, r.right + 30), top * 0.85, size * 0.84],
    [w * 0.84, h * 0.52, size * 1.32],
    [w * 0.46, h * 0.8, size * 1.58],
    [w * 0.29, h * 0.55, size * 0.82],
    to,
  ]);
  const fold = smooth(entrance * 1.13 + t * 8);
  at[1] += (1 - fold) * 34;
  const behind = t < 0.34;
  return {
    at,
    fold,
    parent: behind ? portrait : undefined,
    behind,
    roll: tau * smooth((t - 0.43) / 0.4),
    heading: t < 0.012 ? -0.6 * fold : undefined,
  };
}

function arrive(
  dock: DOMRect,
  form: DOMRect,
  progress: number,
  sent: number | null,
  w: number,
  h: number,
  small: boolean,
): Pose {
  const x = midpoint(dock),
    y = center(dock);
  const seated: Point = [x, y, 55];
  if (sent !== null) {
    const t = smooth((sent - 0.27) / 0.73);
    return {
      at: curve(t, [
        seated,
        [x * 0.64, y - 63, 83],
        [w * 0.26, y * 0.52, 102],
        [w * 0.69, y * 0.29, 116],
        [w + 128, -100, 57],
      ]),
      fold: smooth((sent - 0.13) / 0.2),
      letter: 1 - smooth((sent - 0.08) / 0.14),
      heading: t < 0.025 ? -Math.PI * smooth((sent - 0.15) / 0.18) : undefined,
    };
  }
  const phase = smooth(progress);
  const entry: Point = small ? [w - 25, h * 0.47, 43] : [form.left - 57, h * 0.52, 80];
  // Save the lower margin for the landing. Stay clear of the input fields.
  const approach = small
    ? entry
    : curve(phase, [
        entry,
        [form.left - 100, h * 0.71, 94],
        [form.left * 0.36, h * 0.65, 128],
        [form.left * 0.32, h * 0.45, 93],
        entry,
      ]);
  const t = clamp((h + 350 - y) / 392);
  const at = blend(approach, seated, t);
  // Follow the side of the form and turn in along its bottom, below the fields.
  at[0] = mix(approach[0], x, smooth((t - 0.54) / 0.46));
  at[1] = mix(approach[1], Math.min(h - 42, y), smooth(t / 0.59));
  return {
    at,
    fold: 1 - smooth((t - 0.61) / 0.32),
    letter: smooth((t - 0.77) / 0.23),
    heading: t > 0.81 ? 0 : undefined,
  };
}

export function pageRoute(hero: HTMLElement, work: HTMLElement, dock: HTMLElement) {
  const portrait = hero.querySelector<HTMLElement>('.portrait')!;
  const about = get('#about-title'),
    stack = get('#toolkit'),
    experience = get('#experience'),
    contact = get('#contact');
  const strips = Array.from(stack.querySelectorAll<HTMLElement>('.tech-proof > div:first-child'));
  const milestones = Array.from(experience.querySelectorAll<HTMLElement>('.timeline-icon'));
  const form = dock.closest('form')!;
  return (frame: FilmCue, guide: Guide | undefined, entrance: number, sent: number | null): Pose | null => {
    const w = innerWidth,
      h = innerHeight,
      small = w <= 760;
    const stage = work.querySelector<HTMLElement>('#work-stage');
    const screen = work.querySelector<HTMLElement>('.film-screen');
    const box = rect(work),
      rail = parseFloat(getComputedStyle(work).getPropertyValue('--rail')) || 0;
    const lastTop = rail + (stage?.offsetHeight || h - rail);
    const before = box.top - rail,
      after = lastTop - box.bottom;
    const part = guide?.id;
    const bar = guide && get('[data-tour-bar]');
    const limit = bar ? rect(bar).top - 45 : h;
    if (guide && part === 'tour-hero') {
      const r = rect(portrait),
        cx = midpoint(r),
        size = small ? 63 : 106;
      const right = Math.min(w - size * 0.65, r.right + 26),
        left = Math.max(size * 0.61, r.left - 25);
      const high = Math.max(110, r.top + r.height * 0.18),
        low = Math.min(limit, r.bottom - r.height * 0.22);
      const at = curve(guide.progress, [
        [left, low, size],
        [left, high, size * 0.85],
        [cx, (low + high) / 2, size * 0.64],
        [right, high, size],
        [right, low, size * 0.86],
      ]);
      return { at, parent: portrait, behind: true };
    }
    if (!guide && before > 0) {
      const t = clamp(scrollY / Math.max(1, scrollY + before));
      const destination: Point = screen
        ? filmPose(screen, { ...frame, id: 'urecruits', t: 0, mix: 0 }).at
        : [w * 0.85, h, 80];
      destination[1] -= before;
      return takeoff(t, portrait, entrance, destination, w, h, small);
    }
    if (part === 'work' || (!guide && after <= 0)) {
      if (!screen || !stage) return null;
      return filmPose(screen, frame);
    }
    // Blend through the gaps between sections. Every pose depends only on the
    // current section bounds, so reversing scroll or following a hash works too.
    const lane = small ? 23 : Math.max(56, w * 0.047);
    const size = small ? 49 : 89;
    const contactY = rect(contact).top;
    const arrival = part === 'tour-contact' ? 1 : smooth((h * 0.64 - contactY) / (h * 0.45));
    if ((!guide || part === 'tour-contact') && arrival >= 1) {
      const anchor = rect(dock);
      if (form.dataset.messageState === 'success' && sent === null && anchor.top < h + 350) return null;
      if (guide && anchor.top > limit) {
        const title = rect(get('#contact-title'));
        const right = Math.min(title.right - 32, w - 42);
        const y = Math.min(limit, title.bottom + 18);
        const at = curve(guide.progress, [
          [right, y, size],
          [right - 20, y - 90, size * 0.83],
          [right - 56, y - 35, size],
          [right, y, 59],
        ]);
        return {
          at,
          fold: 1 - smooth((guide.progress - 0.7) / 0.2),
          letter: smooth((guide.progress - 0.84) / 0.16),
          heading: guide.progress > 0.84 ? 0 : undefined,
        };
      }
      return arrive(
        anchor,
        rect(form),
        guide?.progress ?? (h * 0.19 - contactY) / Math.max(200, rect(form).height * 0.42),
        sent,
        w,
        h,
        w <= 850,
      );
    }
    const journey = part === 'tour-experience' ? 1 : smooth((h * 0.78 - rect(experience).top) / (h * 0.33));
    const toolkit = part === 'tour-toolkit' ? 1 : smooth((h * 0.87 - rect(stack).top) / (h * 0.36));
    let at: Point = [w - lane, h * 0.5, size],
      strip: HTMLElement | undefined;
    if (part === 'tour-about' || (!guide && toolkit < 1)) {
      const title = rect(about);
      const cx = title.left + Math.min(title.width * 0.53, title.height * 1.06);
      const rx = Math.min(cx - 21, title.height * 1.47),
        ry = title.height * 0.5 + 15;
      const t = guide?.progress ?? smooth((h * 0.74 - center(title)) / (h * 0.44));
      const angle = t * tau;
      const radius = 1 + 0.09 * Math.sin(angle);
      const spiral: Point = [
        cx + Math.cos(angle) * rx * radius,
        center(title) + Math.sin(angle) * ry,
        size * (0.91 - 0.42 * Math.sin(angle)),
      ];
      const edge: Point = [w - lane, h * 0.53, size];
      if (guide) at = spiral;
      else {
        const from: Point = screen ? filmPose(screen, { ...frame, id: 'trading-engine', t: 1, mix: 0 }).at : edge;
        if (screen) from[1] += after;
        const into = blend(from, edge, smooth(after / (h * 0.24)));
        at = blend(
          into,
          spiral,
          smooth((h * 0.91 - center(title)) / (h * 0.17)) * smooth((center(title) - h * 0.08) / (h * 0.22)),
        );
      }
      if (t > 0 && t < 1) return { at, parent: about.parentElement!, behind: true };
    }
    if (part === 'tour-toolkit' || (!guide && toolkit > 0 && journey < 1)) {
      const rows = strips.map(rect);
      const left = small ? lane : rows[0].left - 40;
      const passes = rows.map((r) => smooth((h * 0.69 - r.top) / (h * 0.31)));
      const visible = rows.findIndex((r) => r.top > 100 && r.top < h * 0.73);
      const i = guide ? visible : passes.findIndex((k) => k > 0 && k < 1);
      const phase = guide ? guide.progress * 2 : passes.reduce((sum, k) => sum + k, 0);
      const sweep = (1 - Math.cos(phase * Math.PI)) / 2;
      const lift = Math.abs(Math.sin(phase * Math.PI));
      const y = i < 0 ? h * 0.51 : mix(h * 0.51, rows[i].top - size * 0.24, lift);
      strip = strips[i];
      at = blend(at, [mix(w - lane, left, sweep), y, size * (0.87 - 0.18 * lift)], toolkit);
    }
    if (part === 'tour-experience' || (!guide && journey > 0)) {
      const nodes = milestones.map(rect);
      const x = midpoint(nodes[0]);
      const t = guide?.progress ?? nodes.reduce((sum, r) => sum + smooth((h * 0.7 - center(r)) / (h * 0.37)), 0);
      const a = t * tau;
      const loop: Point = [
        x - (small ? 0 : 34) - (small ? 14 : 54) * Math.cos(a),
        h * 0.51 - (small ? 39 : 84) * Math.sin(a),
        size * (0.74 - 0.14 * Math.cos(a)),
      ];
      at = blend(at, loop, journey);
      if (arrival > 0)
        at = blend(at, arrive(rect(dock), rect(form), 0, null, w, h, small || w <= 850).at, arrival);
    }
    if (guide) at[1] = Math.min(at[1], limit);
    return { at, strip };
  };
}
