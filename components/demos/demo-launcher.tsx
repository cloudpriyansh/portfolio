'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';

/** Holds the stage's place (window, app area and caption bar) until its code arrives. */
function StageSkeleton() {
  const shimmer = <span className="absolute inset-0 animate-shimmer bg-[linear-gradient(100deg,transparent_30%,rgba(255,255,255,.06)_50%,transparent_70%)] bg-[length:200%_100%] paused:animate-none"/>;
  return <div role="status" className="mx-auto w-full max-w-[max(560px,calc((100svh-230px)*1.6))]">
    <div className="relative overflow-hidden rounded-[16px] bg-[#0b1016] shadow-[0_0_0_1px_rgba(255,255,255,.08)] sm:rounded-[20px]">
      <div className="h-9 border-b border-white/[.07] sm:h-11"/>
      <div className="aspect-[420/680] sm:aspect-[1280/800]"/>
      {shimmer}
    </div>
    <div className="mt-3 h-[96px] rounded-2xl bg-[#0b1016] shadow-[0_0_0_1px_rgba(255,255,255,.07)] sm:h-[60px]"/>
    <span className="sr-only">Loading the live preview…</span>
  </div>;
}

/** Previews are client-only and load once the reader is about a screen away. */
function NearView({ children }: { children: React.ReactNode }) {
  const holder = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const element = holder.current;
    if (!element || near) return;
    const io = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) setNear(true); }, { rootMargin: '900px 0px' });
    io.observe(element);
    return () => io.disconnect();
  }, [near]);
  return <div ref={holder}>{near ? children : <StageSkeleton/>}</div>;
}

// Rebuilt product previews: the real interface on sample data, driven by an autopilot.
const LIVE: Record<string, React.ComponentType> = {
  urecruits: dynamic(() => import('./apps/urecruits'), { ssr: false, loading: StageSkeleton }),
  growstack: dynamic(() => import('./apps/growstack'), { ssr: false, loading: StageSkeleton }),
  mychatpdf: dynamic(() => import('./apps/mychatpdf'), { ssr: false, loading: StageSkeleton }),
  zyberon: dynamic(() => import('./apps/zyberon'), { ssr: false, loading: StageSkeleton }),
  sketchapaw: dynamic(() => import('./apps/sketchapaw'), { ssr: false, loading: StageSkeleton }),
  'trading-engine': dynamic(() => import('./apps/trading-engine'), { ssr: false, loading: StageSkeleton }),
  'epulse-discovery': dynamic(() => import('./apps/epulse-discovery'), { ssr: false, loading: StageSkeleton }),
  'voice-agent': dynamic(() => import('./apps/voice-agent'), { ssr: false, loading: StageSkeleton }),
  'workforce-engine': dynamic(() => import('./apps/workforce-engine'), { ssr: false, loading: StageSkeleton }),
  'top-cars-n8n': dynamic(() => import('./apps/top-cars-n8n'), { ssr: false, loading: StageSkeleton }),
  'hotel-social-n8n': dynamic(() => import('./apps/hotel-social-n8n'), { ssr: false, loading: StageSkeleton }),
  'wrap-quote-agent': dynamic(() => import('./apps/wrap-quote-agent'), { ssr: false, loading: StageSkeleton }),
  'social-autonomous-n8n': dynamic(() => import('./apps/social-autonomous-n8n'), { ssr: false, loading: StageSkeleton }),
};

export function DemoLauncher({ slug, name }: { slug: string; name: string }) {
  const Live = LIVE[slug];
  if (!Live) return null;
  return <section id="interactive-workspace" aria-labelledby="interactive-workspace-title" className="relative mb-24 mt-10 sm:mt-16">
    <div className="mb-8 flex flex-wrap items-end justify-between gap-6 sm:mb-10">
      <div className="max-w-[640px]">
        <span className="inline-flex items-center gap-2 text-[10px] font-bold tracking-[.18em] text-[color:var(--accent)] before:h-px before:w-5 before:bg-current">LIVE PRODUCT PREVIEW</span>
        <h2 id="interactive-workspace-title" className="my-3 text-[clamp(32px,4.6vw,56px)] leading-[1.02] tracking-[-.045em]">Try {name}<span className="text-accent">.</span></h2>
        <p className="m-0 leading-relaxed text-muted">The real interface, rebuilt on sample data. It runs itself; click anywhere inside to take over. Nothing leaves your browser.</p>
      </div>
    </div>
    <NearView><Live/></NearView>
  </section>;
}
