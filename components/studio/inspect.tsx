'use client';
import { createPortal } from 'react-dom';
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';

import { scenes, type WorkItem } from '@/lib/scenes';
import type { Architecture } from '@/lib/narration';
import './inspect.css';

const Lab = dynamic(() => import('./lab'), { ssr: false });
export function Inspect({ item, arch }: { item: WorkItem; arch?: Architecture }) {
  const [view, set] = useState(''),
    [graph, load] = useState(arch);

  const scene = scenes[item.id];
  useEffect(() => {
    if (view && !graph) void import('@/lib/narration').then((mod) => load(mod.architectures[item.id]));
  }, [view, graph, item.id]);
  useEffect(() => {
    if (!arch) return;
    const url = new URL(location.href);
    if (url.hash === '#compare') set('sample');
  }, [arch]);
  if (!scene) return null;
  return (
    <>
      <button
        className="inspect"
        data-hint="See inside"
        onClick={() => {
          dispatchEvent(new Event('portfolio:takeover'));
          set('sample');
        }}
      >
        What if?
      </button>
      {arch && (
        <>
          <button className="inspect" onClick={() => set('layers')}>
            See inside
          </button>
          <a className="inspect" href="#overview-title">
            Read case study ↓
          </a>
        </>
      )}
      {view &&
        graph &&
        createPortal(
          <Lab item={item} arch={graph} inside={view === 'layers'} close={() => set('')} />,
          document.body,
        )}
    </>
  );
}
