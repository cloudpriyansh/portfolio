'use client';

// Workforce Engine trace viewer. The engine (FastAPI, LangChain, Redis, Qdrant)
// ships no interface of its own, so this viewer is designed for the preview in the
// style of an LLM tracing tool. Everything it draws uses the engine's own shapes:
// the router → role file → memory → agent → tool calls path, the stream events,
// the job states and approval gate, and the {agent_id, phase, log_type, message}
// job logs. Sample data and timings come from ./engine.
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import {
  Ban, Bot, ChevronLeft, CircleCheck, CirclePause, CircleX, Database, FileText, Hand, ListTree, LoaderCircle, MessageSquare, Play, Plus,
  Route, ShieldCheck, Siren, Sparkles, Terminal, TriangleAlert, Workflow, Wrench, type LucideIcon,
} from 'lucide-react';
import { useStageLayout, useStagePaused } from '../../stage/stage';
import {
  INDUSTRIES, STATE_LABEL, advance, agentDef, agentsOf, createJob, decide, fmtMs, initialJobs, keywordIn, nextId, settle, ticks, tree,
  type AgentDef, type Decision, type Ev, type Industry, type Job, type JobState, type Json, type Kind, type Span,
} from './engine';
import { fastForward } from '../../stage/autopilot';

type Filter = 'all' | 'attention' | 'done' | 'failed';
type Tab = 'trace' | 'output' | 'logs';

const FONT = "font-[ui-sans-serif,system-ui,'Segoe_UI',Roboto,'Helvetica_Neue',Arial,sans-serif]";
const MONO = "font-[ui-monospace,SFMono-Regular,Menlo,Consolas,'Liberation_Mono',monospace]";
const B = 'border border-solid';
// Zero-specificity resets, so any margin utility on a heading or paragraph wins.
const ROOT = '[:where(&)_:is(h1,h2,h3,h4)]:m-0 [:where(&)_:is(h1,h2,h3,h4)]:tracking-normal [:where(&)_:is(h1,h2,h3,h4)]:[font-family:inherit] [:where(&)_p]:m-0 [:where(&)_pre]:m-0 [:where(&)_dl]:m-0 [:where(&)_dd]:m-0';
// A soft top edge for auto-scrolled panes, so a line scrolled half out of view fades instead of looking cut.
const FADE_TOP = '[-webkit-mask-image:linear-gradient(to_bottom,transparent,#000_14px)] [mask-image:linear-gradient(to_bottom,transparent,#000_14px)]';
const reducedMotion = () => typeof window !== 'undefined' && (fastForward.on || matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'paused');

const KIND: Record<Kind, { icon: LucideIcon; tone: string; bar: string; label: string }> = {
  run: { icon: Workflow, tone: 'bg-slate-800 text-white', bar: 'bg-slate-300', label: 'run' },
  router: { icon: Route, tone: 'bg-indigo-100 text-indigo-700', bar: 'bg-indigo-400', label: 'router' },
  role: { icon: FileText, tone: 'bg-indigo-50 text-indigo-600', bar: 'bg-indigo-300', label: 'role file' },
  memory: { icon: Database, tone: 'bg-sky-100 text-sky-700', bar: 'bg-sky-400', label: 'memory' },
  agent: { icon: Bot, tone: 'bg-teal-100 text-teal-700', bar: 'bg-teal-500', label: 'agent' },
  llm: { icon: Sparkles, tone: 'bg-violet-100 text-violet-700', bar: 'bg-violet-400', label: 'llm' },
  tool: { icon: Wrench, tone: 'bg-amber-100 text-amber-700', bar: 'bg-amber-400', label: 'tool' },
  check: { icon: ShieldCheck, tone: 'bg-slate-200 text-slate-600', bar: 'bg-slate-400', label: 'check' },
  escalation: { icon: Siren, tone: 'bg-rose-100 text-rose-700', bar: 'bg-rose-400', label: 'escalation' },
  gate: { icon: Hand, tone: 'bg-amber-200 text-amber-800', bar: 'bg-amber-500', label: 'approval' },
};

