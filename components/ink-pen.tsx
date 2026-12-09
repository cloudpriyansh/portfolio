'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * "Drafted, then built": one ink pen runs down the page's left margin. It
 * starts where the hero's base rule ends (#ink-pen-start, the rule inks right
 * to left into the margin) and ends on the Contact sheet's rule, which carries
 * the ink on across the page to the form. Scrolling draws the line; a plain
 * tick marks each sheet rule as the pen passes it. The drawing is CSS
 * scroll-driven (globals.css, "Ink pen"); this component only measures layout
 * positions (offsetTop, so reveal transforms never skew them) and re-measures
 * when the page resizes or a scroll settles. Hidden on phones, where the
 * margin is too narrow.
 */
export function InkPen() {
  const pen = useRef<HTMLDivElement>(null);
  const [ticks, setTicks] = useState<number[]>([]);

  useEffect(() => {
    const element = pen.current;
    const main = element?.offsetParent as HTMLElement | null;
    if (!element || !main) return;
    let frame = 0;
    // Layout position inside <main>, ignoring transforms.
    const top = (node: HTMLElement) => {
      let y = 0;
      for (let at: HTMLElement | null = node; at && at !== main; at = at.offsetParent as HTMLElement | null) y += at.offsetTop;
      return y;
    };
    const middle = (node: HTMLElement) => top(node) + node.offsetHeight / 2;
    const measure = () => {
      frame = 0;
      const start = document.getElementById('ink-pen-start');
      const contact = document.getElementById('contact');
      if (!start || !contact) return;
      const from = middle(start);
      const endRule = contact.querySelector<HTMLElement>('[data-sheet-rule]');
      const to = endRule ? middle(endRule) : top(contact);
      const length = Math.max(0, to - from);
      element.style.top = `${from}px`;
      // Short horizontal leader from the margin line to where the Contact rule starts.
      if (endRule) element.style.setProperty('--lead', `${Math.max(0, endRule.getBoundingClientRect().left - element.getBoundingClientRect().left - 4)}px`);
      element.style.height = `${length}px`;
      const journey = document.getElementById('experience');
      if (journey) {
        element.style.setProperty('--j0', `${top(journey) - from}px`);
        element.style.setProperty('--j1', `${top(journey) + journey.offsetHeight - from}px`);
      }
      const next = Array.from(main.querySelectorAll<HTMLElement>('[data-sheet-rule]'))
        .map(rule => Math.round(middle(rule) - from))
        .filter(y => y > 24 && y < length - 24);
      setTicks(previous => (previous.join() === next.join() ? previous : next));
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
    const resized = new ResizeObserver(schedule);
    resized.observe(main);
    addEventListener('scrollend', schedule);
    document.fonts?.ready.then(schedule);
    schedule();
    return () => { cancelAnimationFrame(frame); resized.disconnect(); removeEventListener('scrollend', schedule); };
  }, []);

  return <div ref={pen} className="ink-pen" aria-hidden="true">
    <span className="ink-pen-track"/><span className="ink-pen-line"/><span className="ink-pen-lead"/>
    {ticks.map(y => <span key={y} className="ink-pen-mark" style={{ top: y }}/>)}
    <span className="ink-pen-tip"><span/></span>
  </div>;
}
