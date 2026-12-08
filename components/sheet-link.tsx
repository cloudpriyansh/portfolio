'use client';

// Page-to-page View Transition for links that have no shared element to morph
// (next project, tour hand-offs). The current page lifts away like a drawing
// slid off the table while the next sheet is drawn in from the bottom edge.
// Project cards and the "All projects" link keep their shared-element morph in
// project-link.tsx. Paused motion, reduced motion and browsers without View
// Transitions navigate normally.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, type ComponentProps } from 'react';

type Props = Omit<ComponentProps<typeof Link>, 'href' | 'onNavigate'> & {
  /** Destination project slug; the transition waits for its page to mount. */
  slug: string;
  /** Query string to append, e.g. "?play=1". */
  query?: string;
};

const EASE = 'cubic-bezier(.2,.75,.2,1)';

function animateSheets() {
  const root = document.documentElement;
  root.animate({ opacity: [1, .25], transform: ['none', 'translateY(-32px) scale(.985)'] },
    { duration: 440, easing: EASE, fill: 'both', pseudoElement: '::view-transition-old(root)' });
  root.animate({ clipPath: ['inset(100% 0 0 0)', 'inset(0 0 0 0)'] },
    { duration: 600, easing: EASE, fill: 'both', pseudoElement: '::view-transition-new(root)' });
}

export function SheetLink({ slug, query = '', ...props }: Props) {
  const router = useRouter();
  const navigating = useRef(false);
  const href = `/projects/${slug}/${query}`;

  return <Link {...props} href={href} onNavigate={event => {
    if (!document.startViewTransition || document.documentElement.dataset.motion === 'paused' ||
        matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    event.preventDefault();
    if (navigating.current) return;
    navigating.current = true;
    const arrived = () => document.querySelector(`main[data-project-detail="${slug}"]`);
    const transition = document.startViewTransition(() => new Promise<void>(resolve => {
      // The router commits asynchronously: capture the new view once it exists.
      const observer = new MutationObserver(() => {
        if (!arrived()) return;
        window.clearTimeout(timeout);
        observer.disconnect();
        resolve();
      });
      observer.observe(document.body, { childList: true, subtree: true });
      // A slow route should never leave the current screen frozen.
      const timeout = window.setTimeout(() => {
        observer.disconnect();
        transition.skipTransition();
        resolve();
      }, 700);
      router.push(href);
    }));
    transition.ready.then(animateSheets, () => {});
    void transition.finished.finally(() => { navigating.current = false; });
  }} />;
}
