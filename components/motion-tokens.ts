/**
 * Motion tokens for script-driven animation. The CSS twins live at the top of
 * app/globals.css; keep the two in step.
 */
export const DUR = { instant: 100, quick: 180, base: 320, enter: 640, hero: 960, scene: 1600 } as const;
export const EASE = {
  out: 'cubic-bezier(.2,.75,.2,1)',
  inout: 'cubic-bezier(.65,0,.35,1)',
  exit: 'cubic-bezier(.4,0,1,1)',
} as const;
/** Per-frame follow factor for pointer-driven motion. */
export const LERP = .16;
export const STAGGER = 60;
/** The one trigger band for every reveal on the site. */
export const REVEAL_MARGIN = '0px 0px -8% 0px';
