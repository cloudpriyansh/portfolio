'use client';

// A blueprint-style system sheet for one project: nodes on a grid, joined by
// flowing connections. The walkthrough lights up the nodes it is explaining.
// Wide screens read left to right in columns; narrow screens stack the same
// columns as bands that read top to bottom. Connections are measured from the
// rendered nodes, so they follow either layout.
import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import type { ArchEdge, ArchNode, NodeKind } from '@/lib/narration';

// Living Blueprint: a drafting sheet with ruled paper, a dashed border, a column
// ruler and a title block. Night mode turns it into a cyanotype.
const FIGURE = "group/fig relative m-0 overflow-hidden rounded-2xl border border-line bg-[var(--paper)] bg-blueprint bg-[length:120px_120px,120px_120px,24px_24px,24px_24px] bg-[position:-1px_-1px] px-[18px] pb-[76px] pt-10 [--fine:color-mix(in_srgb,var(--line)_34%,transparent)] [--paper:var(--surface)] [--rule:color-mix(in_srgb,var(--line)_70%,transparent)] before:pointer-events-none before:absolute before:inset-3 before:rounded-[10px] before:border before:border-dashed before:border-[color-mix(in_srgb,var(--accent)_38%,transparent)] before:content-[''] dark:[--fine:color-mix(in_srgb,var(--accent)_7%,transparent)] dark:[--paper:#142833] dark:[--rule:color-mix(in_srgb,var(--accent)_16%,transparent)] lg:px-10 lg:pb-[70px] lg:pt-[52px]";
const GRID = 'relative flex flex-col gap-[30px] [--flow:down] lg:grid lg:auto-rows-[minmax(86px,auto)] lg:grid-cols-[repeat(var(--cols),minmax(0,1fr))] lg:items-center lg:gap-x-10 lg:gap-y-[18px] lg:[--flow:across] xl:gap-x-14';
const NODE = [
  'relative z-[1] grid min-w-0 max-w-[280px] flex-[1_1_140px] content-start gap-[5px] rounded-[10px] border border-line bg-surface px-3.5 pb-[13px] pt-3 shadow-[0_1px_0_#0000000a] transition-[border-color,box-shadow,opacity,transform,background-color] duration-300 motion-reduce:transition-none dark:bg-[#1b3240] sm:flex-[1_1_160px] lg:max-w-none lg:[grid-column:var(--c)] lg:[grid-row:var(--r)]',
  // Kind swatch colour, tuned per theme.
  '[--k:var(--muted)] data-[kind=ai]:[--k:var(--accent)] data-[kind=input]:[--k:var(--ink)] data-[kind=output]:[--k:var(--ink)] data-[kind=service]:[--k:#5b7f99] data-[kind=data]:[--k:#8a6d3b] data-[kind=guard]:[--k:#b5603a] data-[kind=human]:[--k:#a0506e] data-[kind=external]:[--k:#7a7f86] dark:data-[kind=service]:[--k:#8fb7d6] dark:data-[kind=data]:[--k:#d8b878] dark:data-[kind=guard]:[--k:#ee9a72] dark:data-[kind=human]:[--k:#e39ab8]',
  // While narrating, everything not being explained steps back.
  'group-data-[playing=true]/fig:opacity-60 group-data-[playing=true]/fig:data-[state=visited]:opacity-90',
  'data-[state=active]:!opacity-100 data-[state=active]:-translate-y-0.5 data-[state=active]:border-accent data-[state=active]:bg-[color-mix(in_srgb,var(--accent-soft)_75%,var(--surface))] data-[state=active]:shadow-[0_0_0_4px_color-mix(in_srgb,var(--accent)_16%,transparent),0_16px_32px_#0f1d161c] motion-reduce:data-[state=active]:translate-y-0 paused:data-[state=active]:translate-y-0',
  "data-[state=visited]:after:absolute data-[state=visited]:after:right-[11px] data-[state=visited]:after:top-[11px] data-[state=visited]:after:size-1.5 data-[state=visited]:after:rounded-full data-[state=visited]:after:bg-accent data-[state=visited]:after:content-['']",
].join(' ');
const EDGE = 'fill-none [stroke-width:1.6] [stroke:color-mix(in_srgb,var(--muted)_72%,transparent)] group-data-[state=visited]/edge:[stroke:color-mix(in_srgb,var(--accent)_70%,transparent)] group-data-[state=active]/edge:stroke-accent group-data-[state=active]/edge:[stroke-width:2.2]';
// Arrowheads take the colour of the edge they end.
const HEAD = 'fill-[color-mix(in_srgb,var(--muted)_80%,transparent)]';
const HEAD_ON = 'fill-accent';
const FLOW = 'animate-edge-flow fill-none stroke-accent opacity-50 group-data-[playing=true]/fig:opacity-0 [stroke-dasharray:2_12] [stroke-linecap:round] [stroke-width:1.6] group-data-[idle=true]/fig:[animation-play-state:paused] group-data-[state=active]/edge:!opacity-100 group-data-[state=active]/edge:[animation-duration:.7s] group-data-[state=active]/edge:[stroke-dasharray:5_9] group-data-[state=active]/edge:[stroke-width:3] motion-reduce:animate-none paused:animate-none';

