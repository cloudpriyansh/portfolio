'use client';
import { useRef, useState } from 'react';
import { Play } from 'lucide-react';
import dynamic from 'next/dynamic';
const Menu = dynamic(() => import('./tour-menu'), { ssr: false });
export function TourLauncher({ minutes }: { minutes: number }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        ref={button}
        type="button"
        className="button tour-launch"
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-haspopup="dialog"
      >
        <span className="tour-launch-icon" aria-hidden="true">
          <Play size={12} fill="currentColor" />
        </span>
        Play highlights
      </button>
      {open && (
        <Menu
          minutes={minutes}
          close={() => {
            setOpen(false);
            button.current?.focus({ preventScroll: true });
          }}
        />
      )}
    </>
  );
}
