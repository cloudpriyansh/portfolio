/**
 * Where the reader is: the section under the middle of the screen, and how far through it they are. Past Contact:
 * how far through the drafting table (enhance/table.ts), if there is one, and how much of the footer shows (px).
 */
export type Place = { section: Element; share: number; end?: number; foot?: number };
const table = () => document.querySelector<HTMLElement>('[data-table]');

function atTheEnd(middle: number): Place | null {
  const contact = document.getElementById('contact'), sheets = table();
  if (!contact) return null;
  const at = (end: number, foot: number) => ({ section: contact, share: 1, end: Math.min(1, end), foot: Math.max(0, foot) });
  const box = (sheets ?? contact).getBoundingClientRect(), foot = innerHeight - box.bottom;
  if (!sheets) return foot > 1 ? at(1, foot) : null;
  if (sheets.dataset.table === 'camera') return box.top < -1 ? at(-box.top / (box.height - innerHeight), foot) : null;
  return box.top <= middle ? at((middle - box.top) / box.height, foot) : null;
}

export function whereNow(): Place | null {
  const middle = innerHeight / 2, end = atTheEnd(middle);
  if (end) return end;
  for (const section of document.querySelectorAll('main > section')) {
    const box = section.getBoundingClientRect();
    if (box.top <= middle && box.bottom > middle) return { section, share: (middle - box.top) / box.height };
  }
  return null;
}

/** Pinned scenes are much shorter with motion off: puts the reader back where they were once that has changed. */
export function backTo(place: Place | null) {
  if (!place) return;
  const { end, foot = 0 } = place;
  const offset = () => {
    if (end === undefined) { const box = place.section.getBoundingClientRect(); return box.top + place.share * box.height - innerHeight / 2; }
    const sheets = table(), box = (sheets ?? place.section).getBoundingClientRect();
    // With the footer in view the camera has long arrived, whatever share of a pile was on the screen before.
    if (!sheets || end === 1 || (foot > 1 && sheets.dataset.table === 'camera')) return box.bottom + foot - innerHeight;
    return sheets.dataset.table === 'camera' ? box.top + end * (box.height - innerHeight) : box.top + end * box.height - innerHeight / 2;
  };
  const settle = () => {
    const off = offset();
    if (Math.abs(off) > 8) scrollBy({ top: off, behavior: 'instant' });
  };
  settle();
  // Once more when the page has settled, unless the reader has moved on by then.
  let moved = false;
  const onInput = () => { moved = true; }, inputs = ['wheel', 'touchmove', 'keydown'];
  inputs.forEach(type => addEventListener(type, onInput, { passive: true }));
  requestAnimationFrame(() => requestAnimationFrame(() => {
    inputs.forEach(type => removeEventListener(type, onInput));
    if (!moved) settle();
  }));
}

const KEY = 'portfolio-place';
const sections = () => Array.from(document.querySelectorAll('main > section'));

/** Leaving the document: remembers the place for a reload. */
export function savePlace() {
  const place = whereNow();
  try { sessionStorage.setItem(KEY, JSON.stringify(place && { path: location.pathname, n: sections().indexOf(place.section), share: place.share, end: place.end, foot: place.foot })); } catch {}
}

let landed: string | undefined, moved = false;
/** How the visitor came to this document, as long as they are on the page they landed on. */
function arrival() {
  landed ??= location.pathname;
  moved ||= location.pathname !== landed;
  return moved ? undefined : (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type;
}
/** A link from elsewhere straight to a section. */
export const cameToSection = () => arrival() === 'navigate' && location.hash.length > 1;

/** The place a reload (or a return from another site) should go back to: only for the page it landed on, until another page opens. */
export function savedPlace(): Place | null {
  const how = arrival();
  if (!how) return null;
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as { path: string; n: number; share: number; end?: number; foot?: number } | null;
    const section = saved && saved.path === location.pathname && (how === 'reload' || how === 'back_forward') ? sections()[saved.n] : undefined;
    return section ? { section, share: saved!.share, end: saved!.end, foot: saved!.foot } : null;
  } catch { return null; }
}