const KIND: Record<NodeKind, string> = { input: 'Input', service: 'Service', ai: 'AI', data: 'Data', guard: 'Guard', human: 'Human', external: 'External', output: 'Output' };
type Box = { l: number; t: number; r: number; b: number; c: number };
type Route = { id: string; from: string; to: string; d: string };

function route(a: Box, b: Box, across: boolean): string {
  const horizontal = across ? a.c !== b.c : a.c === b.c;
  if (horizontal) {
    const right = (b.l + b.r) / 2 >= (a.l + a.r) / 2;
    const x1 = right ? a.r : a.l, x2 = right ? b.l : b.r, y1 = (a.t + a.b) / 2, y2 = (b.t + b.b) / 2;
    const k = Math.max(20, Math.abs(x2 - x1) / 2) * (right ? 1 : -1);
    return `M${x1} ${y1}C${x1 + k} ${y1} ${x2 - k} ${y2} ${x2} ${y2}`;
  }
  const down = (b.t + b.b) / 2 >= (a.t + a.b) / 2;
  const x1 = (a.l + a.r) / 2, x2 = (b.l + b.r) / 2, y1 = down ? a.b : a.t, y2 = down ? b.t : b.b;
  const k = Math.max(16, Math.abs(y2 - y1) / 2) * (down ? 1 : -1);
  return `M${x1} ${y1}C${x1} ${y1 + k} ${x2} ${y2 - k} ${x2} ${y2}`;
}

type Props = { nodes: ArchNode[]; edges: ArchEdge[]; active: string[]; visited: string[]; title: string; figure: string };