const STATE: Record<JobState, { cls: string; dot: string; icon: LucideIcon }> = {
  running: { cls: 'bg-blue-50 text-blue-700 ring-blue-200', dot: 'bg-blue-500', icon: LoaderCircle },
  awaiting_approval: { cls: 'bg-amber-50 text-amber-800 ring-amber-300', dot: 'bg-amber-500', icon: CirclePause },
  completed: { cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200', dot: 'bg-emerald-500', icon: CircleCheck },
  failed: { cls: 'bg-rose-50 text-rose-700 ring-rose-200', dot: 'bg-rose-500', icon: CircleX },
  rejected: { cls: 'bg-slate-100 text-slate-700 ring-slate-300', dot: 'bg-slate-500', icon: Ban },
};

function StatePill({ state, demo }: { state: JobState; demo?: string }) {
  const { cls, icon: Icon } = STATE[state];
  return <span key={state} data-demo={demo} className={`inline-flex shrink-0 animate-demo-pop items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[12px] font-semibold ring-1 ring-inset ${cls}`}>
    <Icon size={13} className={state === 'running' ? 'motion-safe:animate-spin' : ''} aria-hidden="true"/>{STATE_LABEL[state]}
  </span>;
}

function KindIcon({ kind }: { kind: Kind }) {
  const { icon: Icon, tone } = KIND[kind];
  return <span className={`grid size-5 shrink-0 place-items-center rounded ${tone}`}><Icon size={12} aria-hidden="true"/></span>;
}

const spanDemo = (span: Span) => span.kind === 'agent' ? 'span-agent' : span.kind === 'run' ? 'span-run' : `span-${span.name}`;
const mono = (kind: Kind) => kind === 'tool' || kind === 'llm' || kind === 'memory' || kind === 'check' || kind === 'router' || kind === 'role';
const tickLabel = (t: number) => t === 0 ? '0' : t < 1000 ? `${t}ms` : `${t / 1000}s`;

/** JSON with light syntax colouring. */
function JsonView({ value }: { value: Json | undefined }) {
  if (value === undefined) return <p className="text-[13px] italic text-slate-400">None</p>;
  const parts = JSON.stringify(value, null, 2).split(/("(?:\\.|[^"\\])*"(?:\s*:)?|-?\b\d+(?:\.\d+)?\b|\btrue\b|\bfalse\b|\bnull\b)/g);
  return <pre className={`${MONO} overflow-x-auto whitespace-pre-wrap break-words rounded-md bg-slate-50 p-2.5 text-[12.5px] leading-[1.55] text-slate-600 ring-1 ring-inset ring-slate-200`}>
    {parts.map((part, i) => i % 2 ? <span key={i} className={part.endsWith(':') ? 'text-sky-700' : part.startsWith('"') ? 'text-emerald-700' : /^(true|false|null)$/.test(part) ? 'text-violet-700' : 'text-amber-700'}>{part}</span> : part)}
  </pre>;
}

/** One span row. Bars are placed with calc() against --t (the visible time span), so a
 * finished row never re-renders while the clock runs; only open spans update. */
const SpanRow = memo(function SpanRow({ span, depth, clock, selected, onSelect, compact }: { span: Span; depth: number; clock: number; selected: boolean; onSelect: (id: string) => void; compact: boolean }) {
  const dur = (span.end ?? clock) - span.start;
  const left = `calc(100% * ${span.start} / var(--t))`;
  const bar = span.status === 'waiting'
    ? <span className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[2px] bg-amber-500 shadow-[0_0_0_3px_rgba(245,158,11,.25)] motion-safe:animate-pulse" style={{ left }}/>
    : span.status === 'skipped'
      ? <span className={`absolute top-1/2 h-3 w-3.5 -translate-y-1/2 rounded-sm ${B} border-dashed border-slate-400`} style={{ left }}/>
      : <span className={`absolute top-1/2 h-3 -translate-y-1/2 rounded-sm ${span.status === 'error' ? 'bg-rose-500' : span.status === 'rejected' ? 'bg-slate-500' : KIND[span.kind].bar} ${span.status === 'running' ? 'motion-safe:animate-pulse' : ''}`} style={{ left, width: `max(3px, calc(100% * ${dur} / var(--t)))` }}/>;
  const time = span.status === 'waiting' ? <span className="text-amber-700">waiting</span> : span.status === 'skipped' ? <span className="text-slate-500">skipped</span>
    : <span className={span.status === 'running' ? 'text-blue-600' : span.status === 'error' ? 'text-rose-600' : span.status === 'rejected' ? 'text-slate-700' : 'text-slate-500'}>{fmtMs(dur)}</span>;
  const name = <>
    <span className={`min-w-[40px] truncate ${mono(span.kind) ? `${MONO} text-[12.5px]` : 'text-[13.5px] font-medium'} ${span.status === 'skipped' ? 'text-slate-400 line-through' : span.status === 'error' ? 'text-rose-700' : 'text-slate-800'}`}>{span.name}</span>
    {span.status === 'error' && <TriangleAlert size={13} className="shrink-0 text-rose-500" aria-label="error"/>}
    {span.status === 'rejected' && <Ban size={13} className="shrink-0 text-slate-500" aria-label="rejected"/>}
    {span.note && <span className={`min-w-0 shrink-[8] truncate text-[12px] ${span.kind === 'check' && span.note === 'escalate' ? 'font-semibold text-rose-600' : span.status === 'skipped' ? 'font-medium text-rose-600' : 'text-slate-500'}`}>{span.note}</span>}
  </>;
  if (compact) return <button type="button" data-demo={spanDemo(span)} onClick={() => onSelect(span.id)}
    className={`flex w-full cursor-pointer animate-demo-in flex-col gap-1.5 border-0 px-3 py-2 text-left ${selected ? 'bg-teal-50' : span.status === 'skipped' ? 'bg-rose-50/50' : 'bg-transparent hover:bg-slate-50'}`}>
    <span className="flex w-full min-w-0 items-center gap-1.5" style={{ paddingLeft: depth * 12 }}>
      <KindIcon kind={span.kind}/>{name}<span className={`${MONO} ml-auto shrink-0 pl-2 text-[12px]`}>{time}</span>
    </span>
    <span className="relative h-3 rounded-sm bg-slate-100" style={{ marginLeft: depth * 12 }}>{bar}</span>
  </button>;
  return <button type="button" data-demo={spanDemo(span)} onClick={() => onSelect(span.id)}
    className={`relative grid h-[32px] w-full cursor-pointer animate-demo-in grid-cols-[272px_minmax(0,1fr)_68px] items-center border-0 px-3 text-left ${selected ? 'bg-teal-50/80 shadow-[inset_2px_0_0_#0d9488]' : 'bg-transparent hover:bg-slate-50/80'}`}>
    <span className="flex min-w-0 items-center gap-1.5 pr-3" style={{ paddingLeft: depth * 14 }}>
      {depth > 0 && <span className="-ml-2 mr-0.5 h-px w-1.5 shrink-0 bg-slate-300"/>}<KindIcon kind={span.kind}/>{name}
    </span>
    <span className="relative h-full">{bar}</span>
    <span className={`${MONO} text-right text-[12px]`}>{time}</span>
  </button>;
});

/** Shown for the instant between "Run task" and the first span, so the trace never reads as empty. */
function TraceStarting({ job }: { job: Job }) {
  return <div className="px-4 py-4" role="status">
    <p className="flex items-center gap-2 text-[13px] text-slate-500"><LoaderCircle size={14} className="text-teal-600 motion-safe:animate-spin" aria-hidden="true"/>Routing <span className={MONO}>{job.industry}/{job.agent}</span> → loading the role file…</p>
    <div className="mt-3 space-y-2.5" aria-hidden="true">
      {[220, 180, 150].map((w, i) => <div key={w} className="flex items-center gap-2" style={{ paddingLeft: i * 14 }}>
        <span className="size-5 shrink-0 rounded bg-slate-100 motion-safe:animate-pulse"/><span className="h-3 rounded bg-slate-100 motion-safe:animate-pulse" style={{ width: w }}/>
      </div>)}
    </div>
  </div>;
}

/** The run tree as a waterfall: bars grow live against the job clock. */
function Waterfall({ job, selected, onSelect, compact }: { job: Job; selected: string | null; onSelect: (id: string) => void; compact: boolean }) {
  const rows = useMemo(() => tree(job.spans), [job.spans]);
  const running = job.state === 'running';
  const total = Math.max(job.clock * (running ? 1.08 : 1.02), 600);
  const marks = ticks(total);
  const box = useRef<HTMLDivElement>(null);
  const last = useRef<{ id: string; state: JobState } | null>(null);
  // Follow new spans while a run streams, show the gate when a job pauses and the denied step when it
  // is rejected, and start every other job at the top. On phone the tab pane (the parent) scrolls.
  useEffect(() => {
    const el = box.current;
    const scroller = compact ? el?.parentElement : el;
    if (!scroller) return;
    const prev = last.current;
    last.current = { id: job.id, state: job.state };
    const fresh = !prev || prev.id !== job.id;
    // Block body on purpose: scrollTo() returns a promise in current Chrome, and an effect must not return one.
    const bottom = () => { scroller.scrollTo({ top: scroller.scrollHeight, behavior: reducedMotion() ? 'auto' : 'smooth' }); };
    if (job.state === 'awaiting_approval') bottom();
    // Following a live run jumps (no smooth scroll), so a burst of new spans never outruns the animation.
    else if (running) { if (fresh || scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 90) scroller.scrollTop = scroller.scrollHeight; }
    else if (job.state === 'rejected' && !fresh && prev.state !== 'rejected') bottom();
    else if (fresh) scroller.scrollTop = 0;
  }, [rows.length, running, job.state, job.id, compact]);
  const vars = { '--t': String(total) } as CSSProperties;
  const list = rows.map(({ span, depth }) => <SpanRow key={span.id} span={span} depth={depth} clock={span.end === null ? job.clock : 0} selected={selected === span.id} onSelect={onSelect} compact={compact}/>);

  if (compact) return <div ref={box} className="flex flex-col pb-10 pt-1" style={vars} aria-label="Trace">{rows.length ? list : <TraceStarting job={job}/>}</div>;
  return <div ref={box} className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:thin]" style={vars} aria-label="Trace waterfall">
    <div className="sticky top-0 z-10 grid grid-cols-[272px_minmax(0,1fr)_68px] items-center border-0 border-b border-solid border-slate-200 bg-white/95 px-3 py-2 text-[11.5px] font-semibold uppercase tracking-[.06em] text-slate-500 backdrop-blur">
      <span>Span</span>
      <span className="relative h-4">{marks.map(t => <span key={t} className={`${MONO} absolute -translate-x-1/2 text-[11.5px] font-medium normal-case tracking-normal text-slate-500`} style={{ left: `calc(100% * ${t} / var(--t))` }}>{tickLabel(t)}</span>)}</span>
      <span className="text-right">Time</span>
    </div>
    <div className="relative">
      <div className="pointer-events-none absolute inset-y-0 left-[284px] right-[80px]" aria-hidden="true">{marks.map(t => <span key={t} className="absolute inset-y-0 w-px bg-slate-100" style={{ left: `calc(100% * ${t} / var(--t))` }}/>)}</div>
      {rows.length ? list : <TraceStarting job={job}/>}
    </div>
    {running && rows.length > 0 && <div className="flex items-center gap-2 px-4 py-2 text-[12.5px] text-slate-500"><LoaderCircle size={13} className="motion-safe:animate-spin" aria-hidden="true"/>Streaming…</div>}
  </div>;
}

