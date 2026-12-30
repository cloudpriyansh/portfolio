// The end of the set. Where there is room, the last screen of Contact holds still while the camera pulls back: the
// real section shrinks to one sheet on a drafting table, among pictures of the others and "Drafted, then built.".
// Point at a sheet and it lifts; pick it and it fills the screen, with the page behind it already on that section.
// On narrow screens the sheets are a pile under Contact that deals itself out into a small index.
//
// The camera is one transform list, scrubbed by a view timeline on two elements: the table's plane and Contact
// itself (pinned with position: sticky). Nothing runs while the page rests. Once the camera stands still a second,
// motionless copy of the table takes over: its sheets are small layers of their own, so that lifting one moves a layer
// and draws nothing. (Under the camera's animation Chrome draws every layer as large as it ever gets, and pointing at a
// sheet there redrew the whole table: it flickered on Retina screens.) Without scroll timelines, with reduced
// motion, while paused and during the narrated tour, the page ends as it is laid out: Contact, then the title block.
// The pictures are made by scripts/table-sheets.mjs (npm run sheets).
import { track } from '../analytics/track';
import { backTo, whereNow, type Place } from '../hold-place';
import { DUR, EASE } from '../motion-tokens';

type Cleanup = () => void;
type Sheet = { name: string; label: string; href: string; to: () => number };
type Spot = { x: number; y: number; w: number; h: number; turn: number };

const root = document.documentElement;
/** Where an element is laid out in the document, ignoring transforms. */
const layoutTop = (element: HTMLElement | null) => {
  let y = 0;
  for (let at = element; at; at = at.offsetParent as HTMLElement | null) y += at.offsetTop;
  return y;
};
const find = (selector: string) => document.querySelector<HTMLElement>(selector);
/** The scroll position a sheet opens at. A pinned scene opens fully played. */
const top = (selector: string, less = 0) => () => layoutTop(find(selector)) - less;
const played = () => {
  const stage = find('#toolkit [data-deck-stage]');
  if (!stage || getComputedStyle(stage).position !== 'sticky') return layoutTop(find('#toolkit'));
  const track = stage.parentElement!;
  return layoutTop(track) + track.offsetHeight - innerHeight - 2;
};
/** Pinned, the row of projects has room for the header inside it; as a list it needs some above it. */
const rail = () => layoutTop(find('#more-work')) - (find('#more-work')?.dataset.mode === 'pinned' ? 0 : 100);
const SHEETS: Sheet[] = [
  { name: 'hello', label: '00 · Hello', href: '#top', to: () => 0 },
  { name: 'work', label: '01 · Work', href: '#work', to: top('#work-title', 150) },
  { name: 'more', label: '01 · 9 more', href: '#more-work', to: rail },
  { name: 'about', label: '02 · About', href: '#about', to: top('#about') },
  { name: 'stack', label: '03 · Stack', href: '#toolkit', to: played },
  { name: 'journey', label: '04 · Experience', href: '#experience', to: top('#experience') },
];
const CONTACT: Omit<Sheet, 'to'> = { name: 'contact', label: '05 · Contact', href: '#contact' };

const LENS = 1900;          // px, the perspective
const TILT = 18;            // degrees the table leans back at the end
const GAP = [24, 40];       // px between sheets once the camera is back; the rows leave room for the names
const ROOM = { side: 44, top: 104, foot: 64 }; // px kept clear around the table: the header, the caption
const TRAVEL = 1.35;        // screens of scrolling the camera takes
const LABEL = 12.5;         // px, the size of the names once the camera is back
const ASPECT = 1.6;         // the pictures
const DRAWN = 1440;         // px, the width of the window they were taken in
const MARGIN = .035;        // of a picture's width: its page margin, less the one of a small screen

const picture = (sheet: Sheet, sizes: string) => {
  const src = (width: number) => `/table/${sheet.name}-${root.dataset.theme === 'dark' ? 'dark' : 'light'}-${width}.webp`;
  return { src: src(1200), srcset: `${src(600)} 600w, ${src(1200)} 1200w`, sizes };
};

