// The tour camera: while the portfolio tour talks, the page outside one rounded
// window dims to about .55, crop marks sit on the window's corners, and the exact
// words the voice is talking about get an ink underline on the page (found with
// Range.getClientRects), with a dashed leader from the spoken word in the caption
// bar. The caption bar says which step this is; the camera carries no label.
// A frame taller than the room between the header and the bar is cropped: the
// window's edges fall between text blocks (never through a line, a tag or a
// button) and the phrases the voice underlines stay inside it.
// Between steps the camera lifts, the page travels, and the window lands on the next
// frame with a FLIP morph. A long jump dips into the next section's own colour
// instead of racing past every section. A pinned scene that doesn't fit the room is
// drawn higher (raise), and a new window size or a paused page is framed afresh.
// Transforms and opacity only. Everything is instant with reduced motion or while
// motion is paused.
import type { TourStep } from '@/lib/narration';
import { captionWords } from '@/lib/voice';
import { DUR, EASE } from '../motion-tokens';
import { motionReduced, scrollBehavior } from './motion';

type Rect = { x: number; y: number; w: number; h: number };
type Mark = { at: number; phrase: string; range: Range | null; lines: HTMLElement[]; card?: string };

/** What each step frames: CSS selectors (several are joined into one window). Default: the step's target.
    `pin` names a scene's sticky stage: where the layout pins it, the step lands on the scene's end, fully played.
    `phone` is the frame on narrow screens, up to `until` px (760); `short` the one for a room so low that no edge
    across the whole frame would miss its words. */
const FRAMES: Record<string, { frame: string; phone?: string; until?: number; pin?: string; short?: string }> = {
  'tour-hero': { frame: '#main .hero-copy, #main .hero-stage', phone: '#main .hero-stage', until: 960 },
  'tour-more': { frame: '#more-work > *' },
  'tour-about': { frame: '#about [class*="aboutGrid"]' },
  'tour-toolkit': { frame: '#toolkit [data-deck-stage]', phone: '#toolkit header, #toolkit [data-layer=frontend]', pin: '#toolkit [data-deck-stage]' },
  'tour-experience': { frame: '#experience', phone: '#experience .timeline-entry:not(.education-entry), #experience .timeline-entry:not(.education-entry) .timeline-icon' },
  'tour-contact': { frame: '#contact .container', phone: '#contact form', short: '#contact [class*="intro"]' },
};

/** Ink underlines: when the voice reaches the first word, the page phrase (inside the frame) is underlined.
    `card`: where the window doesn't show every phrase of that part of the frame, the camera first moves on to it. */
const MARKS: Record<string, [said: string, page: string, card?: string][]> = {
  'tour-hero': [['full-stack', 'full-stack and Applied AI engineer'], ['web', 'web products', '#main .hero-stage'], ['multi-agent', 'multi-agent systems', '#main .hero-stage'], ['interface', 'From the interface to the API.']],
  'tour-growstack': [['Python', 'Python analytics backend'], ['ClickHouse', 'ClickHouse filters'], ['three-hundred-million-record', '300M+ record architecture']],
  'tour-urecruits': [['multi-agent', 'multi-agent service'], ['routes', 'routes recruiter requests'], ['specialist', 'specialist agents']],
  'tour-zyberon': [['Shopify', 'Shopify-focused SaaS platform'], ['support', 'customer support'], ['profit', 'profit analysis']],
  'tour-more': [['voice', 'AI Voice Agent'], ['document', 'MyChatPDF']],
  'tour-about': [['interface', 'the interface'], ['services', 'the systems'], ['intelligence', 'the intelligence'], ['principles', 'Build for people', '#about [class*="principles"]']],
  'tour-toolkit': [['whole', 'The whole stack.'], ['interfaces', 'Frontend'], ['services', 'Backend', '#toolkit [data-layer=backend]'], ['applied', 'Applied AI', '#toolkit [data-layer=ai]']],
  'tour-experience': [['September', 'SEP 2023 — PRESENT'], ['engineer', 'Software Engineer — Applied AI'], ['discovery', 'requirement discovery']],
  'tour-contact': [['mind', 'Have an idea?'], ['form', 'Send message', '#contact form']],
};

const norm = (text: string) => text.replace(/[‐‑‒]/g, '-').replace(/ /g, ' ').toLowerCase();
const wordKey = (word: string) => norm(word).replace(/[^a-z0-9-]/g, '');
const phone = () => innerWidth <= 760;
/** A phone on its side: the header steps aside there while the tour runs (tour.css), so the window gets its room. */
const low = () => matchMedia('(max-height:500px)').matches;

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
    // An end that falls between two nodes belongs to the first, or the line would run on to the next word's place.
    const locate = (offset: number, end = 0) => {
      let i = starts.length - 1;
      while (i > 0 && starts[i] > offset - end) i--;
      return { node: nodes[i], offset: Math.min(offset - starts[i], nodes[i].data.length) };
    };
    const start = locate(at), end = locate(at + wanted.length, 1);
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
const BLOCKS = 'h1 .line, h2, h3, h4, p, li, a, button, dt, dd, label, input, textarea, select, [class*="eyebrow"], [class*="labelRow"], [class*="Cta_"], [class*="_cta_"], [class*="_meta_"], [class*="_dim_"], [data-sheet-tab], '
  + '[class*="railMeter"], [class*="_head_"] span, [class*="_tag_"], [class*="_partNo_"], .survey-lane span, .survey-axis span, .timeline-meta, .company-link';

/** Words that belong together: a principle's name and its line. */
const PAIRS = '[class*="principles"] > div > div';
/** What an edge leaves whole wherever there is room for that: cards with their pictures, else the pictures, else just words. */
const PICTURES = '[data-lamp-shift]', WHOLE = [`${PICTURES}, [data-rail][data-mode=grid] [data-rail-item], [class*="identity"]`, PICTURES, ''];

