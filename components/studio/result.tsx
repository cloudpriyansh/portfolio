'use client';
import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { scenes, type WorkItem } from '@/lib/scenes';
import { useActive } from './hooks';
import { motionReduced } from '../tour/motion';
import { cue } from './sound';

const Sample = dynamic(() => import('./scene-art').then((m) => m.SceneArt), { ssr: false });
export function Result({ item }: { item: WorkItem }) {
  const box = useRef<HTMLDivElement>(null);
  const active = useActive(box);
  const [step, set] = useState(-1);
  const scene = scenes[item.id];
  useEffect(() => {
    const video = box.current?.parentElement?.querySelector('video');
    if (video) {
      video.toggleAttribute('data-covered', step >= 0);
    }
    if (step < 0 || step >= 2 || !active) return;
    const timer = setTimeout(() => set(step + 1), 1050);
    return () => clearTimeout(timer);
  }, [step, active]);
  if (!scene) return null;
  return (
    <div ref={box} className="outcome">
      {step >= 0 && (
        <div className="result-window">
          <div className="orb">
            <Sample item={item} step={step} />
          </div>
          <span>Sample　 /　{scene.stops[step]}</span>
        </div>
      )}
      <div>
        <button
          onClick={() => {
            cue('tap');
            set(motionReduced() ? 2 : 0);
          }}
        >
          {step < 0 ? 'Play sample' : 'Replay'}
        </button>
        <button onClick={() => set(step === 2 ? -1 : 2)}>{step === 2 ? 'View cover' : 'Show result'}</button>
      </div>
    </div>
  );
}
