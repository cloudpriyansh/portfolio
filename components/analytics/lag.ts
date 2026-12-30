// Tells when scrolling is rough for a visitor, on which device and in which section. Frames are timed only while the
// page scrolls, and a report is sent only when many were late, at most a few times a visit.
import { track } from './track';

const LATE_MS = 50;       // under 20 frames a second
const MIN_MS = 500;       // too short a scroll says nothing; in time, since the slowest devices draw few frames
const MIN_FRAMES = 5;     // a jump to a section is not a scroll
const ROUGH_SHARE = 0.1;  // one frame in ten
const MAX_REPORTS = 5;
const REST_MS = 200;

export function watchScrolling() {
  let running = false, hidden = false, began = 0, last = 0, moved = 0, frames = 0, late = 0, worst = 0, reports = 0;
  const section = () => {
    const middle = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    if (middle?.closest('nav[aria-label="All sheets"]')) return 'table';
    return middle?.closest('section[id]')?.id || (location.pathname === '/' ? 'hero' : 'project');
  };
  const finish = () => {
    running = false;
    if (hidden || moved - began < MIN_MS || frames < MIN_FRAMES || late / frames < ROUGH_SHARE) return;
    track('slow_scroll', { section: section(), slow_share: Math.round(late / frames * 100) / 100, worst_ms: Math.round(worst), frames });
    if (++reports >= MAX_REPORTS) removeEventListener('scroll', onScroll);
  };
  const frame = (now: number) => {
    const took = now - last; last = now;
    if (hidden || now - moved > REST_MS) return finish();
    frames++; if (took > LATE_MS) late++; worst = Math.max(worst, took);
    requestAnimationFrame(frame);
  };
  const onScroll = () => {
    moved = performance.now();
    if (running) return;
    running = true; hidden = document.hidden; began = moved; frames = late = worst = 0;
    requestAnimationFrame(now => { last = now; requestAnimationFrame(frame); });
  };
  addEventListener('scroll', onScroll, { passive: true });
  // No frames are drawn in a hidden tab: the time away would count as one very long one.
  document.addEventListener('visibilitychange', () => { hidden ||= document.hidden; });
}
