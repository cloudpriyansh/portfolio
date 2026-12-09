'use client';

// EPulse Event Discovery: an operator console for the Phase 1 discovery agent.
// The source project has no interface of its own (a Hermes agent plus MCP tools
// that write to a Google Sheet), so this console is designed around it: a run
// panel that walks the real pipeline step by step, and a spreadsheet-style review
// grid with the real Events columns, tabs and statuses. All rules live in
// ./engine, ported from the source services; every page and event is sample data.
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import {
  Ban, Check, ChevronDown, ChevronRight, CircleDashed, FileSpreadsheet, Gauge, GitMerge, Globe, ListChecks,
  Loader2, Lock, Play, Quote, RotateCcw, Search, ShieldCheck, Sparkles, X,
} from 'lucide-react';
import { useStageLayout, useStagePaused } from '../../stage/stage';
import {
  SCORING_RULES, STATES, STATUSES, initialCategories, initialRuns, initialSheet, isUnknown, isoDay, planRun,
  type Category, type Confidence, type DiscoveryRun, type EventRow, type Outcome, type Run, type Status,
} from './engine';
import { fastForward } from '../../stage/autopilot';

const FONT = "font-['Inter','Segoe_UI',system-ui,sans-serif]";
const reducedMotion = () => typeof window !== 'undefined' && (fastForward.on || matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'paused');

// Today's date, read on the client only so the server render never disagrees with it.
const subscribe = () => () => {};
const dayKey = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
function useToday() {
  const key = useSyncExternalStore(subscribe, dayKey, () => null);
  return useMemo(() => { if (!key) return null; const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d); }, [key]);
}

type Tab = 'Events' | 'Categories' | 'States' | 'ScoringRules' | 'DiscoveryRuns';
const TABS: Tab[] = ['Events', 'Categories', 'States', 'ScoringRules', 'DiscoveryRuns'];
type Progress = { step: number; shown: number };
const IDLE: Progress = { step: -1, shown: 0 };
const DONE = 6;
const STEPS = [
  { key: 'queries', title: 'Build search queries', icon: Search },
  { key: 'fetch', title: 'Search and read public pages', icon: Globe },
  { key: 'extract', title: 'Gemini extraction', icon: Sparkles },
  { key: 'validate', title: 'Validate', icon: ShieldCheck },
  { key: 'score', title: 'Score and state policy', icon: Gauge },
  { key: 'save', title: 'Dedupe and write to sheet', icon: GitMerge },
] as const;
const DELAY = [200, 340, 420, 300, 420, 560];
const GAP = 320;

const valid = (run: Run) => run.outcomes.filter(o => o.validation.ok);
const saved = (run: Run) => run.outcomes.filter(o => o.save);
const stepCounts = (run: Run) => [run.queries.length, run.pages.length, run.outcomes.length, run.outcomes.length, valid(run).length, saved(run).length];

/** The sheet part-way through the write step: earlier saves applied, later ones not yet. */
function sheetAt(rows: EventRow[], run: Run, count: number) {
  let next = rows;
  for (const outcome of saved(run).slice(0, count)) {
    const row = run.rows.find(r => r.row === outcome.save!.row)!;
    next = outcome.save!.kind === 'updated' ? next.map(r => r.row === row.row ? row : r) : [...next, row];
  }
  return next;
}

const runRow = (run: Run, today: Date): DiscoveryRun => {
  const count = saved(run).length;
  return { run_id: run.id, run_date: isoDay(today), category: run.category.name, state: run.state.abbr, status: 'completed', queries: run.queries.length, saved: `${count} event${count === 1 ? '' : 's'}`, summary: run.summary };
};

const SHORT_REASON: Record<string, string> = {
  'Exact source URL match.': 'exact URL',
  'Same website and similar event name.': 'same website',
  'Same domain and highly similar event name.': 'same domain',
  'Same city, state, date, and similar event name.': 'same city + date',
  'Same state and near-identical event name.': 'same state',
};
const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const shortDate = (iso: string) => { const [, m, d] = iso.slice(0, 10).split('-').map(Number); return m && d ? `${MONTH[m - 1]} ${d}` : iso; };
const header = (field: string) => { const text = field.replace(/_/g, ' '); return text[0].toUpperCase() + text.slice(1); };

const STATUS_STYLE: Record<Status, string> = {
  New: 'bg-[#E8F0FE] text-[#1A56C4]',
  'Needs Review': 'bg-[#FEF3C7] text-[#8A4B08]',
  Updated: 'bg-[#F1E6FD] text-[#7B2CBF]',
  Blocked: 'bg-[#FDE2E1] text-[#B42318]',
  Rejected: 'bg-[#ECEEF1] text-[#5F6368]',
};
const CONF_STYLE: Record<Confidence, string> = { High: 'text-[#137333]', Medium: 'text-[#B06000]', Low: 'text-[#C5221F]' };
const BTN = 'cursor-pointer border-0 bg-transparent p-0 font-[inherit] text-inherit';
const SELECT = 'h-8 w-full cursor-pointer rounded-md border border-solid border-[#D0D5DD] bg-white px-2 text-[12.5px] text-[#1F2937] outline-none focus:border-[#0F766E] disabled:cursor-not-allowed disabled:bg-[#F3F4F6] disabled:text-[#9CA3AF]';

function StatusBadge({ status }: { status: Status }) {
  return <span className={`inline-flex h-[22px] items-center whitespace-nowrap rounded-full px-2 text-[12px] font-semibold ${STATUS_STYLE[status]}`}>{status}</span>;
}

/** Timers that hold while the walkthrough is paused and carry on from where they stopped. */
function usePausableTimers(paused: boolean) {
  type Task = { fn: () => void; left: number; due: number; handle?: number };
  const tasks = useRef(new Map<number, Task>());
  const held = useRef(paused);
  const seq = useRef(0);
  const arm = useCallback((id: number, task: Task) => {
    task.due = performance.now() + task.left;
    task.handle = window.setTimeout(() => { tasks.current.delete(id); task.fn(); }, task.left);
  }, []);
  useEffect(() => {
    held.current = paused;
    tasks.current.forEach((task, id) => {
      if (paused && task.handle !== undefined) { clearTimeout(task.handle); task.handle = undefined; task.left = Math.max(0, task.due - performance.now()); }
      else if (!paused && task.handle === undefined) arm(id, task);
    });
  }, [paused, arm]);
  const later = useCallback((ms: number, fn: () => void) => {
    const id = ++seq.current, task: Task = { fn, left: ms, due: 0 };
    tasks.current.set(id, task);
    if (!held.current) arm(id, task);
  }, [arm]);
  const clear = useCallback(() => { tasks.current.forEach(task => { if (task.handle !== undefined) clearTimeout(task.handle); }); tasks.current.clear(); }, []);
  useEffect(() => clear, [clear]);
  return { later, clear };
}

