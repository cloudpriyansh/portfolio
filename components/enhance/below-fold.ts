/**
 * Whether an element starts below the fold (its top lower than `innerHeight * ratio`).
 *
 * Home sections below the first screen skip rendering until they come near it
 * (`.defer-render`, app/globals.css). For an element inside one of those, the
 * section's own box answers the question first: measuring the element itself
 * would make the browser lay the whole section out early.
 */
export function belowFold(element: HTMLElement, ratio = 1) {
  const section = element.closest<HTMLElement>('.defer-render');
  if (section && section.getBoundingClientRect().top > innerHeight) return true;
  return element.getBoundingClientRect().top > innerHeight * ratio;
}
