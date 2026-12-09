'use client';

// The workflow canvas. Ported from the owner's React n8n explorer
// (components/canvas/FlowCanvas.tsx + nodes.tsx, @xyflow/react) and restyled
// after n8n's own editor canvas (editor-ui …/canvas/components/elements:
// CanvasNodeDefault, CanvasHandle*, CanvasEdge + getEdgeRenderData,
// CanvasNodeStatusIcons, CanvasBackground, CanvasControlButtons): square nodes
// with the label below, triggers with a rounded left side and a bolt, round AI
// sub-nodes on dashed ports, bezier edges with item counts, a dotted
// background, and running / success / error states.
//
// The Stage scales the app with a CSS transform, which skews xyflow's measured
// handle positions, so edge end points are computed from the node geometry.
// The camera (./camera) frames nodes with their labels, clear of the controls.
import '@xyflow/react/dist/base.css';
import { Background, BackgroundVariant, Handle, Position, ReactFlow, ReactFlowProvider, getBezierPath, getSmoothStepPath, useReactFlow, useViewportStore, type Edge, type EdgeProps, type Node, type NodeProps } from '@xyflow/react';
import { createContext, memo, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Check, Maximize, Minus, Plus, TriangleAlert, Zap } from 'lucide-react';
import { NodeIcon } from './icons';
import { reducedMotion } from './use-run';
import { inView, nodeBox, solve, stickyItem, titleRoom, titleStrip, typeScale, unionAll, type Box, type Item } from './camera';
import type { Status, WfIcon, WfNode, Workflow } from './types';

export const C = {
  canvas: '#1d1d20', dot: '#3a3a40', node: '#2a2a2e', line: 'rgba(255,255,255,.16)', text: '#ececef', dim: '#9d9da6',
  edge: '#6f6f78', success: '#35b37e', error: '#f2545b', coral: '#ff6d5a',
};

const AI_LABEL: Record<string, string> = {
  ai_languageModel: 'Chat Model', 'ai_languageModel:1': 'Fallback Model', ai_memory: 'Memory', ai_tool: 'Tool',
  ai_outputParser: 'Output Parser', ai_embedding: 'Embedding', ai_retriever: 'Retriever', ai_vectorStore: 'Vector Store',
};
const REQUIRED = new Set(['ai_languageModel', 'ai_embedding']);
const portLabel = (port: string) => AI_LABEL[port] ?? port.replace('ai_', '');

/* ------------------------------ Geometry ------------------------------- */

/** Port positions in flow coordinates, matching where the handles are drawn. */
export function portPoint(node: WfNode, handle: string, source: boolean) {
  const { x, y, w, h } = node;
  if (/^[io]\d+$/.test(handle)) {
    const index = Number(handle.slice(1));
    const count = source ? Math.max(1, node.outs.length) : Math.max(1, node.ins);
    return { x: source ? x + w : x, y: y + h * (index + 1) / (count + 1) };
  }
  if (source) return { x: x + w / 2, y }; // sub-node AI output, top centre
  const ports = node.ai ?? [];
  const index = Math.max(0, ports.indexOf(handle));
  return { x: x + w * (index + 1) / (ports.length + 1), y: y + h };
}

/* -------------------------------- Nodes --------------------------------- */

type NodeData = { node: WfNode; icon?: WfIcon; status?: Status; selected: boolean };
type FlowNode = Node<NodeData, 'n8n'>;
type StickyData = { i: number; title: string; text: string; color: number; x: number; y: number; w: number; h: number; room: number };
type EdgeData = { sx: number; sy: number; tx: number; ty: number; ai: boolean; count?: number; status?: 'success' };

const Select = createContext<(id: string) => void>(() => {});
/** Type sizes: n8n's own (16px names) on desktop, a step larger on phones. */
const Type = createContext(typeScale(false));
/** On phones the canvas is too narrow for notes beside the subject: a note shows only while it is whole on screen or
 *  part of the framing (`lit`), so none is cut mid-word at the edge. */
const Notes = createContext<{ compact: boolean; lit: ReadonlySet<number> }>({ compact: false, lit: new Set() });

const handleBase = 'react-flow__handle-custom !min-h-0 !min-w-0 !border-0 !bg-transparent';