/** The innermost text blocks inside `frames` (a block that holds another non-inline block yields to it; a form label
    and its field are one), as viewport boxes. */
function blocks(frames: HTMLElement[], pictures = '') {
  const all = frames.flatMap(frame => Array.from(frame.querySelectorAll<HTMLElement>(BLOCKS)));
  return all
    .filter(element => !element.matches('[data-rail][data-mode=pinned] > :not([data-raised]) [data-rail-item]:nth-child(n+2) *')) // turned away, behind their veil
    .filter(element => element.matches('label') || !element.closest('label') && !all.some(other => other !== element && element.contains(other) && getComputedStyle(other).display !== 'inline'))
    .concat(frames.flatMap(frame => Array.from(frame.querySelectorAll<HTMLElement>(pictures ? `${PAIRS}, ${pictures}` : PAIRS))))
    .map(element => element.getBoundingClientRect())
    .filter(box => box.width > 1 && box.height > 1 && box.right > 0 && box.left < innerWidth);
}

/** The vertical span the window shows, relative to the frame box's top, when the padded frame is taller than `room`. */
type Crop = { top: number; bottom: number };
type Focus = { top: number; bottom: number } | null;
function cropFrame(frames: HTMLElement[], box: Rect, room: number, padding: number, focus: Focus, least = 0, pictures = '', strict = false): Crop | null {
  const list = blocks(frames, pictures).filter(b => b.bottom > box.y && b.top < box.y + box.h), end = box.y + box.h + padding;
  // Each block offers an edge `padding` above and below it, or halfway to its neighbour when they sit closer
  // (headline lines touch); an edge that crosses any block (in either column) is no edge.
  const crosses = (edge: number) => list.some(b => b.top < edge - .5 && b.bottom > edge + .5);
  const above = (b: DOMRect) => b.top - Math.min(padding, (b.top - Math.max(-Infinity, ...list.filter(o => o.bottom <= b.top + .5).map(o => o.bottom))) / 2);
  const below = (b: DOMRect) => b.bottom + Math.min(padding, (Math.min(Infinity, ...list.filter(o => o.top >= b.bottom - .5).map(o => o.top)) - b.bottom) / 2);
  const tops = [box.y - padding, ...list.map(above)].filter(edge => !crosses(edge)).sort((a, b) => a - b);
  const bottoms = [end, ...list.map(below)].filter(edge => !crosses(edge)).sort((a, b) => b - a);
  // Where no block ends in time (a tall picture comes first), the window may end just above the next one.
  const gaps = [...tops].reverse();
  // Best (`strict`) is a window that leaves out whole blocks, not just the last strip of an empty margin.
  for (const top of tops) {
    if (focus && top > focus.top) break;
    if (strict && top > box.y - padding + .5 && !list.some(b => b.bottom <= top + .5)) continue;
    const fits = (edge: number) => edge > top && edge - top <= room;
    let start = top, bottom = bottoms.find(fits) ?? gaps.find(fits);
    if (strict && bottom !== undefined && bottom < end - .5 && !list.some(b => b.top >= bottom! - .5)) continue;
    // Too little of it? Then the window fills the room where its far edge crosses no words (a picture may be cut).
    if (!pictures && (bottom === undefined || bottom - top < least)) {
      if (!crosses(top + room) && top + room <= end) bottom = top + room;
      else if (bottom !== undefined && !crosses(bottom - room) && bottom - room >= box.y - padding) start = bottom - room;
    }
    if (bottom === undefined || bottom - start < least || (focus && bottom < focus.bottom)) continue;
    return { top: start - box.y, bottom: bottom - box.y };
  }
  return null;
}

const within = (top: number) => Math.min(Math.max(0, top), document.documentElement.scrollHeight - innerHeight);
/** Resolves once the page rests at `top`, or has rested somewhere else for a while (the visitor took over). A busy page
    starts its scroll late: that it stands still says nothing, only where it stands does. */
function arrive(top: number) {
  return new Promise<void>(resolve => {
    let last = scrollY, same = 0, ticks = 0;
    const check = () => { if (Math.abs(scrollY - top) < 2) finish(); };
    const timer = setInterval(() => {
      same = scrollY === last ? same + 1 : 0; last = scrollY;
      if (same > 6 || ++ticks > 45) finish(); else if (same) check();
    }, 60);
    const finish = () => { clearInterval(timer); removeEventListener('scrollend', check); requestAnimationFrame(() => resolve()); };
    addEventListener('scrollend', check);
  });
}
/** How much higher a scene is drawn right now, on its way too. */
const lift = (stage: HTMLElement) => -(parseFloat(getComputedStyle(stage).translate.split(' ')[1]) || 0);

const el = (className: string, parent: HTMLElement, tag = 'div') => {
  const node = document.createElement(tag);
  node.className = className;
  parent.append(node);
  return node;
};

/** The descent of an element's font at its size, in px: how far its text box reaches below the baseline. */
const pen = document.createElement('canvas').getContext('2d');
function descent(element: Element) {
  const style = getComputedStyle(element);
  if (!pen) return parseFloat(style.fontSize) * .25;
  pen.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  return pen.measureText('x').fontBoundingBoxDescent;
}
const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

