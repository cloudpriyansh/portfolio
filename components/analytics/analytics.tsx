'use client';

import { useEffect } from 'react';
import { TOKEN } from './track';

const SETTLE_MS = 1000;

/** Loads PostHog once the page has loaded and gone quiet, so it never competes with the first paint or early input. */
export function Analytics() {
  useEffect(() => {
    if (!TOKEN) return;
    let timer = 0;
    const start = () => void import('./posthog').then(({ startPostHog }) => startPostHog(TOKEN!)).catch(() => {}); // blocked or offline: the site goes on without it
    const idle = () => ('requestIdleCallback' in window ? requestIdleCallback(start, { timeout: 2000 }) : start());
    const arm = () => { timer = window.setTimeout(idle, SETTLE_MS); };
    if (document.readyState === 'complete') arm(); else addEventListener('load', arm, { once: true });
    return () => { clearTimeout(timer); removeEventListener('load', arm); };
  }, []);
  return null;
}