const EV_TONE: Record<Ev['type'], string> = {
  text_delta: 'bg-violet-50 text-violet-700', tool_call_start: 'bg-amber-50 text-amber-700', tool_call_end: 'bg-amber-50 text-amber-800',
  escalation: 'bg-rose-50 text-rose-700', stream_complete: 'bg-emerald-50 text-emerald-700',
};
function evSummary(ev: Ev) {
  const d = (ev.data ?? {}) as Record<string, Json>;
  if (ev.type === 'text_delta') return `×${ev.n ?? 1} “${String(d.content ?? '').trim()}”`;
  if (ev.type === 'tool_call_start') return `${d.tool_name} ${JSON.stringify(d.tool_input)}`;
  if (ev.type === 'tool_call_end') return `${d.tool_name} success=${d.success}`;
  if (ev.type === 'escalation') return `${d.target} · ${d.urgency} · ${d.reason}`;
  const usage = (d.usage ?? {}) as Record<string, Json>;
  return `usage in=${usage.input_tokens} out=${usage.output_tokens}`;
}

const LogLines = memo(function LogLines({ logs, compact }: { logs: Job['logs']; compact: boolean }) {
  return <>{logs.map((log, i) => <div key={i} className={`flex animate-demo-in gap-2 ${compact ? 'flex-wrap gap-y-0.5 border-0 border-b border-solid border-slate-100 py-1.5' : ''}`}>
    <span className="w-[56px] shrink-0 text-slate-500">+{fmtMs(log.at)}</span>
    <span className="shrink-0 text-teal-700">{log.phase}</span>
    <span className={`shrink-0 rounded px-1 text-[11.5px] leading-[20px] ${log.log_type === 'think' ? 'bg-slate-100 text-slate-500' : 'bg-teal-50 text-teal-700'}`}>{log.log_type}</span>
    <span className={`min-w-0 text-slate-700 ${compact ? 'w-full' : ''}`}>{log.message}</span>
  </div>)}</>;
}, (a, b) => a.logs.length === b.logs.length && a.compact === b.compact && a.logs[0] === b.logs[0]);

const EventLines = memo(function EventLines({ events, compact }: { events: Ev[]; compact: boolean }) {
  return <>{events.map((ev, i) => <div key={i} className={`flex animate-demo-in gap-2 ${compact ? 'flex-wrap gap-y-0.5 border-0 border-b border-solid border-slate-100 py-1.5' : ''}`}>
    <span className="w-[56px] shrink-0 text-slate-500">+{fmtMs(ev.at)}</span>
    <span className={`shrink-0 rounded px-1 text-[11.5px] leading-[20px] ${EV_TONE[ev.type]}`}>{ev.type}</span>
    <span className={`min-w-0 text-slate-600 ${compact ? 'w-full break-words' : 'truncate'}`}>{evSummary(ev)}</span>
  </div>)}</>;
}, (a, b) => a.events.length === b.events.length && a.compact === b.compact && a.events[0] === b.events[0] && a.events[a.events.length - 1]?.n === b.events[b.events.length - 1]?.n);

