'use client';

// Shared pieces for the four n8n previews: the app hook that ties a sample
// channel (SMS thread, inbox, chat) to the execution controller, the editor
// shell with an accessible run marker, and the side-panel building blocks.
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowUp, Loader2 } from 'lucide-react';
import { useStageLayout } from '../../stage/stage';
import { N8nEditor, type Notice } from './editor';
import { useMoreRight } from './ndv';
import { reducedMotion, useRun, type Exec } from './use-run';
import type { Scenario, Workflow } from './types';

export type Past = { scenario: Scenario; at: string };
let noticeId = 0;

/**
 * One preview's state: the execution controller, the phone sheet, toasts and a
 * counter of finished test events (the autopilot waits on `runs-N`).
 */
export function useN8nApp(wf: Workflow, past: Past[], sample: () => Scenario) {
  const { compact } = useStageLayout();
  const run = useRun(wf, past);
  const [sheet, setSheetState] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [unread, setUnread] = useState(false);
  const [finished, setFinished] = useState(0);
  const [live, setLive] = useState('');
  const last = useRef<Scenario | null>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const later = useCallback((ms: number, fn: () => void) => {
    if (reducedMotion() || ms <= 0) fn();
    else timers.current.push(window.setTimeout(fn, ms));
  }, []);
  const setSheet = useCallback((open: boolean) => { setSheetState(open); if (open) setUnread(false); }, []);
  const notify = useCallback((text: string, options: Partial<Pick<Notice, 'tone' | 'action'>> = {}) => setNotice({ id: ++noticeId, text, tone: options.tone ?? 'ok', action: options.action }), []);

  const { start } = run;
  /** A test event from the side panel. On phones the sheet closes so the run is visible. */
  const trigger = useCallback((scenario: Scenario, deliver: (exec: Exec) => string) => {
    last.current = scenario;
    if (compact) setSheetState(false);
    start(scenario, {
      onDone: exec => {
        const summary = deliver(exec);
        setFinished(n => n + 1);
        setLive(summary);
        if (compact) { setUnread(true); notify(summary, { action: { label: 'Open', onClick: () => setSheet(true) } }); }
      },
    });
  }, [compact, start, notify, setSheet]);

  /** The Execute workflow button replays the last test event, like n8n's test run. */
  const execute = useCallback(() => {
    start(last.current ?? sample(), {
      mode: 'Manual',
      onDone: exec => {
        setFinished(n => n + 1);
        if (exec.state === 'success') notify('Workflow executed successfully');
      },
    });
  }, [start, sample, notify]);

  return { compact, run, sheet, setSheet, notice, setNotice, notify, unread, finished, live, trigger, execute, later };
}

export type N8nApp = ReturnType<typeof useN8nApp>;

export function N8nShell({ app, wf, home, panel, panelLabel }: { app: N8nApp; wf: Workflow; home: string[]; panel: ReactNode; panelLabel: string }) {
  return <div className="relative h-full">
    <N8nEditor wf={wf} run={app.run} home={home} compact={app.compact} panel={panel} panelLabel={panelLabel}
      sheet={app.sheet} setSheet={app.setSheet} unread={app.unread} onExecute={app.execute} notice={app.notice} onNotice={app.setNotice}/>
    <span className="sr-only" data-demo={`runs-${app.finished}`} role="status">{app.live}</span>
  </div>;
}

/* ------------------------------ Side panel ------------------------------- */

export type PanelTab = { id: string; label: string; badge?: number };

/**
 * The channel panel. On desktop its first tab doubles as the autopilot's
 * `show-chat` target; on phones that id belongs to the button that opens the sheet.
 */
export function Panel({ head, tabs, tab, onTab, compact, scrollKey, children, footer }: {
  head: ReactNode; tabs?: PanelTab[]; tab?: string; onTab?: (id: string) => void; compact: boolean;
  scrollKey?: unknown; children: ReactNode; footer?: ReactNode;
}) {
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = body.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: reducedMotion() ? 'auto' : 'smooth' });
  }, [scrollKey, tab]);
  return <div className="flex h-full min-h-0 flex-col text-[#ececef]">
    <div className="shrink-0 border-b border-white/[.08] px-4 py-3">{head}</div>
    {tabs && <div role="tablist" aria-label="Panel view" className="flex shrink-0 gap-1 border-b border-white/[.08] px-2.5">
      {tabs.map((t, i) => <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => onTab?.(t.id)}
        data-demo={i === 0 && !compact ? 'show-chat' : `tab-${t.id}`}
        className={`relative inline-flex cursor-pointer items-center gap-1.5 border-0 bg-transparent px-2.5 py-2.5 text-[13px] font-medium transition ${tab === t.id ? 'text-white' : 'text-[#9d9da6] hover:text-white'}`}>
        {t.label}
        {!!t.badge && <span className="grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[#ff6d5a] px-1 text-[11px] font-semibold text-white">{t.badge}</span>}
        {tab === t.id && <span className="absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-[#ff6d5a]"/>}
      </button>)}
    </div>}
    <div ref={body} className="min-h-0 flex-1 overflow-y-auto [scrollbar-color:#45454c_transparent] [scrollbar-width:thin]">{children}</div>
    {footer}
  </div>;
}

