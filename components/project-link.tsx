'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, type ComponentProps } from 'react';

type Props = Omit<ComponentProps<typeof Link>, 'href' | 'onNavigate'> & {
  slug: string;
  returning?: boolean;
};

function markProject(container: Element | null) {
  const art = container?.querySelector<HTMLElement>('[data-cover-art]');
  const title = container?.querySelector<HTMLElement>('h1, h3');
  // Project pages have no cover art, so only the name is shared between the two views.
  if (!title) return;
  if (art) art.style.viewTransitionName = 'project-art';
  title.style.viewTransitionName = 'project-name';
  return () => {
    art?.style.removeProperty('view-transition-name');
    title.style.removeProperty('view-transition-name');
  };
}

export function ProjectLink({ slug, returning = false, ...props }: Props) {
  const router = useRouter();
  const navigating = useRef(false);
  const href = returning ? '/#' + slug : '/projects/' + slug + '/';
  const card = '#' + slug + '[data-project-step]';
  const detail = 'main[data-project-detail="' + slug + '"]';

  return <Link {...props} href={href} onNavigate={event => {
    if (!document.startViewTransition || document.documentElement.dataset.motion === 'paused' ||
        matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    if (navigating.current) {
      event.preventDefault();
      return;
    }
    const clearSource = markProject(document.querySelector(returning ? detail : card));
    if (!clearSource) return;
    event.preventDefault();
    navigating.current = true;
    let clearDestination: (() => void) | undefined;
    const transition = document.startViewTransition(() => new Promise<void>(resolve => {
      // The router commits asynchronously. Capture the new view when its elements exist.
      const observer = new MutationObserver(() => {
        clearDestination = markProject(document.querySelector(returning ? card : detail));
        if (!clearDestination) return;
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
      }, 450);
      router.push(href);
    }));
    void transition.finished.finally(() => {
      clearSource();
      clearDestination?.();
      navigating.current = false;
    });
  }} />;
}