function Ring({ shape }: { shape: string }) {
  return <span aria-hidden="true" className={`pointer-events-none absolute -inset-[3px] -z-10 overflow-hidden ${shape}`}>
    <span className="absolute left-1/2 top-1/2 -ml-[240px] -mt-[240px] block size-[480px] animate-spin bg-[conic-gradient(#ff6d5a,#ff6d5a_20%,rgba(255,109,90,.18)_35%,rgba(255,109,90,.18)_65%,#ff6d5a_90%,#ff6d5a)] [animation-duration:1.4s] motion-reduce:animate-none"/>
  </span>;
}

function StatusMark({ status, small }: { status?: Status; small?: boolean }) {
  if (status === 'success') return <Check aria-label="Succeeded" size={small ? 14 : 17} strokeWidth={3} color={C.success} className={`absolute ${small ? 'bottom-1 right-1' : 'bottom-1.5 right-1.5'}`}/>;
  if (status === 'error') return <TriangleAlert aria-label="Failed" size={small ? 14 : 17} strokeWidth={2.4} color={C.error} className={`absolute ${small ? 'bottom-1 right-1' : 'bottom-1.5 right-1.5'}`}/>;
  return null;
}

const N8nNode = memo(function N8nNode({ data }: NodeProps<FlowNode>) {
  const select = useContext(Select);
  const t = useContext(Type);
  const { node, icon, status, selected } = data;
  const { kind, w, h } = node;
  const shape = kind === 'sub' ? 'rounded-full' : kind === 'trigger' ? 'rounded-l-[40px] rounded-r-[10px]' : 'rounded-[10px]';
  const border = status === 'running' ? 'border-transparent' : status === 'success' ? 'border-2 border-[#35b37e]' : status === 'error' ? 'border-2 border-[#f2545b]' : 'border-[1.5px] border-white/[.16] group-hover:border-white/40';
  const aiPorts = node.ai ?? [];
  const portText = { fontSize: t.port };
  return <div className="group relative isolate cursor-pointer" style={{ width: w, height: h }} data-demo={`node-${node.id}`}
    role="button" tabIndex={-1} aria-label={`${node.name} (${node.tl})${status ? `, ${status}` : ''}`}
    onClick={event => { event.stopPropagation(); select(node.id); }}>
    {status === 'running' && <Ring shape={shape}/>}
    <div className={`relative flex size-full items-center ${kind === 'root' ? 'justify-start gap-3.5 px-5' : 'justify-center'} bg-[#2a2a2e] ${shape} ${border} transition-[border-color,box-shadow,background-color] duration-200 group-hover:bg-[#303035] ${selected ? 'shadow-[0_0_0_6px_rgba(255,255,255,.14)]' : ''}`}>
      <NodeIcon icon={icon} size={kind === 'sub' ? 32 : kind === 'root' ? 34 : 40}/>
      {kind === 'root' && <div className="min-w-0 text-left">
        <div className="truncate font-medium leading-tight text-[#ececef]" style={{ fontSize: t.name }}>{node.name}</div>
        {node.sub && <div className="mt-0.5 truncate text-[#9d9da6]" style={{ fontSize: t.sub }}>{node.sub}</div>}
      </div>}
      <StatusMark status={status} small={kind === 'sub'}/>
    </div>
    {kind === 'trigger' && <Zap aria-hidden="true" size={18} fill={C.coral} color={C.coral} className="absolute right-[calc(100%+10px)] top-1/2 -translate-y-1/2"/>}

    {Array.from({ length: node.ins }, (_, i) => <Handle key={`i${i}`} id={`i${i}`} type="target" position={Position.Left} isConnectable={false}
      className={`${handleBase} !left-0 !h-4 !w-2`} style={{ top: `${(i + 1) / (node.ins + 1) * 100}%` }}>
      <span className="absolute left-1/2 top-1/2 block h-[14px] w-[7px] -translate-x-1/2 -translate-y-1/2 rounded-[2px] border border-[#8b8b94] bg-[#3a3a40]"/>
    </Handle>)}
    {kind !== 'sub' && node.outs.map((label, i) => <Handle key={`o${i}`} id={`o${i}`} type="source" position={Position.Right} isConnectable={false}
      className={`${handleBase} !right-0 !size-3.5`} style={{ top: `${(i + 1) / (node.outs.length + 1) * 100}%` }}>
      <span className="absolute left-1/2 top-1/2 block size-[11px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#8b8b94] bg-[#3a3a40]"/>
      {label && <span className="pointer-events-none absolute left-[14px] top-1/2 -translate-y-1/2 whitespace-nowrap rounded-[3px] bg-[#1d1d20] px-1 leading-none text-[#b4b4bc]" style={portText}>{label}</span>}
    </Handle>)}
    {aiPorts.map((port, i) => <Handle key={port} id={port} type="target" position={Position.Bottom} isConnectable={false}
      className={`${handleBase} !bottom-0 !size-3.5`} style={{ left: `${(i + 1) / (aiPorts.length + 1) * 100}%` }}>
      <span className="absolute left-1/2 top-1/2 block size-[10px] -translate-x-1/2 -translate-y-1/2 rotate-45 border border-[#8b8b94] bg-[#3a3a40]"/>
      {/* a chip behind the label, so the dashed connections fanning out below do not run through it */}
      <span className="pointer-events-none absolute left-1/2 top-[16px] -translate-x-1/2 whitespace-nowrap rounded-[4px] bg-[#1d1d20] px-1 py-px leading-tight text-[#b4b4bc]" style={portText}>{portLabel(port)}{REQUIRED.has(port) || port === 'ai_languageModel' ? <span className="text-[#f2545b]">*</span> : null}</span>
    </Handle>)}
    {node.aiOut && <Handle id={node.aiOut} type="source" position={Position.Top} isConnectable={false} className={`${handleBase} !top-0 !size-3.5`}>
      <span className="absolute left-1/2 top-1/2 block size-[10px] -translate-x-1/2 -translate-y-1/2 rotate-45 border border-[#8b8b94] bg-[#3a3a40]"/>
    </Handle>}

    {kind !== 'root' && <div className={`pointer-events-none absolute left-1/2 top-full mt-2.5 ${kind === 'sub' ? 'w-[150%]' : 'w-[200%]'} -translate-x-1/2 text-center`}>
      <div className="line-clamp-2 font-medium leading-[1.25] text-[#ececef] [overflow-wrap:anywhere]" style={{ fontSize: t.name }}>{node.name}</div>
      {node.sub && kind !== 'sub' && <div className="mt-0.5 truncate text-[#a6a6ae]" style={{ fontSize: t.sub }}>{node.sub}</div>}
    </div>}
  </div>;
});

