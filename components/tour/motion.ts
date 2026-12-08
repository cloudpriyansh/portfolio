// Shared by eager and lazy tour code; keep it free of styles and heavy imports.

/** True when the visitor asked for less motion (system setting or the header's pause button). */
export function motionReduced() {
  return matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'paused';
}

/** Smooth scrolling unless the visitor asked for less motion. */
export function scrollBehavior(): ScrollBehavior {
  return motionReduced() ? 'instant' : 'smooth';
}