function RunResult({ row, latest }: { row: EventRow; latest: string | null }) {
  const touched = row.touched;
  if (!touched || touched.run !== latest) return null;
  if (touched.kind === 'updated') return <span title={touched.dedupe?.reason} className="inline-flex max-w-full items-center gap-1 truncate rounded bg-[#F1E6FD] px-1.5 py-px text-[12px] font-semibold text-[#7B2CBF]">
    <GitMerge size={11} className="shrink-0"/>Duplicate · {SHORT_REASON[touched.dedupe?.reason ?? ''] ?? 'match'}
  </span>;
  const best = touched.dedupe?.score ?? 0;
  return <span title={touched.dedupe?.reason} className="inline-flex max-w-full items-center truncate rounded bg-[#E6F4EA] px-1.5 py-px text-[12px] font-semibold text-[#137333]">
    New · {best ? `closest ${Math.round(best)}%` : 'no match'}
  </span>;
}

export default function EpulseApp() {
  const { compact } = useStageLayout();
  const paused = useStagePaused();
  const today = useToday();
  const base = useMemo(() => today ? initialSheet(today) : [], [today]);
  const [rowsState, setRows] = useState<EventRow[] | null>(null);
  const [runsState, setRuns] = useState<DiscoveryRun[] | null>(null);
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [catId, setCatId] = useState('CAT-001');
  const [abbr, setAbbr] = useState('CA');
  const [run, setRun] = useState<Run | null>(null);
  const [progress, setProgress] = useState<Progress>(IDLE);
  const [overrides, setOverrides] = useState<Record<number, boolean>>({});
  const [instant, setInstant] = useState(false);
  const [tab, setTab] = useState<Tab>('Events');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | Status>('All');
  const [changedOnly, setChangedOnly] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [view, setView] = useState<'run' | 'sheet'>('run');
  const [notice, setNotice] = useState<string | null>(null);
  const { later, clear } = usePausableTimers(paused);
  const noticeTimer = useRef<number | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const footer = useRef<HTMLDivElement>(null);
  const stepRefs = useRef<(HTMLElement | null)[]>([]);
  const [gridEnd, setGridEnd] = useState(false);

  useEffect(() => () => { if (noticeTimer.current) clearTimeout(noticeTimer.current); }, []);
  const flash = (text: string) => {
    setNotice(text);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), 2800);
  };

  const rows = rowsState ?? base;
  const runs = runsState ?? (today ? initialRuns(today) : []);
  const running = run !== null && progress.step >= 0 && progress.step < DONE;
  const shownRows = useMemo(() => run && running ? sheetAt(rows, run, progress.step === 5 ? progress.shown : 0) : rows, [rows, run, running, progress]);
  const latest = run?.id ?? null;
  const enabled = categories.filter(c => c.enabled);
  const state = STATES.find(s => s.abbr === abbr) ?? STATES[0];
  const selectedRow = shownRows.find(r => r.row === selected) ?? null;

  // Keep the active step in view inside the run panel (the panel's own scroll, never the page).
  useEffect(() => {
    const box = panel.current, el = stepRefs.current[Math.min(progress.step, DONE)];
    if (!box || !el || progress.step < 0) return;
    const bottom = el.offsetTop + el.offsetHeight, cover = footer.current?.offsetHeight ?? 0;
    if (bottom > box.scrollTop + box.clientHeight - cover - 12) box.scrollTo({ top: bottom - box.clientHeight + cover + 16, behavior: reducedMotion() ? 'auto' : 'smooth' });
  }, [progress]);

  // Escape closes the row drawer.
  useEffect(() => {
    if (selected === null) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setSelected(null); };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [selected]);

  const start = () => {
    if (!today || running) return;
    const category = enabled.find(c => c.id === catId) ?? enabled[0];
    if (!category) return;
    clear();
    const sequence = runs.filter(r => r.run_date === isoDay(today)).length + 1;
    const plan = planRun(category, state, rows, today, sequence);
    setRun(plan); setOverrides({}); setChangedOnly(false); setSelected(null); setTab('Events');
    const finish = () => {
      setProgress({ step: DONE, shown: 0 });
      setRows(plan.rows);
      setRuns(prev => [...(prev ?? initialRuns(today)), runRow(plan, today)]);
    };
    setInstant(reducedMotion());
    if (reducedMotion()) { finish(); return; }
    setProgress({ step: 0, shown: 0 });
    let t = 0;
    stepCounts(plan).forEach((count, step) => {
      if (step > 0) { t += GAP; later(t, () => setProgress({ step, shown: 0 })); }
      for (let i = 1; i <= count; i++) { t += DELAY[step]; later(t, () => setProgress({ step, shown: i })); }
    });
    later(t + GAP, finish);
  };

  const reset = () => {
    clear();
    setRows(null); setRuns(null); setCategories(initialCategories()); setCatId('CAT-001'); setAbbr('CA');
    setRun(null); setProgress(IDLE); setOverrides({}); setTab('Events'); setSearch(''); setStatusFilter('All');
    setChangedOnly(false); setSelected(null); setView('run');
    flash('Sample sheet restored.');
  };

  const setStatus = (rowNumber: number, status: Status) => {
    setRows(prev => (prev ?? base).map(r => r.row === rowNumber ? { ...r, status } : r));
    flash(`Row ${rowNumber} set to ${status}. Written to the sheet only; nobody is contacted.`);
  };

  const toggleCategory = (id: string) => {
    const target = categories.find(c => c.id === id);
    if (!target) return;
    if (target.enabled && enabled.length === 1) { flash('At least one category stays enabled.'); return; }
    const next = categories.map(c => c.id === id ? { ...c, enabled: !c.enabled } : c);
    setCategories(next);
    if (target.enabled && catId === id) setCatId(next.find(c => c.enabled)!.id);
  };

  const showChanges = () => {
    setChangedOnly(true); setTab('Events'); setSearch(''); setStatusFilter('All');
    if (compact) setView('sheet');
  };

  const query = search.trim().toLowerCase();
  const visible = shownRows.filter(r => (statusFilter === 'All' || r.status === statusFilter)
    && (!changedOnly || (latest !== null && r.touched?.run === latest))
    && (!query || [r.event_name, r.city, r.state, r.category, r.source_url, r.event_id].some(v => v.toLowerCase().includes(query))));
  const filtered = statusFilter !== 'All' || changedOnly || !!query;
  const clearFilters = () => { setSearch(''); setStatusFilter('All'); setChangedOnly(false); };

  // ─── Run panel ────────────────────────────────────────────────────────────
  const shownFor = (index: number) => progress.step > index ? Infinity : progress.step === index ? progress.shown : 0;
  // A run that completed instantly (reduced motion) shows every step's work at once.
  const isOpen = (index: number) => overrides[index] ?? (progress.step === DONE ? instant || index === 5 : progress.step >= 0 && (index === progress.step || index === progress.step - 1));

  const outcomeLine = (outcome: Outcome, kind: 'extract' | 'validate' | 'score' | 'save') => {
    const fields = Object.values(outcome.candidate.fields);
    const known = fields.filter(value => !isUnknown(value)).length;
    if (kind === 'extract') return <><span className="truncate font-medium text-[#1F2937]">{outcome.name}</span>
      <span className="ml-auto shrink-0 whitespace-nowrap text-[12px] text-[#6B7280]">{known}/{fields.length} fields</span></>;
    if (kind === 'validate') return outcome.validation.ok
      ? <><Check size={12} className="shrink-0 text-[#137333]"/><span className="truncate text-[#1F2937]">{outcome.name}</span>
        <span className={`ml-auto shrink-0 text-[12px] font-semibold ${CONF_STYLE[outcome.validation.confidence]}`}>{outcome.validation.confidence}</span></>
      : <><X size={12} className="shrink-0 text-[#C5221F]"/><span className="truncate text-[#1F2937]">{outcome.name}</span>
        <span className="ml-auto shrink-0 text-[12px] font-semibold text-[#C5221F]">not saved</span></>;
    if (kind === 'score') return <span className="flex min-w-0 flex-1 flex-col">
      <span className="flex items-center gap-2"><span className="truncate text-[#1F2937]">{outcome.name}</span>
        <span className={`ml-auto shrink-0 font-mono text-[12.5px] font-bold ${outcome.policy?.decision === 'reject' ? 'text-[#C5221F]' : 'text-[#137333]'}`}>{outcome.score?.score}</span></span>
      <span className={`truncate text-[12px] ${outcome.policy?.decision === 'reject' ? 'text-[#C5221F]' : 'text-[#6B7280]'}`}>{outcome.policy?.reason}</span>
    </span>;
    const save = outcome.save!;
    return <span className="flex min-w-0 flex-1 flex-col">
      <span className="flex items-center gap-2"><span className="truncate text-[#1F2937]">{outcome.name}</span>
        <span className="ml-auto shrink-0"><StatusBadge status={save.status}/></span></span>
      <span className="truncate text-[12px] text-[#6B7280]">{save.kind === 'updated'
        ? `Row ${save.row} updated · ${save.dedupe.reason} Match ${Math.round(save.dedupe.score)}.`
        : `Row ${save.row} added · no duplicate${save.dedupe.score ? ` (closest row ${save.dedupe.row} at ${Math.round(save.dedupe.score)}%)` : ''}.`}</span>
    </span>;
  };

  const detail = (index: number): ReactNode => {
    if (!run) return null;
    const shown = shownFor(index);
    const item = 'flex animate-demo-in items-center gap-2 text-[12.5px] leading-[1.35]';
    if (index === 0) return run.queries.slice(0, shown).map(q => <li key={q.text} className={`${item} items-start`}>
      <span className="mt-px shrink-0 rounded bg-[#ECFDF5] px-1 text-[11px] font-semibold uppercase tracking-wide text-[#0F766E]">{q.group.replace('_', ' ')}</span>
      <span className="font-mono text-[12px] text-[#374151]">{q.text}</span>
    </li>);
    if (index === 1) return run.pages.slice(0, shown).map(page => {
      const skipped = page.outcome === 'login' || page.outcome === 'paywall';
      return <li key={page.url} className={`${item} ${skipped ? 'rounded bg-[#FFF7E6] px-1 py-0.5' : ''}`}>
        {page.outcome === 'login' ? <span data-demo="page-login" className="grid shrink-0 place-items-center"><Lock size={12} className="text-[#B06000]"/></span> : page.outcome === 'paywall' ? <Ban size={12} className="shrink-0 text-[#B06000]"/>
          : page.outcome === 'calendar' ? <ListChecks size={12} className="shrink-0 text-[#0F766E]"/> : <Globe size={12} className="shrink-0 text-[#0F766E]"/>}
        <span className="truncate font-mono text-[12px] text-[#374151]">{page.url}</span>
        {/* The walkthrough points at the lock icon, so the arrow leaves the URL and the "skipped" label readable. */}
        <span className={`ml-auto shrink-0 whitespace-nowrap text-[12px] ${skipped ? 'font-semibold text-[#B06000]' : 'text-[#6B7280]'}`}>{skipped ? page.note.split(' · ')[1] ?? page.note : page.outcome === 'calendar' ? 'links followed' : 'read'}</span>
      </li>;
    });
    const list = index === 4 ? valid(run) : index === 5 ? saved(run) : run.outcomes;
    const kind = (['extract', 'validate', 'score', 'save'] as const)[index - 2];
    if (!list.length && progress.step > index) return <li className="text-[12.5px] text-[#6B7280]">{index === 5 ? 'Nothing passed scoring and state policy, so the sheet is unchanged.' : 'Nothing passed validation.'}</li>;
    return list.slice(0, shown).map(outcome => <li key={outcome.name} className={item}>{outcomeLine(outcome, kind)}</li>);
  };

  const stepNote = (index: number) => {
    if (!run) return '';
    if (index === 0) return `${run.queries.length} queries · ${state.abbr} allows up to ${run.state.maxQueries}`;
    if (index === 1) { const skipped = run.pages.filter(p => p.outcome === 'login' || p.outcome === 'paywall').length; return `${run.pages.length - skipped} read · ${skipped} skipped`; }
    if (index === 2) return `${run.outcomes.length} candidates → 17 Events fields`;
    if (index === 3) { const ok = valid(run).length; return `${ok} valid · ${run.outcomes.length - ok} blocked`; }
    if (index === 4) { const kept = saved(run).length; return `${kept} kept · ${valid(run).length - kept} rejected`; }
    const updated = saved(run).filter(o => o.save?.kind === 'updated').length;
    return `${saved(run).length - updated} added · ${updated} updated`;
  };

  const counts = run ? {
    created: saved(run).filter(o => o.save?.kind === 'created').length,
    updated: saved(run).filter(o => o.save?.kind === 'updated').length,
    rejected: valid(run).length - saved(run).length,
    blocked: run.outcomes.length - valid(run).length,
  } : null;

  const runPanel = <div ref={panel} className="relative flex min-h-0 flex-1 flex-col overflow-y-auto bg-[#F7F8FA] p-3">
    <section className="shrink-0 rounded-lg border border-solid border-[#E4E7EC] bg-white p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#475467]">Discovery run</span>
        <button type="button" data-demo="reset" onClick={reset} className={`${BTN} flex items-center gap-1 text-[12.5px] text-[#667085] hover:text-[#0F766E]`}><RotateCcw size={12}/>Reset sample</button>
      </div>
      <div className="grid grid-cols-[1fr_108px] gap-2">
        <label className="flex flex-col gap-1 text-[12px] font-medium text-[#667085]">Category
          <select data-demo="category" className={SELECT} value={catId} disabled={running} onChange={event => setCatId(event.target.value)}>
            {enabled.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-[12px] font-medium text-[#667085]">State
          <select data-demo="state" className={SELECT} value={abbr} disabled={running} onChange={event => setAbbr(event.target.value)}>
            {STATES.map(s => <option key={s.abbr} value={s.abbr}>{s.name}</option>)}
          </select>
        </label>
      </div>
      <p className="m-0 mt-2 text-[12px] leading-[1.45] text-[#667085]">{state.abbr} policy · min score <b className="text-[#344054]">{state.minScore}</b> · min attendees <b className="text-[#344054]">{state.minAttendees}</b> · link depth {state.linkDepth}</p>
      <button type="button" data-demo="run" onClick={start} disabled={running || !today}
        className={`${BTN} mt-2.5 flex h-9 w-full items-center justify-center gap-2 rounded-md !bg-[#0F766E] text-[13.5px] font-semibold !text-white transition-colors hover:!bg-[#0B5E58] disabled:cursor-not-allowed disabled:!bg-[#9CB8B4]`}>
        {running ? <><Loader2 size={14} className="animate-spin"/>Running…</> : <><Play size={13}/>{run ? 'Run again' : 'Run discovery'}</>}
      </button>
      <p className="m-0 mt-2 text-[12px] leading-[1.4] text-[#7C8596]">Sample run: bundled pages on example domains. Nothing is fetched and no model is called.</p>
    </section>

    <ol className="m-0 mt-3 flex shrink-0 list-none flex-col gap-1.5 p-0">
      {STEPS.map((step, index) => {
        const done = progress.step > index, active = progress.step === index, open = isOpen(index) && !!run && (done || active);
        const Icon = step.icon;
        return <li key={step.key} ref={el => { stepRefs.current[index] = el; }} data-demo={done ? `step-${step.key}-done` : `step-${step.key}`}
          className={`rounded-lg border border-solid bg-white ${active ? 'border-[#99D6CC] shadow-[0_0_0_3px_rgba(15,118,110,0.08)]' : 'border-[#E4E7EC]'}`}>
          <button type="button" onClick={() => run && (done || active) && setOverrides(prev => ({ ...prev, [index]: !open }))}
            className={`${BTN} flex w-full items-center gap-2 px-2.5 py-2 text-left`} aria-expanded={open}>
            <span className={`grid size-5 shrink-0 place-items-center rounded-full ${done ? 'bg-[#0F766E] text-white' : active ? 'bg-[#E6F4F1] text-[#0F766E]' : 'bg-[#F2F4F7] text-[#98A2B3]'}`}>
              {done ? <Check size={11} strokeWidth={3}/> : active ? <Loader2 size={12} className="animate-spin"/> : <CircleDashed size={11}/>}
            </span>
            <Icon size={13} className={done || active ? 'text-[#0F766E]' : 'text-[#98A2B3]'}/>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className={`text-[13.5px] font-semibold ${done || active ? 'text-[#101828]' : 'text-[#98A2B3]'}`}>{step.title}</span>
              {run && (done || active) && <span className="truncate text-[12px] text-[#667085]">{done ? stepNote(index) : 'working…'}</span>}
            </span>
            {run && (done || active) && (open ? <ChevronDown size={13} className="text-[#98A2B3]"/> : <ChevronRight size={13} className="text-[#98A2B3]"/>)}
          </button>
          {open && <ul className="m-0 flex list-none flex-col gap-1.5 border-0 border-t border-solid border-[#F2F4F7] px-2.5 py-2">{detail(index)}</ul>}
        </li>;
      })}
    </ol>

    {!run && <p className="m-0 mt-3 text-center text-[12.5px] leading-[1.5] text-[#7C8596]">Pick a category and a state, then run. Each step shows its work here, and saved rows appear in the sheet.</p>}
    {run && counts && progress.step === DONE && <section ref={el => { stepRefs.current[DONE] = el; }} data-demo="run-done" className="mt-3 shrink-0 animate-demo-in rounded-lg border border-solid border-[#A6E3C8] bg-[#F0FBF6] p-3">
      <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[#065F46]"><Check size={15}/>{run.id} · completed</div>
      <div className="mt-2 grid grid-cols-4 gap-1.5 text-center">
        {([['Added', counts.created, 'text-[#137333]'], ['Updated', counts.updated, 'text-[#7B2CBF]'], ['Rejected', counts.rejected, 'text-[#5F6368]'], ['Blocked', counts.blocked, 'text-[#C5221F]']] as const).map(([label, value, tone]) =>
          <div key={label} className="rounded-md bg-white py-1.5"><div className={`text-[17px] font-bold leading-tight ${tone}`}>{value}</div><div className="text-[12px] font-medium text-[#667085]">{label}</div></div>)}
      </div>
      <div className="mt-2.5 flex gap-2">
        <button type="button" data-demo="show-changes" onClick={showChanges} disabled={counts.created + counts.updated === 0}
          className={`${BTN} flex h-9 flex-1 items-center justify-center gap-1.5 rounded-md !bg-[#065F46] text-[12.5px] font-semibold !text-white hover:!bg-[#064E3B] disabled:cursor-not-allowed disabled:!bg-[#9CB8B4]`}>
          <FileSpreadsheet size={13}/>Show changed rows ({counts.created + counts.updated})
        </button>
        <button type="button" onClick={() => { setTab('DiscoveryRuns'); if (compact) setView('sheet'); }} className={`${BTN} h-9 rounded-md border border-solid border-[#A6E3C8] !bg-white px-2.5 text-[12.5px] font-medium !text-[#065F46]`}>Runs log</button>
      </div>
    </section>}
    {/* While a run is going: a pinned progress line, so the step in flight is always named. */}
    {running && <div ref={footer} className="sticky bottom-0 z-10 -mx-3 -mb-3 mt-auto shrink-0 border-0 border-t border-solid border-[#E4E7EC] bg-white/95 px-3 pb-3 pt-2.5 backdrop-blur-sm">
      <div className="flex items-center gap-2 text-[12.5px] text-[#344054]">
        <Loader2 size={13} className="shrink-0 animate-spin text-[#0F766E]"/>
        <span className="truncate"><b className="font-semibold">Step {Math.min(progress.step, 5) + 1} of 6</b> · {STEPS[Math.min(progress.step, 5)].title}</span>
      </div>
      <div data-demo="run-progress" className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#E6F4F1]"><div className="h-full rounded-full bg-[#0F766E] transition-[width] duration-300" style={{ width: `${Math.round(((progress.step + Math.min(1, progress.shown / Math.max(1, stepCounts(run!)[progress.step] ?? 1))) / 6) * 100)}%` }}/></div>
    </div>}
  </div>;

  // ─── Sheet ────────────────────────────────────────────────────────────────
  const COLS: { label: string; width: number; cell: (r: EventRow) => ReactNode }[] = [
    { label: 'Status', width: 112, cell: r => <StatusBadge status={r.status}/> },
    { label: 'Event name', width: 194, cell: r => <span className="font-medium text-[#1F2937]">{r.event_name}</span> },
    { label: 'Start date', width: 86, cell: r => <span className={isUnknown(r.start_date) ? 'italic text-[#9AA0A6]' : 'font-mono text-[12px]'}>{r.start_date}</span> },
    { label: 'City', width: 84, cell: r => <span className={isUnknown(r.city) ? 'italic text-[#9AA0A6]' : ''}>{r.city}</span> },
    { label: 'State', width: 50, cell: r => r.state },
    { label: 'Confidence', width: 82, cell: r => <span className={`font-semibold ${CONF_STYLE[r.confidence]}`}>{r.confidence}</span> },
    { label: 'Score', width: 52, cell: r => <span className="flex items-center gap-1 font-mono text-[12px] font-semibold"><span className={`size-1.5 rounded-full ${r.score >= 80 ? 'bg-[#137333]' : r.score >= 50 ? 'bg-[#E37400]' : 'bg-[#C5221F]'}`}/>{r.score}</span> },
    { label: 'Source url', width: 96, cell: r => <span className="font-mono text-[12px] text-[#1A56C4]">{r.source_url.replace(/^https?:\/\//, '')}</span> },
    { label: 'Run result', width: 184, cell: r => <RunResult row={r} latest={latest}/> },
  ];
  const letters = 'ABCDEFGHIJ';
  const filler = Math.max(0, 19 - visible.length - (filtered && !visible.length ? 1 : 0));
  const lastRow = Math.max(1, ...shownRows.map(r => r.row));
  const cell = 'h-[28px] overflow-hidden text-ellipsis whitespace-nowrap border-0 border-b border-r border-solid border-[#E2E3E3] px-1.5 text-[12px] text-[#202124]';
  const GUTTER = 38;

  const eventsGrid = <table className="min-w-full table-fixed border-separate border-spacing-0" style={{ width: GUTTER + COLS.reduce((sum, c) => sum + c.width, 0) }}>
    <colgroup><col style={{ width: GUTTER }}/>{COLS.map(c => <col key={c.label} style={{ width: c.width }}/>)}</colgroup>
    <thead>
      <tr>
        <th className="sticky top-0 z-[2] h-[20px] border-0 border-b border-r border-solid border-[#E2E3E3] bg-[#F8F9FA]"/>
        {COLS.map((c, i) => <th key={c.label} className="sticky top-0 z-[2] h-[20px] border-0 border-b border-r border-solid border-[#E2E3E3] bg-[#F8F9FA] text-center text-[11px] font-medium text-[#5F6368]">{letters[i]}</th>)}
      </tr>
      <tr>
        <th className="sticky top-[20px] z-[2] h-[27px] border-0 border-r border-solid border-[#E2E3E3] !border-b-2 !border-b-[#C4C7C5] bg-[#F8F9FA] text-center text-[11px] font-medium text-[#5F6368]">1</th>
        {COLS.map(c => <th key={c.label} className={`${cell} sticky top-[20px] z-[2] !border-b-2 !border-b-[#C4C7C5] bg-white text-left font-bold ${c.label === 'Run result' ? '!bg-[#F6F8FC] !text-[#5F6368]' : ''}`} title={c.label === 'Run result' ? 'Shown by this console from the latest run; not a sheet column.' : undefined}>{c.label}</th>)}
      </tr>
    </thead>
    <tbody>
      {visible.map(r => {
        const isSelected = r.row === selected, touched = r.touched?.run === latest ? r.touched?.kind : undefined;
        const tone = isSelected ? 'bg-[#E8F0FE]' : touched === 'created' ? 'bg-[#EEF8F1]' : touched === 'updated' ? 'bg-[#F7F0FE]' : 'bg-white hover:bg-[#F8F9FA]';
        return <tr key={`${r.row}-${r.event_id}`} data-demo={`row-${r.row}`} onClick={() => setSelected(r.row)} className={`cursor-pointer ${touched ? 'animate-demo-in' : ''}`}>
          <td data-demo={`focus-${r.row}`} className={`${cell} px-0 text-center text-[11px] ${isSelected ? 'bg-[#D3E3FD] font-semibold text-[#0B57D0]' : 'bg-[#F8F9FA] text-[#5F6368]'}`}>{r.row}</td>
          {COLS.map((c, i) => <td key={c.label} className={`${cell} ${tone} ${isSelected && i === 1 ? 'outline outline-2 -outline-offset-2 outline-[#1A73E8]' : ''}`}>{c.cell(r)}</td>)}
        </tr>;
      })}
      {filtered && !visible.length && <tr>
        <td className={`${cell} bg-[#F8F9FA] px-0 text-center text-[11px] text-[#5F6368]`}>·</td>
        <td colSpan={COLS.length} className={`${cell} bg-[#FFFBEB] text-[#8A4B08]`}>
          No rows match{query ? ` “${search.trim()}”` : ' these filters'}. <button type="button" onClick={clearFilters} className={`${BTN} font-semibold text-[#1A56C4] underline`}>Clear filters</button>
        </td>
      </tr>}
      {Array.from({ length: filler }, (_, i) => <tr key={`f${i}`}>
        <td className={`${cell} bg-[#F8F9FA] px-0 text-center text-[11px] text-[#5F6368]`}>{filtered ? '' : lastRow + 1 + i}</td>
        {COLS.map(c => <td key={c.label} className={`${cell} bg-white`}/>)}
      </tr>)}
    </tbody>
  </table>;

  const simpleGrid = (heads: string[], widths: number[], body: ReactNode[][]) => <table className="min-w-full table-fixed border-separate border-spacing-0" style={{ width: GUTTER + widths.reduce((sum, w) => sum + w, 0) }}>
    <colgroup><col style={{ width: GUTTER }}/>{widths.map((w, i) => <col key={i} style={{ width: w }}/>)}</colgroup>
    <thead>
      <tr><th className="sticky top-0 z-[2] h-[20px] border-0 border-b border-r border-solid border-[#E2E3E3] bg-[#F8F9FA]"/>{heads.map((h, i) => <th key={h} className="sticky top-0 z-[2] h-[20px] border-0 border-b border-r border-solid border-[#E2E3E3] bg-[#F8F9FA] text-center text-[11px] font-medium text-[#5F6368]">{letters[i]}</th>)}</tr>
      <tr><th className="sticky top-[20px] z-[2] h-[27px] border-0 border-r border-solid border-[#E2E3E3] !border-b-2 !border-b-[#C4C7C5] bg-[#F8F9FA] text-center text-[11px] font-medium text-[#5F6368]">1</th>{heads.map(h => <th key={h} className={`${cell} sticky top-[20px] z-[2] !border-b-2 !border-b-[#C4C7C5] bg-white text-left font-bold`}>{h}</th>)}</tr>
    </thead>
    <tbody>
      {body.map((cells, r) => <tr key={r}><td className={`${cell} bg-[#F8F9FA] px-0 text-center text-[11px] text-[#5F6368]`}>{r + 2}</td>{cells.map((value, i) => <td key={i} className={`${cell} bg-white`}>{value}</td>)}</tr>)}
      {Array.from({ length: Math.max(0, 19 - body.length) }, (_, i) => <tr key={`f${i}`}><td className={`${cell} bg-[#F8F9FA] px-0 text-center text-[11px] text-[#5F6368]`}>{body.length + 2 + i}</td>{heads.map(h => <td key={h} className={`${cell} bg-white`}/>)}</tr>)}
    </tbody>
  </table>;

  const checkbox = (c: Category) => <button type="button" onClick={event => { event.stopPropagation(); toggleCategory(c.id); }} aria-pressed={c.enabled} aria-label={`${c.enabled ? 'Disable' : 'Enable'} ${c.name}`}
    className={`${BTN} grid size-[14px] place-items-center rounded-[3px] border-2 border-solid ${c.enabled ? 'border-[#0F766E] !bg-[#0F766E] !text-white' : 'border-[#9AA0A6] !bg-white'}`}>{c.enabled && <Check size={10} strokeWidth={3.5}/>}</button>;

  const tabGrid: Record<Exclude<Tab, 'Events'>, () => ReactNode> = {
    Categories: () => simpleGrid(['Category id', 'Category name', 'Enabled', 'Priority', 'Min attendees', 'Keywords', 'Exclude keywords', 'Notes'], [84, 170, 66, 60, 92, 250, 200, 170],
      categories.map(c => [<span key="id" className="font-mono text-[12px]">{c.id}</span>, c.name, checkbox(c), c.priority, c.minAttendees, c.keywords, c.exclude, c.notes])),
    States: () => simpleGrid(['State name', 'State abbr', 'Priority', 'Min score', 'Min attendees', 'Max queries', 'Results per query', 'Link depth', 'Notes'], [100, 76, 60, 72, 92, 82, 112, 72, 300],
      STATES.map(s => [s.name, s.abbr, s.priority, s.minScore, s.minAttendees, s.maxQueries, s.resultsPerQuery, s.linkDepth, s.notes])),
    ScoringRules: () => simpleGrid(['Rule name', 'Weight', 'Rule type', 'Fields', 'Target', 'Values'], [130, 60, 150, 300, 60, 420],
      SCORING_RULES.map(rule => [<b key="n">{rule.name}</b>, rule.weight, <span key="t" className="font-mono text-[12px]">{rule.type}</span>, rule.fields, rule.target || '—', rule.values || '—'])),
    DiscoveryRuns: () => simpleGrid(['Run id', 'Run date', 'Category', 'State', 'Status', 'Queries', 'Saved', 'Summary'], [140, 86, 150, 48, 84, 64, 72, 460],
      runs.map(r => [<span key="id" className={`font-mono text-[12px] ${r.run_id === latest ? 'font-bold text-[#0F766E]' : ''}`}>{r.run_id}</span>, r.run_date, r.category, r.state, r.status, r.queries, r.saved, r.summary])),
  };

  const formula = tab !== 'Events' ? { ref: 'A1', value: tab } : selectedRow ? { ref: `B${selectedRow.row}`, value: selectedRow.event_name } : { ref: 'A1', value: 'Status' };

  const tabBar = <nav className={`flex shrink-0 items-stretch gap-0.5 overflow-x-auto border-0 border-t border-solid border-[#E2E3E3] bg-[#F8F9FA] px-2 [scrollbar-width:none] ${compact ? 'h-10' : 'h-9'}`}>
    {TABS.map(t => <button key={t} type="button" data-demo={`tab-${t}`} onClick={() => { setTab(t); setSelected(null); setGridEnd(false); }}
      className={`${BTN} shrink-0 whitespace-nowrap px-3 text-[12.5px] ${tab === t ? '!bg-white font-semibold !text-[#0F766E] shadow-[inset_0_2px_0_#0F766E]' : '!text-[#5F6368] hover:!bg-[#EEF0F2]'}`}>{t}</button>)}
  </nav>;

  const toolbar = <div className="flex shrink-0 flex-wrap items-center gap-2 border-0 border-b border-solid border-[#E2E3E3] bg-white px-3 py-1.5">
    <label className="flex h-8 min-w-0 flex-1 items-center gap-1.5 rounded-md border border-solid border-[#D0D5DD] bg-white px-2 focus-within:border-[#0F766E]">
      <Search size={13} className="shrink-0 text-[#98A2B3]"/>
      <input data-demo="search" value={search} onChange={event => setSearch(event.target.value)} placeholder={compact ? 'Search…' : 'Search events, cities, sources…'} aria-label="Search the Events sheet"
        className="min-w-0 flex-1 border-0 bg-transparent p-0 text-[13px] text-[#1F2937] outline-none placeholder:text-[#8A93A3]"/>
      {search && <button type="button" onClick={() => setSearch('')} aria-label="Clear search" className={`${BTN} text-[#98A2B3]`}><X size={12}/></button>}
    </label>
    <select data-demo="status-filter" aria-label="Filter by status" value={statusFilter} onChange={event => setStatusFilter(event.target.value as 'All' | Status)} className={`${SELECT} !h-8 !w-[142px]`}>
      <option value="All">All statuses</option>
      {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
    </select>
    {changedOnly && <button type="button" data-demo="clear-changes" onClick={() => setChangedOnly(false)} className={`${BTN} flex h-8 items-center gap-1 rounded-full !bg-[#F1E6FD] px-3 text-[12px] font-semibold !text-[#7B2CBF]`}>
      Changed by {latest?.slice(-2) ? `run ${latest.slice(-2)}` : 'last run'}<X size={11}/>
    </button>}
  </div>;

  const sheetHead = <div className="flex shrink-0 items-center gap-2 border-0 border-b border-solid border-[#E2E3E3] bg-white px-3 py-2">
    <span className="grid size-7 place-items-center rounded-md bg-[#E6F4EA] text-[#188038]"><FileSpreadsheet size={16}/></span>
    <span className="flex min-w-0 flex-col">
      <span className="truncate text-[14px] font-semibold text-[#202124]">EPulse Events <span className="font-normal text-[#80868B]">· sample sheet</span></span>
      <span className="truncate text-[12px] text-[#6F757B]">{shownRows.length} events · {running ? 'agent is writing…' : latest ? `last write ${latest}` : 'tabs: Events, Categories, States, ScoringRules, DiscoveryRuns'}</span>
    </span>
    {running && <Loader2 size={13} className="ml-auto animate-spin text-[#0F766E]"/>}
  </div>;

  // ─── Drawer ───────────────────────────────────────────────────────────────
  const drawer = selectedRow && <aside data-demo="drawer" aria-label={`Row ${selectedRow.row} details`}
    className={`absolute z-20 flex animate-demo-in flex-col border-0 border-l border-solid border-[#E4E7EC] bg-white shadow-[-12px_0_32px_rgba(16,24,40,0.12)] ${compact ? 'inset-0' : 'bottom-0 right-0 top-0 w-[440px]'}`}>
    <div className="flex shrink-0 items-start gap-2 border-0 border-b border-solid border-[#F2F4F7] px-4 py-3">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2"><StatusBadge status={selectedRow.status}/><span className="font-mono text-[12px] text-[#667085]">{selectedRow.event_id} · row {selectedRow.row}</span></div>
        <h3 className="m-0 mt-1.5 text-[16.5px] font-semibold leading-snug tracking-normal text-[#101828]">{selectedRow.event_name}</h3>
        <p className="m-0 mt-0.5 text-[12.5px] text-[#667085]">{selectedRow.category} · {selectedRow.city}, {selectedRow.state} · {selectedRow.start_date}{isUnknown(selectedRow.end_date) ? '' : ` → ${selectedRow.end_date}`}</p>
      </div>
      <button type="button" data-demo="drawer-close" onClick={() => setSelected(null)} aria-label="Close row details" className={`${BTN} grid size-8 shrink-0 place-items-center rounded-md !text-[#667085] hover:!bg-[#F2F4F7]`}><X size={16}/></button>
    </div>
    <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
      <div className="grid grid-cols-[1fr_1.3fr_1fr] gap-2">
        <div className="rounded-lg bg-[#F7F8FA] px-2.5 py-2"><div className="text-[12px] font-semibold text-[#667085]">Score</div><div className="text-[20px] font-bold leading-tight text-[#101828]">{selectedRow.score}<span className="text-[12px] font-medium text-[#7C8596]">/100</span></div><div className="text-[12px] text-[#667085]">{selectedRow.priority}</div></div>
        <div className="rounded-lg bg-[#F7F8FA] px-2.5 py-2"><div className="text-[12px] font-semibold text-[#667085]">Recommendation</div><div className="mt-0.5 text-[15px] font-semibold leading-tight text-[#101828]">{selectedRow.recommendation}</div><div className="mt-0.5 text-[12px] text-[#667085]">≥70 save · ≥50 review</div></div>
        <div className="rounded-lg bg-[#F7F8FA] px-2.5 py-2"><div className="text-[12px] font-semibold text-[#667085]">Confidence</div><div className={`mt-0.5 text-[15px] font-semibold leading-tight ${CONF_STYLE[selectedRow.confidence]}`}>{selectedRow.confidence}</div><div className="mt-0.5 text-[12px] text-[#667085]">checked {shortDate(selectedRow.last_checked)}</div></div>
      </div>

      {selectedRow.touched?.run === latest && selectedRow.touched && <div className={`mt-3 rounded-lg border border-solid p-2.5 text-[12.5px] leading-[1.45] ${selectedRow.touched.kind === 'updated' ? 'border-[#E2CCFA] bg-[#FAF5FF] text-[#5B21B6]' : 'border-[#BFE5CC] bg-[#F0FBF4] text-[#065F46]'}`}>
        <div className="flex items-center gap-1.5 font-semibold"><GitMerge size={14}/>{selectedRow.touched.kind === 'updated' ? `Duplicate found · row updated by ${latest}` : `Added by ${latest}`}</div>
        <p className="m-0 mt-1">{selectedRow.touched.kind === 'updated'
          ? <>{selectedRow.touched.dedupe?.reason} Match {Math.round(selectedRow.touched.dedupe?.score ?? 0)}. Filled {selectedRow.touched.changed.length ? selectedRow.touched.changed.map(header).join(', ') : 'no new fields'}; kept the stronger confidence.</>
          : <>No duplicate. {selectedRow.touched.dedupe?.reason}{selectedRow.touched.dedupe?.row ? ` Closest: row ${selectedRow.touched.dedupe.row} at ${Math.round(selectedRow.touched.dedupe.score)}%.` : ''}</>}</p>
      </div>}

      {/* The Phase 1 boundary reads first; the walkthrough's cursor rests on the status control below it, never on the sentence. */}
      <div className="mt-3 rounded-lg border border-solid border-[#F3D9A4] bg-[#FFFBF2] p-3">
        <p className="m-0 flex gap-2 text-[12.5px] leading-[1.45] text-[#667085]"><Lock size={14} className="mt-0.5 shrink-0 text-[#B06000]"/>
          <span><b className="text-[#344054]">Phase 1 is discovery and review only.</b> The agent never approves events, books booths, pays or contacts organisers; Approved, Booked and Paid are not valid statuses here.</span></p>
        <div data-demo="boundary" className="mt-2.5 flex items-center gap-2">
          <span className="text-[12.5px] font-semibold text-[#344054]">Review status</span>
          <select data-demo="drawer-status" aria-label="Review status" value={selectedRow.status} disabled={running} onChange={event => setStatus(selectedRow.row, event.target.value as Status)} className={`${SELECT} !h-8 !w-auto flex-1`}>
            {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>

      <h4 className="m-0 mt-4 text-[12px] font-bold uppercase tracking-[0.08em] text-[#475467]">Evidence</h4>
      <div className="mt-1.5 flex flex-col gap-3">
        {selectedRow.evidence.map((e, i) => <figure key={e.url} className="m-0 rounded-lg border-0 border-l-[3px] border-solid border-[#0F766E] bg-[#F7F8FA] px-3 py-2">
          <blockquote className="m-0 flex gap-1.5 text-[12.5px] leading-[1.5] text-[#344054]"><Quote size={12} className="mt-1 shrink-0 text-[#98A2B3]"/>{e.quote}</blockquote>
          {/* Full-width line: the walkthrough points past the end of the short source URL, clear of the quote. */}
          <figcaption data-demo={i === 0 ? 'evidence' : undefined} className="mt-1 truncate font-mono text-[12px] text-[#1A56C4]">{e.url.replace(/^https?:\/\//, '')}</figcaption>
        </figure>)}
      </div>

      {selectedRow.warnings.length > 0 && <p className="m-0 mt-2 text-[12px] text-[#B06000]">Validation warnings: {selectedRow.warnings.join(' · ')}</p>}

      <h4 className="m-0 mt-4 text-[12px] font-bold uppercase tracking-[0.08em] text-[#475467]">Score breakdown</h4>
      <ul className="m-0 mt-1.5 flex list-none flex-col gap-2 p-0">
        {selectedRow.breakdown.map(rule => <li key={rule.name} className="text-[12.5px]">
          <div className="flex items-center gap-2"><span className="font-medium text-[#344054]">{rule.name}</span><span className="text-[12px] text-[#7C8596]">weight {rule.weight}</span><span className="ml-auto font-mono text-[12.5px] font-semibold text-[#101828]">{rule.weighted.toFixed(1)}</span></div>
          <div className="mt-1 h-1 overflow-hidden rounded-full bg-[#F2F4F7]"><div className="h-full rounded-full bg-[#0F766E]" style={{ width: `${rule.raw}%` }}/></div>
          <div className="mt-0.5 text-[12px] text-[#667085]">{rule.reason}</div>
        </li>)}
      </ul>

      <h4 className="m-0 mt-4 text-[12px] font-bold uppercase tracking-[0.08em] text-[#475467]">Extracted fields</h4>
      <dl className="m-0 mt-1.5 grid grid-cols-[132px_1fr] overflow-hidden rounded-lg border border-solid border-[#E4E7EC] text-[12.5px]">
        {(['category', 'event_name', 'website', 'start_date', 'end_date', 'city', 'state', 'venue', 'attendee_estimate', 'exhibitor_available', 'booth_cost', 'sponsorship_cost', 'prospectus_url', 'registration_url', 'contact_email', 'source_url', 'notes'] as const).map(key => <div key={key} className="contents">
          <dt className="border-0 border-b border-solid border-[#F2F4F7] bg-[#F9FAFB] px-2 py-1 text-[#667085]">{header(key)}</dt>
          <dd className={`m-0 break-words border-0 border-b border-solid border-[#F2F4F7] px-2 py-1 ${isUnknown(selectedRow[key]) ? 'italic text-[#98A2B3]' : 'text-[#1F2937]'} ${key.endsWith('url') || key === 'website' || key === 'contact_email' ? 'font-mono text-[12px]' : ''}`}>{selectedRow[key]}</dd>
        </div>)}
      </dl>
      <p className="m-0 mb-1 mt-2 text-[12px] text-[#7C8596]">Missing values stay “Unknown”; nothing is guessed. Every saved event keeps its source URL.</p>
    </div>
  </aside>;

  // ─── Compact sheet: one card per row ──────────────────────────────────────
  const cardList = tab === 'Events' ? <div key="Events" className="min-h-0 flex-1 overflow-y-auto bg-[#F7F8FA] p-2.5">
    <div className="flex flex-col gap-2">
      {visible.map(r => {
        const touched = r.touched?.run === latest ? r.touched?.kind : undefined;
        return <div key={`${r.row}-${r.event_id}`} role="button" tabIndex={0} data-demo={`row-${r.row}`} onClick={() => setSelected(r.row)} onKeyDown={event => { if (event.key === 'Enter') setSelected(r.row); }}
          className={`cursor-pointer rounded-lg border border-solid bg-white p-3 ${touched === 'updated' ? 'animate-demo-in border-[#D8B4FE]' : touched === 'created' ? 'animate-demo-in border-[#A6E3C8]' : 'border-[#E4E7EC]'}`}>
          <div className="flex items-center gap-2"><span className="font-mono text-[12px] text-[#7C8596]">row {r.row}</span><StatusBadge status={r.status}/><span className="ml-auto font-mono text-[14px] font-bold text-[#101828]">{r.score}</span></div>
          <div className="mt-1 text-[14.5px] font-semibold leading-snug text-[#101828]">{r.event_name}</div>
          <div className="mt-0.5 text-[13px] text-[#667085]">{r.start_date} · {r.city}, {r.state} · <span className={`font-semibold ${CONF_STYLE[r.confidence]}`}>{r.confidence}</span></div>
          <div className="mt-1 truncate font-mono text-[12px] text-[#1A56C4]">{r.source_url.replace(/^https?:\/\//, '')}</div>
          {touched && <div data-demo={`focus-${r.row}`} className="mt-1.5"><RunResult row={r} latest={latest}/></div>}
        </div>;
      })}
      {filtered && !visible.length && <p className="m-0 rounded-lg bg-[#FFFBEB] p-3 text-[13px] text-[#8A4B08]">No rows match{query ? ` “${search.trim()}”` : ' these filters'}. <button type="button" onClick={clearFilters} className={`${BTN} font-semibold text-[#1A56C4] underline`}>Clear filters</button></p>}
    </div>
  </div> : <div key={tab} className="relative flex min-h-0 flex-1 flex-col bg-[#F7F8FA] p-2.5">
    {/* Its own scroller: each tab opens at row 1 with the column letters and names pinned. */}
    <div onScroll={event => { const el = event.currentTarget; setGridEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 4); }}
      className="min-h-0 flex-1 overflow-auto rounded-lg border border-solid border-[#E2E3E3] bg-white">{tabGrid[tab]()}</div>
    <span aria-hidden="true" className={`pointer-events-none absolute bottom-[11px] right-[11px] top-[11px] w-10 rounded-r-lg bg-[linear-gradient(to_left,rgba(255,255,255,.95),rgba(255,255,255,0))] transition-opacity duration-300 ${gridEnd ? 'opacity-0' : 'opacity-100'}`}/>
  </div>;

  return <div className={`relative flex h-full flex-col overflow-hidden bg-white text-[#1F2937] ${FONT}`}>
    <header className="flex h-12 shrink-0 items-center gap-2.5 bg-[#0B3B36] px-3 text-white">
      <span className="grid size-7 place-items-center rounded-md bg-[#14B8A6] text-[12px] font-black text-[#042F2C]">EP</span>
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="text-[14px] font-semibold">EPulse <span className="font-normal text-[#99D6CC]">Event Discovery</span></span>
        {!compact && <span className="text-[12px] text-[#A9DDD4]">Operator console · discovery agent</span>}
      </span>
      <span className="ml-1 flex items-center gap-1 whitespace-nowrap rounded-full bg-[#FDE68A] px-2.5 py-0.5 text-[12px] font-semibold text-[#713F12]"><Lock size={11}/>{compact ? 'Phase 1 · review only' : 'Phase 1 · discover and review only'}</span>
      {!compact && <span className="ml-auto flex items-center gap-3 text-[12px] text-[#A9DDD4]">
        <span className="flex items-center gap-1.5"><span className={`size-1.5 rounded-full ${running ? 'animate-pulse bg-[#5EEAD4]' : 'bg-[#99D6CC]'}`}/>{running ? `Running ${run?.category.name} · ${run?.state.abbr}` : 'Agent idle'}</span>
        <span className="rounded border border-solid border-[#1F5C55] px-1.5 py-0.5">Sample pages · no network</span>
      </span>}
    </header>

    {compact && <div className="flex shrink-0 gap-1 border-0 border-b border-solid border-[#E4E7EC] bg-white p-1.5">
      {(['run', 'sheet'] as const).map(v => <button key={v} type="button" data-demo={`view-${v}`} onClick={() => setView(v)}
        className={`${BTN} flex h-9 flex-1 items-center justify-center gap-1.5 rounded-md text-[13px] font-semibold ${view === v ? '!bg-[#E6F4F1] !text-[#0F766E]' : '!text-[#667085]'}`}>
        {v === 'run' ? <><Play size={12}/>Run{running ? <Loader2 size={11} className="animate-spin"/> : null}</> : <><FileSpreadsheet size={12}/>Sheet · {shownRows.length}</>}
      </button>)}
    </div>}

    {compact ? <div className="flex min-h-0 flex-1 flex-col">
      {view === 'run' ? runPanel : <>{tab === 'Events' && toolbar}{cardList}{tabBar}</>}
    </div> : <div className="flex min-h-0 flex-1">
      <div className="flex w-[300px] shrink-0 flex-col border-0 border-r border-solid border-[#E4E7EC]">{runPanel}</div>
      <div className="relative flex min-w-0 flex-1 flex-col">
        {sheetHead}
        {tab === 'Events' && toolbar}
        <div className="flex h-7 shrink-0 items-center border-0 border-b border-solid border-[#E2E3E3] bg-white text-[12.5px]">
          <span className="flex h-full w-[64px] items-center justify-center border-0 border-r border-solid border-[#E2E3E3] font-mono text-[12px] text-[#5F6368]">{formula.ref}</span>
          <span className="px-2 font-serif text-[13px] italic text-[#9AA0A6]">fx</span>
          <span className="truncate text-[#202124]">{formula.value}</span>
        </div>
        <div className="min-h-0 flex-1 overflow-auto bg-white">{tab === 'Events' ? eventsGrid : tabGrid[tab]()}</div>
        {tabBar}
        {drawer}
      </div>
    </div>}
    {compact && drawer}

    {notice && <div className="pointer-events-none absolute bottom-12 left-1/2 z-30 w-max max-w-[88%] -translate-x-1/2 animate-demo-pop rounded-full bg-[#101828] px-4 py-2 text-center text-[12.5px] text-white shadow-lg">{notice}</div>}
  </div>;
}
