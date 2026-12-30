'use client';

// The hero's "Play my portfolio" button. Only this button ships with the page;
// the narrator, captions, camera and tour bar load when the visitor reaches for
// it (hover or focus), together with the first line's voice, so the tour starts
// talking as soon as the page has arrived at the first step.
import { useCallback, useEffect, useRef, useState, type ComponentType, type RefObject } from 'react';
import { Play } from 'lucide-react';
import { track, type Events } from '../analytics/track';

type Place = Events['tour_closed'];
type Tour = ComponentType<{ placeRef: RefObject<Place | null>; onClose: () => void }>;
const load = () => import('./home-tour').then(module => { module.preloadTour(); return module; });

export function TourLauncher({ minutes }: { minutes: number }) {
  const [Tour, setTour] = useState<Tour | null>(null);
  const [loading, setLoading] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  // Where the open tour is, null while none is open. Reported once, when the tour closes or the page goes away under it.
  // Kept here because the tour's own effects run twice in development, which would report a close that never happened.
  const place = useRef<Place | null>(null);
  const reportClosed = useCallback(() => {
    if (place.current) track('tour_closed', place.current);
    place.current = null;
  }, []);
  useEffect(() => {
    addEventListener('pagehide', reportClosed); // added long before PostHog's own, which sends what is waiting
    return () => { removeEventListener('pagehide', reportClosed); reportClosed(); };
  }, [reportClosed]);

  async function open() {
    if (Tour || loading) return;
    setLoading(true);
    try {
      const tour = (await load()).default;
      setTour(() => tour);
    } finally { setLoading(false); }
  }

  return <>
    <button ref={button} type="button" className="button tour-launch" onClick={open} onPointerEnter={() => void load()} onFocus={() => void load()} aria-expanded={Boolean(Tour)} aria-busy={loading}>
      <span className="tour-launch-icon" aria-hidden="true"><Play size={12} fill="currentColor"/></span>
      Play my portfolio<span className="tour-launch-time">{minutes} min</span>
    </button>
    {Tour && <Tour placeRef={place} onClose={() => { reportClosed(); setTour(null); button.current?.focus({ preventScroll: true }); }}/>}
  </>;
}