export class TourCamera {
  private root = document.createElement('div');
  /** The next section's own colour, between the page and the window: a long jump happens behind it. */
  private dip = document.createElement('div');
  private window: HTMLElement;
  private corners: HTMLElement[];
  private ink: HTMLElement;
  private leader: HTMLElement | null = null;
  private rect: Rect | null = null;
  private frames: HTMLElement[] = [];
  private target: HTMLElement | null = null;
  private page = new MutationObserver(records => { this.tint(); if (this.dip.style.opacity === '1') this.cover(true); if (records.some(record => record.attributeName === 'data-motion')) this.again(DUR.quick); });
  /** The part of the frame the window shows (null: all of it), and the step it was worked out for. */
  private crop: Crop | null = null;
  private step: TourStep | null = null;
  private cropSize = '';
  private marks: Mark[] = [];
  private travelling = false;
  /** A scene the layout holds in place (the project stack and rail, the Stack deck): the window fills the room over it. */
  private pinned = false;
  /** Where the page has to stand for the step, measured afresh each time. */
  private goal = () => scrollY;
  /** The scene that is drawn higher than the layout puts it, by how much, and what the window shows of it then. */
  private raised: { stage: HTMLElement; head: HTMLElement | null; by: number; view: Crop } | null = null;
  /** The caption word the voice has reached, and where the camera left the page: it follows the voice from there. */
  private said = -1;
  private seat = 0;
  /** The visitor has scrolled away: the camera leaves the page to them until the next step. */
  private away = false;
  /** The phrase it has followed the voice to, when the frame doesn't fit. */
  private focus: Mark | null = null;
  private bar = new ResizeObserver(() => { if (this.step && this.rect && !this.travelling && !this.away) void this.glide(); });
  /** The screen the window was last framed for. */
  private size = { w: innerWidth, h: innerHeight };
  private timer = 0;
  private token = 0;
  private frame = 0;

  constructor() {
    this.dip.className = 'pointer-events-none fixed inset-0 z-[64] opacity-0 transition-opacity ease-[var(--ease-inout)]';
    this.dip.setAttribute('aria-hidden', 'true');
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
    document.body.append(this.dip, this.root);
    this.page.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-motion'] });
    const bar = document.querySelector('[data-tour-bar]');
    if (bar) this.bar.observe(bar);
    // Captured, so a row the visitor swipes keeps its ink too.
    document.addEventListener('scroll', this.onScroll, { passive: true, capture: true });
    addEventListener('resize', this.onResize, { passive: true });
  }

  /** Travels to `step` and lands the window on it. Resolves when the narration can start. */
  async aim(step: TourStep) {
    const token = ++this.token, still = motionReduced();
    clearTimeout(this.timer); this.timer = 0;
    this.clearMarks();
    this.said = -1; this.focus = null;
    this.travelling = true;
    // The caption bar takes this step's height first: the room above it is measured below.
    await wait(40);
    if (token !== this.token) return;
    const target = document.querySelector<HTMLElement>(step.target);
    if (!target) { this.travelling = false; return; }
    this.choose(step, target);
    this.route(step, target);
    const far = !still && Math.abs(within(this.goal()) - scrollY) > innerHeight * 1.5;
    if (far) {
      // The window lifts off as the page dips into the next section's colour; everything moves behind it.
      this.show(0, DUR.quick);
      this.cover(true);
      await wait(DUR.quick + 20);
      if (token !== this.token) return;
      this.lower(true);
      await this.sit('instant');
      if (token !== this.token) return;
      this.raise(step, target, true);
      this.tint();
      this.cover(false);
    } else {
      // The dimming keeps the last section's colours, so it goes out wherever the next one has its own.
      this.show(this.rect && !still && !this.recolours() ? .35 : 0, still ? 0 : DUR.quick);
      this.cover(false);
      if (!this.raised?.stage.contains(target)) this.lower(still);
      // The row's cards rise with the scroll that brings them, not after it.
      if (target.matches('[data-rail]')) this.raise(step, target, still);
      await this.sit(still ? 'instant' : scrollBehavior());
      if (token !== this.token) return;
      if (this.raise(step, target, still)) await wait(still ? 0 : DUR.base);
      if (token !== this.token) return;
      this.tint();
    }
    this.travelling = false;
    this.land(still, far);
    this.prepareMarks(step);
    await wait(still ? DUR.instant : DUR.base);
    // Whatever still found its place in the meantime moves the window along before the voice starts.
    if (token === this.token && !this.away && !this.travelling && Math.abs(within(this.goal()) - scrollY) > 2) await this.glide();
  }

  /** What the step frames on this screen, with every entrance in it done. */
  private choose(step: TourStep, target: HTMLElement) {
    const spec = FRAMES[step.id];
    // A phone on its side has room for the narrow frames only (the hero shows its words there, not the drawing).
    const narrow = low() ? !spec?.until : innerWidth <= (spec?.until ?? 760);
    const selector = spec ? (spec.phone && narrow ? spec.phone : spec.frame) : step.project !== undefined ? `${step.target} [data-project-card]` : step.target;
    this.frames = Array.from(document.querySelectorAll<HTMLElement>(selector));
    if (!this.frames.length) this.frames = [target];
    // The landing never replays an entrance: whatever waits to reveal in the target shows now.
    // Entrances under way are finished too, or the window would be measured around blocks still on the move.
    target.querySelectorAll('.will-reveal:not(.revealed)').forEach(item => item.classList.add('revealed'));
    // A project that scrolls with the page (small screens) is framed before the scroll has built all of it: it's there at once.
    const built = step.project !== undefined && !target.closest('[data-stacked=true]');
    // Browsers without scroll-driven animations draw a project when it comes into view: it's drawn, or its words would still be moving up.
    target.closest('[data-draft=io] [data-project-step]')?.setAttribute('data-drawn', '');
    target.getAnimations({ subtree: true }).forEach(animation => {
      if (animation.timeline !== document.timeline) { if (built) animation.cancel(); }
      else if (Number.isFinite(animation.effect?.getComputedTiming().endTime)) animation.finish();
    });
    this.ring(false);
    // A row that swipes starts at its first card.
    target.querySelector('[data-rail-track]')?.scrollTo({ left: 0, behavior: 'instant' });
    this.step = step;
    this.target = target;
  }

