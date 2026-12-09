// How big the stage's app is drawn. Shared by the stage and its loading skeleton (demo-launcher.tsx, page
// bundle: keep this tiny), so the page does not move when the stage mounts.

export type Size = { width: number; height: number };
export type Fit = { compact: boolean; scale: number; appWidth: number; appHeight: number };

export const DESKTOP: Size = { width: 1280, height: 800 };
export const COMPACT: Size = { width: 420, height: 680 };

/** Below this stage width the app gets its compact layout: the desktop one would be drawn at about .6 or less, so
 *  its 13px interface text would land near 7-8px. 1440×900 (864px stage) stays desktop; tablets, 1366×768 and
 *  1024×768 (653px stage) get the compact layout at full size. */
export const COMPACT_BELOW = 760;
/** The stage is never wider than `(100svh - 360px) * 1.6`, so the window and its caption bar fit under the sticky
 *  header (86px + window chrome 44 + 12 + caption bar). The same rule as a class: */
export const STAGE_WIDTH = 'max-w-[max(560px,calc((100svh-360px)*1.6))]';
/** Height kept for the header, window chrome and caption bar when the compact app is drawn at full size. */
const COMPACT_RESERVE = 350;
/** The shortest a full-size compact app gets on a short screen (1366×768, 1024×768). */
const COMPACT_MIN_HEIGHT = 400;
/** How much wider than its phone width a full-size compact app may grow on a tablet. */
const COMPACT_GROW = 1.5;

/** `available`: the width the stage may take; `viewport`: the window height. */
export function fitStage(available: number, viewport: number, desktop: Size = DESKTOP, compact: Size = COMPACT): Fit {
  if (available >= COMPACT_BELOW) return { compact: false, scale: Math.min(1, available / desktop.width), appWidth: desktop.width, appHeight: desktop.height };
  const scale = Math.min(1, available / compact.width);
  // Phones: the phone layout, shrunk a little to fit.
  if (scale < 1) return { compact: true, scale, appWidth: compact.width, appHeight: compact.height };
  // Tablets and short laptops: the compact layout at full size, as wide as there is room for and as tall as the screen allows.
  return {
    compact: true, scale: 1,
    appWidth: Math.floor(Math.min(available, compact.width * COMPACT_GROW)),
    appHeight: Math.round(Math.max(COMPACT_MIN_HEIGHT, Math.min(compact.height, viewport - COMPACT_RESERVE))),
  };
}