/** Rows of sheets around Contact's own box: three by three, or two rows of four on wide, short screens. */
function layout(W: number, H: number, vh: number, wide: boolean, s: number): Record<string, Spot> {
  const w = Math.min(W, H * ASPECT), h = w / ASPECT, gx = GAP[0] / s, gy = GAP[1] / s;
  const rows = wide ? [['hello', 'work', 'more', 'about'], ['stack', 'journey', 'contact', 'end']] : [['hello', 'work', 'more'], ['about', 'contact', 'stack'], ['journey', 'end']];
  const turns: Record<string, number> = { hello: -2.4, work: 1.2, more: 2.2, about: 1.6, stack: -1.5, journey: -1.2, end: 1.1, contact: 0 };
  const home = rows.findIndex(row => row.includes('contact')), middle = vh - H / 2;
  const width = (name: string) => name === 'contact' ? W : w;
  const span = (row: string[]) => row.reduce((sum, name) => sum + width(name), 0) + gx * (row.length - 1);
  // The row that holds Contact is placed first; the others are centred on it.
  const left = -rows[home].slice(0, rows[home].indexOf('contact')).reduce((sum, name) => sum + width(name) + gx, 0), centre = left + span(rows[home]) / 2;
  const spots: Record<string, Spot> = {};
  rows.forEach((row, r) => {
    let x = r === home ? left : centre - span(row) / 2;
    const y = middle + (r - home) * ((Math.max(H, h) + h) / 2 + gy);
    for (const name of row) { const own = name === 'contact' ? H : h; spots[name] = { x, y: y - own / 2, w: width(name), h: own, turn: turns[name] }; x += width(name) + gx; }
  });
  return spots;
}

/** The camera that shows every spot inside the room: scale and shift, found by projecting the corners. */
function frame(W: number, H: number, vh: number, wide: boolean) {
  const lean = TILT * Math.PI / 180, room = { w: W - ROOM.side * 2, h: vh - ROOM.top - ROOM.foot, x: 0, y: (ROOM.top + vh - ROOM.foot) / 2 - vh / 2 };
  let s = .22, dx = 0, dy = 0, spots = layout(W, H, vh, wide, s);
  for (let i = 0; i < 24; i++) {
    spots = layout(W, H, vh, wide, s);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const { x, y, w, h } of Object.values(spots)) for (const px of [x, x + w]) for (const py of [y, y + h + (GAP[1] - 8) / s]) {
      const u = px - W / 2, v = py - vh / 2, near = LENS / (LENS - v * Math.sin(lean) * s);
      const X = (u * s + dx) * near, Y = (v * Math.cos(lean) * s + dy) * near;
      x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y);
    }
    dx += (room.x - (x0 + x1) / 2) * .8; dy += (room.y - (y0 + y1) / 2) * .8;
    s *= 1 + (Math.min(room.w / (x1 - x0), room.h / (y1 - y0)) - 1) * .8;
  }
  return { s, dx, dy, spots };
}

const smooth = (t: number) => t * t * (3 - 2 * t);