  /** Works out where the page has to stand for the step (see goal), and what the window shows of it. */
  private route(step: TourStep, target: HTMLElement) {
    const pin = FRAMES[step.id]?.pin, stage = pin ? document.querySelector<HTMLElement>(pin) : null;
    const track = stage && getComputedStyle(stage).position === 'sticky' ? stage.parentElement!.getBoundingClientRect() : null;
    // Project sheets stack up on tall wide screens; elsewhere they scroll like the rest.
    const sheet = step.project !== undefined && !!target.closest('[data-stacked=true]'), rail = target.matches('[data-rail][data-mode=pinned]');
    this.pinned = sheet || !!track || rail;
    let box = union(this.frames) ?? union([target])!;
    const { top, bottom } = this.area(), short = FRAMES[step.id]?.short;
    document.documentElement.style.scrollPaddingBottom = `${innerHeight - bottom + 10}px`;
    this.crop = this.cropFor(step, box);
    if (short && !this.pinned && !this.crop && box.h + this.padding() * 2 > bottom - top) {
      this.frames = Array.from(document.querySelectorAll<HTMLElement>(short));
      box = union(this.frames) ?? box;
      this.crop = this.cropFor(step, box);
    }
    const deck = track && stage!.parentElement!, stack = sheet ? target.closest<HTMLElement>('[data-stacked]')! : null;
    this.goal = deck
      ? () => deck.getBoundingClientRect().bottom + scrollY - innerHeight - 2
      : stack
      ? () => {
        const detail: { index: number; top?: number } = { index: step.project! };
        dispatchEvent(new CustomEvent('portfolio:project-top', { detail }));
        return (detail.top ?? scrollY) + lift(stack); // where the layout puts it, not where it is drawn
      }
      : rail
      ? () => target.getBoundingClientRect().top + scrollY + 2 // where its stage pins, from above and from below
      : () => {
        // The window's own top and height: the frame (padded) or its crop, centred in the room when it is shorter.
        const box = union(this.frames);
        if (!box) return scrollY;
        this.crop = this.cropFor(step, box);
        const { top, bottom } = this.area(), view = this.crop ?? { top: -this.padding(), bottom: box.h + this.padding() };
        return box.y + view.top + scrollY - top - Math.max(0, (bottom - top - (view.bottom - view.top)) / 2);
      };
  }

  /** Brings the page to the step's place. What the scroll itself moves (blocks still arriving, a sheet still building)
      is measured again where it came to rest, and the last correction is instant. */
  private async sit(behavior: ScrollBehavior) {
    const token = this.token;
    for (let i = 0; i < 4 && token === this.token; i++) {
      const top = within(this.goal()), there = Math.abs(top - scrollY) < 2;
      if (there && i) return;
      // Asked for once even if the page is there: a scroll that the last step began would carry it away again.
      scrollTo({ top, behavior: there || i > 1 ? 'instant' : behavior });
      await arrive(top);
    }
  }

  /** A pinned scene can't be scrolled clear of the caption bar. Where its content reaches behind it, the scene is drawn
      higher: just enough if its heading (a sheet's tab) stays in view with it, else past the heading, which gives way. */
  private raise(step: TourStep, target: HTMLElement, still: boolean) {
    const rail = target.matches('[data-rail][data-mode=pinned]');
    const stage = rail ? target.firstElementChild as HTMLElement : step.project !== undefined ? target.closest<HTMLElement>('[data-stacked=true]') : null;
    const box = union(this.frames), first = rail ? target.querySelector('[data-rail-item] a') : target.querySelector('[data-lamp-shift]');
    if (!stage || !box || !first) return false;
    const lifted = lift(stage);
    // A row that is still on its way is measured from its stage, which comes to rest at the top of the screen.
    const from = rail ? stage.getBoundingClientRect().top : -lifted;
    const span = (element: Element) => { const r = element.getBoundingClientRect(); return { top: r.top - from, bottom: r.bottom - from }; };
    const head = rail ? stage.firstElementChild as HTMLElement : null, name = target.querySelector('[data-project-name]')!;
    const main = span(first), whole = rail ? span(head!) : span(this.frames[0]), words = span(name);
    const about = name.parentElement!, last = about.lastElementChild!, part = last.previousElementSibling ?? last;
    const pad = rail ? 14 : 10, { top, bottom } = this.area(), room = bottom - top;
    // A sheet shows its picture and its words; the "Explore project" line under them only where it fits.
    const start = rail ? main.top : Math.min(main.top, words.top);
    const ends = rail ? [[main.bottom, pad]] : [[whole.bottom, 3], ...[10, 6, 3].map(p => [Math.max(main.bottom, span(last).bottom), p]), [Math.max(main.bottom, span(part).bottom), pad]];
    const hug = rail ? pad : 3; // a sheet's edge is the window's: the tabs of the sheets behind it end right above
    let by = 0, view: Crop | null = null;
    for (const [e, least] of ends) {
      const p = rail || e >= span(last).bottom ? least : (span(last).top - e) / 2;
      if (p <= 0) continue;
      if (e + p <= bottom && whole.top - hug >= top) { view = { top: whole.top - hug, bottom: e + p }; break; }
      if (e + p - (whole.top - hug) <= room) { by = e + p - bottom; view = { top: whole.top - hug, bottom: e + p }; break; }
      const near = rail ? pad : Math.min(pad, p);
      if (e + p - (start - near) <= room) { by = (start - near + e + p) / 2 - (top + bottom) / 2; view = { top: start - near, bottom: e + p }; break; }
    }
    if (!view) {
      if (!rail) return false;
      by = start - pad - top; view = { top: start - pad, bottom: bottom + by };
    }
    by = Math.max(0, Math.round(by));
    const gone = rail && view.top > whole.top;
    const base = rail ? 0 : box.y + lifted; // the box moves along with its scene
    this.raised = { stage, head, by, view: { top: view.top - base, bottom: view.bottom - base } };
    const ease = still || motionReduced() ? 'none' : `var(--dur-base) var(--ease-inout)`;
    stage.style.transition = ease === 'none' ? ease : `translate ${ease}`;
    stage.style.translate = by ? `0 ${-by}px` : '';
    stage.dataset.raised = '';
    if (head) { head.style.transition = ease === 'none' ? ease : `opacity ${ease}`; head.style.opacity = gone ? '0' : ''; }
    return Math.abs(by - lifted) > 1;
  }
  private lower(still = false) {
    const raised = this.raised;
    if (!raised) return;
    this.raised = null;
    const { stage, head } = raised, now = still || motionReduced();
    if (now) { stage.style.transition = 'none'; if (head) head.style.transition = 'none'; }
    stage.style.translate = ''; delete stage.dataset.raised;
    if (head) head.style.opacity = '';
    setTimeout(() => { if (this.raised?.stage !== stage) { stage.style.transition = ''; if (head) head.style.transition = ''; } }, now ? 0 : DUR.base + 40);
  }

