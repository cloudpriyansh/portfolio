'use client';

import { useEffect, useRef, useState } from 'react';

type Mark = { top: number; label: string };

/**
 * "Drafted, then built": one ink pen runs down the page's left margin from the
 * hero's base rule (#ink-pen-start) to the resting dot beside "Send message"
 * (#ink-pen-end). Scrolling draws the line; a registration tick marks each
 * section as the pen passes it. The drawing itself is CSS scroll-driven
 * (globals.css, "Ink pen"); this component only measures where the pen starts,
 * where it ends and where the sections begin, again whenever the page resizes.
 */
export function InkPen() {
  const pen = useRef<HTMLDivElement>(null);
  const [marks, setMarks] = useState<Mark[]>([]);

  useEffect(() => {
    const element = pen.current;
    const main = element?.offsetParent as HTMLElement | null;
    if (!element || !main) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const start = document.getElementById('ink-pen-start');
      const end = document.getElementById('ink-pen-end') ?? document.getElementById('contact');
      if (!start || !end) return;
      const origin = main.getBoundingClientRect().top;
      const y = (box: DOMRect) => box.top - origin;
      const top = y(start.getBoundingClientRect()) + start.offsetHeight / 2;
      const endBox = end.getBoundingClientRect();
      const bottom = end.id === 'contact' ? y(endBox) + endBox.height * .7 : y(endBox) + end.offsetHeight / 2;
      element.style.top = `${top}px`;
      element.style.height = `${Math.max(0, bottom - top)}px`;
      const sections = Array.from(main.querySelectorAll<HTMLElement>(':scope > section[id]:not(.hero)'));
      setMarks(previous => {
        const next = sections.map(section => {
          const number = section.querySelector('.eyebrow')?.textContent?.match(/\d{2}/)?.[0] ?? '';
          return { top: Math.round(y(section.getBoundingClientRect()) - top), label: number };
        }).filter(mark => mark.top > 0 && mark.top < bottom - top);
        return JSON.stringify(next) === JSON.stringify(previous) ? previous : next;
      });
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
    const resized = new ResizeObserver(schedule);
    resized.observe(main);
    document.fonts?.ready.then(schedule);
    schedule();
    return () => { cancelAnimationFrame(frame); resized.disconnect(); };
  }, []);

  return <div ref={pen} className="ink-pen" aria-hidden="true">
    <span className="ink-pen-track"/><span className="ink-pen-line"/>
    {marks.map(mark => <span key={mark.top} className="ink-pen-mark" style={{ top: mark.top }}><i/>{mark.label}</span>)}
    <span className="ink-pen-tip"><span/></span>
  </div>;
}