let flying = false;
/** Fills the screen with the picked sheet, moves the page to its section behind it, and lets go. One at a time. */
async function open(image: HTMLImageElement, sheet: Sheet) {
  if (flying) return;
  flying = true;
  const box = image.getBoundingClientRect(), vh = innerHeight;
  // On a tall screen a picture as wide as the screen would leave most of it empty: there the flight goes on into the
  // picture until it is as high as the screen, with its headings at the page's margin.
  const tall = root.clientWidth / ASPECT < vh * .85, W = tall ? vh * ASPECT : root.clientWidth, k = box.width / W;
  const cover = document.createElement('div');
  cover.setAttribute('aria-hidden', 'true');
  cover.className = 'fixed left-0 top-0 z-[70] overflow-hidden bg-bg [transform-origin:0_0]';
  Object.assign(cover.style, { width: `${W}px`, height: `${vh}px` });
  const full = new Image();
  full.src = image.currentSrc || image.src; full.alt = ''; full.className = 'block w-full h-auto [transform-origin:0_0]';
  cover.append(full);
  await full.decode().catch(() => {});
  document.body.append(cover);
  const crop = Math.max(0, vh - box.height / k);
  // Wider windows have wider margins, not a larger page: the picture ends at the size of the page behind it.
  if (!tall && W > DRAWN) full.animate([{ transform: 'none' }, { transform: `translateX(${(W - DRAWN) / 2}px) scale(${DRAWN / W})` }], { duration: DUR.enter, easing: EASE.inout, fill: 'forwards' });
  await cover.animate([
    { transform: `translate(${box.x}px,${box.y}px) scale(${k})`, clipPath: `inset(0 0 ${crop}px 0 round 22px)` },
    { transform: tall ? `translateX(${-W * MARGIN}px)` : 'none', clipPath: 'inset(0 0 0 0 round 0px)' },
  ], { duration: DUR.enter, easing: EASE.inout, fill: 'forwards' }).finished.catch(() => {});
  root.dataset.rendered = 'all';
  history.pushState(history.state, '', sheet.href); // Back returns to the table
  scrollTo({ top: Math.max(0, sheet.to()), behavior: 'instant' });
  // Two frames for the section to draw, and once more in case drawing it moved it.
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  scrollTo({ top: Math.max(0, sheet.to()), behavior: 'instant' });
  // Reading goes on from here: the next Tab leads into this section, not back to the table.
  const section = find(sheet.name === 'hello' ? '#main' : sheet.href);
  if (section) { section.tabIndex = -1; section.style.outline = 'none'; section.focus({ preventScroll: true }); }
  await cover.animate([{ opacity: 1 }, { opacity: 0 }], { duration: DUR.quick, easing: EASE.out, fill: 'forwards' }).finished.catch(() => {});
  cover.remove();
  flying = false;
}

