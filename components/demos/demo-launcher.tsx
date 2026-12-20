'use client';

import { startTransition, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import { Play } from 'lucide-react';
import type { PreviewChapter } from '@/lib/preview-narration';
import { scrollBehavior } from '@/components/tour/motion';
import { NarrationLink, type NarrationLinkValue, type NarrationRequest } from './stage/narration-link';
import { STAGE_WIDTH, fitStage, type Fit } from './stage/fit';
import { BAR, COUNTER, CaptionStack, HEAD, PROGRESS, TOOLS } from './stage/caption';

const pad = (value: number) => String(value).padStart(2, '0');
const useBeforePaint = typeof window === 'undefined' ? useEffect : useLayoutEffect;

import {scenes} from '@/lib/scenes';
const IDLE = ['Press Watch with voice to hear how it works, or just start clicking.', 'Your turn. Every control works, with sample data.'];

/** Holds the stage's place (window, app area and caption bar) until its code arrives. It is sized like the stage
 *  (stage/fit.ts, stage/caption.tsx), so nothing moves when the stage mounts. */
function StageSkeleton() {
  const outer = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<Fit | null>(null);
  const lines = useContext(NarrationLink)?.lines ?? [];
  useBeforePaint(() => {
    const element = outer.current;
    if (!element) return;
    const update = () => { if (element.clientWidth) setFit(fitStage(element.clientWidth, innerHeight)); };
    update();
    const size = new ResizeObserver(update);
    size.observe(element);
    addEventListener('resize', update);
    return () => { size.disconnect(); removeEventListener('resize', update); };
  }, []);
  const shimmer = <span className="absolute inset-0 animate-shimmer bg-[linear-gradient(100deg,transparent_30%,rgba(255,255,255,.06)_50%,transparent_70%)] bg-[length:200%_100%] motion-reduce:animate-none paused:animate-none"/>;
  return <div ref={outer} role="status" className={`mx-auto w-full ${STAGE_WIDTH}`}>
    <div className="mx-auto" style={fit?.compact ? { width: Math.round(fit.appWidth * fit.scale) } : undefined}>
      <div className="relative overflow-hidden rounded-[12px] bg-[#0b1016] shadow-[0_0_0_1px_rgba(255,255,255,.08),0_30px_60px_-32px_rgba(11,26,20,.7)] sm:rounded-[16px]">
        <div className="h-9 border-0 border-b border-solid border-white/[.07] sm:h-11"/>
        <div className={fit ? undefined : 'aspect-[420/680] sm:aspect-[1280/800]'} style={fit ? { height: fit.appHeight * fit.scale } : undefined}/>
        {shimmer}
      </div>
      <div className={BAR} aria-hidden="true">
        <div className={HEAD}><span className={COUNTER}>{lines.length ? `01/${pad(lines.length)}` : ''}</span></div>
        <div className={TOOLS}><span className="h-9 w-[152px] rounded-full bg-line opacity-60"/></div>
        <CaptionStack lines={[...lines, ...IDLE]}/>
        <div className={PROGRESS}>{lines.map((_, i) => <span key={i} className="h-[3px] flex-1 rounded-full bg-line"/>)}</div>
      </div>
    </div>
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
    function done() { disarm(); startTransition(() => setSettled(true)); }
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
    // A transition: the preview's first render yields to scrolling and input instead of one long task.
    const io = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) startTransition(() => setNear(true)); }, { rootMargin: '900px 0px' });
    io.observe(element);
    return () => io.disconnect();
  }, [near]);
  return <div ref={holder}>{force || (near && settled) ? children : <StageSkeleton/>}</div>;
}

/** The drawing sheet the stage sits on: the hero's 28px grid, crop marks and a figure label instead of a glow.
 *  With a chapter index below (`open`), the index's top rule closes the sheet. */