  private colour(name: string) { return getComputedStyle(this.target!).getPropertyValue(name).trim(); }
  private recolours() { return this.root.style.getPropertyValue('--bg') !== this.colour('--bg'); }
  /** The window's colours are those of the sheet it frames, in the theme that is on. */
  private tint() {
    if (!this.target || this.travelling && this.root.style.opacity !== '0' && this.recolours()) return;
    for (const name of ['--accent', '--bg']) this.root.style.setProperty(name, this.colour(name));
  }
  private show(opacity: number, ms: number = DUR.base) {
    this.root.style.transitionDuration = `${ms}ms`;
    this.root.style.opacity = `${opacity}`;
  }
  private cover(on: boolean) {
    if (on) this.dip.style.background = this.colour('--bg');
    this.dip.style.transitionDuration = `${on ? DUR.quick : DUR.base}ms`;
    this.dip.style.opacity = on ? '1' : '0';
    this.dip.dataset.dip = on ? 'on' : ''; // the theme changes without its wave meanwhile (components/header.tsx)
  }
  /** The lettering around the portrait steps aside where the window's edge would cut through it. */
  private ring(cut: boolean) {
    const dial = document.querySelector<HTMLElement>('.portrait-dial');
    if (dial) dial.style.visibility = cut ? 'hidden' : '';
  }

  /** The visible area between the header and the caption bar (the crop marks stand 8px outside the window). */
  private area() {
    const header = low() ? 0 : document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0;
    const bar = document.querySelector<HTMLElement>('[data-tour-bar]');
    const barTop = bar ? bar.offsetTop : innerHeight;
    return { top: header + (low() ? 16 : phone() ? 12 : 24), bottom: barTop - (phone() ? 12 : this.pinned || innerHeight < 760 ? 9 : 18) };
  }

  private padding() { return phone() ? 10 : 18; }

  /** What a crop was worked out for: the screen and the room above the caption bar. */
  private room() { return `${innerWidth}x${innerHeight}x${Math.round(this.area().bottom)}`; }

  /** How much of the frame fits (see cropFrame), keeping the step's underlined phrases in view. */
  private cropFor(step: TourStep, box: Rect): Crop | null {
    this.cropSize = this.room();
    const { top, bottom } = this.area(), padding = this.padding(), room = bottom - top;
    // A pinned scene stays where the layout holds it: only the window's lower edge looks for a gap.
    if (this.pinned) {
      if (this.raised && this.target && this.raised.stage.contains(this.target.matches('[data-rail]') ? this.target.firstElementChild : this.target)) return this.raised.view;
      if (box.y + box.h + padding <= bottom) return null;
      const ends = [padding, 6].map(pad => cropFrame(this.frames, box, bottom - box.y + pad, pad, null)).filter(crop => crop && box.y + crop.bottom > top + room / 2);
      return ends.length ? { top: -padding, bottom: Math.max(...ends.map(crop => crop!.bottom)) } : null;
    }
    // A frame that fits needs no crop, only sometimes a smaller margin.
    if (box.h + padding * 2 <= room) return null;
    const snug = [10, 4].find(pad => box.h + pad * 2 <= room);
    if (snug) return { top: -snug, bottom: box.h + snug };
    const lines = (this.focus ? [this.focus.range] : (MARKS[step.id] ?? []).map(([, phrase]) => findPhrase(this.frames, phrase)))
      .map(range => range?.getBoundingClientRect()).filter(rect => rect && rect.height && rect.right > 0 && rect.left < innerWidth) as DOMRect[];
    const all = lines.length ? { top: Math.min(...lines.map(rect => rect.top)), bottom: Math.max(...lines.map(rect => rect.bottom)) + 4 } : null; // with its ink
    // Where the phrases don't all fit, the window starts at the top of the frame and follows the voice (see follow).
    // A sliver is worse than an edge through the page: a crop shows half the room. A picture is cut only if it must be.
    const half = room / 2, opens = step.project !== undefined || step.id === 'tour-hero';
    // The hero starts higher than the room does: the page can't scroll up to it, so there is that much more of it.
    const height = room + (step.id === 'tour-hero' && !phone() ? Math.max(0, top - (box.y + scrollY - padding)) : 0);
    const crop = (focus: Focus, least = half, pads = [padding, 6]) => {
      for (const pictures of WHOLE) for (const strict of [true, false]) {
        let best: Crop | null = null, most = 0, first = Infinity;
        // A smaller margin counts only where it lets another block in below, not where it starts further down.
        for (const pad of strict ? [...pads, 2] : pads) {
          const view = cropFrame(this.frames, box, height, pad, focus, least, pictures, strict), shown = view ? view.bottom - view.top - pad * 2 : 0;
          if (view && (!best || shown > most + 20 && view.top + pad < first + 8)) { best = view; most = shown; first = view.top + pad; }
        }
        if (best) return best;
      }
      return null;
    };
    // Too low a screen for all its labels: from the first one on it shows as much of him as there is room for, then as
    // much as there is above the label the voice has come to. Neither edge cuts through a label.
    const tags = step.id === 'tour-hero' && all && this.frames[0].matches('.hero-stage') && (low() || !this.focus) && Array.from(this.frames[0].querySelectorAll('.portrait-tags li'), tag => tag.getBoundingClientRect()).sort((a, b) => a.top - b.top);
    if (tags && all && this.focus) {
      const to = all.bottom + 10, cut = tags.filter(tag => tag.top - 6 < to - room && tag.bottom + 6 > to - room).pop();
      return { top: (cut ? cut.bottom + 6 : to - room) - box.y, bottom: to - box.y };
    }
    // The portrait alone fills the room down to its last label, or the window would cut across his face.
    if (step.id === 'tour-hero' && all && this.frames[0].matches('.hero-stage') && all.bottom - all.top + 8 <= room) return { top: Math.max(-padding, all.bottom + 4 - room - box.y), bottom: all.bottom + 4 - box.y };
    if (this.focus) return crop(all) ?? crop(all, 0, [padding, 2]);
    if (tags && all) {
      const from = all.top - 10;
      const cut = tags.find(tag => tag.top - 10 < from + room && tag.bottom + 10 > from + room);
      return { top: from - box.y, bottom: (cut ? cut.top - 10 : from + room) - box.y };
    }
    // The hero and the projects open on their first lines, whatever the voice comes to later: the hero with every label
    // of the portrait if they fit, else with his whole name.
    const picture = step.project !== undefined && this.frames[0].querySelector('[data-lamp-shift]')?.getBoundingClientRect();
    // Where the project's name stands beside its picture, a window on the picture must not leave the name cut off above.
    const title = picture && this.frames[0].querySelector('[data-project-name]')?.getBoundingClientRect(), beside = title && title.top < picture.bottom;
    const art = beside ? { top: Math.min(picture.top, title.top), bottom: Math.max(picture.bottom, title.bottom) } : picture;
    // Too low for the picture: the project's first phrase, with its name above it.
    const words = picture && (low() || beside) && lines[0] && { top: Math.min(lines[0].top, beside ? title.top : Infinity), bottom: lines[0].bottom + 4 };
    const name = step.id === 'tour-hero' && this.frames[0].querySelector('h1')?.getBoundingClientRect();
    return (all && !opens && crop(all)) || (art && crop(art, half, [6, 2])) || (words && crop(words)) || (name && (all && crop({ top: this.frames[0].getBoundingClientRect().top, bottom: all.bottom }) || crop(name, half, [6, 2])))
      || (opens && crop({ top: box.y, bottom: box.y })) || crop(null);
  }

