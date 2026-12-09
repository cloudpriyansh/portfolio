// The tour camera: while the portfolio tour talks, the page outside one rounded
// window dims to about .55, crop marks sit on the window's corners, and the exact
// words the voice is talking about get an ink underline on the page (found with
// Range.getClientRects), with a dashed leader from the spoken word in the caption
// bar. The caption bar says which step this is; the camera carries no label.
// A frame taller than the room between the header and the bar is cropped: the
// window's edges fall between text blocks (never through a line, a tag or a
// button) and the phrases the voice underlines stay inside it.
// Between steps the camera lifts, the page travels (a quick fade for long jumps,
// so it never races), and the window lands on the next frame with a FLIP morph.
// Transforms and opacity only. Everything is instant with reduced motion or while
// motion is paused.
import type { TourStep } from '@/lib/narration';
import { captionWords } from '@/lib/voice';
import { DUR, EASE } from '../motion-tokens';
import { motionReduced, scrollBehavior } from './motion';

type Rect = { x: number; y: number; w: number; h: number };
type Mark = { at: number; phrase: string; range: Range | null; lines: HTMLElement[] };

/** What each step frames: CSS selectors (several are joined into one window). Default: the step's target. */
const FRAMES: Record<string, { frame: string; phone?: string }> = {
  'tour-hero': { frame: '#main .hero-copy, #main .hero-stage', phone: '#main .hero-stage' },
  'tour-more': { frame: '#more-work > *' },
  'tour-about': { frame: '#about [class*="aboutGrid"]' },
  'tour-toolkit': { frame: '#toolkit header' },
  'tour-experience': { frame: '#experience' },
  'tour-contact': { frame: '#contact > div' },
};

/** Ink underlines: when the voice reaches the first word, the page phrase (inside the frame) is underlined. */
const MARKS: Record<string, [said: string, page: string][]> = {
  'tour-hero': [['full-stack', 'full-stack and Applied AI engineer'], ['web', 'web products'], ['multi-agent', 'multi-agent systems'], ['interface', 'From the interface to the API.']],
  'tour-growstack': [['Python', 'Python analytics backend'], ['ClickHouse', 'ClickHouse filters'], ['three-hundred-million-record', '300M+ record architecture']],
  'tour-urecruits': [['multi-agent', 'multi-agent service'], ['routes', 'routes recruiter requests'], ['specialist', 'specialist agents']],
  'tour-zyberon': [['Shopify', 'Shopify-focused SaaS platform'], ['support', 'customer support'], ['profit', 'profit analysis']],
  'tour-more': [['voice', 'AI Voice Agent'], ['document', 'MyChatPDF']],
  'tour-about': [['interface', 'the interface'], ['services', 'the systems'], ['intelligence', 'the intelligence']],
  'tour-toolkit': [['whole', 'The whole stack.'], ['interfaces', 'Frontend'], ['services', 'Backend'], ['applied', 'Applied AI']],
  'tour-experience': [['September', 'SEP 2023 — PRESENT'], ['engineer', 'Software Engineer — Applied AI'], ['discovery', 'requirement discovery']],
  'tour-contact': [['mind', 'Have an idea?'], ['form', 'Send message']],
};

const norm = (text: string) => text.replace(/[‐‑‒]/g, '-').replace(/ /g, ' ').toLowerCase();
const wordKey = (word: string) => norm(word).replace(/[^a-z0-9-]/g, '');
const phone = () => innerWidth <= 760;

/** A Range for the first occurrence of `phrase` in the text of `roots`. */
function findPhrase(roots: HTMLElement[], phrase: string): Range | null {
  const wanted = norm(phrase);
  for (const root of roots) {
    const nodes: Text[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) nodes.push(walker.currentNode as Text);
    let text = '';
    const starts = nodes.map(node => { const start = text.length; text += norm(node.data); return start; });
    const at = text.indexOf(wanted);
    if (at < 0) continue;
    const locate = (offset: number) => {
      let i = starts.length - 1;
      while (i > 0 && starts[i] > offset) i--;
      return { node: nodes[i], offset: Math.min(offset - starts[i], nodes[i].data.length) };
    };
    const start = locate(at), end = locate(at + wanted.length);
    const range = document.createRange();
    range.setStart(start.node, start.offset); range.setEnd(end.node, end.offset);
    return range;
  }
  return null;
}