export function PanelHead({ initials, color, title, subtitle, right }: { initials: string; color: string; title: string; subtitle: ReactNode; right?: ReactNode }) {
  return <div className="flex items-center gap-3">
    <span className="grid size-9 shrink-0 place-items-center rounded-full text-[13px] font-semibold text-white" style={{ background: color }}>{initials}</span>
    <div className="min-w-0 flex-1">
      <h3 className="truncate text-[14px] font-semibold text-white">{title}</h3>
      <p className="truncate text-[12px] text-[#9d9da6]">{subtitle}</p>
    </div>
    {right}
  </div>;
}

export function Bubble({ out, accent, name, meta, fresh, children }: { out?: boolean; accent?: string; name?: string; meta?: ReactNode; fresh?: boolean; children: ReactNode }) {
  return <div className={`flex flex-col ${out ? 'items-end' : 'items-start'} ${fresh ? 'animate-demo-in' : ''}`}>
    {name && <span className="mb-1 px-1 text-[12px] text-[#8d8d96]">{name}</span>}
    <div className={`max-w-[88%] whitespace-pre-line rounded-[14px] px-3.5 py-2.5 text-[13.5px] leading-[1.45] ${out ? 'rounded-br-[4px] text-white' : 'rounded-bl-[4px] bg-[#2c2c31] text-[#ececef]'}`}
      style={out ? { background: accent ?? '#3a3a40' } : undefined}>{children}</div>
    {meta && <span className="mt-1 px-1 text-[12px] text-[#80808a]">{meta}</span>}
  </div>;
}

/** Shown in the panel while the workflow runs. */
export function Working({ wf, current, label = 'Workflow running' }: { wf: Workflow; current: string | null; label?: string }) {
  const node = current ? wf.nodes.find(n => n.id === current) : null;
  return <div className="flex items-center gap-2 px-1 py-1 text-[12.5px] text-[#9d9da6]" role="status">
    <Loader2 size={14} className="shrink-0 animate-spin text-[#ff8a7a] motion-reduce:animate-none"/>
    <span className="truncate">{label}{node ? <> · <span className="text-[#c4c4cc]">{node.name}</span></> : '…'}</span>
  </div>;
}

export function Composer({ value, onChange, onSubmit, placeholder, busy, chips, onChip, extra, label }: {
  value: string; onChange: (value: string) => void; onSubmit: () => void; placeholder: string; busy: boolean;
  chips?: string[]; onChip?: (text: string) => void; extra?: ReactNode; label: string;
}) {
  const submit = (event: FormEvent) => { event.preventDefault(); if (!busy && value.trim()) onSubmit(); };
  const [row, more] = useMoreRight<HTMLDivElement>(chips?.length);
  return <div className="shrink-0 border-t border-white/[.08] bg-[#1b1b1e] px-3 pb-3 pt-2.5">
    {/* suggestion chips scroll sideways; a fade says there are more */}
    {chips && chips.length > 0 && <div className="relative mb-2">
      <div ref={row} className="flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]">
        {chips.map((chip, i) => <button key={chip} type="button" data-demo={`chip-${i}`} disabled={busy} onClick={() => onChip?.(chip)}
          className="shrink-0 cursor-pointer whitespace-nowrap rounded-full border border-white/[.12] bg-transparent px-2.5 py-1 text-[12px] text-[#c4c4cc] transition hover:border-white/25 hover:text-white disabled:cursor-default disabled:opacity-50">{chip}</button>)}
      </div>
      {more && <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-[#1b1b1e] to-transparent"/>}
    </div>}
    <form onSubmit={submit} className="flex items-center gap-2">
      {extra}
      <label className="sr-only" htmlFor={`composer-${label}`}>{label}</label>
      <input id={`composer-${label}`} data-demo="composer" value={value} onChange={event => onChange(event.target.value)} placeholder={placeholder} autoComplete="off"
        className="h-10 min-w-0 flex-1 rounded-[10px] border border-white/[.12] bg-[#242428] px-3 text-[13.5px] text-white outline-none placeholder:text-[#77777f] focus:border-[#ff6d5a]/70"/>
      <button type="submit" data-demo="send" disabled={busy || !value.trim()} aria-label={busy ? 'Workflow running' : 'Send'}
        className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-[10px] border-0 bg-[#ff6d5a] text-white transition hover:bg-[#ff5640] disabled:cursor-default disabled:bg-[#3a3a40] disabled:text-[#8d8d96]">
        {busy ? <Loader2 size={17} className="animate-spin motion-reduce:animate-none"/> : <ArrowUp size={18} strokeWidth={2.4}/>}
      </button>
    </form>
  </div>;
}

/** A small key/value row for record cards (CRM contact, tracker rows). */
export function Field({ label, children, fresh }: { label: string; children: ReactNode; fresh?: boolean }) {
  return <div className={`flex items-start justify-between gap-3 border-b border-white/[.06] py-2 text-[13px] last:border-0 ${fresh ? 'animate-demo-pop' : ''}`}>
    <span className="shrink-0 text-[#8d8d96]">{label}</span>
    <span className="min-w-0 text-right text-[#ececef] [overflow-wrap:anywhere]">{children}</span>
  </div>;
}

export const SampleNote = ({ children }: { children: ReactNode }) => <p className="px-1 text-[12px] leading-snug text-[#80808a]">{children}</p>;

export const clock = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
