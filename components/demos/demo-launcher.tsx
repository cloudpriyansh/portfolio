'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import { Play } from 'lucide-react';
import type { PreviewChapter } from '@/lib/preview-narration';
import { scrollBehavior } from '@/components/tour/motion';
import { NarrationLink, type NarrationLinkValue, type NarrationRequest } from './stage/narration-link';

const pad = (value: number) => String(value).padStart(2, '0');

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

// The page settles first: after load, the first interaction (or a few idle
// seconds) lets previews load, so one near the top never competes with LCP.
const TRIGGERS = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'] as const;
function usePageSettled() {
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    let timer = 0, idle = 0;
    const disarm = () => {
      TRIGGERS.forEach(type => removeEventListener(type, done));
      clearTimeout(timer);
      if (idle && 'cancelIdleCallback' in window) cancelIdleCallback(idle);
    };
    function done() { disarm(); setSettled(true); }
    const arm = () => {
      TRIGGERS.forEach(type => addEventListener(type, done, { once: true, passive: true }));
      timer = window.setTimeout(() => { if ('requestIdleCallback' in window) idle = requestIdleCallback(done, { timeout: 2500 }); else done(); }, 3500);
    };
    if (document.readyState === 'complete') arm(); else addEventListener('load', arm, { once: true });
    return () => { disarm(); removeEventListener('load', arm); };
  }, []);
  return settled;
}

/** Previews are client-only and load once the page has settled and the reader is about a screen away (or asked to play). */
function NearView({ children, force = false }: { children: ReactNode; force?: boolean }) {
  const holder = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const settled = usePageSettled();
  useEffect(() => {
    const element = holder.current;
    if (!element || near) return;
    const io = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) setNear(true); }, { rootMargin: '900px 0px' });
    io.observe(element);
    return () => io.disconnect();
  }, [near]);
  return <div ref={holder}>{force || (near && settled) ? children : <StageSkeleton/>}</div>;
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

type Props = {
  slug: string;
  name: string;
  /** Narrated previews: the spoken chapters. The preview is then the project's walkthrough. */
  chapters?: PreviewChapter[];
  minutes?: number;
  next?: { id: string; name: string };
};

export function DemoLauncher({ slug, name, chapters, minutes = 1, next }: Props) {
  const Live = LIVE[slug];
  const [request, setRequest] = useState<NarrationRequest | null>(null);
  const [current, setCurrent] = useState(-1);
  const [visited, setVisited] = useState<number[]>([]);
  const stageBox = useRef<HTMLDivElement>(null);

  const start = useCallback((chapter: number) => {
    setVisited([]);
    setRequest({ chapter, voice: true, key: performance.now() });
    stageBox.current?.scrollIntoView({ block: 'center', behavior: scrollBehavior() });
  }, []);
  const total = chapters?.length ?? 0;
  const onChapter = useCallback((chapter: number, finished?: boolean) => {
    setCurrent(chapter);
    if (finished) setVisited(Array.from({ length: total }, (_, i) => i));
    else if (chapter >= 0) setVisited(list => list.includes(chapter) ? list : [...list, chapter]);
  }, [total]);
  const link = useMemo<NarrationLinkValue>(() => ({ request, onChapter, next }), [request, onChapter, next]);

  // Arriving from the home tour or the previous walkthrough with ?play=1.
  useEffect(() => {
    if (!total) return;
    const url = new URL(location.href);
    if (url.searchParams.get('play') !== '1') return;
    url.searchParams.delete('play');
    history.replaceState(history.state, '', url.pathname + url.search + url.hash);
    start(0);
  }, [total, start]);

  if (!Live) return null;
  if (chapters) return <section id="walkthrough" aria-labelledby="walkthrough-title" className="relative mb-24 scroll-mt-6 pt-16 md:pt-[90px]">
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-10 gap-y-6 sm:mb-10">
      <div className="max-w-[640px]">
        <span className="inline-flex items-center gap-2 text-[10px] font-bold tracking-[.18em] text-[color:var(--accent)] before:h-px before:w-5 before:bg-current">NARRATED LIVE PREVIEW</span>
        <h2 id="walkthrough-title" className="my-3 text-[clamp(32px,4.6vw,56px)] leading-[1.02] tracking-[-.045em]">How {name} works<span className="text-accent">.</span></h2>
        <p className="m-0 leading-relaxed text-muted">The real interface, rebuilt on sample data, runs itself while a voice explains each step and what runs underneath. Click inside any time to take over. Nothing leaves your browser.</p>
      </div>
      <button type="button" className="inline-flex min-h-[50px] w-full cursor-pointer items-center justify-center gap-3 rounded-full border border-accent bg-accent py-0 pl-3 pr-[22px] text-sm font-medium text-bg transition-transform hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-accent motion-reduce:transition-none md:w-auto" onClick={() => start(0)}>
        <span className="grid size-[30px] place-items-center rounded-full bg-bg text-accent" aria-hidden="true"><Play size={13} fill="currentColor"/></span>
        {request ? 'Restart with voice' : 'Watch with voice'}<span className="font-mono text-[11px] font-medium tracking-[.6px] opacity-75">{minutes} min</span>
      </button>
    </div>
    <div ref={stageBox}><NarrationLink.Provider value={link}><NearView force={!!request}><Live/></NearView></NarrationLink.Provider></div>
    <ol className="m-0 mt-6 grid list-none grid-cols-1 gap-3 p-0 lg:grid-cols-2" aria-label="Chapters">
      {chapters.map((chapter, index) => <li key={chapter.title} className="group/step lg:[&:last-child:nth-child(odd)]:col-span-2" data-state={index === current ? 'active' : visited.includes(index) ? 'visited' : undefined}>
        <button type="button" className="grid size-full cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3.5 rounded-xl border border-line bg-surface py-[18px] pl-4 pr-[18px] text-left text-ink transition-colors hover:border-accent group-data-[state=active]/step:border-accent group-data-[state=active]/step:bg-[color-mix(in_srgb,var(--accent-soft)_60%,var(--surface))] motion-reduce:transition-none" onClick={() => start(index)} aria-current={index === current ? 'step' : undefined}>
          <span className="pt-[3px] font-mono text-xs font-semibold text-accent">{pad(index + 1)}</span>
          <span className="grid gap-1.5">
            <strong className="font-heading text-base font-semibold leading-[1.35]"><span className="sr-only">Play from here: </span>{chapter.title}</strong>
            <span className="font-mono text-[11px] tracking-[.04em] text-accent">{chapter.tag}</span>
            <span className="text-[14.5px] leading-[1.65] text-muted">{chapter.text}</span>
          </span>
          <span className="grid size-[34px] place-items-center rounded-full border border-line text-accent group-data-[state=visited]/step:bg-accent-soft" aria-hidden="true"><Play size={12} fill="currentColor"/></span>
        </button>
      </li>)}
    </ol>
  </section>;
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