function union(elements: HTMLElement[]): Rect | null {
  const boxes = elements.map(element => element.getBoundingClientRect()).filter(box => box.width && box.height);
  if (!boxes.length) return null;
  const x = Math.min(...boxes.map(box => box.left)), y = Math.min(...boxes.map(box => box.top));
  return { x, y, w: Math.max(...boxes.map(box => box.right)) - x, h: Math.max(...boxes.map(box => box.bottom)) - y };
}

/** Text blocks a window edge must not cut through: headline lines, paragraphs, tags, links, buttons. */
const BLOCKS = 'h1 .line, h2, h3, h4, p, li, a, button, dt, dd, label, input, textarea, select, [class*="eyebrow"]';

/** The innermost text blocks inside `frames` (a block that holds another non-inline block yields to it), as viewport boxes. */
function blocks(frames: HTMLElement[]) {
  const all = frames.flatMap(frame => Array.from(frame.querySelectorAll<HTMLElement>(BLOCKS)));
  return all
    .filter(element => !all.some(other => other !== element && element.contains(other) && getComputedStyle(other).display !== 'inline'))
    .map(element => element.getBoundingClientRect())
    .filter(box => box.width > 1 && box.height > 1);
}

/** The vertical span the window shows, relative to the frame box's top, when the padded frame is taller than `room`. */
type Crop = { top: number; bottom: number };
function cropFrame(frames: HTMLElement[], box: Rect, room: number, padding: number, focus: { top: number; bottom: number } | null): Crop | null {
  const list = blocks(frames).filter(b => b.bottom > box.y && b.top < box.y + box.h);
  // Each block offers an edge `padding` above and below it, pulled in to its neighbour when they sit closer
  // (headline lines touch); an edge that crosses any block (in either column) is no edge.
  const crosses = (edge: number) => list.some(b => b.top < edge - .5 && b.bottom > edge + .5);
  const tops = [box.y - padding, ...list.map(b => Math.max(b.top - padding, ...list.filter(o => o.bottom <= b.top + .5).map(o => o.bottom)))]
    .filter(edge => !crosses(edge)).sort((a, b) => a - b);
  const bottoms = [box.y + box.h + padding, ...list.map(b => Math.min(b.bottom + padding, ...list.filter(o => o.top >= b.bottom - .5).map(o => o.top)))]
    .filter(edge => !crosses(edge)).sort((a, b) => b - a);
  for (const top of tops) {
    if (focus && top > focus.top) break;
    const bottom = bottoms.find(edge => edge > top && edge - top <= room);
    if (bottom === undefined || (focus && bottom < focus.bottom)) continue;
    return { top: top - box.y, bottom: bottom - box.y };
  }
  return null;
}

/** Resolves on `scrollend`, soon if nothing scrolls at all, and at the latest after `max` ms. */
function settle(max: number) {
  return new Promise<void>(resolve => {
    let moved = false, done = false;
    const finish = () => {
      if (done) return; done = true;
      removeEventListener('scroll', onScroll); removeEventListener('scrollend', finish);
      clearTimeout(idle); clearTimeout(limit);
      requestAnimationFrame(() => resolve());
    };
    const onScroll = () => { moved = true; };
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('scrollend', finish);
    const idle = setTimeout(() => { if (!moved) finish(); }, 160);
    const limit = setTimeout(finish, max);
  });
}

const el = (className: string, parent: HTMLElement, tag = 'div') => {
  const node = document.createElement(tag);
  node.className = className;
  parent.append(node);
  return node;
};

export class TourCamera {
  private root = document.createElement('div');
  private window: HTMLElement;
  private corners: HTMLElement[];
  private ink: HTMLElement;
  private leader: HTMLElement | null = null;
  private rect: Rect | null = null;
  private frames: HTMLElement[] = [];
  /** The part of the frame the window shows (null: all of it), and the step it was worked out for. */
  private crop: Crop | null = null;
  private step: TourStep | null = null;
  private cropSize = '';
  private marks: Mark[] = [];
  private travelling = false;
  private token = 0;
  private frame = 0;
  private fades: Animation[] = [];

