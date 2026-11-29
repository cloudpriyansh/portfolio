'use client';

import { useEffect, useRef } from 'react';
import styles from './hero-blueprint.module.css';

// The front two quarters remain circular. A trailing tip narrows and stretches
// the rear quarters along the direction the cursor has just travelled.
function aperture(x: number, y: number, trailX: number, trailY: number) {
  const distance = Math.hypot(trailX, trailY);
  const radius = 75;
  if (distance < 0.6) return `circle(${radius}px at ${x}px ${y}px)`;
  const stretch = Math.min(80, distance * 1.25);
  const ux = trailX / distance, uy = trailY / distance;
  const point = (along: number, across: number) =>
    `${(x + ux * along - uy * across).toFixed(1)} ${(y + uy * along + ux * across).toFixed(1)}`;
  const handle = radius * .5523;
  const tip = radius + stretch;
  const shoulder = handle + stretch * .32;
  const tipHandle = handle * (1 - stretch / 100);
  return `path("M ${point(-radius, 0)}
    C ${point(-radius, -handle)} ${point(-handle, -radius)} ${point(0, -radius)}
    C ${point(shoulder, -radius)} ${point(tip, -tipHandle)} ${point(tip, 0)}
    C ${point(tip, tipHandle)} ${point(shoulder, radius)} ${point(0, radius)}
    C ${point(-handle, radius)} ${point(-radius, handle)} ${point(-radius, 0)} Z")`.replace(/\s+/g, ' ');
}

export function HeroBlueprint() {
  const drawing = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const svg = drawing.current;
    const scene = svg?.parentElement;
    const button = scene?.querySelector<HTMLButtonElement>('[data-toss-tile]');
    const tile = button?.parentElement;
    if (!scene || !svg || !tile || !button) return;

    const root = document.documentElement;
    const motion = matchMedia('(prefers-reduced-motion: no-preference)');
    const hover = matchMedia('(hover: hover) and (pointer: fine)');
    let frame = 0;
    let clientX = 0, clientY = 0, x = 0, y = 0, tailX = 0, tailY = 0;
    let moved = false, tracking = false, lastFrame = 0;
    let toss: Animation | undefined;

    const hide = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      tracking = false;
      svg.style.opacity = '0';
    };
    const paint = (now: number) => {
      frame = 0;
      if (moved) {
        const rect = svg.getBoundingClientRect();
        x = clientX - rect.left;
        y = clientY - rect.top;
        moved = false;
      }
      if (!tracking) {
        tailX = x;
        tailY = y;
        tracking = true;
      }
      const trailX = tailX - x, trailY = tailY - y;
      svg.style.clipPath = aperture(x, y, trailX, trailY);
      svg.style.opacity = '1';
      if (Math.hypot(trailX, trailY) >= .6) {
        const decay = Math.exp(-Math.min(now - lastFrame, 32) / 57);
        tailX = x + trailX * decay;
        tailY = y + trailY * decay;
        frame = requestAnimationFrame(paint);
      }
      lastFrame = now;
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      if (event.target === button) {
        hide();
        return;
      }
      clientX = event.clientX;
      clientY = event.clientY;
      moved = true;
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const spin = (event: MouseEvent) => {
      const rect = tile.getBoundingClientRect();
      const side = !event.detail || event.clientX >= rect.left + rect.width / 2 ? 1 : -1;
      toss?.cancel();
      toss = tile.animate([
        { transform: 'none' },
        { transform: `translate(${side * 22}px,-30px) rotate(${side * 27}deg)`, offset: .27 },
        { transform: `translate(${-side * 8}px,5px) rotate(${-side * 8}deg)`, offset: .63 },
        { transform: 'none' },
      ], { duration: 630, easing: 'ease-out' });
    };
    const update = () => {
      const enabled = motion.matches && root.dataset.motion !== 'paused';
      button.disabled = !enabled;
      scene.removeEventListener('pointermove', move);
      if (enabled && hover.matches) scene.addEventListener('pointermove', move, { passive: true });
      hide();
      if (!enabled) toss?.cancel();
    };
    const prefs = new MutationObserver(update);
    prefs.observe(root, { attributes: true, attributeFilter: ['data-motion'] });
    motion.addEventListener('change', update);
    hover.addEventListener('change', update);
    scene.addEventListener('pointerleave', hide);
    button.addEventListener('click', spin);
    update();
    return () => {
      prefs.disconnect();
      motion.removeEventListener('change', update);
      hover.removeEventListener('change', update);
      scene.removeEventListener('pointermove', move);
      scene.removeEventListener('pointerleave', hide);
      button.removeEventListener('click', spin);
      hide();
      toss?.cancel();
    };
  }, []);

  return <svg ref={drawing} className={styles.blueprint} viewBox="0 0 540 520" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><pattern id="hero-traces" width="138" height="112" patternUnits="userSpaceOnUse">
      <g fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M0 16h22l18 18h35l16-16h47M0 23h18l18 18h41l17-17h44M0 77h35l14-14h34l17 17h38M0 85h39l15-15h25l17 17h42"/>
        <rect x="48" y="47" width="28" height="10" rx="2"/>
        <circle cx="31" cy="51" r="3"/><path d="M34 51h14m28 0h34l10-10h18"/>
      </g>
    </pattern></defs>
    <rect width="100%" height="100%" fill="url(#hero-traces)"/>
  </svg>;
}