/** Builds the scene after Contact and keeps it in step with the window, the theme and the motion setting. */
export function sheetTable(stopped: () => boolean): Cleanup {
  const contact = document.getElementById('contact'), main = document.getElementById('main'), block = find('.title-block');
  if (!contact || !main || !block || !('ViewTimeline' in window) || !('rangeStart' in Animation.prototype)) return () => {};
  const Timeline = (window as unknown as { ViewTimeline: new (options: { subject: Element; inset?: unknown }) => AnimationTimeline }).ViewTimeline;
  let clear: Cleanup = () => {}, size = '', kept: Place | null = null;
  // Where the last scroll came to rest, at the window's present size. Only the end of the page needs it.
  let close = false;
  const keep = () => { if (size.startsWith(`${root.clientWidth}x${innerHeight}x`)) kept = close ? whereNow() : null; };

  const setup = () => {
    clear(); clear = () => {};
    size = `${root.clientWidth}x${innerHeight}x${contact.offsetHeight}`;
    if (stopped() || root.dataset.tour !== undefined) return;
    const undo: Cleanup[] = [];
    const camera = root.clientWidth >= 961 && innerHeight >= 520;
    const holder = document.createElement('div');
    holder.dataset.table = camera ? 'camera' : 'pile';
    holder.className = '[--table:#dcdfd0] dark:[--table:#0b1318] [--bg:var(--table)] [--grid:color-mix(in_srgb,var(--accent)_10%,transparent)]';
    main.append(holder);
    const comes = new IntersectionObserver(entries => { close = entries[entries.length - 1].isIntersecting; keep(); }, { rootMargin: '30% 0px' });
    comes.observe(holder);
    undo.push(() => { comes.disconnect(); holder.remove(); });
    const images: { sheet: Sheet; image: HTMLImageElement }[] = [];
    const card = (sheet: Sheet, sizes: string) => {
      const link = document.createElement('a'), image = new Image();
      link.href = sheet.href;
      image.alt = ''; image.decoding = 'async'; image.draggable = false; image.sizes = sizes;
      images.push({ sheet, image });
      link.append(image);
      link.addEventListener('click', event => {
        if (!flying) track('sheet_picked', { sheet: sheet.name });
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !image.complete || !image.naturalWidth) return;
        event.preventDefault(); event.stopPropagation();
        void open(image, sheet);
      });
      return { link, image };
    };
    // The pictures load as the end of the page comes near, in the theme that is on.
    const paint = (sizes: string) => images.forEach(({ sheet, image }) => {
      const next = picture(sheet, sizes);
      if (!image.src) {
        image.style.opacity = '0';
        image.addEventListener('load', () => { image.style.opacity = ''; image.animate({ opacity: [0, 1] }, { duration: DUR.base, easing: EASE.out }); }, { once: true });
        Object.assign(image, next);
        return;
      }
      const ready = new Image();
      Object.assign(ready, next);
      void ready.decode().catch(() => {}).then(() => { if (picture(sheet, sizes).src === next.src) Object.assign(image, next); });
    });
    const near = (sizes: string) => {
      let shown = false;
      const watch = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) { shown = true; watch.disconnect(); paint(sizes); } }, { rootMargin: '150% 0px' });
      watch.observe(holder);
      const theme = new MutationObserver(() => { if (shown) paint(sizes); });
      theme.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
      undo.push(() => { watch.disconnect(); theme.disconnect(); });
    };
    const scrub = (element: Element, keyframes: Keyframe[], timeline: AnimationTimeline, rangeStart: string, rangeEnd: string) => {
      const animation = element.animate(keyframes, { timeline, rangeStart, rangeEnd, fill: 'both' } as KeyframeAnimationOptions);
      undo.push(() => animation.cancel());
    };
    const inset = '0px';
    dispatchEvent(new Event('portfolio:table')); // Contact's own exit (sheets.ts) lets go of it before the camera takes it
    if (camera) table(); else pile();
    clear = () => { undo.reverse().forEach(step => step()); };

    function pile() {
      holder.className += ' relative z-[2] mt-8 rounded-[28px] bg-[var(--table)] px-5 pb-9 pt-7 overflow-clip';
      holder.innerHTML = `<nav aria-label="All sheets" class="!block"><p class="m-0 mb-5 text-[11px] font-semibold uppercase tracking-[1.4px] text-muted">The full set</p><div data-grid class="grid grid-cols-2 gap-x-4 gap-y-5 min-[620px]:grid-cols-3"></div></nav>`;
      const grid = holder.querySelector<HTMLElement>('[data-grid]')!;
      const timeline = new Timeline({ subject: grid, inset });
      const links = SHEETS.map(sheet => {
        const { link, image } = card(sheet, '(min-width: 620px) 30vw, 45vw');
        link.dataset.sheet = sheet.name;
        link.className = 'block text-ink active:[scale:.98]';
        image.className = 'block aspect-[8/5] h-auto w-full rounded-[9px] bg-surface shadow-[0_0_0_1px_var(--line),0_12px_22px_-12px_#1b2b2480]';
        link.insertAdjacentHTML('beforeend', `<span class="mt-2 block text-[12.5px] font-semibold leading-tight">${sheet.label}</span>`);
        return link;
      });
      grid.append(...links);
      near('(min-width: 620px) 30vw, 45vw');
      // Dealt from one pile in the middle, the last sheet first; done before the first row reaches the header, on a
      // phone held sideways too. Measured again whenever the grid changes (its styles can arrive after it does).
      let deals: Animation[] = [];
      const deal = () => {
        deals.forEach(animation => animation.cancel()); deals = [];
        const cx = grid.clientWidth / 2, cy = grid.offsetHeight / 2, pace = Math.min(1, (innerHeight - 96) / (grid.offsetHeight + innerHeight) / .49);
        const scrub = (element: Element, keyframes: Keyframe[], from: number, to: number) =>
          deals.push(element.animate(keyframes, { timeline, rangeStart: `cover ${(from * pace).toFixed(2)}%`, rangeEnd: `cover ${(to * pace).toFixed(2)}%`, fill: 'both' } as KeyframeAnimationOptions));
        links.forEach((link, i) => {
          const x = cx - link.offsetLeft + grid.offsetLeft - link.offsetWidth / 2, y = cy - link.offsetTop + grid.offsetTop - link.offsetHeight / 2, late = (links.length - 1 - i) * 3;
          link.style.position = 'relative'; link.style.zIndex = `${i}`;
          scrub(link, [{ transform: `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${[-7, 5, -3, 8, -5, 3][i]}deg) scale(1.12)`, easing: EASE.inout }, { transform: 'none' }], 12 + late, 34 + late);
          scrub(link.querySelector('span')!, [{ opacity: 0 }, { opacity: 1 }], 26 + late, 34 + late);
        });
      };
      const sized = new ResizeObserver(deal); // also its first run
      // Keyboard focus must not land on a sheet that still lies under the others: the page moves on until they are dealt.
      const onFocus = (event: FocusEvent) => {
        const link = event.target as Element;
        if (!link.matches(':focus-visible') || !link.getAnimations().some(animation => (animation.effect?.getComputedTiming().progress ?? 1) < 1)) return;
        requestAnimationFrame(() => scrollTo({ top: layoutTop(grid) - innerHeight + (grid.offsetHeight + innerHeight) * Math.min(.5, (innerHeight - 90) / (grid.offsetHeight + innerHeight)), behavior: 'instant' }));
      };
      grid.addEventListener('focusin', onFocus);
      sized.observe(grid);
      undo.push(() => { sized.disconnect(); deals.forEach(animation => animation.cancel()); });
    }

    function table() {
      const W = root.clientWidth, vh = innerHeight, H = contact!.offsetHeight, travel = Math.round(vh * TRAVEL);
      const three = frame(W, H, vh, false), four = frame(W, H, vh, true), { s, dx, dy, spots } = four.s > three.s ? four : three;
      const wood = 'radial-gradient(90% 90% at 50% 38%,color-mix(in srgb,var(--table) 55%,var(--surface)),var(--table))';
      holder.style.cssText = `position:relative;z-index:2;height:${vh + travel}px;margin-top:-${vh}px;pointer-events:none`;
      holder.innerHTML = `<nav aria-label="All sheets" class="sticky top-0 !block overflow-clip" style="height:${vh}px;background:${wood}">
        <div data-plane aria-hidden="true" class="absolute inset-0"></div>
        <div data-rest class="absolute inset-0" style="background:${wood};pointer-events:none"><div data-still class="absolute inset-0"></div></div>
        <p data-note class="absolute bottom-[22px] left-0 right-0 m-0 text-center text-[13px] leading-5 text-muted">The full set. Pick a sheet to go back to it.</p></nav>`;
      const part = (name: string) => holder.querySelector<HTMLElement>(`[data-${name}]`)!;
      const stage = holder.firstElementChild as HTMLElement, plane = part('plane'), rest = part('rest'), still = part('still'), note = part('note');
      // Both tables are laid out in the size they have once the camera is back; on the way there the plane is enlarged.
      const px = (value: number) => `${(value * s).toFixed(2)}px`;
      stage.style.setProperty('--round', px(22));
      stage.style.setProperty('--shade', `0 0 0 ${px(2)} var(--line),0 ${px(60)} ${px(110)} -${px(40)} #0f1d1799`);
      const paper = 'block rounded-[var(--round)] bg-surface text-ink [box-shadow:var(--shade)]';
      const label = (text: string) => `<span class="absolute left-0 top-full mt-[9px] whitespace-nowrap" style="font:600 ${LABEL}px/1.25 var(--sans)">${text}</span>`;
      const put = (onto: HTMLElement, element: HTMLElement, { x, y, w, h, turn }: Spot) => {
        element.style.cssText = `position:absolute;left:${(W / 2 + (x - W / 2) * s).toFixed(2)}px;top:${(vh / 2 + (y - vh / 2) * s).toFixed(2)}px;width:${px(w)};height:${px(h)};--turn:${turn}deg;rotate:${turn}deg`;
        onto.append(element);
      };
      const lay = (onto: HTMLElement) => {
        const live = onto === still, reach = 1.35, lines = document.createElement('i');
        lines.style.cssText = `position:absolute;left:${W * (1 - reach) / 2}px;top:${vh * (1 - reach) / 2}px;width:${W * reach}px;height:${vh * reach}px;background:linear-gradient(var(--grid) 1px,transparent 1px) 50% 50%/30px 30px,linear-gradient(90deg,var(--grid) 1px,transparent 1px) 50% 50%/30px 30px`;
        onto.append(lines);
        const last = document.createElement('div'), { w } = spots.end;
        last.className = `${paper} !flex flex-col justify-center`;
        last.innerHTML = `<span class="font-semibold uppercase text-muted" style="font-size:${px(w * .027)};letter-spacing:.16em">End of set</span><span class="font-heading font-medium" style="font-size:${px(w * .115)};line-height:1.08;letter-spacing:-.055em;margin-top:.32em">Drafted, then <span class="accent-serif" style="display:block;letter-spacing:-.02em">built.</span></span>`;
        put(onto, last, spots.end);
        last.style.padding = `0 ${px(w * .085)}`;
        // Contact's place on the table: its shadow, its name, and the way back into the form.
        const slot = document.createElement('a');
        slot.href = CONTACT.href; slot.className = `${paper} group [outline:none]`;
        slot.innerHTML = `${label(CONTACT.label)}${live ? '<i class="pointer-events-none absolute -inset-[4px] rounded-[calc(var(--round)+4px)] opacity-0 [border:2px_solid_var(--accent)] [will-change:opacity] group-hover:opacity-100 group-focus-visible:opacity-100"></i>' : ''}`;
        slot.addEventListener('click', () => track('sheet_picked', { sheet: CONTACT.name }));
        put(onto, slot, spots.contact);
        const links = SHEETS.map(sheet => {
          const { link, image } = card(sheet, '1200px');
          image.className = 'block h-full w-full rounded-[var(--round)] object-cover object-top';
          if (live) {
            // What reacts to the pointer (the link, and the strip its name stands on) keeps still; only the sheet on it
            // lifts. Were it the link that moved, its edge could slip away under the pointer, over and over.
            const face = document.createElement('span');
            face.className = `${paper} pointer-events-none absolute inset-0 [will-change:transform] transition-transform duration-[var(--dur-base)] ease-[var(--ease-out)] group-hover:[transform:rotate(calc(var(--turn)*-1))_scale(1.06)] group-focus-visible:[transform:rotate(calc(var(--turn)*-1))_scale(1.06)] group-focus-visible:[outline:3px_solid_var(--accent)] group-focus-visible:[outline-offset:3px]`;
            face.append(image); face.insertAdjacentHTML('beforeend', label(sheet.label));
            link.className = "group block [outline:none] after:absolute after:left-0 after:top-full after:h-[28px] after:w-[118px] after:content-['']";
            link.append(face);
          } else {
            link.className = paper;
            link.insertAdjacentHTML('beforeend', label(sheet.label));
          }
          put(onto, link, spots[sheet.name]);
          return link;
        });
        onto.append(slot); // tab order: 00 to 05
        if (live) [...links, slot].forEach((link, i) => { link.dataset.sheet = (SHEETS[i] ?? CONTACT).name; });
        else [...links, slot].forEach(link => { link.tabIndex = -1; });
      };
      lay(plane); lay(still);
      near('1200px');

      // Contact holds at the bottom of the screen while the holder scrolls by, and takes the same camera.
      const origin = { position: contact!.style.position, top: contact!.style.top, transformOrigin: contact!.style.transformOrigin };
      Object.assign(contact!.style, { position: 'sticky', top: `${vh - H}px`, transformOrigin: `50% ${H - vh / 2}px` });
      const close = block!.querySelector<HTMLElement>('.tb-close');
      block!.style.gridTemplateColumns = 'repeat(4,1fr)';
      if (close) close.style.display = 'none'; // its line lies on the table now
      undo.push(() => { Object.assign(contact!.style, origin, { pointerEvents: '' }); block!.style.gridTemplateColumns = ''; if (close) close.style.display = ''; });

      const timeline = new Timeline({ subject: holder, inset });
      const STEPS = 20, STILL = .82, shots = (size: number) => {
        const pull = Array.from({ length: STEPS + 1 }, (_, i) => {
          // An even pull: the scale falls by the same share each step, eased at both ends.
          const t = smooth(i / STEPS), k = s ** t, back = (1 - k) / (1 - s), scale = (k / size).toFixed(5);
          return { offset: .02 + i / STEPS * (STILL - .02), transform: `perspective(${LENS}px) translate(${(dx * back).toFixed(2)}px,${(dy * back).toFixed(2)}px) scale3d(${scale},${scale},${scale}) rotateX(${(TILT * smooth(Math.max(0, i / STEPS - .25) / .75)).toFixed(3)}deg)` };
        });
        return [{ ...pull[0], offset: 0 }, ...pull, { ...pull[STEPS], offset: 1 }];
      };
      scrub(plane, shots(s), timeline, 'contain 0%', 'contain 100%');
      scrub(contact!, shots(1), timeline, 'contain 0%', 'contain 100%');
      still.style.transform = shots(s)[STEPS + 1].transform;
      scrub(rest, [{ opacity: 0 }, { opacity: 0, offset: STILL }, { opacity: 1, offset: STILL + .001 }, { opacity: 1 }], timeline, 'contain 0%', 'contain 100%');
      scrub(stage, [{ opacity: 0 }, { opacity: 1 }], timeline, 'contain 0%', 'contain 4%');
      // The margin pen's last stretch belongs to the page, not to the sheet on the table.
      contact!.querySelectorAll('.ink-pen').forEach(pen => scrub(pen, [{ opacity: 1 }, { opacity: 0 }], timeline, 'contain 0%', 'contain 3%'));
      scrub(note, [{ opacity: 0 }, { opacity: 1 }], timeline, 'contain 74%', 'contain 84%');

      // Away from the form, its small copy of a form is a sheet to pick up, not fields to fill in.
      const start = () => layoutTop(holder), form = () => start() + vh - H;
      /** Calls back when the camera has come this far, and when it is before that again. */
      const from = (share: number, change: (there: boolean) => void) => {
        const mark = document.createElement('i');
        mark.style.cssText = `position:absolute;left:0;width:1px;top:${travel * share}px;bottom:0`;
        holder.append(mark);
        const gate = new IntersectionObserver(entries => change(entries[entries.length - 1].isIntersecting), { rootMargin: '0px 0px -100% 0px' }); // a busy page reports several at once
        gate.observe(mark);
        undo.push(() => gate.disconnect());
      };
      from(.1, back => {
        if (back) dispatchEvent(new Event('portfolio:table-shown'));
        contact!.style.pointerEvents = back ? 'none' : '';
        stage.style.pointerEvents = back ? 'auto' : '';
        contact!.toggleAttribute('data-away', back);
      });
      from(STILL, there => { rest.style.pointerEvents = there ? 'auto' : 'none'; });
      const toForm = (event: MouseEvent) => {
        if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const link = event.target instanceof Element ? event.target.closest('a') : null;
        // Pinned, Contact is always "here": a link to it has to scroll to where it lies in the page.
        if (link?.hash !== '#contact' || link.pathname !== location.pathname || scrollY < start() - 1) return;
        event.preventDefault();
        if (location.hash !== link.hash) history.pushState(history.state, '', link.hash);
        scrollTo({ top: Math.min(start(), form() - (holder.contains(link) ? 0 : 100)) });
      };
      // Coming back to the window focuses the same element again: that is no reason to move the page.
      let asleep: Element | null = null;
      const onBlur = () => { asleep = document.activeElement; };
      const onWake = () => { setTimeout(() => { asleep = null; }, DUR.instant); };
      const toField = (event: FocusEvent) => { if (event.target !== asleep && contact!.hasAttribute('data-away')) scrollTo({ top: start(), behavior: 'instant' }); };
      const toTable = (event: FocusEvent) => {
        if (event.target === asleep || !(event.target as Element).matches(':focus-visible') || scrollY >= start() + travel * STILL) return;
        requestAnimationFrame(() => scrollTo({ top: start() + travel * .9, behavior: 'instant' }));
      };
      document.addEventListener('click', toForm);
      contact!.addEventListener('focusin', toField);
      stage.addEventListener('focusin', toTable);
      addEventListener('blur', onBlur); addEventListener('focus', onWake);
      undo.push(() => {
        removeEventListener('blur', onBlur); removeEventListener('focus', onWake);
        contact!.removeAttribute('data-away');
        document.removeEventListener('click', toForm); contact!.removeEventListener('focusin', toField);
      });
    }
  };
  setup();
  // The narrated tour leaves out the scene, and its last step stands a little past where the scene begins (the form has
  // to clear the caption bar). Closed there, the page first goes back to that point, so the form doesn't jump away.
  let since = 0;
  const after = () => {
    clearTimeout(since);
    const past = innerHeight - contact.getBoundingClientRect().bottom;
    if (stopped() || root.clientWidth < 961 || past < 1) return setup();
    if (past < innerHeight * .65) {
      scrollBy({ top: -Math.ceil(past), behavior: 'smooth' });
      since = window.setTimeout(setup, DUR.enter);
      return;
    }
    const end = block.getBoundingClientRect().top;
    setup();
    scrollBy({ top: block.getBoundingClientRect().top - end, behavior: 'instant' });
  };
  const prefs = new MutationObserver(records => {
    if (root.dataset.tour === undefined && records.some(record => record.attributeName === 'data-tour')) after(); else setup();
  });
  prefs.observe(root, { attributes: true, attributeFilter: ['data-motion', 'data-tour'] });
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  reduce.addEventListener('change', setup);
  let timer = 0;
  // Phones resize the window as their address bar hides; the pile only depends on the width.
  const changed = () => {
    const next = `${root.clientWidth}x${innerHeight}x${contact.offsetHeight}`, [w] = size.split('x');
    if (next === size || (root.clientWidth < 961 && w === `${root.clientWidth}`)) return;
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      // In a window of another size the last resting place counts; if only the form grew, where the reader is right now.
      const place = size.startsWith(`${root.clientWidth}x${innerHeight}x`) ? whereNow() : kept;
      setup();
      if (place?.end !== undefined) backTo(place);
    }, DUR.instant);
  };
  // scripts/table-sheets.mjs photographs each section where its sheet opens.
  const where = (event: Event) => { const sheet = SHEETS.find(item => item.name === (event as CustomEvent<string>).detail); if (sheet) dispatchEvent(new CustomEvent('portfolio:sheet-top', { detail: Math.max(0, Math.round(sheet.to())) })); };
  addEventListener('portfolio:sheet-where', where);
  addEventListener('resize', changed, { passive: true });
  addEventListener('scrollend', keep);
  const grown = new ResizeObserver(changed);
  grown.observe(contact);
  return () => { clearTimeout(timer); clearTimeout(since); prefs.disconnect(); grown.disconnect(); removeEventListener('resize', changed); removeEventListener('scrollend', keep); removeEventListener('portfolio:sheet-where', where); reduce.removeEventListener('change', setup); clear(); };
}
