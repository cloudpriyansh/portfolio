'use client';

import dynamic from 'next/dynamic';
import { useRef, useState } from 'react';
import { Laptop } from 'lucide-react';
import styles from './laptop-workspace.module.css';

const Desktop = dynamic(() => import('./workspace-desktop'), {
  loading: () => <p role="status">Opening workspace…</p>,
});

export function LaptopWorkspace() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [opened, setOpened] = useState(false);
  function open(event: React.MouseEvent<HTMLButtonElement>) {
    const screen = dialog.current;
    if (!screen) return;
    const trigger = event.currentTarget.getBoundingClientRect();
    screen.showModal();
    const bounds = screen.getBoundingClientRect();
    screen.style.setProperty('--launch-x', (trigger.left + trigger.width / 2 - bounds.left) + 'px');
    screen.style.setProperty('--launch-y', (trigger.top - bounds.top) + 'px');
    setOpened(true);
  }
  return <>
    <button type="button" className={'scene-caption ' + styles.launch} aria-haspopup="dialog" onClick={open}><Laptop size={17}/> Open my workspace ↗</button>
    <dialog className={styles.screen} ref={dialog} aria-labelledby="desktop-title" onClose={() => setOpened(false)}>
      <header><h2 id="desktop-title">Priyansh’s workspace</h2><button type="button" onClick={() => dialog.current?.close()} aria-label="Close workspace">✕</button></header>
      {opened && <Desktop/>}
    </dialog>
  </>;
}