function Sheet({ label, open, children }: { label: string; open?: boolean; children: ReactNode }) {
  // Phones: edge to edge like the hero sheet, so the app keeps every pixel of width.
  return <div className={`relative -mx-5 border-0 border-y border-solid border-line bg-bg bg-blueprint bg-[length:28px_28px] bg-center px-2.5 pb-3.5 pt-[38px] [--fine:transparent] [--rule:color-mix(in_srgb,var(--accent)_9%,transparent)] sm:mx-0 sm:border-x sm:px-6 sm:pb-8 sm:pt-12 lg:px-10 ${open ? 'border-b-0 sm:rounded-t-[14px]' : 'sm:rounded-[14px]'}`}>
    <span className="absolute left-3 top-[13px] max-w-[calc(100%-24px)] truncate font-heading text-[9.5px] font-semibold uppercase leading-none tracking-[1.4px] text-muted sm:left-[18px] sm:top-[17px] sm:text-[10px] sm:tracking-[1.6px]">{label}</span>
    <span aria-hidden="true" className="pointer-events-none absolute inset-x-1 bottom-1.5 top-[30px] border border-solid border-[color-mix(in_srgb,var(--accent)_55%,transparent)] [mask:conic-gradient(at_14px_14px,#0000_75%,#000_0)_0_0/calc(100%_-_14px)_calc(100%_-_14px)] sm:inset-x-3 sm:bottom-3 sm:top-9 lg:inset-x-5 lg:bottom-4"/>
    {children}
  </div>;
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
  'hotel-social-n8n': dynamic(() => import('./apps/hotel-social-n8n'), { ssr: false, loading: StageSkeleton }),
  'wrap-quote-agent': dynamic(() => import('./apps/wrap-quote-agent'), { ssr: false, loading: StageSkeleton }),
  'social-autonomous-n8n': dynamic(() => import('./apps/social-autonomous-n8n'), { ssr: false, loading: StageSkeleton }),
};

type Props = {
  number:string;
  slug: string;
  name: string;
  /** Narrated previews: the spoken chapters. The preview is then the project's walkthrough. */
  chapters?: PreviewChapter[];
  minutes?: number;
  next?: { id: string; name: string };
};