  /** The window rect: the frame (or its crop), padded, clamped to the visible area; `ahead`: once the page has moved on
      by that much. */
  private measure(ahead = 0): Rect | null {
    const box = union(this.frames);
    if (!box) return null;
    box.y -= ahead;
    // A scene that is still rising counts from where it comes to rest.
    if (this.raised?.stage.contains(this.frames[0])) box.y -= this.raised.by - lift(this.raised.stage);
    if (this.step && this.cropSize !== this.room()) this.crop = this.cropFor(this.step, box);
    const padding = this.padding(), { top: availTop, bottom: availBottom } = this.area();
    const view = this.crop ?? { top: -padding, bottom: box.h + padding };
    // At the very top of the page the window may come closer to the header.
    // The portrait alone stands close to the words beside it.
    const side = !phone() && this.frames[0].matches('.hero-stage') ? 4 : padding;
    const x = Math.max(box.x - side, phone() ? 8 : 14), y = Math.max(box.y + view.top, scrollY + ahead < 1 && !low() ? availTop - 14 : availTop);
    const right = Math.min(box.x + box.w + side, innerWidth - (phone() ? 8 : 14)), bottom = Math.min(box.y + view.bottom, availBottom);
    return right - x > 40 && bottom - y > 40 ? { x, y, w: right - x, h: bottom - y } : null;
  }

  private place(rect: Rect, morph: boolean) {
    const previous = this.rect;
    this.rect = rect;
    const { x, y, w, h } = rect;
    Object.assign(this.window.style, { width: `${w}px`, height: `${h}px`, transform: `translate3d(${x}px,${y}px,0)` });
    const at = ({ x, y, w, h }: Rect) => [[x - 8, y - 8], [x + w + 8, y - 8], [x - 8, y + h + 8], [x + w + 8, y + h + 8]].map(([cx, cy]) => `translate3d(${cx}px,${cy}px,0)`);
    const timing = { duration: DUR.base, easing: EASE.inout }, to = at(rect), from = previous && at(previous);
    this.corners.forEach((corner, i) => {
      corner.style.transform = to[i];
      if (morph && from) corner.animate([{ transform: from[i] }, { transform: to[i] }], timing);
    });
    if (morph && previous) {
      this.window.animate([
        { transform: `translate3d(${previous.x}px,${previous.y}px,0) scale(${previous.w / w},${previous.h / h})` },
        { transform: `translate3d(${x}px,${y}px,0)` },
      ], timing);
    }
  }

  private land(still: boolean, fresh = false) {
    this.seat = scrollY; this.away = false;
    this.size = { w: innerWidth, h: innerHeight };
    const box = union(this.frames);
    if (box && this.step) this.crop = this.cropFor(this.step, box);
    const rect = this.measure();
    if (!rect) { this.show(0); return; }
    const words = this.step?.id === 'tour-hero' && document.querySelector('.ring-text')?.getBoundingClientRect();
    if (words) this.ring(rect.y > words.top + 2 && rect.y < words.bottom - 2);
    // The first landing grows in from the whole screen; after a long jump the window closes in on its frame.
    if (!still && fresh) this.rect = { x: rect.x - 20, y: rect.y - 20, w: rect.w + 40, h: rect.h + 40 };
    else if (!this.rect && !still) this.rect = { x: 0, y: 0, w: innerWidth, h: innerHeight };
    this.place(rect, !still);
    this.show(1);
  }