const STICKY = ['#3b3524', '#3b3524', '#3d2b22', '#3b2329', '#24382c', '#233140', '#2d2740', '#2b2b30'];
const STICKY_LINE = ['#6b5a2b', '#6b5a2b', '#7a4a2a', '#7a3540', '#2f6b46', '#2f5679', '#5b3f86', '#4a4a55'];
const Sticky = memo(function Sticky({ data }: NodeProps<Node<StickyData, 'sticky'>>) {
  const tone = Math.min(7, Math.max(0, data.color));
  const notes = useContext(Notes);
  const whole = useViewportStore(s => {
    if (!notes.compact) return true;
    const [tx, ty, zoom] = s.transform, x0 = data.x * zoom + tx, y0 = data.y * zoom + ty;
    return x0 >= -2 && y0 >= -2 && x0 + data.w * zoom <= s.width + 2 && y0 + data.h * zoom <= s.height + 2;
  });
  const shown = !notes.compact || whole || notes.lit.has(data.i);
  // When a note runs off the left or top of the canvas, its text slides along so the part on screen still
  // says what it is, instead of reading as a stray coloured block.
  const shift = useViewportStore(s => {
    const [tx, ty, zoom] = s.transform;
    const dx = Math.max(0, Math.min(-tx / zoom + 6 / zoom - data.x, data.w - Math.min(data.room, 160))); // in a narrow part the title wraps
    const dy = Math.max(0, Math.min(-ty / zoom + 6 / zoom - data.y, data.h - Math.min(data.h, 56)));
    return `${Math.round(dx)} ${Math.round(dy)}`;
  });
  const [dx, dy] = shift.split(' ').map(Number);
  return <div className="overflow-hidden rounded-[10px] px-5 py-4 text-[#e4e2dc] transition-opacity duration-300 motion-reduce:transition-none" style={{ width: data.w, height: data.h, background: STICKY[tone], boxShadow: `inset 0 0 0 1px ${STICKY_LINE[tone]}`, opacity: shown ? 1 : 0 }}>
    <div style={{ transform: dx || dy ? `translate(${dx}px, ${dy}px)` : undefined, maxWidth: Math.min(560, data.w - 40 - dx) }}>
      <div className="text-[20px] font-semibold leading-tight">{data.title}</div>
      <div className="mt-2 text-[15px] leading-[1.45] text-[#d8d6cf]">{data.text}</div>
    </div>
  </div>;
});

