'use client';

import { useEffect, useState } from 'react';

const clock = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' });

/** The time where Priyansh works, set after hydration and again on every full minute. */
export function LocalTime() {
  const [time, setTime] = useState('');
  useEffect(() => {
    let timer = 0;
    const tick = () => { setTime(clock.format(new Date())); timer = window.setTimeout(tick, 60_000 - Date.now() % 60_000 + 50); };
    tick();
    return () => clearTimeout(timer);
  }, []);
  return time ? <span className="local-time"> · {time} IST</span> : null;
}