  constructor() {
    this.root.className = 'pointer-events-none fixed inset-0 z-[65] opacity-0 transition-opacity duration-[var(--dur-base)] ease-[var(--ease-out)] motion-reduce:transition-none paused:transition-none';
    this.root.setAttribute('aria-hidden', 'true');
    this.root.dataset.tourCamera = '';
    this.window = el('absolute left-0 top-0 origin-top-left rounded-[18px] will-change-transform [box-shadow:0_0_0_200vmax_color-mix(in_srgb,var(--bg)_46%,transparent),inset_0_0_0_1px_color-mix(in_srgb,var(--accent)_24%,transparent)]', this.root);
    const corner = 'absolute left-0 top-0 h-[18px] w-[18px] border-0 border-solid border-accent will-change-transform';
    this.corners = [
      el(`${corner} border-l-[1.5px] border-t-[1.5px]`, this.root),
      el(`${corner} -ml-[18px] border-r-[1.5px] border-t-[1.5px]`, this.root),
      el(`${corner} -mt-[18px] border-b-[1.5px] border-l-[1.5px]`, this.root),
      el(`${corner} -ml-[18px] -mt-[18px] border-b-[1.5px] border-r-[1.5px]`, this.root),
    ];
    this.ink = el('absolute inset-0', this.root);
    document.body.append(this.root);
    addEventListener('scroll', this.schedule, { passive: true });
    addEventListener('resize', this.schedule, { passive: true });
  }

  /** Travels to `step` and lands the window on it. Resolves when the narration can start. */
  async aim(step: TourStep) {
    const token = ++this.token;
    const still = motionReduced();
    this.clearMarks();
    const target = document.querySelector<HTMLElement>(step.target);
    if (!target) return;
    const spec = FRAMES[step.id];
    const selector = spec ? (phone() && spec.phone ? spec.phone : spec.frame) : step.project !== undefined ? `${step.target} [data-project-card]` : step.target;
    this.frames = Array.from(document.querySelectorAll<HTMLElement>(selector));
    if (!this.frames.length) this.frames = [target];
    // The landing never replays an entrance: whatever waits to reveal in the target shows now.
    target.querySelectorAll('.will-reveal:not(.revealed)').forEach(item => item.classList.add('revealed'));
    this.step = step;

    const { top: availTop, bottom: availBottom } = this.area();
    document.documentElement.style.scrollPaddingBottom = `${innerHeight - availBottom + 10}px`;
    const box = union(this.frames) ?? union([target])!;
    const room = availBottom - availTop;
    this.crop = step.project !== undefined ? null : this.cropFor(step, box);
    // The window's own top and height: the frame (padded) or its crop, centred in the room when it is shorter.
    const view = this.crop ?? { top: -this.padding(), bottom: box.h + this.padding() };
    const destination = step.project !== undefined
      ? target.getBoundingClientRect().top + scrollY - availTop
      : box.y + view.top + scrollY - availTop - Math.max(0, (room - (view.bottom - view.top)) / 2);
    const far = Math.abs(destination - scrollY) > innerHeight * 1.5;
    const behavior: ScrollBehavior = still || far ? 'instant' : scrollBehavior();
    const go = () => {
      if (step.project !== undefined) dispatchEvent(new CustomEvent('portfolio:show-project', { detail: { index: step.project, behavior } }));
      else scrollTo({ top: Math.max(0, destination), behavior });
    };

    this.travelling = true;
    this.root.style.opacity = this.rect && !still ? '.35' : this.root.style.opacity;
    const main = document.getElementById('main');
    if (far && !still && main) {
      // A long jump fades the page out, jumps, and fades back in, instead of racing past every section.
      const out = main.animate([{ opacity: 1 }, { opacity: 0 }], { duration: DUR.quick, easing: EASE.exit, fill: 'forwards' });
      this.fades.push(out);
      this.root.style.opacity = '0';
      await out.finished.catch(() => {});
      if (token !== this.token) return;
      go();
      await settle(400);
      out.cancel();
      main.animate([{ opacity: 0 }, { opacity: 1 }], { duration: DUR.base, easing: EASE.out });
    } else {
      go();
      await settle(behavior === 'smooth' ? 1800 : 300);
    }
    if (token !== this.token) return;
    this.travelling = false;
    this.land(still);
    this.prepareMarks(step);
    if (!still) await new Promise(resolve => setTimeout(resolve, DUR.base));
  }

  /** The visible area between the header and the caption bar (the crop marks stand 8px outside the window). */
  private area() {
    const header = document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0;
    const bar = document.querySelector<HTMLElement>('[data-tour-bar]');
    const barTop = bar ? bar.offsetTop : innerHeight;
    return { top: header + (phone() ? 18 : 24), bottom: barTop - (phone() ? 12 : 18) };
  }