/* -------------------------------- Edges --------------------------------- */

const Markers = createContext({ base: '', ok: '' });

/** n8n's getEdgeRenderData: bezier forwards, a two-part step path when the target sits left of the source. */
function edgePath({ sx, sy, tx, ty, ai }: EdgeData): [string, number, number] {
  if (ai) {
    const [path, lx, ly] = getBezierPath({ sourceX: sx, sourceY: sy, sourcePosition: Position.Top, targetX: tx, targetY: ty, targetPosition: Position.Bottom });
    return [path, lx, ly];
  }
  if (sx - 20 <= tx) {
    const [path, lx, ly] = getBezierPath({ sourceX: sx, sourceY: sy, sourcePosition: Position.Right, targetX: tx, targetY: ty, targetPosition: Position.Left });
    return [path, lx, ly];
  }
  const midX = (sx + tx) / 2, midY = sy + 130;
  const [first] = getSmoothStepPath({ sourceX: sx, sourceY: sy, sourcePosition: Position.Right, targetX: midX, targetY: midY, targetPosition: Position.Right, borderRadius: 16, offset: 40 });
  const [second] = getSmoothStepPath({ sourceX: midX, sourceY: midY, sourcePosition: Position.Left, targetX: tx, targetY: ty, targetPosition: Position.Left, borderRadius: 16, offset: 40 });
  return [`${first} ${second}`, midX, midY];
}

const N8nEdge = memo(function N8nEdge({ data }: EdgeProps<Edge<EdgeData, 'n8n'>>) {
  const markers = useContext(Markers);
  const t = useContext(Type);
  if (!data) return null;
  const [path, lx, ly] = edgePath(data);
  const ok = data.status === 'success';
  const label = !data.ai && data.count ? `${data.count} item${data.count === 1 ? '' : 's'}` : '';
  return <g>
    <path d={path} fill="none" stroke={ok ? C.success : C.edge} strokeWidth={2} strokeDasharray={data.ai ? '5 6' : undefined}
      markerEnd={data.ai ? undefined : `url(#${ok ? markers.ok : markers.base})`} className="transition-[stroke] duration-300"/>
    {label && <text x={lx} y={ly - 10} textAnchor="middle" fontSize={t.edge} fill="#cfcfd5" stroke={C.canvas} strokeWidth={5} paintOrder="stroke" strokeLinejoin="round">{label}</text>}
  </g>;
});

const nodeTypes = { n8n: N8nNode, sticky: Sticky };
const edgeTypes = { n8n: N8nEdge };

/* ------------------------------- Canvas --------------------------------- */

export type Follow = { ids: string[]; core: number };

export type CanvasProps = {
  wf: Workflow;
  statuses: Record<string, Status>;
  edgeCounts: Record<string, number>;
  selected: string | null;
  onSelect: (id: string | null) => void;
  /** the camera follows a run: the running node and its sub-nodes (`core`, kept in view), then the next steps */
  follow: Follow | null;
  /** bring a node into view */
  focus: { id: string; nonce: number } | null;
  /** frame these nodes, most important first (e.g. where an execution ended) */
  frame: { ids: string[]; nonce: number } | null;
  /** nodes framed on load and by Reset, most important first */
  home: string[];
  /** a new value goes back to the start view */
  reset?: number;
  /** after zoom to fit, so the editor can offer the way back */
  onFitAll?: () => void;
  compact: boolean;
  children?: ReactNode;
};

/** Zoom floors: names display at about 10px or more at the Stage's scale. */
const FLOOR = { desktop: .75, compact: .7 };
type Look = { ms: number; zoom?: number; minZoom?: number; maxZoom?: number; top?: number };

