import { useEffect, useState } from 'react';
import { motionReduced } from '../tour/motion';
export function saveData() {
  return Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);
}
export function useActive(ref: React.RefObject<HTMLElement | null>, margin = '0px') {
  const [active, set] = useState(false);
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    let inView = false;
    const sync = () => set(inView && !document.hidden && !motionReduced() && !saveData());
    const watch = new MutationObserver(sync);
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] });
    const observer = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        sync();
      },
      { rootMargin: margin },
    );
    if (ref.current) observer.observe(ref.current);
    media.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      observer.disconnect();
      watch.disconnect();
      media.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [ref, margin]);
  return active;
}