/** Job logs and raw stream events. */
function Console({ job, tab, setTab, compact }: { job: Job; tab: 'logs' | 'events'; setTab: (tab: 'logs' | 'events') => void; compact: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const count = tab === 'logs' ? job.logs.length : job.events.length + (job.events[job.events.length - 1]?.n ?? 0);
  // Desktop follows the newest line; on phone the pane opens at the top like any other tab.
  useEffect(() => { const el = box.current; if (el && !compact) el.scrollTo({ top: el.scrollHeight, behavior: 'auto' }); }, [count, tab, job.id, compact]);
  const tabs: ['logs' | 'events', string, number, LucideIcon][] = [['logs', 'Logs', job.logs.length, Terminal], ['events', 'Stream events', job.events.length, MessageSquare]];
  return <div className={`flex min-h-0 flex-col ${compact ? '' : 'h-[212px] shrink-0 border-0 border-t border-solid border-slate-200'}`}>
    <div className={`flex shrink-0 items-center gap-1 border-0 border-b border-solid border-slate-100 bg-slate-50/80 px-2 py-1 ${compact ? 'sticky top-0 z-10' : ''}`}>
      {tabs.map(([key, label, n, Icon]) => <button key={key} type="button" data-demo={`console-${key}`} onClick={() => setTab(key)}
        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border-0 px-2 py-1 text-[12.5px] font-medium ${tab === key ? 'bg-white text-slate-800 shadow-sm ring-1 ring-slate-200' : 'bg-transparent text-slate-500 hover:text-slate-800'}`}>
        <Icon size={13} aria-hidden="true"/>{label}<span className={`${MONO} text-[11.5px] text-slate-500`}>{n}</span></button>)}
      {!compact && <span className={`${MONO} ml-auto pr-1 text-[11.5px] text-slate-500`}>{tab === 'logs' ? 'agent_id · phase · log_type · message' : 'WebSocket stream'}</span>}
    </div>
    <div ref={box} className={`${MONO} text-[12.5px] leading-[20px] ${compact ? 'px-3 pb-2' : `min-h-0 flex-1 overflow-y-auto px-3 pb-1.5 pt-[14px] [scrollbar-width:thin] ${FADE_TOP}`}`}>
      {tab === 'logs' ? <LogLines logs={job.logs} compact={compact}/> : <EventLines events={job.events} compact={compact}/>}
      {!(tab === 'logs' ? job.logs.length : job.events.length) && <p className="py-2 text-slate-500">Nothing yet.</p>}
    </div>
  </div>;
}

function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return <section className="border-0 border-b border-solid border-slate-100 px-4 py-3">
    <div className="mb-2 flex items-center justify-between gap-2"><h4 className="text-[11.5px] font-semibold uppercase tracking-[.07em] text-slate-500">{title}</h4>{aside}</div>
    {children}
  </section>;
}

function SpanDetail({ span, job, onBack }: { span: Span; job: Job; onBack: () => void }) {
  const meta = Object.entries(span.meta ?? {});
  return <div className="animate-demo-in">
    <div className="border-0 border-b border-solid border-slate-100 px-4 py-3">
      <button type="button" data-demo="span-back" onClick={onBack} className="mb-2 inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-[13px] font-medium text-teal-700 hover:text-teal-900"><ChevronLeft size={15} aria-hidden="true"/>Run output</button>
      <div className="flex items-center gap-2"><KindIcon kind={span.kind}/><span className="text-[11.5px] font-semibold uppercase tracking-[.07em] text-slate-500">{KIND[span.kind].label}</span>
        <span className={`ml-auto rounded-full px-2 py-0.5 text-[12px] font-semibold ${span.status === 'ok' ? 'bg-emerald-50 text-emerald-700' : span.status === 'error' ? 'bg-rose-50 text-rose-700' : span.status === 'waiting' ? 'bg-amber-50 text-amber-800' : span.status === 'skipped' ? 'bg-slate-100 text-slate-600' : span.status === 'rejected' ? 'bg-slate-200 text-slate-700' : 'bg-blue-50 text-blue-700'}`}>{span.status}</span></div>
      <h3 className={`${MONO} mt-1.5 break-all text-[15px] font-semibold text-slate-900`}>{span.name}</h3>
      {span.note && <p className="mt-0.5 text-[13px] text-slate-500">{span.note}</p>}
      <dl className="mt-3 grid grid-cols-3 gap-2 text-[12px]">
        {[['Start', `+${fmtMs(span.start)}`], ['Duration', span.status === 'waiting' ? 'waiting' : fmtMs((span.end ?? job.clock) - span.start)], ['Span id', span.id]].map(([k, v]) => <div key={k} className="rounded-md bg-slate-50 px-2 py-1.5 ring-1 ring-inset ring-slate-100"><dt className="text-slate-500">{k}</dt><dd className={`${MONO} text-[12.5px] text-slate-700`}>{v}</dd></div>)}
      </dl>
    </div>
    <Section title="Input"><JsonView value={span.input}/></Section>
    <Section title="Output">{span.status === 'running' ? <p className="text-[13px] text-slate-500">Running…</p> : span.status === 'waiting' ? <p className="text-[13px] text-amber-700">Waiting for a decision.</p> : <JsonView value={span.output}/>}</Section>
    {meta.length > 0 && <Section title="Metadata"><dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[12.5px]">{meta.map(([k, v]) => <div key={k} className="contents"><dt className={`${MONO} text-slate-500`}>{k}</dt><dd className={`${MONO} text-slate-700`}>{v}</dd></div>)}</dl></Section>}
  </div>;
}

/** The role file, summarised: never changes while a run streams, so it is memoised. */
const AgentCard = memo(function AgentCard({ agent }: { agent: AgentDef }) {
  return <Section title="Agent" aside={<span className={`${MONO} text-[11.5px] text-slate-500`}>AGENTS.md</span>}>
    <div className="flex items-start gap-2.5">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-teal-50 text-teal-700 ring-1 ring-inset ring-teal-100"><Bot size={18} aria-hidden="true"/></span>
      <div className="min-w-0">
        <div className="text-[14.5px] font-semibold text-slate-900">{agent.role}</div>
        <div className={`${MONO} text-[12px] text-slate-500`}>{agent.industry}/{agent.name}</div>
      </div>
    </div>
    <p className="mt-2 text-[13px] leading-relaxed text-slate-600">{agent.summary}</p>
    <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[12.5px]">
      <div><dt className="text-slate-500">Model</dt><dd className={`${MONO} text-slate-700`}>{agent.model}</dd></div>
      <div><dt className="text-slate-500">Memory</dt><dd className="text-slate-700">{agent.memory === 'customer' ? 'session · lifecycle' : agent.memory === 'ops' ? 'session · agent' : 'off'}</dd></div>
    </dl>
    <div className="mt-2.5 text-[12px] text-slate-500">Tools ({agent.tools.length})</div>
    <div className="mt-1 flex flex-wrap gap-1">{agent.tools.length ? agent.tools.slice(0, 6).map(tool => <span key={tool} className={`${MONO} rounded bg-amber-50 px-1.5 py-0.5 text-[12px] text-amber-800`}>{tool}</span>) : <span className="text-[12.5px] text-slate-500">None: answers from the model only</span>}
      {agent.tools.length > 6 && <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[12px] text-slate-600">+{agent.tools.length - 6} more</span>}</div>
    <div className="mt-2.5 text-[12px] text-slate-500">Escalates to <span className={`${MONO} text-slate-700`}>{agent.target}</span> on</div>
    <div className="mt-1 flex flex-wrap gap-1">
      {agent.keywords.slice(0, 4).map(keyword => <span key={keyword} className="rounded bg-rose-50 px-1.5 py-0.5 text-[12px] text-rose-700">“{keyword}”</span>)}
      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[12px] text-slate-600">confidence &lt; {agent.threshold}</span>
      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[12px] text-slate-600">tool failure</span>
    </div>
  </Section>;
});

function RunOutput({ job }: { job: Job }) {
  const agent = agentDef(job.industry, job.agent);
  const streaming = job.spans.some(span => span.kind === 'llm' && span.status === 'running');
  return <div className="animate-demo-in" key={job.id}>
    <AgentCard agent={agent}/>
    <Section title="Response" aside={<span className={`${MONO} text-[11.5px] text-slate-500`}>text_delta</span>}>
      {job.text
        ? <p className="whitespace-pre-wrap text-[14px] leading-[1.55] text-slate-800">{job.text}{streaming && <span className="ml-0.5 inline-block h-3.5 w-[2px] translate-y-0.5 animate-blink bg-teal-600"/>}</p>
        : <p className="text-[13px] text-slate-500">{job.state === 'running' ? 'Waiting for the first text_delta…' : 'No text was streamed for this run.'}</p>}
    </Section>
    {job.escalation && <div className="mx-4 mt-3 animate-demo-in rounded-lg bg-rose-50 px-3 py-2.5 ring-1 ring-inset ring-rose-200">
      <div className="flex items-center gap-2 text-[13.5px] font-semibold text-rose-800"><Siren size={15} aria-hidden="true"/>Escalation → <span className={MONO}>{job.escalation.target}</span><span className="ml-auto rounded bg-white/70 px-1.5 text-[11.5px] font-semibold uppercase text-rose-700">{job.escalation.urgency}</span></div>
      <p className="mt-1 text-[13px] text-rose-900/80">{job.escalation.reason}. The run is routed to a person instead of continuing on its own.</p>
    </div>}
    <div className="px-4 py-3">
      {job.state === 'completed' && job.usage && <div className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-[13px] text-emerald-800 ring-1 ring-inset ring-emerald-200"><CircleCheck size={15} aria-hidden="true"/>stream_complete<span className={`${MONO} ml-auto text-[12px]`}>{job.usage.input_tokens} in · {job.usage.output_tokens} out</span></div>}
      {(job.state === 'failed' || job.state === 'rejected') && job.error && <div className={`flex items-start gap-2 rounded-lg px-3 py-2 text-[13px] ring-1 ring-inset ${job.state === 'failed' ? 'bg-rose-50 text-rose-800 ring-rose-200' : 'bg-slate-50 text-slate-700 ring-slate-200'}`}>{job.state === 'failed' ? <CircleX size={15} className="mt-0.5 shrink-0" aria-hidden="true"/> : <Ban size={15} className="mt-0.5 shrink-0" aria-hidden="true"/>}<span><b className="font-semibold">Job {job.state}.</b> {job.error}</span></div>}
      {job.state === 'awaiting_approval' && job.approval && <div className="flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-900 ring-1 ring-inset ring-amber-200"><CirclePause size={15} aria-hidden="true"/>Paused at <span className={MONO}>{job.approval.id}</span>; the job clock is stopped.</div>}
      {job.approval?.decision && job.state !== 'rejected' && <p className="mt-2 text-[12.5px] text-slate-500">Approval <span className={MONO}>{job.approval.id}</span> {job.approval.decision} by you.</p>}
    </div>
  </div>;
}

function ApprovalBanner({ job, onDecide, compact }: { job: Job; onDecide: (decision: Decision) => void; compact: boolean }) {
  if (job.state !== 'awaiting_approval' || !job.approval) return null;
  const a = job.approval;
  const buttons = <div className={`flex shrink-0 gap-2 ${compact ? 'mt-2.5' : ''}`}>
    <button type="button" data-demo="reject" onClick={() => onDecide('rejected')} className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md ${B} border-slate-300 bg-white px-3 py-1.5 text-[13.5px] font-semibold text-rose-700 hover:border-rose-300 hover:bg-rose-50`}><CircleX size={15} aria-hidden="true"/>{a.reject}</button>
    <button type="button" data-demo="approve" onClick={() => onDecide('approved')} className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-md border-0 bg-emerald-600 px-3 py-1.5 text-[13.5px] font-semibold text-white shadow-sm hover:bg-emerald-700"><CircleCheck size={15} aria-hidden="true"/>{a.approve}</button>
  </div>;
  return <div className="shrink-0 animate-demo-in border-0 border-b border-solid border-amber-200 bg-amber-50 px-4 py-3" role="region" aria-label="Approval required">
    <div className="flex items-start gap-3">
      <span className="relative grid size-8 shrink-0 place-items-center rounded-full bg-amber-200 text-amber-800"><span className="absolute inset-0 rounded-full bg-amber-300/60 motion-safe:animate-ping"/><Hand size={15} className="relative" aria-hidden="true"/></span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 text-[11.5px] font-semibold uppercase tracking-[.07em] text-amber-800">Awaiting approval<span className={`${MONO} text-[12px] font-medium normal-case tracking-normal text-amber-700`}>{a.type} · {a.id}</span></div>
        <div className="mt-0.5 text-[15px] font-semibold leading-snug text-slate-900">{a.title}</div>
        <div className="text-[13.5px] text-slate-700">{a.message}</div>
        <div className="mt-0.5 text-[12.5px] text-slate-600">{a.detail} · routed to <span className={MONO}>{a.target}</span></div>
      </div>
      {!compact && buttons}
    </div>
    {compact && buttons}
  </div>;
}

function RunHeader({ job, compact }: { job: Job; compact: boolean }) {
  const tools = job.spans.filter(span => span.kind === 'tool' && span.status !== 'skipped').length, llms = job.spans.filter(span => span.kind === 'llm').length;
  const demo = job.state === 'completed' ? 'job-complete' : job.state === 'rejected' ? 'job-rejected' : job.state === 'failed' ? 'job-failed' : undefined;
  const stats: [string, string][] = [['Duration', fmtMs(job.clock)], ['LLM calls', String(llms)], ['Tool calls', String(tools)], ['Tokens', job.usage ? String(job.usage.input_tokens + job.usage.output_tokens) : '—']];
  return <div className={`shrink-0 border-0 border-b border-solid border-slate-200 ${compact ? 'px-3 py-2.5' : 'px-4 py-3'}`}>
    <div className="flex items-center gap-2">
      <span className={`${MONO} shrink-0 whitespace-nowrap text-[14px] font-semibold text-slate-900`}>{job.id}</span>
      <StatePill state={job.state} demo={demo}/>
      <span className={`${MONO} min-w-0 truncate text-[12.5px] text-slate-500`}>{job.industry}/{job.agent}</span>
      {!compact && <span className="ml-auto shrink-0 text-[12.5px] text-slate-500">{job.source === 'scheduled' ? 'scheduled' : 'chat'} · {job.ago}</span>}
    </div>
    <p className={`mt-1 text-[13.5px] leading-snug text-slate-700 ${compact ? 'line-clamp-2' : 'truncate'}`}>“{job.task}”</p>
    <div className={`mt-2 flex flex-wrap ${compact ? 'gap-x-3' : 'gap-x-4'} gap-y-0.5`}>
      {stats.map(([k, v]) => <div key={k} className="text-[12.5px]"><span className="text-slate-500">{k} </span><span className={`${MONO} font-medium text-slate-700`}>{v}</span></div>)}
    </div>
  </div>;
}

/** Holds its own draft so typing re-renders only the form. */
const Composer = memo(function Composer({ onRun, compact }: { onRun: (industry: Industry, agent: string, task: string) => void; compact: boolean }) {
  const [industry, setIndustry] = useState<Industry>('healthcare');
  const [agent, onAgent] = useState('appointment-booking');
  const [task, onTask] = useState('');
  const onIndustry = (next: Industry) => { setIndustry(next); onAgent(agentsOf(next)[0]?.name ?? ''); };
  const def = agentDef(industry, agent);
  const submit = () => { if (!task.trim()) return; onRun(industry, def.name, task.trim()); onTask(''); };
  const hit = keywordIn(def, task);
  const field = `w-full rounded-md ${B} border-slate-300 bg-white px-2 py-1.5 text-[13px] text-slate-800 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15`;
  return <section className={compact ? '' : 'border-0 border-b border-solid border-slate-200 p-3'} aria-label="New task">
    <div className="mb-2 flex min-w-0 items-center justify-between gap-2"><h3 className="shrink-0 whitespace-nowrap text-[14px] font-semibold text-slate-900">New task</h3><span className={`${MONO} min-w-0 truncate text-[11.5px] text-slate-500`}>POST /agents/{industry}/{def.name}/chat</span></div>
    <div className="grid grid-cols-2 gap-2">
      <label className="flex min-w-0 flex-col gap-1 text-[12px] font-medium text-slate-600">Industry
        <select data-demo="industry" value={industry} onChange={event => onIndustry(event.target.value as Industry)} className={field}>
          {INDUSTRIES.map(item => <option key={item.key} value={item.key} disabled={!agentsOf(item.key).length}>{item.label}{agentsOf(item.key).length ? '' : ' (no role files)'}</option>)}
        </select>
      </label>
      <label className="flex min-w-0 flex-col gap-1 text-[12px] font-medium text-slate-600">Agent
        <select data-demo="agent" value={def.name} onChange={event => onAgent(event.target.value)} className={field}>
          {agentsOf(industry).map(item => <option key={item.name} value={item.name}>{item.name}</option>)}
        </select>
      </label>
    </div>
    <div key={def.name} className="mt-2 animate-demo-in rounded-md bg-white px-2.5 py-1.5 text-[12.5px] leading-snug text-slate-600 ring-1 ring-inset ring-slate-200">
      <b className="font-semibold text-slate-800">{def.role}</b> · {def.tools.length ? `${def.tools.length} tools` : 'no tools'} · escalates to <span className={MONO}>{def.target}</span>
    </div>
    <textarea data-demo="task-input" value={task} onChange={event => onTask(event.target.value)} rows={compact ? 4 : 3} placeholder="Describe a task for this agent…"
      onKeyDown={event => { if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) { event.preventDefault(); submit(); } }}
      className={`${field} mt-2 resize-none leading-snug`}/>
    <div className="mt-1.5 flex flex-wrap items-center gap-1">
      <span className="text-[11.5px] font-medium uppercase tracking-[.06em] text-slate-500">Try</span>
      {def.samples.map(sample => <button key={sample} type="button" onClick={() => onTask(sample)} title={sample}
        className={`max-w-full cursor-pointer truncate rounded-full ${B} border-slate-200 bg-white px-2 py-0.5 text-[12px] text-slate-600 hover:border-teal-300 hover:text-teal-800 ${compact ? '' : 'max-w-[240px]'}`}>{sample}</button>)}
    </div>
    {hit && <p className="mt-1.5 flex animate-demo-in items-center gap-1.5 text-[12.5px] text-rose-700"><Siren size={13} aria-hidden="true"/>Contains “{hit}”: this run will stop for human review.</p>}
    <button type="button" data-demo="run-task" onClick={submit} disabled={!task.trim()}
      className="mt-2.5 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border-0 bg-teal-600 px-3 py-2 text-[13.5px] font-semibold text-white shadow-sm hover:bg-teal-700 disabled:cursor-not-allowed disabled:bg-slate-300">
      <Play size={14} aria-hidden="true"/>Run task{!task.trim() && <span className="font-normal text-white/85"> · describe it first</span>}
    </button>
  </section>;
});

const FILTERS: [Filter, string, (job: Job) => boolean][] = [
  ['all', 'All', () => true],
  ['attention', 'Approval', job => job.state === 'awaiting_approval'],
  ['done', 'Done', job => job.state === 'completed'],
  ['failed', 'Stopped', job => job.state === 'failed' || job.state === 'rejected'],
];

const JobRow = memo(function JobRow({ job, selected, onSelect, boxed = false }: { job: Job; selected: boolean; onSelect: (id: string) => void; boxed?: boolean }) {
  return <button type="button" data-demo={boxed ? undefined : `job-${job.id}`} onClick={() => onSelect(job.id)}
    className={`mb-1 flex w-full cursor-pointer animate-demo-in flex-col gap-1 rounded-lg border-0 px-2.5 py-2 text-left ${selected ? 'bg-white shadow-sm ring-1 ring-teal-300' : boxed ? 'mb-2 bg-white ring-1 ring-inset ring-slate-200' : 'bg-transparent hover:bg-white/80'}`}>
    <span className="flex w-full items-center gap-2"><StatePill state={job.state}/><span className={`${MONO} ml-auto text-[12px] font-semibold text-slate-700`}>{job.id}</span></span>
    <span className={`${MONO} w-full truncate text-[12px] text-slate-500`}>{job.industry}/{job.agent}</span>
    <span className="w-full truncate text-[13px] text-slate-700">{job.task}</span>
    <span className="flex w-full justify-between text-[12px] text-slate-500"><span>{job.ago}</span><span className={MONO}>{fmtMs(job.clock)}</span></span>
  </button>;
});

function JobsList({ jobs, selected, onSelect, filter, onFilter }: { jobs: Job[]; selected: string; onSelect: (id: string) => void; filter: Filter; onFilter: (filter: Filter) => void }) {
  const test = FILTERS.find(([key]) => key === filter)?.[2] ?? (() => true);
  const shown = jobs.filter(test);
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { if (list.current) list.current.scrollTop = 0; }, [filter]);
  return <div className="flex min-h-0 flex-1 flex-col">
    <div className="flex shrink-0 items-center justify-between px-3 pb-1.5 pt-3"><h3 className="flex items-center gap-1.5 text-[14px] font-semibold text-slate-900"><ListTree size={15} className="text-slate-400" aria-hidden="true"/>Jobs</h3><span className={`${MONO} text-[11.5px] text-slate-500`}>/jobs</span></div>
    <div className="mx-3 mb-2 grid shrink-0 grid-cols-4 gap-0.5 rounded-md bg-slate-200/60 p-0.5" role="tablist" aria-label="Filter jobs">
      {FILTERS.map(([key, label, match]) => { const n = jobs.filter(match).length; return <button key={key} type="button" role="tab" aria-selected={filter === key} data-demo={`filter-${key}`} onClick={() => onFilter(key)}
        className={`cursor-pointer rounded border-0 px-1 py-1 text-[12px] font-medium ${filter === key ? 'bg-white text-slate-900 shadow-sm' : 'bg-transparent text-slate-600 hover:text-slate-800'}`}>{label}{key !== 'all' && n > 0 && <span className={`ml-1 ${MONO} text-[11.5px] ${key === 'attention' ? 'text-amber-700' : 'text-slate-500'}`}>{n}</span>}</button>; })}
    </div>
    <div ref={list} className="min-h-0 flex-1 overflow-y-auto px-2 pb-2 [scrollbar-width:thin]">
      {shown.map(job => <JobRow key={job.id} job={job} selected={selected === job.id} onSelect={onSelect}/>)}
      {!shown.length && <p className="px-2 py-6 text-center text-[13px] text-slate-500">No jobs match this filter.</p>}
    </div>
  </div>;
}