  private padding() { return phone() ? 10 : 18; }

  /** How much of the frame fits (see cropFrame), keeping the step's underlined phrases in view. */
  private cropFor(step: TourStep, box: Rect) {
    this.cropSize = `${innerWidth}x${innerHeight}`;
    const { top, bottom } = this.area(), padding = this.padding();
    // A frame that fits needs no crop; one a screen tall (a pinned scene, like the project rail) fills the area as it is.
    if (box.h + padding * 2 <= bottom - top || box.h >= innerHeight) return null;
    const phrases = (MARKS[step.id] ?? []).map(([, phrase]) => findPhrase(this.frames, phrase)?.getBoundingClientRect())
      .filter(rect => rect && rect.height && rect.right > 0 && rect.left < innerWidth) as DOMRect[];
    const focus = phrases.length ? { top: Math.min(...phrases.map(rect => rect.top)), bottom: Math.max(...phrases.map(rect => rect.bottom)) } : null;
    const crop = cropFrame(this.frames, box, bottom - top, padding, focus);
    // A sliver is worse than an edge through the page: keep crops of at least half the room.
    return crop && crop.bottom - crop.top >= (bottom - top) / 2 ? crop : null;
  }

  /** The window rect: the frame (or its crop), padded, clamped to the visible area. */
  private measure(): Rect | null {
    const box = union(this.frames);
    if (!box) return null;
    if (this.step && this.step.project === undefined && this.cropSize !== `${innerWidth}x${innerHeight}`) this.crop = this.cropFor(this.step, box);
    const padding = this.padding(), { top: availTop, bottom: availBottom } = this.area();
    const view = this.crop ?? { top: -padding, bottom: box.h + padding };
    const x = Math.max(box.x - padding, phone() ? 8 : 14), y = Math.max(box.y + view.top, availTop);
    const right = Math.min(box.x + box.w + padding, innerWidth - (phone() ? 8 : 14)), bottom = Math.min(box.y + view.bottom, availBottom);
    return right - x > 40 && bottom - y > 40 ? { x, y, w: right - x, h: bottom - y } : null;
  }

  private place(rect: Rect, morph: boolean) {
    const previous = this.rect;
    this.rect = rect;
    const { x, y, w, h } = rect;
    Object.assign(this.window.style, { width: `${w}px`, height: `${h}px`, transform: `translate3d(${x}px,${y}px,0)` });
    const corners: [number, number][] = [[x - 8, y - 8], [x + w + 8, y - 8], [x - 8, y + h + 8], [x + w + 8, y + h + 8]];
    const timing = { duration: DUR.base, easing: EASE.inout };
    this.corners.forEach((corner, i) => {
      const from = corner.style.transform;
      corner.style.transform = `translate3d(${corners[i][0]}px,${corners[i][1]}px,0)`;
      if (morph && from) corner.animate([{ transform: from }, { transform: corner.style.transform }], timing);
    });
    if (morph && previous) {
      this.window.animate([
        { transform: `translate3d(${previous.x}px,${previous.y}px,0) scale(${previous.w / w},${previous.h / h})` },
        { transform: `translate3d(${x}px,${y}px,0)` },
      ], timing);
    }
  }

  private land(still: boolean) {
    const rect = this.measure();
    if (!rect) { this.root.style.opacity = '0'; return; }
    // The first landing grows in from the whole screen.
    if (!this.rect && !still) this.rect = { x: 0, y: 0, w: innerWidth, h: innerHeight };
    this.place(rect, !still);
    this.root.style.opacity = '1';
  }

  private prepareMarks(step: TourStep) {
    const words = captionWords(step.text).map(wordKey);
    let from = 0;
    this.marks = (MARKS[step.id] ?? []).flatMap(([said, phrase]) => {
      const key = wordKey(said);
      const at = words.findIndex((word, i) => i >= from && word.startsWith(key));
      if (at < 0) return [];
      from = at;
      return [{ at, phrase, range: findPhrase(this.frames, phrase), lines: [] }];
    });
  }

  /** The voice reached caption word `index`: ink every mark it has passed. */
  word(index: number) {
    if (this.travelling) return;
    const fresh = this.marks.filter(mark => mark.at <= index && !mark.lines.length && mark.range);
    fresh.forEach(mark => this.underline(mark, true));
    const newest = fresh[fresh.length - 1];
    if (newest) this.lead(newest);
  }

