/**
 * Motion tokens for script-driven animation. The CSS twins live at the top of
 * app/globals.css; keep the two in step.
 */
export const DUR = { instant: 100, quick: 180, base: 320, enter: 640, hero: 960, scene: 1600 } as const;
export const EASE = {
  out: 'cubic-bezier(.2,.75,.2,1)',
  inout: 'cubic-bezier(.65,0,.35,1)',
  exit: 'cubic-bezier(.4,0,1,1)',
  /** A damped spring (about 5% overshoot) for things that glide to a new place. Use springEase() in WAAPI. */
  spring: 'linear(0,.13,.39,.65,.85,.97,1.03,1.05,1.05,1.04,1.02,1.01,1 75%,1)',
} as const;
/** linear() easing is Chrome 113+, Safari 17.2+, Firefox 112+; WAAPI throws on an easing it can't parse, so fall back to out. */
export const springEase = () => typeof CSS !== 'undefined' && CSS.supports('transition-timing-function', EASE.spring) ? EASE.spring : EASE.out;
/** Per-frame follow factor for pointer-driven motion. */
export const LERP = .16;
export const STAGGER = 60;
/** The one trigger band for every reveal on the site. */
export const REVEAL_MARGIN = '0px 0px -8% 0px';