function TopBar({ compact }: { compact: boolean }) {
  return <div className="flex h-11 shrink-0 items-center gap-2.5 bg-[#0f172a] px-4 text-white">
    <span className="grid size-6 place-items-center rounded-md bg-teal-400 text-[#0f172a]"><Workflow size={14} aria-hidden="true"/></span>
    <span className="text-[14.5px] font-semibold">Workforce Engine</span>
    <span className="text-white/30">/</span><span className="text-[14px] text-white/75">Traces</span>
    {!compact && <span className={`${MONO} ml-auto text-[12px] text-white/55`}>FastAPI · LangChain · Redis · Qdrant</span>}
    <span className={`${compact ? 'ml-auto' : ''} rounded-full bg-white/10 px-2 py-0.5 text-[12px] text-white/80`} title="The engine has no UI of its own; this trace viewer was designed for the preview.">{compact ? 'Preview UI' : 'Viewer designed for this preview'}</span>
  </div>;
}

export default function WorkforceApp() {
  const { compact } = useStageLayout();
  const paused = useStagePaused();
  const [jobs, setJobs] = useState<Job[]>(initialJobs);
  const [selected, setSelected] = useState('j-1042');
  const [spanId, setSpanId] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [consoleTab, setConsoleTab] = useState<'logs' | 'events'>('logs');
  const [screen, setScreen] = useState<'new' | 'job'>('new');
  const [tab, setTab] = useState<Tab>('trace');
  const pane = useRef<HTMLDivElement>(null);
  const inspector = useRef<HTMLElement>(null);

  // The job clock: holds while the walkthrough is paused and picks up where it stopped.
  const running = jobs.some(job => job.state === 'running');
  useEffect(() => {
    if (!running || paused) return;
    let last = performance.now();
    const tick = window.setInterval(() => {
      const now = performance.now(), dt = Math.min(250, now - last);
      last = now;
      setJobs(list => list.map(job => job.state === 'running' ? advance(job, dt) : job));
    }, 50);
    return () => clearInterval(tick);
  }, [running, paused]);

  const job = jobs.find(item => item.id === selected) ?? jobs[0];
  const span = job.spans.find(item => item.id === spanId) ?? null;

  // Every tab, screen or job change opens its pane at the top (layout effect: before the trace's own
  // follow-scroll runs, so a paused or rejected job can still bring its gate into view).
  useLayoutEffect(() => { if (pane.current) pane.current.scrollTop = 0; }, [tab, screen, job.id, consoleTab]);
  useLayoutEffect(() => { if (inspector.current) inspector.current.scrollTop = 0; }, [spanId, job.id]);

  const latest = useRef(jobs);
  latest.current = jobs;
  const run = useCallback((industry: Industry, agent: string, task: string) => {
    const id = nextId(latest.current);
    // advance(…, 0) applies the beats due at t = 0, so the run's root span is on screen at once.
    const created = advance(createJob({ id, industry, agent, task }), 0);
    setJobs(list => [reducedMotion() ? settle(created) : created, ...list]);
    setSelected(id); setSpanId(null); setFilter('all'); setScreen('job'); setTab('trace');
  }, []);
  const onDecide = (decision: Decision) => {
    const instant = reducedMotion();
    setJobs(list => list.map(item => item.id === job.id ? (instant ? settle(decide(item, decision)) : decide(item, decision)) : item));
    setSpanId(null);
    if (compact) setTab('trace');
  };
  const selectJob = useCallback((id: string) => { setSelected(id); setSpanId(null); setScreen('job'); }, []);
  const selectSpan = useCallback((id: string) => { setSpanId(current => current === id && !compact ? null : id); if (compact) setTab('output'); }, [compact]);

  const detail = span ? <SpanDetail span={span} job={job} onBack={() => setSpanId(null)}/> : <RunOutput job={job}/>;
  const composer = <Composer onRun={run} compact={compact}/>;

  if (compact) return <div className={`${FONT} ${ROOT} flex h-full flex-col bg-white text-slate-800`}>
    <TopBar compact/>
    <div className="flex shrink-0 gap-1.5 overflow-x-auto border-0 border-b border-solid border-slate-200 bg-slate-50 px-3 py-2 [scrollbar-width:none]" aria-label="Jobs">
      <button type="button" data-demo="new-task" onClick={() => setScreen('new')} className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border-0 px-2.5 py-1 text-[13px] font-semibold ${screen === 'new' ? 'bg-teal-600 text-white' : 'bg-white text-teal-700 ring-1 ring-inset ring-teal-200'}`}><Plus size={14} aria-hidden="true"/>New</button>
      {jobs.map(item => <button key={item.id} type="button" data-demo={`job-${item.id}`} onClick={() => selectJob(item.id)}
        className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border-0 px-2.5 py-1 text-[13px] ${screen === 'job' && item.id === job.id ? 'bg-slate-900 text-white' : 'bg-white text-slate-700 ring-1 ring-inset ring-slate-200'}`}>
        <span className={`size-1.5 rounded-full ${STATE[item.state].dot} ${item.state === 'running' || item.state === 'awaiting_approval' ? 'motion-safe:animate-pulse' : ''}`}/><span className={MONO}>{item.id}</span></button>)}
    </div>
    {screen === 'new'
      ? <div ref={pane} className="min-h-0 flex-1 overflow-y-auto p-4">{composer}
          <p className="mt-4 rounded-lg bg-slate-50 px-3 py-2.5 text-[12.5px] leading-relaxed text-slate-600 ring-1 ring-inset ring-slate-200">Each run is traced: router, role file, memory, model turns and tool calls, with escalation and approval gates.</p>
          <div className="mt-4 flex items-center justify-between"><h3 className="flex items-center gap-1.5 text-[14px] font-semibold text-slate-900"><ListTree size={15} className="text-slate-400" aria-hidden="true"/>Recent jobs</h3><span className={`${MONO} text-[11.5px] text-slate-500`}>/jobs</span></div>
          <div className="mt-2">{jobs.slice(0, 4).map(item => <JobRow key={item.id} job={item} selected={false} onSelect={selectJob} boxed/>)}</div>
        </div>
      : <>
          <RunHeader job={job} compact/>
          <ApprovalBanner job={job} onDecide={onDecide} compact/>
          <div className="grid shrink-0 grid-cols-3 gap-0.5 border-0 border-b border-solid border-slate-200 bg-slate-50 p-1" role="tablist" aria-label="Run views">
            {([['trace', 'Trace'], ['output', span ? 'Span' : 'Output'], ['logs', 'Logs']] as [Tab, string][]).map(([key, label]) => <button key={key} type="button" role="tab" aria-selected={tab === key} data-demo={`tab-${key}`} onClick={() => setTab(key)}
              className={`cursor-pointer rounded-md border-0 py-1.5 text-[13.5px] font-medium ${tab === key ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200' : 'bg-transparent text-slate-600'}`}>{label}</button>)}
          </div>
          <div ref={pane} className="min-h-0 flex-1 overflow-y-auto">
            {tab === 'trace' ? <Waterfall job={job} selected={spanId} onSelect={selectSpan} compact/> : tab === 'output' ? detail : <Console job={job} tab={consoleTab} setTab={setConsoleTab} compact/>}
          </div>
        </>}
  </div>;

  return <div className={`${FONT} ${ROOT} flex h-full flex-col bg-white text-slate-800`}>
    <TopBar compact={false}/>
    <div className="flex min-h-0 flex-1">
      <aside className="flex w-[300px] shrink-0 flex-col border-0 border-r border-solid border-slate-200 bg-slate-50/80">
        {composer}
        <JobsList jobs={jobs} selected={job.id} onSelect={selectJob} filter={filter} onFilter={setFilter}/>
      </aside>
      <section className="flex min-w-0 flex-1 flex-col" aria-label="Run">
        <RunHeader job={job} compact={false}/>
        <ApprovalBanner job={job} onDecide={onDecide} compact={false}/>
        <Waterfall job={job} selected={spanId} onSelect={selectSpan} compact={false}/>
        <Console job={job} tab={consoleTab} setTab={setConsoleTab} compact={false}/>
      </section>
      <aside ref={inspector} className="w-[350px] shrink-0 overflow-y-auto border-0 border-l border-solid border-slate-200 bg-white [scrollbar-width:thin]" aria-label="Details">{detail}</aside>
    </div>
  </div>;
}