function Inner({ wf, statuses, edgeCounts, selected, onSelect, follow, focus, frame, home, reset, onFitAll, compact, children }: CanvasProps) {
  const rf = useReactFlow();
  const box = useRef<HTMLDivElement>(null);
  const controls = useRef<HTMLDivElement>(null);
  const uid = useId().replace(/:/g, '');
  const markers = useMemo(() => ({ base: `n8n-arrow-${uid}`, ok: `n8n-arrow-ok-${uid}` }), [uid]);
  const byId = useMemo(() => new Map(wf.nodes.map(node => [node.id, node])), [wf]);
  const type = useMemo(() => typeScale(compact), [compact]);

  const nodes = useMemo<Node[]>(() => [
    // Sticky notes ignore the pointer, so a drag on one pans and a click passes through.
    ...wf.stickies.map((s, i): Node<StickyData, 'sticky'> => ({ id: `sticky-${i}`, type: 'sticky', position: { x: s.x, y: s.y }, width: s.w, height: s.h, zIndex: 0, draggable: false, selectable: false, focusable: false, style: { pointerEvents: 'none' }, data: { i, title: s.title, text: s.text, color: s.color, x: s.x, y: s.y, w: s.w, h: s.h, room: titleRoom(s) } })),
    ...wf.nodes.map((node): FlowNode => ({ id: node.id, type: 'n8n', position: { x: node.x, y: node.y }, width: node.w, height: node.h, zIndex: 2, draggable: false, selectable: false, focusable: false,
      data: { node, icon: wf.icons[node.icon], status: statuses[node.id], selected: selected === node.id } })),
  ], [wf, statuses, selected]);

  const edges = useMemo<Edge<EdgeData, 'n8n'>[]>(() => wf.edges.map(edge => {
    const s = byId.get(edge.s)!, t = byId.get(edge.t)!;
    const a = portPoint(s, edge.sh, true), b = portPoint(t, edge.th, false);
    const count = edgeCounts[edge.id];
    return { id: edge.id, type: 'n8n', source: edge.s, target: edge.t, sourceHandle: edge.sh, targetHandle: edge.th, focusable: false, selectable: false, zIndex: 1,
      data: { sx: a.x, sy: a.y, tx: b.x, ty: b.y, ai: !!edge.ai, count, status: count !== undefined ? 'success' : undefined } };
  }), [wf, byId, edgeCounts]);

  /* ------------------------------ Camera ------------------------------- */

  const geo = useMemo(() => {
    const boxes = new Map(wf.nodes.map(node => [node.id, nodeBox(node, compact, portLabel)]));
    // On phones notes off the subject are hidden (Notes), so the camera need not keep them whole.
    const items: Item[] = [...wf.nodes.map(node => ({ box: boxes.get(node.id)! })), ...(compact ? [] : wf.stickies.map(stickyItem))];
    return { boxes, items };
  }, [wf, compact]);
  const floor = compact ? FLOOR.compact : FLOOR.desktop;
  // Margins: names hang below and beside nodes, so the sides get room; the bottom keeps the controls clear.
  const pad = useMemo(() => compact ? { top: 24, right: 28, bottom: 84, left: 28 } : { top: 40, right: 48, bottom: 96, left: 48 }, [compact]);
  const band = compact ? 64 : 72;
  const duration = (ms: number) => reducedMotion() ? 0 : ms;
  const size = () => { const el = box.current; return el && el.clientWidth && el.clientHeight ? { width: el.clientWidth, height: el.clientHeight } : null; };

  const boxesOf = useCallback((ids: string[]) => ids.flatMap(id => geo.boxes.get(id) ?? []), [geo]);
  /** The sticky notes that belong with these nodes (lined up with them, overlapping or just above or below). */
  const notesNear = useCallback((ids: string[]) => {
    const list = boxesOf(ids);
    if (!list.length) return { near: null, notes: [] as number[] };
    const near = unionAll(list), { x0, x1, y0, y1 } = near;
    return { near, notes: wf.stickies.flatMap((n, i) => Math.min(x1, n.x + n.w) - Math.max(x0, n.x) > Math.min(n.w, x1 - x0) * .6 && n.y < y1 + 200 && n.y + n.h > y0 - 200 ? [i] : []) };
  }, [boxesOf, wf]);
  /** Their titles, to frame along with the nodes. */
  const notesFor = useCallback((ids: string[]) => {
    const { near, notes } = notesNear(ids);
    return near ? notes.map(i => titleStrip(wf.stickies[i], near)) : [];
  }, [notesNear, wf]);
  // Phones: the notes framed with the start view; any other framing shows only notes that are whole on screen.
  const [lit, setLit] = useState<number[]>([]);
  const noteView = useMemo(() => ({ compact, lit: new Set(lit) }), [compact, lit]);

  /** Where the zoom group, Execute and Chat buttons sit, in canvas px (unscaled), with a little air around them. */
  const avoid = () => {
    const el = box.current, parent = el?.parentElement;
    if (!el || !parent) return undefined;
    const r = el.getBoundingClientRect(), k = r.width / (el.clientWidth || 1) || 1;
    const els = [controls.current, parent.querySelector('[data-demo="execute"]')?.parentElement, parent.querySelector('[data-demo="show-chat"]')];
    return els.flatMap(e => {
      if (!e || !e.getClientRects().length) return [];
      const q = e.getBoundingClientRect();
      return [{ x0: (q.left - r.left) / k - 8, y0: (q.top - r.top) / k - 8, x1: (q.right - r.left) / k + 8, y1: (q.bottom - r.top) / k + 8 }];
    });
  };

  /** The last framing, redone when the canvas changes size (logs opened, chat closed) until the visitor moves the view. */
  const last = useRef<{ subject: Box[]; opts: Look } | null>(null);
  const look = useCallback((subject: Box[], opts: Look) => {
    const { ms, zoom, minZoom = floor, maxZoom = .95, top } = opts;
    const area = size();
    if (!area || !subject.length) return false;
    const base = { subject, items: geo.items, ...area, pad, band, avoid: avoid(), minZoom, maxZoom, zoom };
    let view = solve(top === undefined ? base : { ...base, pad: { ...pad, top } });
    // room kept for a toast is dropped when it would push part of the subject out
    if (top !== undefined) { const plain = solve(base); if (plain.kept > view.kept) view = plain; }
    // Linear, not d3's smooth "fly": a long jump would otherwise zoom far out mid-way and blur every name.
    rf.setViewport({ x: view.x, y: view.y, zoom: view.zoom }, { duration: duration(ms), interpolate: 'linear' });
    last.current = { subject, opts };
    return true;
  }, [rf, geo, pad, band, floor]);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let w = el.clientWidth, h = el.clientHeight, timer = 0;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth === w && el.clientHeight === h) return;
      w = el.clientWidth; h = el.clientHeight;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => { const l = last.current; if (l && w && h) look(l.subject, { ...l.opts, ms: 300 }); }, 120);
    });
    observer.observe(el);
    return () => { observer.disconnect(); window.clearTimeout(timer); };
  }, [look]);

  const fitHome = useCallback((ms = 0) => {
    setLit(notesNear(home).notes);
    return look([...boxesOf(home), ...notesFor(home)], { ms });
  }, [look, boxesOf, notesFor, notesNear, home]);
  // Zoom to fit shows the whole workflow, as n8n does, still clear of the controls.
  const fitAll = useCallback(() => {
    if (look([unionAll(geo.items.map(item => item.box))], { ms: 450, minZoom: .03, maxZoom: .95 })) onFitAll?.();
  }, [look, geo, onFitAll]);

  // React Flow's assertive live region only announces keyboard node moves,
  // which this read-only canvas does not allow; it would otherwise sit ahead
  // of the stage caption, so it is turned into a plain hidden node.
  useEffect(() => { box.current?.querySelector('[id^="react-flow__aria-live"]')?.removeAttribute('aria-live'); }, []);

  // First frame: the project's home nodes, once the canvas has a size.
  useEffect(() => {
    let tries = 0, timer = 0;
    const check = () => {
      if ((rf.getNodes().length && fitHome()) || tries > 60) return;
      tries++; timer = window.setTimeout(check, 40);
    };
    timer = window.setTimeout(check, 30);
    return () => clearTimeout(timer);
  }, [rf, fitHome]);
  const resetSeen = useRef(reset);
  useEffect(() => { if (reset !== resetSeen.current) { resetSeen.current = reset; fitHome(450); } }, [reset, fitHome]);

  /** Moves only when the core boxes are not already in view at a readable zoom. */
  const keep = useCallback((core: Box[], all: Box[], ms: number) => {
    const area = size();
    if (!area || !core.length) return;
    setLit([]);
    const now = rf.getViewport();
    const zoom = Math.min(.95, Math.max(now.zoom, floor));
    if (Math.abs(zoom - now.zoom) < .001 && inView(core, now, area.width, area.height, band)) return;
    look(all, { ms, zoom });
  }, [rf, look, floor, band]);

  useEffect(() => { if (follow?.ids.length) keep(boxesOf(follow.ids.slice(0, follow.core)), boxesOf(follow.ids), 520); }, [follow, keep, boxesOf]);
  useEffect(() => { if (focus) keep(boxesOf([focus.id]), boxesOf([focus.id]), 420); }, [focus, keep, boxesOf]);
  useEffect(() => {
    // On phones a toast sits over the top of the canvas when a run ends.
    if (!frame?.ids.length) return;
    setLit([]);
    look([...boxesOf(frame.ids), ...(compact ? [] : notesFor(frame.ids))], { ms: 700, top: compact ? 76 : undefined });
  }, [frame, look, boxesOf, notesFor, compact]);

  const zoom = (factor: number) => { last.current = null; if (factor > 1) rf.zoomIn({ duration: duration(200) }); else rf.zoomOut({ duration: duration(200) }); };
  const control = 'grid size-9 cursor-pointer place-items-center rounded-[8px] border-0 bg-transparent p-0 text-[#c4c4cc] transition hover:bg-white/10 hover:text-white';

  return <div ref={box} className="relative size-full bg-[#1d1d20] [&_.react-flow__pane]:cursor-grab [&_.react-flow__node]:!cursor-pointer" aria-label={`${wf.name} workflow canvas`}>
    <svg width="0" height="0" className="absolute" aria-hidden="true">
      <defs>
        {[[markers.base, C.edge], [markers.ok, C.success]].map(([id, color]) => <marker key={id} id={id} viewBox="-10 -10 20 20" markerWidth="12" markerHeight="12" orient="auto-start-reverse" refX="0" refY="0">
          <polyline points="-6,-4 0,0 -6,4 -6,-4" fill={color} stroke={color} strokeWidth="1.5" strokeLinejoin="round"/>
        </marker>)}
      </defs>
    </svg>
    <Markers.Provider value={markers}>
      <Type.Provider value={type}>
        <Notes.Provider value={noteView}>
        <Select.Provider value={onSelect}>
          {/* onNodeClick gives the nodes pointer events (xyflow turns them off for read-only nodes), so a visitor's click or tap opens the details. */}
          <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} edgeTypes={edgeTypes}
            minZoom={.03} maxZoom={2} zIndexMode="manual" nodesDraggable={false} nodesConnectable={false} elementsSelectable={false} nodesFocusable={false} edgesFocusable={false}
            zoomOnScroll={false} zoomOnDoubleClick={false} panOnScroll={false} preventScrolling={false} zoomOnPinch
            onNodeClick={(_, node) => { if (node.type === 'n8n') onSelect(node.id); }}
            onMoveStart={event => { if (event) last.current = null; }}
            onPaneClick={() => onSelect(null)} proOptions={{ hideAttribution: true }} style={{ background: C.canvas }}
            // Phones: whatever the frame cuts fades out over 16px instead of ending mid-word.
            className={compact ? '[mask-composite:intersect] [mask-image:linear-gradient(90deg,#0000,#000_16px,#000_calc(100%_-_16px),#0000),linear-gradient(#0000,#000_16px,#000_calc(100%_-_16px),#0000)]' : undefined}>
            <Background variant={BackgroundVariant.Dots} gap={20} size={1.4} color={C.dot} bgColor={C.canvas}/>
          </ReactFlow>
        </Select.Provider>
        </Notes.Provider>
      </Type.Provider>
    </Markers.Provider>
    <div ref={controls} className={`absolute ${compact ? 'bottom-3 left-3' : 'bottom-4 left-4'} z-10 flex items-center gap-0.5 rounded-[10px] border border-white/10 bg-[#26262a]/95 p-1 shadow-[0_6px_18px_rgba(0,0,0,.35)]`}>
      <button type="button" className={control} onClick={fitAll} aria-label="Zoom to fit" title="Zoom to fit" data-demo="zoom-fit"><Maximize size={16}/></button>
      <button type="button" className={control} onClick={() => zoom(1.2)} aria-label="Zoom in" title="Zoom in"><Plus size={17}/></button>
      <button type="button" className={control} onClick={() => zoom(.8)} aria-label="Zoom out" title="Zoom out"><Minus size={17}/></button>
      {!compact && <button type="button" className={`${control} w-auto px-2 text-[12.5px] font-medium`} onClick={() => fitHome(450)} title="Back to the start view" data-demo="start-view">Reset</button>}
    </div>
    {children}
  </div>;
}

export function N8nCanvas(props: CanvasProps) {
  return <ReactFlowProvider><Inner {...props}/></ReactFlowProvider>;
}
