'use client';

// The n8n editor shell shared by the four n8n previews: sidebar, header
// (workflow name, Editor | Executions, Active toggle), the canvas with its
// Execute button and zoom controls, the Logs panel, node details, and a side
// panel for the channel that triggers the workflow. On phones the canvas fills
// the screen and the side panel becomes a sheet.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Activity, Check, ChevronDown, ChevronUp, CircleHelp, FlaskConical, House, LayoutTemplate, Loader2, MessageSquare, Settings, Square, TriangleAlert, X } from 'lucide-react';
import { N8nCanvas, type Follow } from './canvas';
import { N8nMark, NodeIcon } from './icons';
import { NodeDetails, type NodeRun } from './ndv';
import { totalMs, type Exec, type Run } from './use-run';
import type { Workflow } from './types';

export const FONT = "font-['Inter','Segoe_UI',system-ui,sans-serif]";
export type Notice = { id: number; text: string; tone?: 'ok' | 'info'; action?: { label: string; onClick: () => void } };

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)}s`;
const stateLabel = (exec: Exec) => exec.state === 'running' ? 'Running' : exec.state === 'success' ? `Succeeded in ${seconds(totalMs(exec))}` : exec.state === 'error' ? `Error in ${seconds(totalMs(exec))}` : 'Canceled';

function StatusIcon({ state, size = 14 }: { state: string; size?: number }) {
  if (state === 'running') return <Loader2 size={size} className="shrink-0 animate-spin text-[#ff8a7a] motion-reduce:animate-none" aria-label="Running"/>;
  if (state === 'error') return <TriangleAlert size={size} className="shrink-0 text-[#f2545b]" aria-label="Error"/>;
  if (state === 'canceled') return <Square size={size - 2} className="shrink-0 text-[#9d9da6]" aria-label="Canceled"/>;
  return <Check size={size} strokeWidth={3} className="shrink-0 text-[#35b37e]" aria-label="Success"/>;
}

export type EditorProps = {
  wf: Workflow;
  run: Run;
  /** nodes framed when the workflow opens */
  home: string[];
  compact: boolean;
  /** the channel panel (inbox, SMS thread, Slack…) */
  panel: ReactNode;
  panelLabel: string;
  sheet: boolean;
  setSheet: (open: boolean) => void;
  unread?: boolean;
  onExecute: () => void;
  notice?: Notice | null;
  onNotice?: (notice: Notice | null) => void;
};

export function N8nEditor({ wf, run, home, compact, panel, panelLabel, sheet, setSheet, unread, onExecute, notice, onNotice }: EditorProps) {
  const [tab, setTab] = useState<'editor' | 'executions'>('editor');
  const [active, setActive] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [focus, setFocus] = useState<{ id: string; nonce: number } | null>(null);
  const [frame, setFrame] = useState<{ ids: string[]; nonce: number } | null>(null);
  const [reset, setReset] = useState(0);
  const [logsOpen, setLogsOpen] = useState(false);
  const [toast, setToast] = useState<Notice | null>(null);
  const nonce = useRef(0);
  const toastTimer = useRef(0);
  const byId = useMemo(() => new Map(wf.nodes.map(node => [node.id, node])), [wf]);
  const shown = run.shown;

  const showToast = useCallback((next: Notice | null) => {
    clearTimeout(toastTimer.current);
    setToast(next);
    if (next) toastTimer.current = window.setTimeout(() => setToast(current => current?.id === next.id ? null : current), 4200);
  }, []);
  useEffect(() => () => clearTimeout(toastTimer.current), []);
  useEffect(() => { if (notice) showToast(notice); }, [notice, showToast]);

  // A new execution opens the logs (on phones once it ends, so the run stays
  // visible); a finished one frames the path it took.
  const last = useRef<{ id: number; state: string } | null>(null);
  const frameTimer = useRef(0);
  useEffect(() => () => clearTimeout(frameTimer.current), []);
  useEffect(() => {
    if (!shown) return;
    const before = last.current;
    last.current = { id: shown.id, state: shown.state };
    const fresh = before?.id !== shown.id;
    if (fresh) setSelected(null);
    if (shown.state === 'running') { if (fresh && !compact) setLogsOpen(true); return; }
    if (!fresh && before?.state !== 'running') return;
    setLogsOpen(true);
    // Frame where the story of this run is (the scenario says), or where it
    // ended or failed: the last step first, then the ones before it, as many as
    // fit at a readable zoom. Phones wait a beat for the logs to open.
    const tail = [...shown.steps].reverse().slice(0, 6).flatMap(step => [step.id, ...step.subs]);
    const ids = shown.state !== 'success' ? tail : shown.scenario.frame?.filter(id => byId.has(id)) ?? tail;
    clearTimeout(frameTimer.current);
    frameTimer.current = window.setTimeout(() => setFrame({ ids, nonce: ++nonce.current }), compact ? 90 : 0);
    if (shown.state === 'error' && !fresh) {
      const failed = shown.steps.find(step => step.fail);
      showToast({ id: Date.now(), tone: 'info', text: `Problem in node ‘${failed ? byId.get(failed.id)?.name : ''}’` });
    }
  }, [shown, byId, showToast, compact]);

  // The camera follows a run: the running node and its sub-nodes stay in view,
  // and the next steps come along when they fit.
  const progress = shown?.state === 'running' ? shown.progress : -1;
  const follow = useMemo((): Follow | null => {
    const step = shown && progress >= 0 ? shown.steps[progress] : undefined;
    if (!shown || !step) return null;
    const core = [step.id, ...step.subs];
    return { ids: [...core, ...shown.steps.slice(progress + 1, progress + 4).map(next => next.id)], core: core.length };
  }, [shown, progress]);

  const fitAllNotice = useCallback(() => showToast({ id: Date.now(), tone: 'info', text: `The whole workflow: ${wf.nodes.length} nodes. Zoom in to read the names.`, action: { label: 'Start view', onClick: () => setReset(n => n + 1) } }), [showToast, wf]);

  const open = useCallback((id: string | null) => {
    setSelected(id);
    if (id) setFocus({ id, nonce: ++nonce.current });
  }, []);

  const nodeRun = useMemo((): NodeRun | undefined => {
    if (!selected || !shown) return undefined;
    const node = byId.get(selected);
    const index = shown.steps.findIndex(step => step.id === selected);
    if (index >= 0) {
      const step = shown.steps[index];
      return { input: step.input, output: step.output, status: run.statuses[selected], ms: step.ms, error: step.fail ? shown.scenario.failMessage : undefined };
    }
    const parentStep = shown.steps.find(step => step.subs.includes(selected));
    if (!parentStep || !node) return undefined;
    const data = shown.scenario.data?.[selected];
    return { input: parentStep.input, output: data ?? [{ response: `Returned to ${byId.get(parentStep.id)?.name}` }], status: run.statuses[selected], ms: Math.round(parentStep.ms * .7), parent: parentStep.id };
  }, [selected, shown, byId, run.statuses]);

  const selectedNode = selected ? byId.get(selected) : undefined;
  const executing = run.running;
  const listExecs = (onPick: (exec: Exec) => void) => <ul className="m-0 list-none p-0">
    {run.execs.map((exec, i) => <li key={exec.id}>
      <button type="button" data-demo={`exec-${i}`} onClick={() => onPick(exec)}
        className={`flex w-full cursor-pointer items-start gap-2.5 border-0 border-b border-white/[.06] px-4 py-3 text-left transition ${shown?.id === exec.id ? 'bg-white/[.08]' : 'bg-transparent hover:bg-white/[.04]'}`}>
        <span className={`mt-1 h-8 w-[3px] shrink-0 rounded-full ${exec.state === 'error' ? 'bg-[#f2545b]' : exec.state === 'running' ? 'bg-[#ff8a7a]' : exec.state === 'canceled' ? 'bg-[#77777f]' : 'bg-[#35b37e]'}`}/>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-medium text-[#ececef]">{exec.at}</span>
          <span className={`mt-0.5 block text-[12px] ${exec.state === 'error' ? 'text-[#ff8c91]' : 'text-[#9d9da6]'}`}>{stateLabel(exec)}</span>
          <span className="mt-0.5 block truncate text-[12px] text-[#8a8a93]">#{exec.id} · {exec.mode} · {exec.label}</span>
        </span>
      </button>
    </li>)}
  </ul>;

  const header = <header className={`flex shrink-0 items-center gap-3 border-b border-white/[.08] bg-[#232326] ${compact ? 'h-12 px-3' : 'h-[52px] px-4'}`}>
    {compact && <N8nMark size={22}/>}
    <div className="flex min-w-0 items-center gap-2">
      {!compact && <span className="text-[13px] text-[#8d8d96]">Personal /</span>}
      <h2 className={`truncate font-semibold text-[#f2f2f4] ${compact ? 'text-[14px]' : 'text-[14.5px]'}`}>{wf.name}</h2>
      {!compact && <span className="rounded-[5px] border border-white/10 px-1.5 py-0.5 text-[12px] text-[#a6a6ae]">sample</span>}
    </div>
    {!compact && <Tabs tab={tab} setTab={setTab}/>}
    <div className="ml-auto flex items-center gap-2.5">
      <button type="button" role="switch" aria-checked={active} data-demo="active-toggle" onClick={() => { setActive(on => !on); showToast({ id: Date.now(), tone: 'info', text: active ? 'Workflow deactivated. Production events pause; test runs still work.' : 'Workflow activated. Production events run it again.' }); }}
        className="inline-flex cursor-pointer items-center gap-2 border-0 bg-transparent p-0 text-[13px] text-[#c4c4cc]">
        {!compact && <span className={active ? 'text-[#5fd39b]' : ''}>{active ? 'Active' : 'Inactive'}</span>}
        <span className={`relative h-5 w-9 rounded-full transition ${active ? 'bg-[#35b37e]' : 'bg-[#4a4a52]'}`}><span className={`absolute top-0.5 size-4 rounded-full bg-white shadow transition-all ${active ? 'left-[18px]' : 'left-0.5'}`}/></span>
      </button>
      {!compact && <span className="text-[12.5px] text-[#77777f]">Saved</span>}
    </div>
  </header>;

  const executeButton = <div className={`absolute left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 ${compact ? 'bottom-3' : 'bottom-4'}`}>
    <button type="button" onClick={onExecute} disabled={executing} data-demo="execute"
      className={`inline-flex cursor-pointer items-center gap-2 rounded-[8px] border-0 bg-[#ff6d5a] font-semibold text-white shadow-[0_6px_20px_rgba(255,109,90,.35)] transition hover:bg-[#ff5640] disabled:cursor-default disabled:opacity-80 ${compact ? 'h-9 px-3 text-[13px]' : 'h-10 px-4 text-[14px]'}`}>
      {executing ? <Loader2 size={16} className="animate-spin motion-reduce:animate-none"/> : <FlaskConical size={16}/>}
      {executing ? (compact ? 'Executing' : 'Executing workflow') : (compact ? 'Execute' : 'Execute workflow')}
    </button>
    {executing && <button type="button" onClick={run.stop} aria-label="Stop execution" title="Stop execution"
      className="grid size-10 cursor-pointer place-items-center rounded-[8px] border border-white/15 bg-[#2a2a2e] text-[#f2545b] transition hover:bg-[#333338]"><Square size={14} fill="currentColor"/></button>}
  </div>;

  const logs = <section className={`shrink-0 border-t border-white/[.08] bg-[#202023] ${compact && logsOpen ? 'h-[34%]' : ''} flex flex-col`} aria-label="Logs">
    <div className="flex h-9 shrink-0 items-center gap-2.5 px-3.5">
      <button type="button" onClick={() => setLogsOpen(open => !open)} data-demo="logs-toggle" aria-expanded={logsOpen}
        className="inline-flex cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 text-[13px] font-semibold text-[#e6e6ea]">
        {logsOpen ? <ChevronDown size={15}/> : <ChevronUp size={15}/>} Logs
      </button>
      {shown && <span className="flex min-w-0 items-center gap-1.5 truncate text-[12.5px] text-[#9d9da6]"><StatusIcon state={shown.state} size={13}/>{stateLabel(shown)}{shown.state === 'running' && run.current ? ` · ${byId.get(run.current)?.name}` : ''}</span>}
      {shown && <span className="ml-auto shrink-0 text-[12px] text-[#77777f]">#{shown.id}</span>}
    </div>
    {logsOpen && <div className={`min-h-0 overflow-y-auto border-t border-white/[.06] py-1 [scrollbar-color:#55555c_transparent] [scrollbar-width:thin] ${compact ? 'flex-1' : 'h-[178px]'}`}>
      {!shown && <p className="m-0 px-4 py-3 text-[13px] text-[#9d9da6]">Nothing has run yet. Send a message or press Execute workflow.</p>}
      {run.log.map((entry, i) => {
        const node = byId.get(entry.id);
        if (!node) return null;
        return <button key={`${entry.id}-${i}`} type="button" data-demo={entry.sub ? undefined : `log-${entry.id}`} onClick={() => open(entry.id)}
          className={`flex w-full cursor-pointer items-center gap-2.5 border-0 py-1.5 pr-4 text-left transition ${selected === entry.id ? 'bg-white/[.08]' : 'bg-transparent hover:bg-white/[.04]'} ${entry.sub ? 'pl-10' : 'pl-4'}`}>
          <StatusIcon state={entry.status} size={13}/>
          <NodeIcon icon={wf.icons[node.icon]} size={16}/>
          <span className="min-w-0 flex-1 truncate text-[13px] text-[#e2e2e6]">{node.name}</span>
          <span className="shrink-0 text-[12px] text-[#8d8d96]">{entry.status === 'running' ? 'Running…' : entry.status === 'error' ? 'Error' : `${entry.items} item${entry.items === 1 ? '' : 's'} · ${entry.ms}ms`}</span>
        </button>;
      })}
    </div>}
  </section>;

  const toastView = toast && <div className={`absolute z-30 flex max-w-[360px] items-start gap-2.5 rounded-[8px] border border-white/10 bg-[#2c2c30] px-3.5 py-3 text-[13px] text-[#ececef] shadow-[0_10px_30px_rgba(0,0,0,.45)] animate-demo-pop ${compact ? 'inset-x-3 top-3 max-w-none' : 'right-4 top-4'}`} role="status">
    {toast.tone === 'ok' ? <Check size={16} strokeWidth={3} className="mt-px shrink-0 text-[#35b37e]"/> : <span className="mt-1.5 size-2 shrink-0 rounded-full bg-[#ff8a7a]"/>}
    <span className="flex-1 leading-snug">{toast.text}</span>
    {toast.action && <button type="button" data-demo="toast-action" onClick={() => { toast.action!.onClick(); showToast(null); onNotice?.(null); }} className="cursor-pointer border-0 bg-transparent p-0 text-[13px] font-semibold text-[#ff8a7a]">{toast.action.label}</button>}
    <button type="button" onClick={() => { showToast(null); onNotice?.(null); }} aria-label="Dismiss" className="cursor-pointer border-0 bg-transparent p-0 text-[#8d8d96] hover:text-white"><X size={14}/></button>
  </div>;

  const details = selectedNode && <NodeDetails wf={wf} node={selectedNode} run={nodeRun} compact={compact} onClose={() => setSelected(null)} onSelect={id => open(id)}/>;
  const chatButton = compact && !sheet && <button type="button" data-demo="show-chat" onClick={() => setSheet(true)}
    className="absolute bottom-3 right-3 z-10 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[8px] border border-white/15 bg-[#2c2c30] px-3 text-[13px] font-semibold text-white shadow-[0_6px_18px_rgba(0,0,0,.4)]">
    <MessageSquare size={15}/>{panelLabel}{unread && <span className="size-2 rounded-full bg-[#ff6d5a]"/>}
  </button>;

  // min-h-0: as a flex child the column would otherwise grow to its content
  // (long logs) and push the canvas controls out of a phone-sized frame.
  const canvasColumn = <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
    {tab === 'executions' && shown && <div className="flex h-11 shrink-0 items-center gap-3 border-b border-white/[.07] bg-[#202023] px-4 text-[13px] text-[#c4c4cc]">
      <StatusIcon state={shown.state}/><span className="truncate"><b className="font-semibold text-white">#{shown.id}</b> · {stateLabel(shown)} · {shown.mode} · {shown.at}</span>
      <div className="ml-auto flex gap-2">
        {shown.state === 'error' && <button type="button" data-demo="exec-retry" onClick={() => run.retry(shown)} className="cursor-pointer rounded-[6px] border border-white/15 bg-transparent px-2.5 py-1 text-[12.5px] font-medium text-[#ececef] hover:bg-white/[.08]">Retry</button>}
        <button type="button" onClick={() => setTab('editor')} className="cursor-pointer rounded-[6px] border-0 bg-[#ff6d5a] px-2.5 py-1 text-[12.5px] font-semibold text-white hover:bg-[#ff5640]">Open in editor</button>
      </div>
    </div>}
    <div className="relative min-h-0 flex-1">
      <N8nCanvas wf={wf} statuses={run.statuses} edgeCounts={run.edges} selected={selected} onSelect={open} follow={follow} focus={focus} frame={frame} home={home} reset={reset} onFitAll={fitAllNotice} compact={compact}>
        {tab === 'editor' && executeButton}
      </N8nCanvas>
      {toastView}
      {chatButton}
    </div>
    {logs}
    {compact && details}
  </div>;

  // Margin resets use :where() so the margin utilities on these elements still apply;
  // the h2 keeps a real reset against the site's own h2 rule.
  const resets = `[&_h2]:m-0 [&_h2]:tracking-normal [:where(&)_:is(h3,h4,h5,p)]:m-0 [&_:is(h2,h3,h4,h5)]:[font-family:inherit]`;
  // overflow-clip: unlike overflow-hidden, nothing (not even a script) can scroll the frame.
  if (compact) return <div className={`relative flex h-full flex-col overflow-clip bg-[#1d1d20] text-[#ececef] ${FONT} ${resets}`}>
    {header}
    <div className="flex h-10 shrink-0 items-center justify-center border-b border-white/[.08] bg-[#232326]"><Tabs tab={tab} setTab={setTab}/></div>
    {tab === 'executions'
      ? <div className="relative min-h-0 flex-1 bg-[#232326]">
        <div className="h-full overflow-y-auto pb-16">{listExecs(exec => { run.show(exec.id); setTab('editor'); })}</div>
        {chatButton}
      </div>
      : canvasColumn}
    {sheet && <div className="absolute inset-x-0 bottom-0 z-50 flex h-[80%] flex-col overflow-hidden rounded-t-[16px] border-t border-white/10 bg-[#1b1b1e] shadow-[0_-20px_50px_rgba(0,0,0,.55)] animate-demo-in" role="dialog" aria-label={panelLabel}>
      <div className="flex h-9 shrink-0 items-center justify-between px-3">
        <span className="mx-auto h-1 w-10 rounded-full bg-white/20"/>
        <button type="button" data-demo="hide-chat" onClick={() => setSheet(false)} aria-label={`Close ${panelLabel}`} className="absolute right-2 top-1.5 grid size-7 cursor-pointer place-items-center rounded-full border-0 bg-white/[.08] text-[#c4c4cc]"><X size={15}/></button>
      </div>
      <div className="min-h-0 flex-1">{panel}</div>
    </div>}
  </div>;

  const nav = [[House, 'Overview'], [LayoutTemplate, 'Templates'], [Activity, 'Insights'], [CircleHelp, 'Help']] as const;
  return <div className={`flex h-full overflow-hidden bg-[#1d1d20] text-[#ececef] ${FONT} ${resets}`}>
    <aside className="flex w-[52px] shrink-0 flex-col items-center gap-1.5 border-r border-white/[.08] bg-[#18181b] py-3" aria-label="n8n navigation (sample)">
      <span className="mb-3 grid size-9 place-items-center"><N8nMark size={26}/></span>
      {nav.map(([Icon, label]) => <span key={label} title={label} className="grid size-9 place-items-center rounded-[8px] text-[#8d8d96]"><Icon size={18} strokeWidth={1.8} aria-hidden="true"/><span className="sr-only">{label}</span></span>)}
      <span className="mt-auto grid size-9 place-items-center text-[#8d8d96]" title="Settings"><Settings size={18} strokeWidth={1.8} aria-hidden="true"/></span>
      <span className="mt-1 grid size-8 place-items-center rounded-full bg-[#4a3df0] text-[11px] font-semibold text-white">SD</span>
    </aside>
    <div className="flex min-w-0 flex-1 flex-col">
      {header}
      {/* node details cover the canvas and the side panel, as n8n's NDV covers the editor */}
      <div className="relative flex min-h-0 flex-1">
        {tab === 'executions' && <div className="flex w-[264px] shrink-0 flex-col border-r border-white/[.08] bg-[#232326]">
          <div className="flex h-11 shrink-0 items-center justify-between border-b border-white/[.07] px-4"><h4 className="text-[13px] font-semibold text-white">Executions</h4><span className="text-[12px] text-[#8d8d96]">{run.execs.length}</span></div>
          <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:thin]">{listExecs(exec => run.show(exec.id))}</div>
        </div>}
        {canvasColumn}
        <aside className="flex w-[372px] shrink-0 flex-col border-l border-white/[.08] bg-[#1b1b1e]" aria-label={panelLabel}>{panel}</aside>
        {details}
      </div>
    </div>
  </div>;
}

function Tabs({ tab, setTab }: { tab: 'editor' | 'executions'; setTab: (tab: 'editor' | 'executions') => void }) {
  return <div className="mx-auto flex rounded-[8px] bg-black/30 p-[3px]" role="tablist" aria-label="Workflow view">
    {(['editor', 'executions'] as const).map(value => <button key={value} type="button" role="tab" aria-selected={tab === value} data-demo={`tab-${value}`} onClick={() => setTab(value)}
      className={`cursor-pointer rounded-[6px] border-0 px-3.5 py-1 text-[13px] font-medium capitalize transition ${tab === value ? 'bg-[#3a3a40] text-white shadow-sm' : 'bg-transparent text-[#a6a6ae] hover:text-white'}`}>{value}</button>)}
  </div>;
}