  private prepareMarks(step: TourStep) {
    const words = captionWords(step.text).map(wordKey);
    let from = 0;
    this.marks = (MARKS[step.id] ?? []).flatMap(([said, phrase, card]) => {
      const key = wordKey(said);
      const at = words.findIndex((word, i) => i >= from && word.startsWith(key));
      if (at < 0) return [];
      from = at;
      return [{ at, phrase, range: findPhrase(this.frames, phrase), lines: [], card }];
    });
  }

  /** The voice reached caption word `index`: ink every mark it has passed. */
  word(index: number, led = true) {
    this.said = index;
    if (this.travelling) return;
    const now = this.marks.filter(mark => mark.at <= index && (mark.range || mark.card)).pop();
    if (now && !now.lines.length && !this.away && this.follow(now)) return;
    // What the window has left behind, or not come to, stays without ink.
    const fresh = this.marks.filter(mark => mark.at <= index && !mark.lines.length && mark.range && this.shows(mark.range));
    fresh.forEach(mark => this.underline(mark, true));
    const newest = fresh[fresh.length - 1];
    if (newest && led) this.lead(newest);
  }

  private shows(range: Range) {
    const line = range.getBoundingClientRect(), rect = this.rect;
    return !!rect && line.top >= rect.y - 2 && line.bottom <= rect.y + rect.h + 2 && line.left >= rect.x - 2 && line.right <= rect.x + rect.w + 2;
  }

  /** A phrase outside the window brings its card, or the part of the frame around it, into view. False when it is in
      view already or can't be brought there. */
  private follow(mark: Mark) {
    const card = mark.card ? document.querySelector<HTMLElement>(mark.card) : null;
    const seen = this.marks.every(other => other !== mark && other.card !== mark.card || other.range && this.shows(other.range));
    if (card && !seen && !this.pinned && (this.frames.length > 1 || this.frames[0] !== card)) {
      this.frames = [card];
      this.focus = null;
      // What came before stays behind; what is still to come is looked for in this part, or brings its own.
      this.marks.forEach(other => {
        other.lines.forEach(line => line.remove()); other.lines = [];
        other.range = other.at < mark.at ? null : findPhrase(this.frames, other.phrase);
        if (other.at < mark.at) other.card = undefined;
      });
      void this.glide();
      return true;
    }
    if (mark.range && this.shows(mark.range)) return false;
    if (!mark.range || this.focus === mark || this.step?.id === 'tour-hero' && !phone() && !low()) return false;
    // A row that swipes brings the card itself along.
    const item = mark.range.startContainer.parentElement!.closest<HTMLElement>('[data-rail-item]'), track = item?.closest<HTMLElement>('[data-rail-track]');
    if (item && track && track.scrollWidth > track.clientWidth + 2 && getComputedStyle(track).overflowX !== 'visible') {
      this.focus = mark;
      void this.swipe(track, item);
      return true;
    }
    if (this.pinned) return false;
    this.focus = mark;
    void this.glide();
    return true;
  }

  private async swipe(track: HTMLElement, item: HTMLElement) {
    const token = this.token, box = item.getBoundingClientRect();
    this.travelling = true;
    this.wipe();
    track.scrollTo({ left: track.scrollLeft + box.left - (innerWidth - box.width) / 2, behavior: motionReduced() ? 'instant' : 'smooth' });
    await new Promise<void>(resolve => { const limit = setTimeout(resolve, 900); track.addEventListener('scrollend', () => { clearTimeout(limit); resolve(); }, { once: true }); });
    if (token !== this.token) return;
    this.travelling = false;
    this.relayout();
    this.word(this.said);
  }

  /** Brings the page to where the window belongs now, lands it there and picks the voice up again. Nothing dims, and
      the ink stays, when the page moves only a little for it, or not at all. */
  private async glide() {
    const token = this.token, still = motionReduced();
    this.travelling = true;
    if (this.raised && this.step && this.target && this.raise(this.step, this.target, still) && !still) {
      await wait(DUR.base);
      if (token !== this.token) return;
    }
    const by = within(this.goal()) - scrollY;
    if (!still && Math.abs(by) >= 1 && Math.abs(by) <= 120) await this.nudge(by);
    else if (Math.abs(by) >= 2) {
      this.wipe();
      if (!still) this.show(.35);
      await this.sit(still ? 'instant' : scrollBehavior());
    }
    if (token !== this.token) return;
    this.travelling = false;
    this.land(still);
    this.redraw();
    this.word(this.said);
  }

  /** A small move: page, window and ink travel as one. */
  private nudge(by: number) {
    const token = this.token, start = scrollY, rect = this.measure(by);
    this.leader?.remove(); this.leader = null;
    if (rect) this.place(rect, true);
    const ink = this.ink.animate([{ transform: 'none' }, { transform: `translateY(${-by}px)` }], { duration: DUR.base, easing: EASE.inout, fill: 'forwards' });
    return new Promise<void>(resolve => {
      const step = () => {
        const over = token !== this.token, done = ink.effect?.getComputedTiming().progress ?? 1;
        if (!over) scrollTo({ top: start + by * done, behavior: 'instant' });
        if (!over && done < 1) return void requestAnimationFrame(step);
        ink.cancel(); resolve();
      };
      requestAnimationFrame(step);
    });
  }