export function DemoLauncher({ number,slug, name, chapters, minutes = 1, next }: Props) {
  const Live = LIVE[slug];
  const [request, setRequest] = useState<NarrationRequest | null>(null);
  const [current, setCurrent] = useState(-1);
  const [visited, setVisited] = useState<number[]>([]);
  const stageBox = useRef<HTMLDivElement>(null);

  const start = useCallback((chapter: number,voice=true) => {
    setVisited([]);
    setRequest({ chapter, voice, key: performance.now() });
    stageBox.current?.scrollIntoView({ block: 'center', behavior: scrollBehavior() });
  }, []);
  const total = chapters?.length ?? 0;
  const onChapter = useCallback((chapter: number, finished?: boolean) => {
    setCurrent(chapter);
    if (finished) setVisited(Array.from({ length: total }, (_, i) => i));
    else if (chapter >= 0) setVisited(list => list.includes(chapter) ? list : [...list, chapter]);
  }, [total]);
  const lines = useMemo(() => chapters?.map(chapter => chapter.text), [chapters]);
  const link = useMemo<NarrationLinkValue>(() => ({ request, onChapter, next, lines }), [request, onChapter, next, lines]);
  const figure='Fig. '+number+'.2 · ';
  const scene=scenes[slug];
  const [copied,mark]=useState('');
  const [jump,select]=useState(0);
  useEffect(()=>{if(current>=0)select(current);},[current]);
  useEffect(()=>{
    const nodes=document.querySelectorAll<HTMLButtonElement>('[data-node-step]');
    const go=(e:Event)=>{start(Number((e.currentTarget as HTMLElement).dataset.nodeStep));stageBox.current?.focus({preventScroll:true});};
    nodes.forEach(node=>node.addEventListener('click',go));
    return ()=>nodes.forEach(node=>node.removeEventListener('click',go));
  },[start]);
  useEffect(()=>{
    mark('');
    document.querySelectorAll<HTMLElement>('[data-node-band]').forEach(node=>{
      if(current>=0&&Number(node.dataset.nodeBand)===scene?.chapters[current])node.setAttribute('aria-current','step');
      else node.removeAttribute('aria-current');
    });
  },[scene,current]);
  const href='?step='+(scene?.keys[jump]||jump);
  useEffect(()=>{
    function open(){
      const key=new URL(location.href).searchParams.get('step');
      const index=key?scene?.keys.indexOf(key):-1;
      if(index!=null&&index>=0){select(index);start(index,false);}
    }
    open();
    addEventListener('popstate',open);
    addEventListener('portfolio:chapter',open);
    return ()=>{removeEventListener('popstate',open);removeEventListener('portfolio:chapter',open);};
  },[scene,start]);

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
      <button type="button" className="inline-flex min-h-[50px] w-full cursor-pointer items-center justify-center gap-3 rounded-full border border-solid border-accent bg-accent py-0 pl-3 pr-[22px] text-sm font-medium text-bg transition-transform hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-accent motion-reduce:transition-none md:w-auto" onClick={() => start(0)}>
        <span className="grid size-[30px] place-items-center rounded-full bg-bg text-accent" aria-hidden="true"><Play size={13} fill="currentColor"/></span>
        {request ? 'Restart with voice' : 'Watch with voice'}<span className="font-mono text-[11px] font-medium tracking-[.6px] opacity-75">{minutes} min</span>
      </button>
    </div>
    <Sheet label={`${figure}Narrated walkthrough · Sample data`} open>
      <div ref={stageBox} tabIndex={-1}><NarrationLink.Provider value={link}><NearView force={!!request}><Live/></NearView></NarrationLink.Provider></div>
    </Sheet>
    {scene&&<div className="chapter-tools">
      <span>Inside the system　/　{chapters[jump]?.tag}</span>
      <a href="#architecture-title">Locate in drawing ↓</a>
      <button onClick={async()=>{
        const link=new URL(href,location.href).href;
        try{await navigator.clipboard.writeText(link);mark('Chapter link copied');}catch{mark(link);}
      }}>Copy chapter link ↗</button>
      <span role="status">{copied}</span>
    </div>}
    {/* The drawing index: one ruled row per chapter. The line itself is read in the caption bar above. */}
    <ol className="m-0 -mx-5 list-none overflow-hidden border-0 border-b border-solid border-line bg-bg p-0 sm:mx-0 sm:rounded-b-[14px] sm:border-x" aria-label="Chapters">
      {chapters.map((chapter, index) => {
        const state = index === current ? 'active' : visited.includes(index) ? 'visited' : undefined;
        return <li key={chapter.title} className="group/step border-0 border-t border-solid border-line" data-state={state}>
          <button type="button" className="relative grid w-full cursor-pointer grid-cols-[34px_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 border-0 bg-transparent px-4 py-3.5 text-left text-ink transition-colors duration-200 hover:bg-[color-mix(in_srgb,var(--accent)_4%,transparent)] group-data-[state=active]/step:bg-[color-mix(in_srgb,var(--accent)_6%,transparent)] motion-reduce:transition-none sm:grid-cols-[64px_minmax(0,1fr)_auto] sm:gap-x-4 sm:gap-y-0 sm:px-5 sm:py-[15px]"
            onClick={() => start(index)} aria-current={state === 'active' ? 'step' : undefined}>
            {/* The active row is inked: a 2px rule draws in along its top edge. */}
            <span aria-hidden="true" className="absolute inset-x-0 -top-px h-0.5 origin-left scale-x-0 bg-accent transition-transform duration-[640ms] ease-[cubic-bezier(.2,.75,.2,1)] group-data-[state=active]/step:scale-x-100 motion-reduce:transition-none paused:transition-none"/>
            <span className="font-mono text-[11.5px] font-semibold tabular-nums text-muted group-data-[state=active]/step:text-accent group-data-[state=visited]/step:text-accent">{pad(index + 1)}</span>
            <span className="flex min-w-0 flex-wrap items-baseline gap-x-[18px] gap-y-1">
              <strong className="font-heading text-[16px] font-medium leading-[1.35] tracking-[-.02em] sm:text-[17px]"><span className="sr-only">Play from here: </span>{chapter.title}</strong>
              <span className="font-mono text-[11px] tracking-[.04em] text-accent">{chapter.tag}</span>
            </span>
            {/* Phones: under the title (only when there is a state). Wider: a column of its own. */}
            <span aria-hidden="true" className={`col-start-2 font-heading text-[9.5px] font-semibold uppercase tracking-[1.4px] text-muted sm:col-start-auto sm:block sm:text-right sm:text-[10px] sm:tracking-[1.5px] ${state ? '' : 'hidden'}`}>
              {state === 'active' ? <span className="text-accent">Now playing</span>
                : state === 'visited' ? 'Seen'
                : <span className="opacity-0 transition-opacity duration-200 group-hover/step:opacity-100 group-focus-within/step:opacity-100 motion-reduce:transition-none">Play from here</span>}
            </span>
            {state === 'visited' && <span className="sr-only"> (seen)</span>}
          </button>
        </li>;
      })}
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
    <Sheet label={`${figure}Live preview · Sample data`}><NearView><Live/></NearView></Sheet>
  </section>;
}
