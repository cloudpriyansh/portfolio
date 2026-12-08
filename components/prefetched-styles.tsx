'use client';

import { useEffect } from 'react';

// When Next prefetches a route (a project card scrolled into view, for
// example), React preloads that route's stylesheets with
// <link rel="preload" as="style">. Nothing uses them until the visitor opens
// the route, so Chrome warns about each one about three seconds later. This
// component takes each preloaded stylesheet into a link that never applies
// (media="not all"), which uses the preload and leaves the console clean.
// The file is already downloaded, so this costs no extra request, and the
// route's styles are ready when the page opens.
//
// Its href carries a #prefetched fragment. The browser serves it from the same
// cached file (fragments are not part of the cache key), but React's lookup
// for an existing stylesheet matches the exact href, so React still inserts
// the real stylesheet when the route opens.
export function PrefetchedStyles() {
  useEffect(() => {
    const take = (node: Node) => {
      if (!(node instanceof HTMLLinkElement) || node.rel !== 'preload' || node.as !== 'style' || !node.href) return;
      const href = `${node.getAttribute('href')}#prefetched`;
      if (document.head.querySelector(`link[href="${CSS.escape(href)}"]`)) return;
      const sheet = document.createElement('link');
      sheet.rel = 'stylesheet';
      sheet.media = 'not all';
      sheet.href = href;
      node.after(sheet);
    };
    document.head.querySelectorAll('link[rel="preload"][as="style"]').forEach(take);
    const observer = new MutationObserver(records => records.forEach(record => record.addedNodes.forEach(take)));
    observer.observe(document.head, { childList: true });
    return () => observer.disconnect();
  }, []);
  return null;
}