  /** The screen has changed under the window (its size, a turned phone, paused motion): the step is framed again, at
      once, wherever the voice is. */
  private again(delay: number) { clearTimeout(this.timer); this.timer = window.setTimeout(() => void this.reframe(), delay); }
  private async reframe() {
    if (this.travelling) return this.again(DUR.base);
    this.timer = 0;
    const token = this.token, step = this.step, target = this.target, away = this.away;
    if (!step || !target) return;
    this.travelling = true;
    this.wipe();
    this.show(0, 0);
    this.lower(true);
    await wait(60); // the scenes measure themselves in the next frame
    if (token !== this.token) return;
    this.focus = null;
    this.choose(step, target);
    this.route(step, target);
    if (!away) {
      await this.sit('instant');
      if (token !== this.token) return;
      this.raise(step, target, true);
    }
    this.tint();
    this.travelling = false;
    this.land(true);
    this.away = away;
    const said = this.said;
    this.prepareMarks(step);
    this.word(said, false);
  }

  private wipe() {
    this.marks.forEach(mark => { mark.lines.forEach(line => line.remove()); mark.lines = []; });
    this.leader?.remove(); this.leader = null;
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
    const still = motionReduced(), text = mark.range!.startContainer.parentElement!, size = parseFloat(getComputedStyle(text).fontSize);
    // Headline lines sit so close that a line under their box would strike the next one: theirs hangs on the baseline.
    const drop = size > 28 ? size * .1 - descent(text) : 2;
    const button = text.closest('button, .button');
    mark.lines = rects.map((rect, i) => {
      const line = el('absolute left-0 top-0 h-[var(--stroke-ink)] origin-left rounded-full bg-accent', this.ink);
      Object.assign(line.style, { width: `${rect.right - rect.left}px`, left: `${rect.left}px`, top: `${rect.bottom + drop}px` });
      if (button) line.style.background = getComputedStyle(button).color;
      if (animate && !still) line.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: DUR.enter, easing: EASE.out, delay: i * DUR.enter * .6, fill: 'backwards' });
      return line;
    });
  }

  /** A dashed leader from the spoken word in the caption bar up to the underline (wide screens only), where no other
      words lie on its way. */
  private lead(mark: Mark) {
    this.leader?.remove(); this.leader = null;
    const word = document.querySelector<HTMLElement>(`[data-tour-bar] [data-word="${mark.at}"]`);
    const line = mark.lines[0];
    if (innerWidth < 900 || !word || !line) return;
    const from = word.getBoundingClientRect(), to = { left: parseFloat(line.style.left), width: parseFloat(line.style.width), bottom: parseFloat(line.style.top) + 2 };
    const sx = from.left + from.width / 2, sy = from.top - 4, ex = to.left + Math.min(to.width / 2, 60), ey = to.bottom + 3;
    const length = Math.hypot(ex - sx, ey - sy);
    if (ey > sy - 24) return;
    const words = blocks(this.frames);
    for (let t = .02; t < .98; t += .02) {
      const x = sx + (ex - sx) * t, y = sy + (ey - sy) * t;
      if (words.some(b => x > b.left && x < b.right && y > b.top && y < b.bottom)) return;
    }
    const angle = Math.atan2(ey - sy, ex - sx) * 180 / Math.PI - 90;
    const leader = el('absolute left-0 top-0 w-px origin-top [background:repeating-linear-gradient(var(--accent)_0_4px,transparent_4px_8px)] after:absolute after:-bottom-[3px] after:-left-[3px] after:h-[7px] after:w-[7px] after:rounded-full after:bg-accent', this.ink);
    const turn = `rotate(${angle}deg)`;
    Object.assign(leader.style, { height: `${length}px`, left: `${sx}px`, top: `${sy}px`, transform: turn });
    this.leader = leader;
    if (motionReduced()) return;
    leader.animate([{ transform: `${turn} scaleY(0)`, opacity: 1 }, { transform: turn, opacity: 1, offset: .25 }, { transform: turn, opacity: 1, offset: .8 }, { transform: turn, opacity: 0 }], { duration: DUR.scene * 2, easing: EASE.out, fill: 'forwards' });
  }

  clearMarks() { this.wipe(); this.marks = []; }

  /** Keeps the window and underlines on their content when the page moves under them. */
  private onScroll = (event: Event) => {
    if ((event.target as Element).closest?.('[data-tour-bar]')) return;
    if (!this.travelling && !this.timer && event.target === document) this.away = Math.abs(scrollY - this.seat) > 40;
    this.schedule();
  };
  // A phone's address bar comes and goes with the scroll: only a real change of the screen frames the step again.
  private onResize = () => {
    if (this.step && (innerWidth !== this.size.w || Math.abs(innerHeight - this.size.h) > (phone() ? 120 : 0))) { this.show(0, 0); this.again(220); }
    else this.schedule();
  };
  private schedule = () => { if (!this.frame) this.frame = requestAnimationFrame(this.relayout); };
  private relayout = () => {
    this.frame = 0;
    if (this.travelling || this.timer || !this.rect) return;
    const rect = this.measure();
    if (!rect) { this.show(0); return; }
    this.show(1);
    this.place(rect, false);
    this.leader?.remove(); this.leader = null;
    this.redraw();
  };
  private redraw() {
    this.marks.filter(mark => mark.lines.length).forEach(mark => {
      mark.lines.forEach(line => line.remove()); mark.lines = [];
      if (mark.range && this.shows(mark.range)) this.underline(mark, false);
    });
  }

  /** Fades the camera out; resolves when it is gone. */
  hide() {
    this.token++;
    clearTimeout(this.timer);
    this.ring(false);
    this.cover(false);
    this.show(0);
    this.lower();
    return wait(motionReduced() ? 0 : DUR.base);
  }

  destroy() {
    this.token++;
    clearTimeout(this.timer);
    cancelAnimationFrame(this.frame);
    this.ring(false);
    this.lower(true);
    this.page.disconnect();
    this.bar.disconnect();
    document.removeEventListener('scroll', this.onScroll, { capture: true });
    removeEventListener('resize', this.onResize);
    document.documentElement.style.scrollPaddingBottom = '';
    this.dip.remove();
    this.root.remove();
  }
}
