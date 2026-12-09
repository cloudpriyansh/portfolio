'use client';

import { useEffect, useRef } from 'react';
import styles from './profile-sections.module.css';

const TILT = 6; // degrees at the card's edge

/**
 * The About spec sheet's figure: the </> mark drawn stroke by stroke over a faint
 * drafting grid (CSS, when the card is revealed), with a dimension line under it.
 * With a fine pointer the mark tilts a little toward the cursor; the only thing
 * written per frame is this one small element's transform.
 */
export function Monogram({ year }: { year: number }) {
  const figure = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = figure.current;
    const card = element?.parentElement;
    const mark = element?.querySelector<SVGSVGElement>('svg');
    if (!element || !card || !mark) return;
    const fine = matchMedia('(hover: hover) and (pointer: fine)');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0, x = 0, y = 0;
    const paint = () => { frame = 0; mark.style.transform = `perspective(520px) rotateX(${(-y * TILT).toFixed(2)}deg) rotateY(${(x * TILT).toFixed(2)}deg)`; };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || !fine.matches || reduce.matches || document.documentElement.dataset.motion === 'paused') return;
      const box = card.getBoundingClientRect();
      x = Math.max(-1, Math.min(1, (event.clientX - box.left) / box.width * 2 - 1));
      y = Math.max(-1, Math.min(1, (event.clientY - box.top) / box.height * 2 - 1));
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const leave = () => { cancelAnimationFrame(frame); frame = 0; mark.style.transform = ''; };
    card.addEventListener('pointermove', move, { passive: true });
    card.addEventListener('pointerleave', leave);
    return () => { leave(); card.removeEventListener('pointermove', move); card.removeEventListener('pointerleave', leave); };
  }, []);

  return <div ref={figure} className={styles.figure} aria-hidden="true">
    <div className={styles.figureGrid}/>
    <svg className={styles.mark} viewBox="0 0 48 48" fill="none">
      <path className={styles.stroke} pathLength={1} d="M18 10 4 24l14 14"/>
      <path className={styles.stroke} pathLength={1} d="m28 7-8 34"/>
      <path className={styles.stroke} pathLength={1} d="M30 10l14 14-14 14"/>
    </svg>
    <span className={styles.dim}><span>PD · {year}</span></span>
  </div>;
}
