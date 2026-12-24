/** Where the reader is: the section under the middle of the screen, and how far through it they are. */
export type Place = { section: Element; share: number };

export function whereNow(): Place | null {
  const middle = innerHeight / 2;
  for (const section of document.querySelectorAll('main > section')) {
    const box = section.getBoundingClientRect();
    if (box.top <= middle && box.bottom > middle) return { section, share: (middle - box.top) / box.height };
  }
  return null;
}

/** Pinned scenes are much shorter with motion off: puts the reader back where they were once that has changed. */
export function backTo(place: Place | null) {
  if (!place) return;
  const settle = () => {
    const box = place.section.getBoundingClientRect(), off = box.top + place.share * box.height - innerHeight / 2;
    if (Math.abs(off) > 8) scrollBy({ top: off, behavior: 'instant' });
  };
  settle();
  requestAnimationFrame(() => requestAnimationFrame(settle));
}

const KEY = 'portfolio-place';
const sections = () => Array.from(document.querySelectorAll('main > section'));

/** Leaving the document: remembers the place for a reload. */
export function savePlace() {
  const place = whereNow();
  try { sessionStorage.setItem(KEY, JSON.stringify(place && { path: location.pathname, n: sections().indexOf(place.section), share: place.share })); } catch {}
}

let landed: string | undefined, moved = false;
/** The place a reload (or a return from another site) should go back to: only for the page it landed on, until another page opens. */
export function savedPlace(): Place | null {
  landed ??= location.pathname;
  moved ||= location.pathname !== landed;
  if (moved) return null;
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as { path: string; n: number; share: number } | null;
    const how = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type;
    const section = saved && saved.path === location.pathname && (how === 'reload' || how === 'back_forward') ? sections()[saved.n] : undefined;
    return section ? { section, share: saved!.share } : null;
  } catch { return null; }
}