export function ArchitectureDiagram({ nodes, edges, active, visited, title, figure }: Props) {
  const grid = useRef<HTMLDivElement>(null);
  const figureRef = useRef<HTMLElement>(null);
  const [routes, setRoutes] = useState<Route[]>([]);
  const [onScreen, setOnScreen] = useState(false);
  const ids = useId().replace(/:/g, '');
  const columns = Math.max(...nodes.map(node => node.c)) + 1;
  const bands = Array.from({ length: columns }, (_, c) => nodes.filter(node => node.c === c).sort((x, y) => x.r - y.r));

  useEffect(() => {
    const element = grid.current;
    if (!element) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const across = getComputedStyle(element).getPropertyValue('--flow').trim() !== 'down';
      const boxes = new Map<string, Box>();
      element.querySelectorAll<HTMLElement>('[data-node]').forEach(node => {
        // Offsets ignore the lift transform on the active node.
        const l = node.offsetLeft, t = node.offsetTop;
        boxes.set(node.dataset.node!, { l, t, r: l + node.offsetWidth, b: t + node.offsetHeight, c: Number(node.dataset.column) });
      });
      setRoutes(edges.flatMap(([from, to]) => {
        const a = boxes.get(from), b = boxes.get(to);
        return a && b ? [{ id: `${from}>${to}`, from, to, d: route(a, b, across) }] : [];
      }));
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
    const size = new ResizeObserver(schedule);
    size.observe(element);
    element.querySelectorAll('[data-node]').forEach(node => size.observe(node));
    const visibility = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting), { rootMargin: '120px' });
    if (figureRef.current) visibility.observe(figureRef.current);
    schedule();
    return () => { cancelAnimationFrame(frame); size.disconnect(); visibility.disconnect(); };
  }, [edges]);

  const isActive = new Set(active), isVisited = new Set(visited);
  const edgeState = ({ from, to }: Route) =>
    isActive.has(to) && (isActive.has(from) || isVisited.has(from)) ? 'active'
      : (isVisited.has(from) || isActive.has(from)) && (isVisited.has(to) || isActive.has(to)) ? 'visited' : undefined;

  return <figure ref={figureRef} className={FIGURE} data-idle={!onScreen} data-playing={active.length > 0} aria-label={`${title} architecture diagram`}>
    <div className="pointer-events-none absolute left-10 right-10 top-[22px] hidden grid-cols-[repeat(var(--cols),minmax(0,1fr))] gap-x-10 text-center font-mono text-[10px] font-semibold tracking-[2px] text-muted opacity-75 lg:grid xl:gap-x-14" style={{ '--cols': columns } as CSSProperties} aria-hidden="true">{bands.map((_, c) => <span key={c}>{String.fromCharCode(65 + c)}</span>)}</div>
    <div ref={grid} className={GRID} style={{ '--cols': columns } as CSSProperties}>
      <svg className="pointer-events-none absolute inset-0 size-full overflow-visible" aria-hidden="true">
        <defs>{[['off', HEAD], ['on', HEAD_ON]].map(([key, fill]) => <marker key={key} id={`${ids}-${key}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path className={fill} d="M0 1 10 5 0 9 2.6 5z"/></marker>)}</defs>
        {routes.map(edge => { const state = edgeState(edge); return <g key={edge.id} className="group/edge" data-state={state}><path className={EDGE} d={edge.d} markerEnd={`url(#${ids}-${state ? 'on' : 'off'})`}/><path className={FLOW} d={edge.d}/></g>; })}
      </svg>
      {bands.map((band, c) => <div key={c} className="flex flex-wrap justify-center gap-3 lg:contents">
        {band.map(node => <div key={node.id} className={NODE} data-node={node.id} data-column={node.c} data-kind={node.kind}
          data-state={isActive.has(node.id) ? 'active' : isVisited.has(node.id) ? 'visited' : undefined}
          style={{ '--c': node.c + 1, '--r': node.r + 1 } as CSSProperties}>
          <span className="flex items-center gap-[7px] font-mono text-[9.5px] font-semibold uppercase tracking-[1.4px] text-muted before:size-[7px] before:flex-none before:rounded-[2px] before:bg-[var(--k)] before:content-['']">{KIND[node.kind]}</span>
          <strong className="font-heading text-[14px] font-semibold leading-[1.3] tracking-[-.2px] text-ink [overflow-wrap:anywhere] lg:text-[14.5px]">{node.label}</strong>
          {node.note && <span className="text-xs leading-[1.45] text-muted">{node.note}</span>}
        </div>)}
      </div>)}
    </div>
    <figcaption className="absolute bottom-5 left-5 right-5 flex flex-col gap-[3px] font-mono text-[10px] font-medium uppercase tracking-[1.4px] text-muted lg:bottom-6 lg:left-10 lg:right-10 lg:flex-row lg:justify-between lg:gap-4"><span>Fig. {figure} — {title}</span><span>System sheet · drawn from the project evidence</span></figcaption>
  </figure>;
}
