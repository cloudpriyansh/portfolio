'use client';

// The narrated walkthrough on every project page: the architecture sheet, the
// four steps as readable text, and a player (loaded on first play) that reads
// each step while the highlight moves through the diagram.
import { useCallback, useEffect, useRef, useState, type ComponentType } from 'react';
import { Play } from 'lucide-react';
import type { Architecture } from '@/lib/narration';
import type { PlayerProps } from '@/components/tour/walkthrough-player';
import { scrollBehavior } from '@/components/tour/motion';
import { ArchitectureDiagram } from './architecture-diagram';

const loadPlayer = () => import('@/components/tour/walkthrough-player');
const pad = (value: number) => String(value).padStart(2, '0');

type Props = { name: string; architecture: Architecture; figure: string; minutes: number; next: { id: string; name: string } };

export function ProjectWalkthrough({ name, architecture, figure, minutes, next }: Props) {
  const { nodes, edges, steps } = architecture;
  const [Player, setPlayer] = useState<ComponentType<PlayerProps> | null>(null);
  const [request, setRequest] = useState<{ index: number; key: number } | null>(null);
  const [current, setCurrent] = useState(-1);
  const [visited, setVisited] = useState<number[]>([]);
  const [preview, setPreview] = useState(-1);
  const section = useRef<HTMLElement>(null);
  const startButton = useRef<HTMLButtonElement>(null);

  const play = useCallback(async (index: number) => {
    const player = (await loadPlayer()).WalkthroughPlayer;
    setPlayer(() => player);
    setRequest({ index, key: performance.now() });
  }, []);

  // Arriving from the home tour or the previous walkthrough with ?play=1.
  useEffect(() => {
    const url = new URL(location.href);
    if (url.searchParams.get('play') !== '1') return;
    url.searchParams.delete('play');
    history.replaceState(history.state, '', url.pathname + url.search + url.hash);
    section.current?.scrollIntoView({ block: 'start', behavior: scrollBehavior() });
    void play(0);
  }, [play]);

  const onStep = useCallback((index: number) => {
    setCurrent(index);
    setVisited(previous => previous.includes(index) ? previous : [...previous, index]);
    // Keep the lit node in view above the narration bar.
    requestAnimationFrame(() => {
      const node = section.current?.querySelector<HTMLElement>(`[data-node="${steps[index].nodes[0]}"]`);
      if (!node) return;
      const rect = node.getBoundingClientRect();
      const barTop = innerHeight - (innerWidth <= 640 ? 250 : 210);
      if (rect.top < 72 || rect.bottom > barTop) node.scrollIntoView({ block: 'center', behavior: scrollBehavior() });
    });
  }, [steps]);
  const onDone = useCallback(() => setCurrent(-1), []);
  const onClose = useCallback(() => {
    setRequest(null); setCurrent(-1); setVisited([]);
    startButton.current?.focus({ preventScroll: true });
  }, []);

  const shown = current >= 0 ? current : preview;
  const active = shown >= 0 ? steps[shown].nodes : [];
  const visitedNodes = [...new Set(visited.filter(index => index !== current).flatMap(index => steps[index].nodes))];

  return <section ref={section} id="walkthrough" className="scroll-mt-6 pb-5 pt-16 md:pt-[90px]" aria-labelledby="walkthrough-title">
    <div className="mb-[34px] flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
      <div><div className="eyebrow">NARRATED WALKTHROUGH</div><h2 id="walkthrough-title" className="mb-0 mt-[18px] text-[clamp(34px,4vw,48px)] leading-[1.15]">How it <span className="serif italic">works.</span></h2>
        <p className="mb-0 mt-3.5 max-w-[560px] leading-[1.7] text-muted">A voice walks through the architecture step by step while the diagram lights up each part. Every line comes from the project evidence.</p></div>
      <button ref={startButton} type="button" className="inline-flex min-h-[50px] w-full cursor-pointer items-center justify-center gap-3 rounded-full border border-accent bg-accent py-0 pl-3 pr-[22px] text-sm font-medium text-bg transition-transform hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-accent motion-reduce:transition-none md:w-auto" onClick={() => void play(0)} onPointerEnter={() => void loadPlayer()} onFocus={() => void loadPlayer()}>
        <span className="grid size-[30px] place-items-center rounded-full bg-bg text-accent" aria-hidden="true"><Play size={13} fill="currentColor"/></span>
        {request ? 'Restart walkthrough' : 'Play walkthrough'}<span className="font-mono text-[11px] font-medium tracking-[.6px] opacity-75">{minutes} min</span>
      </button>
    </div>
    <ArchitectureDiagram nodes={nodes} edges={edges} active={active} visited={current >= 0 || visited.length ? visitedNodes : []} title={name} figure={figure}/>
    <ol className="m-0 mt-[18px] grid list-none grid-cols-1 gap-3 p-0 lg:grid-cols-2">
      {steps.map((step, index) => <li key={step.id} className="group/step" data-state={index === current ? 'active' : visited.includes(index) ? 'visited' : undefined}>
        <button type="button" className="grid size-full cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3.5 rounded-xl border border-line bg-surface py-[18px] pl-4 pr-[18px] text-left text-ink transition-colors hover:border-accent group-data-[state=active]/step:border-accent group-data-[state=active]/step:bg-[color-mix(in_srgb,var(--accent-soft)_60%,var(--surface))] motion-reduce:transition-none" onClick={() => void play(index)} onPointerEnter={() => setPreview(index)} onPointerLeave={() => setPreview(-1)} onFocus={() => setPreview(index)} onBlur={() => setPreview(-1)} aria-current={index === current ? 'step' : undefined}>
          <span className="pt-[3px] font-mono text-xs font-semibold text-accent">{pad(index + 1)}</span>
          <span className="grid gap-1.5"><strong className="font-heading text-base font-semibold leading-[1.35]"><span className="sr-only">Play from here: </span>{step.title}</strong><span className="text-[14.5px] leading-[1.65] text-muted">{step.text}</span></span>
          <span className="grid size-[34px] place-items-center rounded-full border border-line text-accent group-data-[state=visited]/step:bg-accent-soft" aria-hidden="true"><Play size={12} fill="currentColor"/></span>
        </button>
      </li>)}
    </ol>
    {Player && request && <Player name={name} figure={figure} steps={steps} request={request} next={next} onStep={onStep} onDone={onDone} onClose={onClose}/>}
  </section>;
}