  private underline(mark: Mark, animate: boolean) {
    // One underline per text line: masked heading words report a box per wrapper, so boxes on one line merge.
    const rects: { left: number; right: number; bottom: number }[] = [];
    Array.from(mark.range!.getClientRects()).filter(rect => rect.width > 2 && rect.bottom > 0 && rect.top < innerHeight)
      .sort((a, b) => a.top - b.top || a.left - b.left)
      .forEach(rect => {
        const same = rects.find(line => Math.abs(line.bottom - rect.bottom) < rect.height * .5);
        if (same) { same.left = Math.min(same.left, rect.left); same.right = Math.max(same.right, rect.right); same.bottom = Math.max(same.bottom, rect.bottom); }
        else rects.push({ left: rect.left, right: rect.right, bottom: rect.bottom });
      });
    const still = motionReduced();
    mark.lines = rects.map((rect, i) => {
      const line = el('absolute left-0 top-0 h-[var(--stroke-ink)] origin-left rounded-full bg-accent', this.ink);
      Object.assign(line.style, { width: `${rect.right - rect.left}px`, left: `${rect.left}px`, top: `${rect.bottom + 2}px` });
      if (animate && !still) line.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: DUR.enter, easing: EASE.out, delay: i * DUR.enter * .6, fill: 'backwards' });
      return line;
    });
  }

  /** A dashed leader from the spoken word in the caption bar up to the underline (wide screens only). */
  private lead(mark: Mark) {
    this.leader?.remove(); this.leader = null;
    const word = document.querySelector<HTMLElement>(`[data-tour-bar] [data-word="${mark.at}"]`);
    const line = mark.lines[0];
    if (innerWidth < 900 || !word || !line) return;
    const from = word.getBoundingClientRect(), to = line.getBoundingClientRect();
    const sx = from.left + from.width / 2, sy = from.top - 4, ex = to.left + Math.min(to.width / 2, 60), ey = to.bottom + 3;
    const length = Math.hypot(ex - sx, ey - sy);
    if (ey > sy - 24) return;
    const angle = Math.atan2(ey - sy, ex - sx) * 180 / Math.PI - 90;
    const leader = el('absolute left-0 top-0 w-px origin-top [background:repeating-linear-gradient(var(--accent)_0_4px,transparent_4px_8px)] after:absolute after:-bottom-[3px] after:-left-[3px] after:h-[7px] after:w-[7px] after:rounded-full after:bg-accent', this.ink);
    const turn = `rotate(${angle}deg)`;
    Object.assign(leader.style, { height: `${length}px`, left: `${sx}px`, top: `${sy}px`, transform: turn });
    this.leader = leader;
    if (motionReduced()) return;
    leader.animate([{ transform: `${turn} scaleY(0)`, opacity: 1 }, { transform: turn, opacity: 1, offset: .25 }, { transform: turn, opacity: 1, offset: .8 }, { transform: turn, opacity: 0 }], { duration: DUR.scene * 2, easing: EASE.out, fill: 'forwards' });
  }

  clearMarks() {
    this.marks.forEach(mark => mark.lines.forEach(line => line.remove()));
    this.marks = [];
    this.leader?.remove(); this.leader = null;
  }

  /** Keeps the window and underlines on their content when the page moves under them. */
  private schedule = () => { if (!this.frame) this.frame = requestAnimationFrame(this.relayout); };
  private relayout = () => {
    this.frame = 0;
    if (this.travelling || !this.rect) return;
    const rect = this.measure();
    if (!rect) { this.root.style.opacity = '0'; return; }
    this.root.style.opacity = '1';
    this.place(rect, false);
    this.leader?.remove(); this.leader = null;
    this.marks.filter(mark => mark.lines.length).forEach(mark => { mark.lines.forEach(line => line.remove()); this.underline(mark, false); });
  };

  /** Fades the camera out; resolves when it is gone. */
  hide() {
    this.token++;
    this.fades.forEach(fade => fade.cancel());
    this.root.style.opacity = '0';
    return new Promise<void>(resolve => setTimeout(resolve, motionReduced() ? 0 : DUR.base));
  }

  destroy() {
    this.token++;
    cancelAnimationFrame(this.frame);
    this.fades.forEach(fade => fade.cancel());
    removeEventListener('scroll', this.schedule);
    removeEventListener('resize', this.schedule);
    document.documentElement.style.scrollPaddingBottom = '';
    this.root.remove();
  }
}
