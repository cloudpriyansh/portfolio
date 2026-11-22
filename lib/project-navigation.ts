// Register before first paint so a returning document can participate before hydration.
export const projectNavigation = `(() => {
  function prepare(event) {
    const transition = event.viewTransition;
    if (!transition) return;
    const trip = event.activation || window.navigation?.activation;
    const from = trip?.from?.url;
    const to = trip?.entry?.url;
    const paths = from && to ? [new URL(from).pathname, new URL(to).pathname] : [];
    const slug = paths.map(path => path.match(/^\\/projects\\/([a-z0-9-]+)\\/?$/)?.[1]).find(Boolean);
    if (!slug || !paths.includes('/') || document.documentElement.dataset.motion === 'paused' || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      transition.skipTransition();
      return;
    }
    const home = location.pathname === '/';
    const art = document.querySelector(home ? '#' + CSS.escape(slug) + ' [data-cover-art]' : '[data-cover-art]');
    const title = document.querySelector(home ? '#' + CSS.escape(slug) + '-title' : 'main h1');
    if (!art || !title) { transition.skipTransition(); return; }
    const rect = art.getBoundingClientRect();
    if (home && event.type === 'pageswap' && (rect.bottom <= 0 || rect.top >= innerHeight)) {
      transition.skipTransition();
      return;
    }
    art.style.viewTransitionName = 'project-art';
    title.style.viewTransitionName = 'project-name';
    transition.finished.finally(() => {
      art.style.removeProperty('view-transition-name');
      title.style.removeProperty('view-transition-name');
    });
  }
  addEventListener('pageswap', prepare);
  addEventListener('pagereveal', prepare);
})();`;
