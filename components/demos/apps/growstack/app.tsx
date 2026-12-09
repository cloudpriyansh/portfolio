'use client';

// Growstack AI Chat, rebuilt from the source screen (GrowStackAI-Frontend/app/app/
// ai-studio/ai-chat/components/EnhancedChatComponent.tsx, EnhancedDataTable.tsx and
// ai-studio/Navbar.tsx): floating white navbar, #EBF0F6 band with a 60px bottom
// radius, the natural-language search bar with its green send button, 2x2 prompt
// pills, Filters / Queries tabs, Companies / Contacts filter cards, filter pills with
// Apply, Total / Net New / Saved counts and the green-header results table.
// Priyansh built the Python service behind this screen, not the screen itself, so
// the right-hand panel is a demo annotation of what that service does with each
// request. Data and replies come from ./engine (sample data, no network).
import { memo, useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type MutableRefObject } from 'react';
import {
  Bell, Bookmark, Bot, Building2, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, CircleCheck, CircleX, Coins, Database, Download,
  House, Info, ListFilter, Loader2, MessageSquareText, Minus, Phone, Plus, Search, Send, SlidersHorizontal, Sparkles, Users, Workflow, X,
} from 'lucide-react';
import { useStageLayout, useStagePaused } from '../../stage/stage';
import { fastForward } from '../../stage/autopilot';
import { COUNTRIES, INITIAL_SAVED, initials, logoTone, type Company } from './data';
import {
  FILTER_KEYS, FILTER_META, PANEL_KEYS, STARTERS, activeKeys, extract, extractedToast, filterObject, prettyJson, preview, relaxations, resolveType, shown, sqlPreview, toCsv,
  type DataType, type Extraction, type FilterKey, type Filters, type Panel, type Row, type View,
} from './engine';

const FONT = '[font-family:Poppins,var(--sans),system-ui,sans-serif]';
// Zero-specificity margin reset, so mt-*/mb-* on p/h3/h4 still win.
const RESET = '[:where(&)_p]:m-0 [:where(&)_h3]:m-0 [:where(&)_h4]:m-0';
// Fast-forwarding to a chapter counts as reduced motion, so the app's own timers finish at once.
const reducedMotion = () => typeof window !== 'undefined' && (fastForward.on || matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'paused');

type Phase = 'idle' | 'extracting' | 'extracted' | 'rejected' | 'nofilters' | 'loading' | 'results';
type Step = { id: string; node: string; title: string; detail?: string; code?: string; tone?: 'ok' | 'warn' | 'reject' };
type Toast = { id: number; text: string; short?: string; tone: 'success' | 'error' | 'info' };
type SavedSearch = { id: string; name: string; date: string; filters: Filters; dataType: DataType };
type ExportState = { stage: 'confirm' | 'working' | 'done'; ids: string[]; type: DataType };
type PanelState = { panel: Panel; left: number; top: number; caret: number };
type Job = { fn: () => void; left: number; start: number; group: 'flow' | 'toast'; handle?: number };

const NAV = [[House, 'Home'], [MessageSquareText, 'AI Chat'], [Bot, 'AI Agents'], [Workflow, 'AI workflows'], [Phone, 'Voice Calling']] as const;
const STARTER_ICONS = [Coins, Building2, Users, Users];
const PANELS: { group: 'Companies' | 'Contacts'; cards: { name: string; panel: Panel }[] }[] = [
  { group: 'Companies', cards: [{ name: 'Overview', panel: 'Companies:Overview' }, { name: 'Financials', panel: 'Companies:Financials' }, { name: 'Company Stats', panel: 'Companies:Company Stats' }, { name: 'Intent', panel: 'Companies:Intent' }] },
  { group: 'Contacts', cards: [{ name: 'Overview', panel: 'Contacts:Overview' }] },
];
// Where a filter panel opens when it is not opened from its card (the "No data yet" buttons).
const PANEL_HOME: Record<'Companies' | 'Contacts', Omit<PanelState, 'panel'>> = { Companies: { left: 174, top: 50, caret: 22 }, Contacts: { left: 174, top: 102, caret: 22 } };
const nounOf = (n: number, type: string) => n === 1 ? (type === 'companies' ? 'company' : 'contact') : type;
const countOf = (n: number, type: string) => `${n} ${nounOf(n, type)}`;
const WORKFLOWS = ['Outbound email sequence', 'CRM enrichment', 'LinkedIn warm-up'];
const SAMPLE_SEARCHES: SavedSearch[] = [
  { id: 's1', name: 'US financial services companies', date: 'Nov 18, 2026', filters: { industries: ['Financial Services'], country: ['US'] }, dataType: 'companies' },
  { id: 's2', name: 'UK & DE software, Series A-C', date: 'Nov 27, 2026', filters: { industries: ['Software Development'], country: ['GB', 'DE'], funding: ['Series A', 'Series B', 'Series C'] }, dataType: 'companies' },
];
// Short questions the no-filters state offers instead (both extract filters).
const SUGGESTIONS = ['Software companies in the US with 51-200 employees', 'HR managers in the United States'];
const ROW_H = 46;      // desktop table row: two text lines and a 32px mark
const PHONE_PAGE = 3;  // phone result cards that fit above the pager without scrolling
const CODE_WIDTH = 37; // characters per line in the panel's code card
const trimWords = (text: string, max: number) => text.length <= max ? text : `${text.slice(0, max).replace(/[\s,.;:–-]+\S*$/, '')}…`;
const companyMeta = (company: Company) => `Founded ${company.founded}${company.funding ? ` · ${company.funding}` : ''}`;
const placeOf = (company: Company) => company.country === 'US' ? company.city : `${company.city}, ${COUNTRIES[company.country]}`;

/** Starts one held timer; the list drops it once it fires. */
function armJob(list: MutableRefObject<Job[]>, job: Job) {
  job.start = performance.now();
  job.handle = window.setTimeout(() => { list.current = list.current.filter(item => item !== job); job.fn(); }, job.left);
}

/** Scrolls a panel's own scroll area so `item` is in view (never the page). `start` puts its top edge at the top when it fits. */
function revealIn(box: HTMLElement, item: HTMLElement, pad = 12, start = false) {
  const boxRect = box.getBoundingClientRect();
  const scale = boxRect.height / box.offsetHeight || 1;
  const top = (item.getBoundingClientRect().top - boxRect.top) / scale + box.scrollTop;
  const bottom = top + item.offsetHeight;
  let target = box.scrollTop;
  const hidden = top < box.scrollTop + pad || bottom > box.scrollTop + box.clientHeight - pad;
  if (top < box.scrollTop + pad || (start && hidden && item.offsetHeight <= box.clientHeight - pad * 2)) target = top - pad;
  else if (bottom > box.scrollTop + box.clientHeight - pad) target = Math.min(top - pad, bottom + pad - box.clientHeight);
  if (Math.abs(target - box.scrollTop) > 2) box.scrollTo({ top: Math.max(0, target), behavior: reducedMotion() ? 'auto' : 'smooth' });
}

function Mark({ name, size = 32, round = false }: { name: string; size?: number; round?: boolean }) {
  const tone = logoTone(name);
  return <span className={`grid shrink-0 place-items-center font-semibold ${round ? 'rounded-full' : size >= 30 ? 'rounded-[9px]' : 'rounded-[6px]'}`}
    style={{ width: size, height: size, background: tone.bg, color: tone.fg, fontSize: Math.max(12, size * .36) }} aria-hidden="true">{initials(name)}</span>;
}

function Dots() {
  return <span className="inline-flex items-center gap-1" aria-hidden="true">{[0, 1, 2].map(i => <span key={i} className="size-1.5 animate-bounce rounded-full bg-white" style={{ animationDelay: `${i * .15}s` }}/>)}</span>;
}

type Preset = { text: string; n: number };

// The question box keeps its own state so typing re-renders only this bar.
const SearchBar = memo(function SearchBar({ compact, busy, extracting, preset, onSend }: { compact: boolean; busy: boolean; extracting: boolean; preset: Preset; onSend: (text: string) => void }) {
  const [value, setValue] = useState('');
  useEffect(() => { if (preset.n) setValue(preset.text); }, [preset]);
  return <form data-spot="search" onSubmit={event => { event.preventDefault(); onSend(value); }} className={`flex items-center rounded-[10px] border border-[#E8E8E8] bg-white py-1.5 pr-1.5 shadow-[0_2.8px_2.2px_rgba(0,0,0,.02),0_6.7px_5.3px_rgba(0,0,0,.028),0_12.5px_10px_rgba(0,0,0,.035),0_22.3px_17.9px_rgba(0,0,0,.042),0_41.8px_33.4px_rgba(0,0,0,.05),0_100px_80px_rgba(0,0,0,.07)] ${compact ? 'h-[50px] pl-3.5' : 'h-[58px] pl-5'}`}>
    <Sparkles size={compact ? 20 : 24} className="shrink-0 text-[#2DA771]" fill="#2DA77133" aria-hidden="true"/>
    <label htmlFor="gs-search" className="sr-only">Ask Growstack a question</label>
    <input id="gs-search" data-demo="search" value={value} onChange={event => setValue(event.target.value.slice(0, 200))} disabled={busy} autoComplete="off"
      placeholder="Search for companies, investors, and more"
      className={`mr-2 min-w-0 flex-1 border-0 bg-transparent text-black outline-none placeholder:text-black/40 disabled:opacity-60 ${compact ? 'ml-2.5 text-[13.5px]' : 'ml-4 text-[15px]'}`}/>
    <button type="submit" data-demo="send" disabled={busy || !value.trim()} aria-label="Send question"
      className={`grid shrink-0 cursor-pointer place-items-center rounded-[15px] border-0 bg-[#2DA771] text-white shadow-[0_4px_8px_rgba(45,167,113,.3)] transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 ${compact ? 'h-[38px] w-[44px]' : 'h-[46px] w-[54px]'}`}>
      {extracting ? <Dots/> : <Send size={compact ? 16 : 18} aria-hidden="true"/>}
    </button>
  </form>;
});

export default function GrowstackApp() {
  const { compact } = useStageLayout();
  const paused = useStagePaused();
  const [preset, setPreset] = useState<Preset>({ text: '', n: 0 });
  const fill = (text: string) => setPreset(current => ({ text, n: current.n + 1 }));
  const [question, setQuestion] = useState('');
  const [phase, setPhase] = useState<Phase>('idle');
  const [filters, setFilters] = useState<Filters>({});
  const [dataType, setDataType] = useState<DataType>('companies');
  const [applied, setApplied] = useState<{ filters: Filters; dataType: DataType } | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saved, setSaved] = useState<Set<string>>(() => new Set(INITIAL_SAVED));
  const [view, setView] = useState<View>('total');
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [page, setPage] = useState(0);
  const [tableSearch, setTableSearch] = useState('');
  const [tab, setTab] = useState<'filters' | 'queries'>('filters');
  const [panel, setPanel] = useState<PanelState | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [trace, setTrace] = useState<Step[]>([]);
  const [traceShown, setTraceShown] = useState(0);
  const [showSql, setShowSql] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const [searches, setSearches] = useState<SavedSearch[]>(SAMPLE_SEARCHES);
  const [savedOpen, setSavedOpen] = useState(false);
  const [workflowOpen, setWorkflowOpen] = useState(false);
  const [saveDialog, setSaveDialog] = useState<string | null>(null);
  const [exporting, setExporting] = useState<ExportState | null>(null);
  const [mview, setMview] = useState<'results' | 'filters' | 'backend'>('filters');
  const [draftKey, setDraftKey] = useState<FilterKey | null>(null);
  const [draftValue, setDraftValue] = useState<string | null>(null);
  const [fit, setFit] = useState(6);
  const jobs = useRef<Job[]>([]);
  const pausedRef = useRef(paused);
  const traceBox = useRef<HTMLDivElement>(null);
  const phoneMain = useRef<HTMLElement>(null);
  const codeRef = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const compactRef = useRef(compact);
  compactRef.current = compact;

  // ------- timers that hold while the walkthrough is paused -------
  const later = (ms: number, fn: () => void, group: Job['group'] = 'flow') => {
    const job: Job = { fn, left: ms, start: 0, group };
    jobs.current.push(job);
    if (!pausedRef.current) armJob(jobs, job);
  };
  const clearTimers = (group: Job['group'] = 'flow') => {
    jobs.current = jobs.current.filter(job => { if (job.group !== group) return true; clearTimeout(job.handle); return false; });
  };
  useEffect(() => {
    pausedRef.current = paused;
    for (const job of jobs.current) {
      if (paused && job.handle !== undefined) { clearTimeout(job.handle); job.handle = undefined; job.left = Math.max(0, job.left - (performance.now() - job.start)); }
      else if (!paused && job.handle === undefined) armJob(jobs, job);
    }
  }, [paused]);
  useEffect(() => () => { jobs.current.forEach(job => clearTimeout(job.handle)); jobs.current = []; }, []);

  const notify = (text: string, tone: Toast['tone'] = 'success', short?: string) => {
    clearTimers('toast');
    // The service's own message starts with a check mark; the toast already shows one.
    setToast({ id: Date.now(), text: text.replace(/^✓\s*/, ''), short, tone });
    later(tone === 'success' ? 4200 : 5200, () => setToast(null), 'toast');
  };
  const addStep = (step: Omit<Step, 'id'>) => {
    setTrace(list => { const next = [...list, { ...step, id: `${list.length}-${step.node}` }]; setTraceShown(next.length); return next; });
  };

  // ------- the request lifecycle -------
  const send = (raw: string) => {
    const text = raw.trim().slice(0, 200);
    if (!text || phase === 'extracting' || phase === 'loading') return;
    clearTimers(); clearTimers('toast'); setToast(null);
    const result: Extraction = extract(text);
    const keys = activeKeys(result.filters);
    setQuestion(text); setPhase('extracting'); setApplied(null); setFilters({}); setSelected(new Set()); setPanel(null);
    setView('total'); setPage(0); setTableSearch(''); setDirty(false); setSavedOpen(false); setWorkflowOpen(false); setShowSql(false);
    const steps: Step[] = [
      { id: 'q', node: 'POST /chat/filter-extract-only', title: 'Question received', detail: `“${text}”` },
      { id: 'i', node: 'intent_classifier', title: result.intent === 'data_query' ? 'Classified as a business data query' : 'Not a business data query', detail: result.intent === 'data_query' ? 'data_query → agent' : 'non_business → reject', tone: result.intent === 'data_query' ? 'ok' : 'reject' },
      ...result.tools.map((tool, index): Step => ({ id: `t${index}`, node: `agent → ${tool.name}`, title: `${tool.name}("${tool.arg}")`, detail: tool.result.length ? tool.result.join(' · ') : 'No matching values in the index', tone: tool.result.length ? 'ok' : 'warn' })),
      result.intent === 'non_business'
        ? { id: 'o', node: 'reject', title: 'Rejected before the agent ran', detail: result.message, tone: 'reject' }
        : keys.length
          ? { id: 'o', node: 'output', title: `filter_object · ${keys.length} filter${keys.length === 1 ? '' : 's'}`, code: prettyJson(filterObject(result.filters, result.dataType), CODE_WIDTH) }
          : { id: 'o', node: 'output', title: 'Empty filter_object', detail: 'No industry, location, size, funding, intent or role could be extracted.', tone: 'warn' },
    ];
    setTrace(steps); setTraceShown(1);
    // On a phone the backend tab is where the work is visible while the question is classified.
    if (compactRef.current) setMview('backend');
    const instant = reducedMotion(), gap = instant ? 0 : 320;
    steps.forEach((_, index) => { if (index) later(index * gap, () => setTraceShown(index + 1)); });
    later(instant ? 0 : steps.length * gap + 180, () => {
      if (result.intent === 'non_business') { setPhase('rejected'); notify(result.message ?? '', 'error'); return; }
      // Holding the backend tab a moment lets the finished trace be read before the filters take over.
      const toFilters = (then?: () => void) => { if (!compactRef.current) { then?.(); return; } later(instant ? 0 : 1100, () => { setMview(current => current === 'backend' ? 'filters' : current); then?.(); }); };
      if (!keys.length) { setPhase('nofilters'); toFilters(); return; }
      setFilters(result.filters); setDataType(result.dataType); setTab('filters'); setExpanded(false); setDirty(true); setPhase('extracted');
      toFilters(() => notify(extractedToast(result.filters), 'success', `${keys.length} filter${keys.length === 1 ? '' : 's'} extracted. Tap Apply to preview.`));
    });
  };

  const runPreview = (nextFilters: Filters, nextType: DataType, note?: Omit<Step, 'id'>) => {
    if (!activeKeys(nextFilters).length) { setApplied(null); setPhase(question ? 'extracted' : 'idle'); return; }
    clearTimers();
    // The "click Apply" hint is stale once a preview runs.
    clearTimers('toast'); setToast(null);
    setPanel(null); setPhase('loading'); setSelected(new Set()); setPage(0); setView('total'); setTableSearch('');
    if (note) addStep(note);
    later(reducedMotion() ? 0 : 750, () => {
      const result = preview(nextFilters, nextType, saved);
      setApplied({ filters: nextFilters, dataType: nextType }); setDirty(false); setPhase('results'); setExpanded(true);
      addStep({ node: 'POST /preview/total', title: `ClickHouse preview · ${result.dataType}`, detail: result.total ? `${result.total} total · ${result.netNew} net new · ${result.saved} saved` : 'No rows. Filter relaxation suggests what to loosen.', tone: result.total ? 'ok' : 'warn' });
      if (compactRef.current) setMview('results');
    });
  };
  const apply = () => runPreview(filters, dataType);
  const sendRef = useRef(send);
  sendRef.current = send;
  const onSend = useCallback((text: string) => sendRef.current(text), []);

  // ------- derived results -------
  const result = useMemo(() => applied ? preview(applied.filters, applied.dataType, saved) : null, [applied, saved]);
  const viewRows = useMemo(() => {
    if (!result) return [];
    const byView = result.rows.filter(row => view === 'total' || (view === 'saved' ? row.saved : !row.saved));
    const needle = tableSearch.trim().toLowerCase();
    return needle ? byView.filter(row => JSON.stringify(row.kind === 'contact' ? [row.contact.name, row.contact.title, row.company.name] : [row.company.name, row.company.industry, row.company.city]).toLowerCase().includes(needle)) : byView;
  }, [result, view, tableSearch]);
  // A page is exactly what fits: the table measures its own box, the phone list is fixed.
  // A last page that would be less than half full is evened out (7 rows at 6 a page: 4 + 3).
  const perPage = compact ? PHONE_PAGE : fit;
  const pageSize = (() => {
    const n = viewRows.length, rest = n % perPage;
    if (n <= perPage || !rest || rest >= Math.ceil(perPage / 2)) return perPage;
    return Math.ceil(n / Math.ceil(n / perPage));
  })();
  const pages = Math.max(1, Math.ceil(viewRows.length / pageSize));
  const safePage = Math.min(page, pages - 1);
  const pageRows = viewRows.slice(safePage * pageSize, safePage * pageSize + pageSize);
  const relax = useMemo(() => applied && result && !result.total ? relaxations(applied.filters, applied.dataType, saved) : [], [applied, result, saved]);
  const typeLabel = (result?.dataType ?? resolveType(filters, dataType)) === 'contacts' ? 'contacts' : 'companies';
  const filterCount = activeKeys(filters).length;
  const sqlFilters = applied?.filters ?? filters;
  const sqlType = applied?.dataType ?? resolveType(filters, dataType);
  const sqlReady = activeKeys(sqlFilters).length > 0;
  const sqlOn = showSql && sqlReady;
  const hasCode = trace.slice(0, traceShown).some(step => step.code);

  // Re-measure when rows first appear (the empty state has no data row to measure).
  const hasResult = Boolean(result);
  useEffect(() => {
    const box = scroller.current;
    if (compact || !box) return;
    const measure = () => {
      const head = box.querySelector<HTMLElement>('thead')?.offsetHeight ?? 35;
      const row = box.querySelector<HTMLElement>('tbody tr[data-row]')?.offsetHeight || ROW_H;
      setFit(Math.max(1, Math.floor((box.clientHeight - head) / row)));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, [compact, hasResult]);
  // Each phone tab starts at its top.
  useEffect(() => { if (phoneMain.current) phoneMain.current.scrollTop = 0; }, [mview]);
  // Keep the newest backend step in view, from its first line (the panel's own scroll area only).
  useEffect(() => {
    const box = compact ? (mview === 'backend' ? phoneMain.current : null) : traceBox.current;
    const steps = box?.querySelectorAll<HTMLElement>('[data-step]');
    if (box && steps?.length && traceShown > 1) revealIn(box, steps[steps.length - 1]);
  }, [traceShown, trace.length]); // eslint-disable-line react-hooks/exhaustive-deps
  // "Show query" swaps the output to SQL in place and brings that card into view.
  useEffect(() => {
    const box = compact ? (mview === 'backend' ? phoneMain.current : null) : traceBox.current;
    // The whole step (its header and the card) from the top, so the cut above lands between steps.
    if (sqlOn && box && codeRef.current) revealIn(box, codeRef.current.closest<HTMLElement>('[data-step]') ?? codeRef.current, 12, true);
  }, [sqlOn]); // eslint-disable-line react-hooks/exhaustive-deps

  // ------- filter editing -------
  const toggleValue = (key: FilterKey, value: string) => {
    setFilters(current => {
      const list = current[key] ?? [];
      const nextList = key === 'founded' ? (list.includes(value) ? [] : [value]) : list.includes(value) ? list.filter(item => item !== value) : [...list, value];
      const next = { ...current, [key]: nextList };
      if (!nextList.length) delete next[key];
      return next;
    });
    if (FILTER_META[key].group === 'people_filters') setDataType('contacts');
    setDirty(true); if (phase === 'idle' || phase === 'nofilters' || phase === 'rejected') setPhase('extracted');
  };
  const removeKey = (key: FilterKey) => { setFilters(current => { const next = { ...current }; delete next[key]; return next; }); setDirty(true); };
  const clearAll = () => { setFilters({}); setApplied(null); setDirty(false); setSelected(new Set()); setPhase(question ? 'nofilters' : 'idle'); setDataType('companies'); setShowSql(false); };
  const openPanel = (next: Panel, card?: HTMLElement) => setPanel(current => {
    if (current?.panel === next) return null;
    if (!card) return { panel: next, left: 0, top: 0, caret: 0 };
    // Anchor under the card that was clicked, inside the cards block.
    const room = (card.offsetParent as HTMLElement | null)?.clientWidth ?? 884;
    const left = Math.max(0, Math.min(card.offsetLeft, room - 430));
    return { panel: next, left, top: card.offsetTop + card.offsetHeight + 8, caret: Math.min(400, card.offsetLeft - left + 22) };
  });
  const openHome = (group: 'Companies' | 'Contacts') => { setTab('filters'); setExpanded(false); if (compact) setMview('filters'); setPanel({ panel: `${group}:Overview`, ...PANEL_HOME[group] }); };
  // One counting rule everywhere: a badge is the number of filters, not of values.
  const panelCount = (target: Panel) => PANEL_KEYS(target).filter(key => filters[key]?.length).length;

  // ------- selection, export, save, workflow -------
  const toggleRow = (id: string) => setSelected(current => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const allOnPage = pageRows.length > 0 && pageRows.every(row => selected.has(row.id));
  const togglePage = () => setSelected(current => { const next = new Set(current); pageRows.forEach(row => allOnPage ? next.delete(row.id) : next.add(row.id)); return next; });
  const exportTargets = (): Row[] => selected.size ? viewRows.filter(row => selected.has(row.id)) : viewRows;
  const startExport = () => { if (!result) return; setWorkflowOpen(false); setExporting({ stage: 'confirm', ids: exportTargets().map(row => row.id), type: result.dataType }); };
  const confirmExport = () => {
    if (!exporting || exporting.stage !== 'confirm') return;
    const ids = exporting.ids;
    setExporting({ ...exporting, stage: 'working' });
    later(reducedMotion() ? 0 : 650, () => {
      const fresh = ids.filter(id => !saved.has(id)).length;
      setSaved(current => new Set([...current, ...ids]));
      setSelected(new Set());
      setExporting(current => current ? { ...current, stage: 'done' } : current);
      addStep({ node: 'export tracking', title: `${countOf(ids.length, exporting.type)} exported`, detail: `${fresh} newly marked as saved for this user, so Net New leaves them out from now on.`, tone: 'ok' });
    });
  };
  const downloadCsv = () => {
    if (!exporting || !result) return;
    const rows = result.rows.filter(row => exporting.ids.includes(row.id));
    const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url; link.download = `growstack-sample-${exporting.type}.csv`;
    document.body.appendChild(link); link.click(); link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const saveSearch = () => {
    const name = trimWords((saveDialog ?? '').trim(), 60);
    if (!name || !activeKeys(filters).length) return;
    setSearches(list => [{ id: `s${Date.now()}`, name, date: 'Today', filters, dataType }, ...list]);
    setSaveDialog(null);
    notify('Search saved successfully!');
    addStep({ node: 'POST /lists', title: `List saved · “${trimWords(name, 40)}”`, detail: 'The filter object is stored so the search can be re-run later.', tone: 'ok' });
  };
  const loadSearch = (search: SavedSearch) => {
    setSavedOpen(false); clearTimers();
    setQuestion(search.name); fill(''); setFilters(search.filters); setDataType(search.dataType); setTab('filters'); setShowSql(false);
    setTrace([{ id: 'l', node: 'GET /lists/{list_id}', title: `Saved search · “${search.name}”`, detail: 'Stored filter object loaded; no extraction needed.', tone: 'ok' }, { id: 'o', node: 'filter_object', title: `${activeKeys(search.filters).length} filters`, code: prettyJson(filterObject(search.filters, search.dataType), CODE_WIDTH) }]);
    setTraceShown(2);
    runPreview(search.filters, search.dataType);
  };
  const sendToWorkflow = (name: string) => {
    setWorkflowOpen(false);
    const count = exportTargets().length;
    notify(`Sent ${countOf(count, typeLabel)} to “${name}” (simulated, nothing left this page).`);
    addStep({ node: 'POST /workflow-data', title: `${countOf(count, typeLabel)} → ${name}`, detail: 'Simulated hand-off to an AI workflow.', tone: 'ok' });
  };
  // Queries tab: the draft condition defaults to a field and value that are not chosen yet.
  const draftField = draftKey ?? FILTER_KEYS.find(key => !filters[key]?.length) ?? 'industries';
  const draftFree = FILTER_META[draftField].options.filter(option => !(filters[draftField] ?? []).includes(option));
  const draftPick = draftValue && draftFree.includes(draftValue) ? draftValue : draftFree[0] ?? '';
  const addCondition = () => { if (draftPick) { toggleValue(draftField, draftPick); setDraftValue(null); } };
  // A click anywhere closes the menus, except inside the menu it came from.
  const closeMenus = (event: MouseEvent) => {
    const menu = (event.target as HTMLElement).closest('[data-menu]')?.getAttribute('data-menu');
    if (menu !== 'saved' && savedOpen) setSavedOpen(false);
    if (menu !== 'workflow' && workflowOpen) setWorkflowOpen(false);
  };

  const busy = phase === 'extracting' || phase === 'loading';
  const pillsReady = phase === 'extracted' && filterCount > 0;

  // ------- shared pieces -------
  const searchBar = <SearchBar compact={compact} busy={busy} extracting={phase === 'extracting'} preset={preset} onSend={onSend}/>;
  const loadingBar = <div className={`mt-2 h-[3px] overflow-hidden rounded-full ${phase === 'extracting' ? 'bg-gray-200' : 'bg-transparent'}`} aria-hidden="true">
    {phase === 'extracting' && <div className="h-full w-full animate-shimmer rounded-full bg-[linear-gradient(90deg,transparent_0%,#2DA771_50%,transparent_100%)] bg-[length:200%_100%]"/>}
  </div>;
  const welcome = <div className={`flex items-center justify-between ${compact ? 'h-7' : 'h-8'}`}>
    <h3 className={`font-medium text-[#14171B] ${compact ? 'text-[14px]' : 'text-[17px]'}`}>Welcome Back, Jordan</h3>
    <div className="relative" data-menu="saved">
      <button type="button" onClick={() => { if (compact) { clearTimers('toast'); setToast(null); } setSavedOpen(open => !open); }} aria-expanded={savedOpen} className={`cursor-pointer border-0 bg-transparent p-0 font-medium transition-colors hover:text-[#2DA771] ${savedOpen ? 'text-[#2DA771]' : 'text-[#878787]'} ${compact ? 'text-[12px]' : 'text-[13.5px]'}`}>Saved Searches</button>
      {savedOpen && <div className="absolute right-0 top-full z-40 mt-2 w-[260px] animate-demo-pop overflow-hidden rounded-[14px] border border-[#EAEAEA] bg-white py-1 shadow-[0_-2px_4px_rgba(0,0,0,.024),0_10px_24px_rgba(0,0,0,.1)]" role="menu">
        {searches.map(search => <button key={search.id} type="button" role="menuitem" onClick={() => loadSearch(search)} className="block w-full cursor-pointer border-b border-gray-100 bg-transparent px-4 py-2.5 text-left last:border-b-0 hover:bg-[#F5F5F5]">
          <span className="line-clamp-2 text-[13px] font-medium leading-[18px] text-[#14171B]">{search.name}</span>
          <span className="mt-0.5 block text-[12px] text-[#878787]">{search.date} · {activeKeys(search.filters).length} filters</span>
        </button>)}
      </div>}
    </div>
  </div>;
  const starters = (count = 4) => <div className={`grid gap-2 ${compact ? 'mt-3 grid-cols-1' : 'mt-4 grid-cols-2'}`}>
    {STARTERS.slice(0, count).map((starter, index) => { const Icon = STARTER_ICONS[index]; return <button key={starter} type="button" data-demo={`starter-${index}`} title={starter} onClick={() => fill(starter)}
      className={`flex w-full cursor-pointer items-center gap-2 border bg-[#FAFAFA] text-left transition hover:border-[#2DA771] ${preset.text === starter ? 'border-[#2DA771]' : 'border-[#E8E8E8]'} ${compact ? 'rounded-[14px] px-3 py-2' : 'rounded-full px-4 py-3'}`}>
      <span className="grid size-5 shrink-0 place-items-center rounded-full bg-[#2DA771] text-white"><Icon size={11} aria-hidden="true"/></span>
      <span className={`flex-1 text-[#14171B] ${compact ? 'line-clamp-2 text-[12px] leading-[16px]' : 'line-clamp-1 text-[13px]'}`}>{starter}</span>
    </button>; })}
  </div>;

  const pills = <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2" data-demo={pillsReady ? 'filters-ready' : undefined} data-spot={filterCount ? 'pills' : undefined}>
    {activeKeys(filters).map(key => <div key={key} className={`flex animate-demo-in flex-wrap items-center gap-1.5 rounded-full border border-[#E2E5E9] bg-white py-1 pl-3 pr-1.5 ${compact ? 'text-[12px]' : 'text-[12.5px]'}`}>
      <span className="font-medium text-[#5B5D60]">{FILTER_META[key].label}:</span>
      {filters[key]!.map(value => <span key={value} className="inline-flex items-center gap-1 rounded-md bg-[#F2F4F5] py-0.5 pl-2 pr-1 text-[#14171B]">{shown(key, value)}
        <button type="button" onClick={() => toggleValue(key, value)} aria-label={`Remove ${shown(key, value)}`} className="grid size-4 cursor-pointer place-items-center rounded border-0 bg-transparent p-0 text-gray-400 transition-colors hover:text-red-500"><X size={12} aria-hidden="true"/></button></span>)}
      <button type="button" onClick={() => removeKey(key)} aria-label={`Remove ${FILTER_META[key].label} filter`} className="grid size-6 cursor-pointer place-items-center rounded-full border-0 bg-transparent p-0 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-500"><X size={14} aria-hidden="true"/></button>
    </div>)}
    {!filterCount && phase === 'nofilters' && <div className="flex flex-col gap-2 text-[13px] text-[#5B5D60]">
      <p className="flex items-center gap-1.5"><Info size={15} className="shrink-0 text-[#2DA771]" aria-hidden="true"/>No filters found in that question. Try one of these:</p>
      <div className="flex flex-wrap gap-2">{SUGGESTIONS.map(text => <button key={text} type="button" onClick={() => { fill(text); send(text); }} className="cursor-pointer rounded-full border border-[#2DA771]/40 bg-white px-3 py-1 text-[12.5px] text-[#14171B] transition-colors hover:border-[#2DA771]">{text}</button>)}</div>
    </div>}
    {!filterCount && phase !== 'nofilters' && <p className={`text-[#918EA4] ${compact ? 'text-[12px]' : 'text-[13px]'}`}>{phase === 'extracting' ? 'Extracting filters from your question…' : phase === 'rejected' ? 'Ask about companies or contacts to get filters.' : 'Ask a question, or open a filter group to add filters.'}</p>}
  </div>;
  const applyButtons = <div className="flex shrink-0 items-center gap-2">
    {(filterCount > 0 || applied) && <button type="button" onClick={clearAll} className={`flex cursor-pointer items-center gap-1 rounded-lg border border-red-200 bg-white font-medium text-red-600 transition-all hover:bg-red-50 hover:text-red-700 ${compact ? 'h-9 px-3 text-[12px]' : 'h-[38px] px-3.5 text-[12.5px]'}`}>Clear All<X size={14} aria-hidden="true"/></button>}
    <button type="button" data-demo="apply" onClick={apply} disabled={!filterCount || phase === 'loading'}
      className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border-0 font-medium transition-colors disabled:cursor-not-allowed ${compact ? 'h-9 px-4 text-[12.5px]' : 'h-[38px] px-5 text-[13px]'} ${filterCount ? 'bg-[#2DA771] text-white shadow-[0_4px_8px_rgba(45,167,113,.3)] hover:bg-[#259660]' : 'bg-gray-200 text-gray-500 shadow-none'} ${dirty && filterCount ? 'ring-4 ring-[#2DA771]/20' : ''}`}>
      {phase === 'loading' ? <><Dots/>Loading...</> : <>Apply<ChevronRight size={16} aria-hidden="true"/></>}
    </button>
  </div>;
  const panelBox = panel && <div className={`z-30 animate-demo-pop rounded-[14px] border border-[#E2E5E9] bg-white p-4 shadow-[0_-2px_4px_rgba(0,0,0,.024),0_12px_32px_rgba(0,0,0,.12)] ${compact ? 'absolute inset-x-0 bottom-0 max-h-[70%] overflow-y-auto rounded-b-none' : 'absolute w-[430px]'}`} style={compact ? undefined : { left: panel.left, top: panel.top }} role="dialog" aria-label={`${panel.panel.replace(':', ' · ')} filters`}>
    {!compact && <span aria-hidden="true" className="absolute -top-[7px] size-3 rotate-45 border-l border-t border-[#E2E5E9] bg-white" style={{ left: panel.caret }}/>}
    <div className="mb-1 flex items-center justify-between"><p className="text-[13.5px] font-semibold text-[#14171B]">{panel.panel.replace(':', ' · ')}</p>
      <button type="button" onClick={() => setPanel(null)} aria-label="Close filters" className="grid size-7 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-gray-500 hover:bg-gray-100"><X size={15} aria-hidden="true"/></button></div>
    {PANEL_KEYS(panel.panel).map(key => <div key={key} className="mt-3">
      <p className="mb-1.5 text-[12px] font-semibold uppercase tracking-[.06em] text-[#918EA4]">{FILTER_META[key].label}</p>
      <div className="flex flex-wrap gap-1.5">{FILTER_META[key].options.map(option => { const on = (filters[key] ?? []).includes(option); return <button key={option} type="button" aria-pressed={on} onClick={() => toggleValue(key, option)}
        className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-[12px] transition ${on ? 'border-[#2DA771] bg-[#F0FDF4] text-[#14171B]' : 'border-[#E8E8E8] bg-white text-[#5B5D60] hover:border-[#2DA771]'}`}>{on && <Check size={12} className="text-[#2DA771]" aria-hidden="true"/>}{shown(key, option)}</button>; })}</div>
    </div>)}
    <div className="mt-4 flex justify-end"><button type="button" onClick={() => setPanel(null)} className="cursor-pointer rounded-lg border-0 bg-[#2DA771] px-4 py-2 text-[12.5px] font-medium text-white hover:bg-[#259660]">Done</button></div>
  </div>;

  const counts = <div className="flex" data-spot="counts">
    {([['total', 'Total', result?.total], ['new', 'Net New', result?.netNew], ['saved', 'Saved', result?.saved]] as const).map(([key, label, value], index) =>
      <button key={key} type="button" data-demo={`count-${key}`} disabled={!result} onClick={() => { setView(key); setPage(0); }}
        className={`cursor-pointer text-left font-medium leading-[16px] transition-colors disabled:cursor-default ${compact ? 'flex-1 px-3 py-1.5 text-[12px]' : 'min-w-[92px] px-4 py-1 text-[12.5px]'} ${index === 0 ? 'rounded-l-lg' : index === 2 ? 'rounded-r-lg' : ''} ${index ? '-ml-px' : ''} ${view === key && result ? 'relative border border-[#2DA771]/25 bg-[#2da7710d] text-[#2DA771]' : 'border border-[#E2E5E9] bg-white text-gray-700 hover:text-[#2DA771]'}`}>
        {label}<span className="block text-[15px] font-semibold leading-[18px]">{result ? value : '–'}</span>
      </button>)}
  </div>;
  const secondary = `flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#E2E5E9] bg-white font-medium text-[#14171B] transition-colors hover:border-[#2DA771] disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:border-[#E2E5E9] ${compact ? 'h-[34px] px-2.5 text-[12px]' : 'h-[34px] px-3 text-[12.5px]'}`;
  const actions = <div className={`flex items-center ${compact ? 'gap-1.5' : 'gap-2'}`}>
    <button type="button" data-demo="save-search" onClick={() => { setWorkflowOpen(false); setSaveDialog(trimWords(question, 48) || 'My search'); }} disabled={!applied || !filterCount} className={secondary}><Bookmark size={14} className="text-[#2DA771]" aria-hidden="true"/>{compact ? 'Save' : 'Save Search'}</button>
    <div className="relative" data-menu="workflow">
      <button type="button" onClick={() => setWorkflowOpen(open => !open)} disabled={!viewRows.length} aria-expanded={workflowOpen} className={`${secondary} ${workflowOpen ? 'border-[#2DA771]' : ''}`}><Workflow size={14} className="text-[#2DA771]" aria-hidden="true"/>{compact ? 'Workflow' : 'Send to Workflow'}</button>
      {workflowOpen && <div className="absolute right-0 top-[calc(100%+6px)] z-40 w-[250px] animate-demo-pop rounded-xl border border-[#E2E5E9] bg-white p-2 shadow-[0_12px_32px_rgba(0,0,0,.14)]" role="menu">
        <p className="px-2 pb-1.5 pt-1 text-[12px] font-semibold uppercase tracking-[.06em] text-[#918EA4]">Select workflow</p>
        <div className="rounded-lg bg-[#F2F2F2] p-1.5">{WORKFLOWS.map(name => <button key={name} type="button" role="menuitem" onClick={() => sendToWorkflow(name)} className="flex w-full cursor-pointer items-center gap-2.5 rounded-md border-0 bg-transparent p-2.5 text-left text-[12.5px] font-medium text-gray-700 hover:bg-gray-200"><span className="size-2 rounded-full bg-[#2DA771]"/>{name}</button>)}</div>
      </div>}
    </div>
    <button type="button" data-demo="export" onClick={startExport} disabled={!viewRows.length} aria-label={selected.size ? `Export ${selected.size} selected` : undefined}
      className={`${secondary} ${compact ? 'min-w-[104px]' : 'min-w-[146px]'}`}><Download size={14} className="text-[#2DA771]" aria-hidden="true"/>{compact ? 'Export' : 'Export CSV'}
      {selected.size > 0 && <span className="rounded-full bg-[#2DA771] px-1.5 text-[12px] font-semibold leading-[17px] text-white">{selected.size}</span>}</button>
  </div>;

  const emptyTable = (() => {
    if (phase === 'loading') return null;
    if (phase === 'extracting') return <div className="flex items-center justify-center gap-2 px-6 py-10 text-[13px] text-gray-500"><Loader2 size={16} className="animate-spin text-[#2DA771]" aria-hidden="true"/>Turning your question into filters…</div>;
    if (!result) return <div className="flex flex-wrap items-center justify-center gap-x-7 gap-y-3 px-6 py-6">
      <div className="flex items-center gap-3"><SlidersHorizontal size={24} className="shrink-0 text-[#2DA771]" aria-hidden="true"/>
        <div><p className="text-[15px] font-semibold text-gray-700">No data yet</p><p className="mt-0.5 text-[13px] text-gray-600">{phase === 'extracted' ? `Click Apply to preview ${typeLabel}.` : 'Add filters to fetch companies data.'}</p></div></div>
      {phase !== 'extracted' && <div className="flex flex-wrap justify-center gap-3">
        <button type="button" onClick={() => openHome('Companies')} className="flex cursor-pointer items-center gap-2 rounded-lg border-0 bg-[#2DA771] px-4 py-2.5 text-[13px] font-medium text-white hover:bg-[#259660]"><Building2 size={15} aria-hidden="true"/>+ Add Companies Filter</button>
        <button type="button" onClick={() => openHome('Contacts')} className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#2DA771] bg-white px-4 py-2.5 text-[13px] font-medium text-[#2DA771] hover:bg-[#2DA7710D]"><Users size={15} aria-hidden="true"/>+ Add Contacts Filter</button>
      </div>}
    </div>;
    if (!result.total) return <div className="flex flex-col items-center gap-3 px-6 py-6 text-center" data-demo="no-results">
      <SlidersHorizontal size={24} className="text-[#2DA771]" aria-hidden="true"/>
      <div><p className="text-[15px] font-semibold text-gray-700">No matching {typeLabel}</p><p className="mt-1 text-[13px] text-gray-600">The backend's filter relaxation suggests what to loosen:</p></div>
      <div className="flex flex-wrap justify-center gap-2">{relax.length ? relax.map(option => <button key={option.id} type="button" onClick={() => { setFilters(option.filters); runPreview(option.filters, applied!.dataType, { node: 'filter relaxation', title: option.title, detail: `Re-running with the loosened filters (${option.count} row${option.count === 1 ? '' : 's'}).`, tone: 'warn' }); }}
        className="cursor-pointer rounded-lg border border-[#2DA771] bg-white px-3 py-2 text-[12.5px] font-medium text-[#2DA771] hover:bg-[#2DA7710D]">{option.title} · {option.count}</button>) : <span className="text-[12.5px] text-gray-500">Clear the filters and try a broader question.</span>}</div>
    </div>;
    if (!viewRows.length) return <div className="px-6 py-8 text-center text-[13px] text-gray-600">{tableSearch ? `Nothing on this list matches “${tableSearch}”.` : view === 'new' ? `No net new ${typeLabel}: every match was exported before.` : `No saved ${typeLabel} in these results yet. Export some to save them.`}</div>;
    return null;
  })();
  const loadingOverlay = phase === 'loading' && <div className="absolute inset-0 z-10 grid place-items-center bg-white/80"><div className="flex items-center gap-2 rounded-xl bg-gray-100 px-5 py-3 shadow-lg"><Loader2 size={20} className="animate-spin text-green-600" aria-hidden="true"/><span className="text-[13px] text-gray-600">Loading {typeLabel} data...</span></div></div>;
  const savedTag = <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-[#2DA771]/10 pl-1 pr-1.5 text-[12px] font-medium leading-[16px] text-[#1d7a52]"><Check size={11} strokeWidth={2.6} aria-hidden="true"/>Saved</span>;
  const pager = viewRows.length > pageSize && <div className="flex items-center gap-1">
    <button type="button" onClick={() => setPage(Math.max(0, safePage - 1))} disabled={safePage === 0} aria-label="Previous page" className="grid size-7 cursor-pointer place-items-center rounded-md border border-[#E2E5E9] bg-white text-gray-700 disabled:cursor-not-allowed disabled:opacity-40"><ChevronLeft size={15} aria-hidden="true"/></button>
    <span className="px-1.5 text-[12.5px] text-gray-700">{safePage + 1} / {pages}</span>
    <button type="button" onClick={() => setPage(Math.min(pages - 1, safePage + 1))} disabled={safePage >= pages - 1} aria-label="Next page" className="grid size-7 cursor-pointer place-items-center rounded-md border border-[#E2E5E9] bg-white text-gray-700 disabled:cursor-not-allowed disabled:opacity-40"><ChevronRight size={15} aria-hidden="true"/></button>
  </div>;

  // ------- the backend panel (demo annotation) -------
  const codeCard = (json: string) => <div ref={codeRef} className="mt-2 overflow-hidden rounded-[10px] bg-[#14171B]">
    <div className="flex items-center justify-between gap-2 border-b border-white/10 py-1.5 pl-3 pr-1.5">
      <span className="truncate text-[12px] text-white/60">{sqlOn ? 'simplified · read-only' : 'filter_object'}</span>
      <div className="flex shrink-0 rounded-md bg-white/10 p-0.5" role="group" aria-label="Output format">
        {(['JSON', 'SQL'] as const).map(label => { const on = (label === 'SQL') === sqlOn; return <button key={label} type="button" aria-pressed={on} disabled={label === 'SQL' && !sqlReady} onClick={() => setShowSql(label === 'SQL')}
          className={`cursor-pointer rounded-[5px] border-0 px-2 py-0.5 text-[12px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${on ? 'bg-white text-[#14171B]' : 'bg-transparent text-white/70 hover:text-white'}`}>{label}</button>; })}
      </div>
    </div>
    <pre className={`m-0 whitespace-pre-wrap p-2.5 font-mono text-[12px] leading-[1.55] [overflow-wrap:anywhere] ${sqlOn ? 'text-[#e6e3f5]' : 'text-[#c8f0dc]'}`}>{sqlOn ? sqlPreview(sqlFilters, sqlType, CODE_WIDTH) : json}</pre>
  </div>;
  const traceBody = <>
    {!trace.length ? <div className="text-[12.5px] text-[#5B5D60]">
      <p className="text-[13px] font-medium text-[#14171B]">Waiting for a question</p>
      <p className="mt-1 leading-relaxed">Each question runs through the filter graph in the Python service:</p>
      <ol className="m-0 mt-3.5 list-none space-y-3 p-0">{[['intent_classifier', 'Business data query or not'], ['agent ⇄ tools', 'search_industries, search_intent_keywords'], ['output', 'A structured filter_object'], ['/preview/total', 'ClickHouse rows with Total, Net New and Saved'], ['export tracking', 'Exported rows become Saved for this user']].map(([node, text], index) =>
        <li key={node} className="flex gap-3"><span className="grid size-[22px] shrink-0 place-items-center rounded-full border border-[#E2E5E9] text-[12px] font-semibold text-[#918EA4]">{index + 1}</span><span><code className="font-mono text-[12px] leading-[16px] text-[#1d7a52]">{node}</code><span className="block text-[12px] leading-[17px] text-[#5B5D60]">{text}</span></span></li>)}</ol>
    </div> : <ol className="relative m-0 list-none space-y-3.5 p-0">
      {trace.slice(0, traceShown).map((step, index) => <li key={step.id} data-step="" className="relative animate-demo-in pl-7">
        <span className={`absolute left-0 top-px grid size-[18px] place-items-center rounded-full ${step.tone === 'reject' ? 'bg-red-500' : step.tone === 'warn' ? 'bg-amber-500' : 'bg-[#2DA771]'} text-white`}>{step.tone === 'reject' ? <X size={11} strokeWidth={3} aria-hidden="true"/> : <Check size={11} strokeWidth={3} aria-hidden="true"/>}</span>
        {index < traceShown - 1 && <span className="absolute bottom-[-14px] left-[8.5px] top-[22px] w-px bg-[#E2E5E9]" aria-hidden="true"/>}
        <code className="block font-mono text-[12px] leading-[16px] text-[#1d7a52]">{step.node}</code>
        <p className="mt-0.5 text-[13px] font-medium leading-[18px] text-[#14171B] [overflow-wrap:anywhere]">{step.title}</p>
        {step.detail && <p className="mt-0.5 text-[12px] leading-[17px] text-[#5B5D60] [overflow-wrap:anywhere]">{step.detail}</p>}
        {step.code && codeCard(step.code)}
      </li>)}
      {traceShown < trace.length && <li className="flex items-center gap-2 pl-7 text-[12px] text-[#918EA4]"><Loader2 size={13} className="animate-spin text-[#2DA771]" aria-hidden="true"/>Running…</li>}
    </ol>}
    {/* Filters picked by hand have no output step to swap, so the query gets its own card. */}
    {sqlOn && !hasCode && <div className="mt-3 animate-demo-in">{codeCard(prettyJson(filterObject(sqlFilters, sqlType), CODE_WIDTH))}</div>}
  </>;
  const sqlToggle = <button type="button" data-demo="show-query" onClick={() => setShowSql(open => !open)} disabled={!sqlReady} aria-pressed={sqlOn}
    className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-[#E2E5E9] bg-white px-2.5 text-[12px] font-medium text-[#14171B] transition hover:border-[#2DA771] disabled:cursor-not-allowed disabled:opacity-45"><Database size={13} className="text-[#2DA771]" aria-hidden="true"/>{sqlOn ? 'Hide query' : 'Show query'}</button>;

  // ------- table (desktop) and cards (phone) -------
  const table = <div data-spot="results" className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-[#E2E5E9] bg-white">
    <div ref={scroller} className="min-h-0 flex-1 overflow-auto [scrollbar-width:thin]" data-demo={phase === 'results' ? 'results-ready' : undefined}>
      <table className="w-full table-fixed border-separate border-spacing-0 text-[13px]">
        <thead><tr className="[&>th]:sticky [&>th]:top-0 [&>th]:z-[5] [&>th]:border-b [&>th]:border-[#DDEFE4] [&>th]:bg-[#f0fdf4] [&>th]:px-3 [&>th]:py-2 [&>th]:text-left [&>th]:text-[12.5px] [&>th]:font-bold [&>th]:uppercase [&>th]:leading-[18px] [&>th]:tracking-[.06em] [&>th]:text-black">
          <th className="w-[44px]"><input type="checkbox" checked={allOnPage} onChange={togglePage} disabled={!pageRows.length} aria-label="Select all rows on this page" className="m-0 size-4 cursor-pointer align-middle accent-[#2DA771]"/></th>
          {typeLabel === 'contacts'
            ? <><th className="w-[24%]">Name</th><th className="w-[25%]">Title</th><th className="w-[20%]">Company</th><th>Email</th></>
            : <><th className="w-[30%]">Company</th><th className="w-[23%]">Industry</th><th className="w-[12%]">Employees</th><th className="w-[14%]">Revenue</th><th>Location</th></>}
        </tr></thead>
        <tbody>
          {pageRows.map((row, index) => <tr key={row.id} data-row className={`transition-colors ${selected.has(row.id) ? 'bg-[#2DA771]/10' : index % 2 ? 'bg-[#FAFAFB] hover:bg-gray-100' : 'bg-white hover:bg-gray-100'} [&>td]:border-b [&>td]:border-[#EEF0F2] [&>td]:px-3 [&>td]:py-[5.5px] [&>td]:align-middle [&>td]:leading-[18px] [&>td]:text-gray-800`}>
            <td><input type="checkbox" data-demo={`row-check-${index}`} checked={selected.has(row.id)} onChange={() => toggleRow(row.id)} aria-label={`Select ${row.kind === 'contact' ? row.contact.name : row.company.name}`} className="m-0 size-4 cursor-pointer align-middle accent-[#2DA771]"/></td>
            {row.kind === 'contact'
              ? <><td><span className="flex items-center gap-2.5"><Mark name={row.contact.name} round/><span className="min-w-0">
                  <span className="block truncate font-semibold text-[#14171B]" title={row.contact.name}>{row.contact.name}</span>
                  <span className="flex h-4 items-center gap-1.5 text-[12px] leading-[16px] text-[#918EA4]">{row.saved && savedTag}<span className="truncate">{placeOf(row.company)}</span></span></span></span></td>
                <td className="truncate">{row.contact.title}</td>
                <td><span className="flex items-center gap-2"><Mark name={row.company.name} size={22}/><span className="truncate">{row.company.name}</span></span></td>
                <td className="truncate text-gray-600">{row.contact.email}</td></>
              : <><td><span className="flex items-center gap-2.5"><Mark name={row.company.name}/><span className="min-w-0">
                  <span className="block truncate font-semibold text-[#14171B]" title={row.company.name}>{row.company.name}</span>
                  <span className="flex h-4 items-center gap-1.5 text-[12px] leading-[16px] text-[#918EA4]">{row.saved && savedTag}<span className="truncate">{companyMeta(row.company)}</span></span></span></span></td>
                <td className="truncate">{row.company.industry}</td><td>{row.company.size}</td><td>{row.company.revenue}</td>
                <td className="truncate">{placeOf(row.company)}</td></>}
          </tr>)}
        </tbody>
      </table>
      {emptyTable}
    </div>
    {loadingOverlay}
    {result && viewRows.length > 0 && <div className="flex h-10 shrink-0 items-center justify-between border-t border-[#EEF0F2] bg-white px-3 text-[12.5px] text-gray-700">
      <span>Showing {safePage * pageSize + 1} to {Math.min(viewRows.length, safePage * pageSize + pageSize)} of {countOf(viewRows.length, typeLabel)}{selected.size ? ` · ${selected.size} selected` : ''}</span>{pager}
    </div>}
  </div>;

  const cards = <div className="relative min-h-[200px]" data-demo={phase === 'results' ? 'results-ready' : undefined} data-spot="results">
    {pageRows.length > 0 && <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {pageRows.map((row, index) => <li key={row.id} className={`flex items-center gap-3 rounded-[12px] border px-3 py-2.5 transition-colors ${selected.has(row.id) ? 'border-[#2DA771]/50 bg-[#2DA771]/10' : 'border-[#E2E5E9] bg-white'}`}>
        <input type="checkbox" data-demo={`row-check-${index}`} checked={selected.has(row.id)} onChange={() => toggleRow(row.id)} aria-label={`Select ${row.kind === 'contact' ? row.contact.name : row.company.name}`} className="m-0 size-4 shrink-0 cursor-pointer accent-[#2DA771]"/>
        {row.kind === 'contact' ? <Mark name={row.contact.name} size={36} round/> : <Mark name={row.company.name} size={36}/>}
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5"><span className="truncate text-[13.5px] font-semibold leading-[19px] text-[#14171B]">{row.kind === 'contact' ? row.contact.name : row.company.name}</span>{row.saved && savedTag}</span>
          <span className="block truncate text-[12px] leading-[17px] text-[#5B5D60]">{row.kind === 'contact' ? `${row.contact.title} · ${row.company.name}` : `${row.company.industry} · ${row.company.size}`}</span>
          <span className="block truncate text-[12px] leading-[16px] text-[#918EA4]">{row.kind === 'contact' ? row.contact.email : `${placeOf(row.company)} · ${companyMeta(row.company)}`}</span>
        </span>
      </li>)}
    </ul>}
    {emptyTable}
    {loadingOverlay}
    {result && viewRows.length > pageSize && <div className="mt-2.5 flex items-center justify-between text-[12.5px] text-gray-700"><span>{safePage * pageSize + 1}–{Math.min(viewRows.length, safePage * pageSize + pageSize)} of {countOf(viewRows.length, typeLabel)}</span>{pager}</div>}
  </div>;

  // ------- dialogs and toast -------
  const overlay = 'absolute inset-0 z-50 grid place-items-center bg-black/45 p-4';
  const dialogs = <>
    {saveDialog !== null && <div className={overlay} onClick={() => setSaveDialog(null)}>
      <form onSubmit={event => { event.preventDefault(); saveSearch(); }} onClick={event => event.stopPropagation()} className="w-full max-w-[400px] animate-demo-pop rounded-xl border border-[#E2E5E9] bg-white shadow-2xl" role="dialog" aria-modal="true" aria-label="Save search">
        <div className="flex items-center justify-between border-b border-[#E2E5E9] px-4 py-3.5"><h4 className="text-[14px] font-semibold text-gray-900">Save Search</h4><button type="button" onClick={() => setSaveDialog(null)} aria-label="Close" className="grid size-7 cursor-pointer place-items-center rounded-md border-0 bg-transparent text-gray-500 hover:bg-gray-100"><X size={16} aria-hidden="true"/></button></div>
        <div className="p-4"><label htmlFor="gs-save-name" className="block text-[13px] font-medium text-gray-700">Search name</label>
          <input id="gs-save-name" value={saveDialog} onChange={event => setSaveDialog(event.target.value.slice(0, 60))} className="mt-1.5 h-10 w-full rounded-lg border border-gray-300 px-3 text-[13px] text-gray-900 outline-none focus:border-transparent focus:ring-2 focus:ring-[#2DA771]"/>
          <p className="mt-2 text-[12px] text-gray-500">{filterCount} filter{filterCount === 1 ? '' : 's'} will be saved and can be re-run from Saved Searches.</p></div>
        <div className="flex justify-end gap-2 border-t border-[#E2E5E9] px-4 py-3"><button type="button" onClick={() => setSaveDialog(null)} className="cursor-pointer rounded-lg border border-[#E2E5E9] bg-white px-4 py-2 text-[13px] font-medium text-gray-700 hover:bg-gray-50">Cancel</button>
          <button type="submit" disabled={!saveDialog.trim()} className="cursor-pointer rounded-lg border-0 bg-[#2DA771] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#259660] disabled:opacity-50">Save</button></div>
      </form>
    </div>}
    {exporting && <div className={overlay} onClick={() => exporting.stage !== 'working' && setExporting(null)}>
      <div data-spot="export" onClick={event => event.stopPropagation()} className="w-full max-w-[420px] animate-demo-pop rounded-xl border border-[#E2E5E9] bg-white shadow-2xl" role="dialog" aria-modal="true" aria-label="Export data">
        <div className="flex items-center justify-between border-b border-[#E2E5E9] px-4 py-3.5"><h4 className="text-[14px] font-semibold text-gray-900">Export {exporting.type}</h4><button type="button" onClick={() => setExporting(null)} disabled={exporting.stage === 'working'} aria-label="Close" className="grid size-7 cursor-pointer place-items-center rounded-md border-0 bg-transparent text-gray-500 hover:bg-gray-100"><X size={16} aria-hidden="true"/></button></div>
        {exporting.stage === 'done' ? <div className="p-5 text-center" data-demo="export-done">
          <CircleCheck size={40} className="mx-auto text-[#2DA771]" aria-hidden="true"/>
          <p className="mt-2 text-[15px] font-semibold text-gray-900">{countOf(exporting.ids.length, exporting.type)} exported</p>
          <p className="mx-auto mt-1 max-w-[320px] text-[12.5px] leading-relaxed text-gray-600">They now count as Saved, so Net New leaves them out next time. In Growstack the file is emailed; here the sample CSV builds in your browser.</p>
          <div className="mt-4 flex gap-2"><button type="button" onClick={downloadCsv} className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#2DA771] bg-white p-2.5 text-[13px] font-medium text-[#2DA771] hover:bg-[#2DA7710D]"><Download size={15} aria-hidden="true"/>Download CSV</button>
            <button type="button" data-demo="export-close" onClick={() => setExporting(null)} className="flex-1 cursor-pointer rounded-lg border-0 bg-[#2DA771] p-2.5 text-[13px] font-medium text-white hover:bg-[#259660]">Done</button></div>
        </div> : <>
          <div className="space-y-3 p-4">
            <div className="rounded-lg border border-[#E2E5E9] bg-[#FAFAFB] p-3"><p className="text-[12px] text-gray-500">Records</p><p className="mt-0.5 text-[14px] font-semibold text-gray-900">{exporting.ids.length} {selected.size ? 'selected' : view === 'total' ? 'matching' : view === 'new' ? 'net new' : 'saved'} {nounOf(exporting.ids.length, exporting.type)}</p></div>
            <div className="rounded-lg border border-[#E2E5E9] bg-[#FAFAFB] p-3"><p className="text-[12px] text-gray-500">Columns</p><p className="mt-0.5 text-[13px] text-gray-800">{exporting.type === 'contacts' ? 'Name, Title, Company, Email, Location' : 'Company, Industry, Employees, Revenue, Founded, Location'}</p></div>
            <p className="text-[12px] leading-relaxed text-gray-500">Exports are tracked per user: these rows move from Net New to Saved.</p>
          </div>
          <div className="border-t border-[#E2E5E9] p-4"><button type="button" data-demo="export-confirm" onClick={confirmExport} disabled={exporting.stage === 'working'} className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border-0 bg-[#2DA771] p-3 text-[13.5px] font-medium text-white transition-colors hover:bg-[#259660] disabled:opacity-60">{exporting.stage === 'working' ? <><Loader2 size={16} className="animate-spin" aria-hidden="true"/>Exporting...</> : <><Download size={16} aria-hidden="true"/>Export {exporting.ids.length} {exporting.type}</>}</button></div>
        </>}
      </div>
    </div>}
  </>;
  // Desktop: centred over the main column, clear of the table footer. Phone: under the navbar.
  const toastBox = toast && <div className={`pointer-events-none absolute z-[45] flex justify-center ${compact ? 'inset-x-3 top-[66px]' : 'bottom-[72px] left-7 right-[384px]'}`}>
    <div key={toast.id} role="status" className={`pointer-events-auto flex max-w-[560px] animate-demo-pop items-start gap-2.5 rounded-xl border border-[#E2E5E9] bg-white px-4 py-3 leading-snug text-[#14171B] shadow-[0_8px_24px_rgba(0,0,0,.12),0_2px_4px_rgba(0,0,0,.05)] ${compact ? 'text-[12.5px]' : 'text-[13px]'}`}>
      {toast.tone === 'error' ? <CircleX size={18} className="mt-px shrink-0 text-red-500" aria-hidden="true"/> : toast.tone === 'info' ? <Info size={18} className="mt-px shrink-0 text-[#2DA771]" aria-hidden="true"/> : <CircleCheck size={18} className="mt-px shrink-0 text-[#2DA771]" aria-hidden="true"/>}
      <span className={compact ? 'line-clamp-2' : ''}>{compact && toast.short ? toast.short : toast.text}</span>
    </div>
  </div>;
  const avatar = <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[linear-gradient(135deg,#2DA771,#14171B)] text-[12px] font-semibold text-white" title="Sample user">JR</span>;

  // ------- phone layout -------
  if (compact) {
    const segment = (key: typeof mview, label: string) => <button key={key} type="button" role="tab" aria-selected={mview === key} data-demo={`mview-${key}`} onClick={() => setMview(key)}
      className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[8px] border-0 px-2 py-2 text-[12.5px] font-medium transition ${mview === key ? 'bg-white text-[#2DA771] shadow-[0_1px_3px_rgba(0,0,0,.1)]' : 'bg-transparent text-[#5B5D60]'}`}>
      {label}{key === 'backend' && phase === 'extracting' && <span className="size-1.5 animate-pulse rounded-full bg-[#2DA771]" aria-hidden="true"/>}</button>;
    return <div className={`relative flex h-full flex-col overflow-hidden bg-white text-[#14171B] ${FONT} ${RESET}`} onClick={closeMenus}>
      <div aria-hidden="true" className="absolute left-1/2 top-0 w-[96%] -translate-x-1/2 rounded-b-[40px] bg-[#EBF0F6] transition-[height] duration-500" style={{ height: phase === 'idle' ? 282 : 172 }}/>
      <header className="relative z-20 mx-2 mt-2 flex h-[52px] shrink-0 items-center gap-3 rounded-[18px] bg-white px-3.5 shadow-[0_18px_40px_-14px_rgba(45,167,113,.25)]">
        <img src="/demos/growstack/growstack-logo.webp" alt="GrowStack" width={120} height={21} className="h-[21px] w-auto"/>
        <span className="rounded-full bg-[#2DA771]/10 px-2.5 py-0.5 text-[12px] font-semibold text-[#1d7a52]">AI Chat</span>
        <span className="ml-auto text-[#5B5D60]"><Bell size={18} aria-hidden="true"/></span>{avatar}
      </header>
      {/* Above the tabs and the list, so the Saved Searches menu is never painted under them. */}
      <section className="relative z-[25] shrink-0 px-3 pt-3">
        {welcome}<div className="mt-1.5">{searchBar}</div>{loadingBar}
        {phase === 'idle' && starters(2)}
      </section>
      <div className="relative z-10 mx-3 mt-2.5 flex shrink-0 gap-1 rounded-[10px] bg-[#F1F3F5] p-1" role="tablist" aria-label="Growstack view">
        {segment('results', `Results${result ? ` · ${result.total}` : ''}`)}{segment('filters', `Filters${filterCount ? ` · ${filterCount}` : ''}`)}{segment('backend', 'Backend')}
      </div>
      <main ref={phoneMain} data-spot={mview === 'backend' ? 'backend' : undefined} className={`relative z-10 min-h-0 flex-1 overflow-y-auto px-3 pb-3 pt-3 [scrollbar-width:thin] ${mview === 'backend' ? '[mask-image:linear-gradient(to_bottom,transparent,#000_12px)]' : ''}`}>
        {mview === 'results' && <>
          {counts}
          <div className="mt-2.5 flex items-center gap-1.5"><span data-demo="rest" className="h-[34px] flex-1" aria-hidden="true"/>{actions}</div>
          <div className="mt-2.5">{cards}</div>
        </>}
        {mview === 'filters' && <>
          {PANELS.map(group => <div key={group.group} className="mb-3">
            <p className="mb-1.5 flex items-center gap-1.5 text-[12.5px] font-medium">{group.group === 'Companies' ? <Building2 size={15} aria-hidden="true"/> : <Users size={15} aria-hidden="true"/>}{group.group}</p>
            <div className="flex flex-wrap gap-1.5">{group.cards.map(card => <button key={card.panel} type="button" onClick={() => openPanel(card.panel)} aria-expanded={panel?.panel === card.panel}
              className={`flex h-9 cursor-pointer items-center gap-2 rounded-[10px] border bg-white px-3 text-[12px] font-medium text-[#5B5D60] ${panel?.panel === card.panel ? 'border-[#2DA771]' : 'border-[#5B5D6033]'}`}>{card.name}{panelCount(card.panel) > 0 && <span className="rounded-full bg-[#2DA771] px-1.5 text-[12px] leading-[17px] text-white">{panelCount(card.panel)}</span>}{panel?.panel === card.panel ? <Minus size={13} className="text-[#2DA771]" aria-hidden="true"/> : <Plus size={13} className="text-[#2DA771]" aria-hidden="true"/>}</button>)}</div>
          </div>)}
          <div className="border-t border-[#EAEAEA] pt-3">{pills}</div>
          <div className="mt-3 flex justify-end">{applyButtons}</div>
        </>}
        {mview === 'backend' && <div className="rounded-[14px] border border-[#E2E5E9] bg-white p-3.5">
          <div className="mb-3.5 flex items-start justify-between gap-2"><div><p className="text-[14px] font-semibold">What the backend understood</p><p className="mt-0.5 text-[12px] text-[#918EA4]">Python service · demo annotation</p></div>{sqlToggle}</div>
          {traceBody}
        </div>}
      </main>
      {panel && <div className="absolute inset-0 z-30 bg-black/25" onClick={() => setPanel(null)}/>}
      {panelBox}
      {toastBox}{dialogs}
    </div>;
  }

  // ------- desktop layout -------
  return <div className={`relative h-full overflow-hidden bg-white text-[#14171B] ${FONT} ${RESET}`} onClick={closeMenus}>
    <div aria-hidden="true" className="absolute left-1/2 top-0 w-[96%] -translate-x-1/2 rounded-b-[60px] bg-[#EBF0F6] transition-[height] duration-500" style={{ height: phase === 'idle' ? 318 : 196 }}/>
    <header className="absolute left-1/2 top-3 z-20 flex h-[62px] w-[98%] -translate-x-1/2 items-center gap-5 rounded-[24px] bg-white px-7 shadow-[0_25px_50px_-12px_rgba(45,167,113,.16)]">
      <span className="border-r border-[#DEDEDE] pr-7"><img src="/demos/growstack/growstack-logo.webp" alt="GrowStack" width={148} height={26} className="block h-[26px] w-auto"/></span>
      <div className="flex gap-1" aria-label="Growstack navigation (sample)">
        {NAV.map(([Icon, label]) => <span key={label} className={`flex items-center gap-2 rounded-2xl py-[5px] pl-[5px] pr-3.5 text-[13.5px] ${label === 'AI Chat' ? 'bg-[#2DA771] text-white' : 'text-[#14171B]'}`}>
          <span className="grid size-[30px] place-items-center rounded-lg bg-[#FAFAFB] text-[#14171B]"><Icon size={15} className={label === 'AI Chat' ? 'text-[#2DA771]' : ''} aria-hidden="true"/></span>{label}</span>)}
      </div>
      <div className="ml-auto flex items-center gap-4">
        <span className="flex items-center gap-1.5 rounded-lg border border-[#E2E5E9] bg-gray-50 px-3 py-1.5 text-[12.5px] text-[#14171B]"><Coins size={14} className="text-[#2DA771]" aria-hidden="true"/>1,250 credits</span>
        <span className="text-[#5B5D60]"><Bell size={19} aria-hidden="true"/></span>{avatar}
      </div>
    </header>

    <div className="absolute inset-x-0 bottom-0 top-[86px] grid grid-cols-[minmax(0,1fr)_336px] gap-5 px-7 pb-5">
      <main className="relative flex min-h-0 min-w-0 flex-col">
        <section className="relative z-10 mx-auto w-full max-w-[760px]">
          {welcome}<div className="mt-1.5">{searchBar}</div>{loadingBar}
          {phase === 'idle' && starters()}
        </section>

        <div className="mt-3 flex shrink-0 items-center gap-4">
          <div className="flex shrink-0" role="tablist" aria-label="Filter mode">
            {(['filters', 'queries'] as const).map(key => <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
              className={`flex h-[38px] w-[128px] cursor-pointer items-center justify-center gap-1.5 border text-[13px] font-medium transition-all ${key === 'filters' ? 'rounded-l-[7px]' : '-ml-px rounded-r-[7px]'} ${tab === key ? 'border-[#2DA771]/25 bg-[#2DA7710D] text-[#2DA771]' : 'border-[#E2E5E9] bg-white text-[#5B5D60]'}`}>
              {key === 'filters' ? <SlidersHorizontal size={15} aria-hidden="true"/> : <ListFilter size={16} aria-hidden="true"/>}{key === 'filters' ? 'Filters' : 'Queries'}</button>)}
          </div>
          <p className="min-w-0 flex-1 truncate text-[12px] text-[#918EA4]" title={question || undefined}>{question && phase !== 'idle' ? `Original search: “${question}”` : ''}</p>
          {applyButtons}
        </div>

        {tab === 'filters' && !expanded && <div className="relative mt-3 shrink-0 space-y-2">
          {PANELS.map(group => <div key={group.group} className="flex items-center gap-6">
            <div className="flex h-[44px] w-[150px] shrink-0 items-center gap-1.5 border-r border-[#14171B] px-3 text-[15px] font-medium">{group.group === 'Companies' ? <Building2 size={18} aria-hidden="true"/> : <Users size={18} aria-hidden="true"/>}{group.group}</div>
            <div className="flex flex-wrap gap-3">{group.cards.map(card => <button key={card.panel} type="button" data-demo={`panel-${card.panel.replace(/[: ]/g, '-').toLowerCase()}`} aria-expanded={panel?.panel === card.panel}
              onClick={event => openPanel(card.panel, event.currentTarget)}
              className={`flex h-[40px] cursor-pointer items-center justify-between gap-7 rounded-[12px] border bg-white px-4 text-[13.5px] font-medium text-[#5B5D60] transition hover:border-[#2DA771] ${panel?.panel === card.panel ? 'border-[#2DA771]' : 'border-[#5B5D6033]'}`}>
              <span className="flex items-center gap-2">{card.name}{panelCount(card.panel) > 0 && <span className="rounded-full bg-[#2DA771] px-1.5 text-[12px] leading-[17px] text-white">{panelCount(card.panel)}</span>}</span>
              {panel?.panel === card.panel ? <Minus size={14} className="text-[#2DA771]" aria-hidden="true"/> : <Plus size={14} className="text-[#2DA771]" aria-hidden="true"/>}</button>)}</div>
          </div>)}
          {panelBox}
        </div>}

        {tab === 'queries' && <div className="mt-3 shrink-0 space-y-2" data-demo="queries">
          {activeKeys(filters).map((key, index) => <div key={key} className="flex animate-demo-in flex-wrap items-center gap-2">
            <span className="w-[60px] rounded-lg bg-[#2DA771] py-1.5 text-center text-[12.5px] font-medium text-white">{index ? 'And' : 'Where'}</span>
            <span className="flex h-9 items-center gap-1 rounded-[10px] bg-[#F2F2F2] px-3 text-[12.5px] text-[#14171B]">{FILTER_META[key].panel.split(':')[0]}<ChevronRight size={13} className="text-[#2DA771]" aria-hidden="true"/>{FILTER_META[key].panel.split(':')[1]}<ChevronRight size={13} className="text-[#2DA771]" aria-hidden="true"/>{FILTER_META[key].label}</span>
            <span className="text-[12.5px] text-[#5B5D60]">{key === 'founded' ? 'is at least' : 'is any of'}</span>
            {filters[key]!.map(value => <span key={value} className="inline-flex items-center gap-1 rounded-md border border-[#2DA771]/50 bg-[#F0FDF4] px-2 py-1 text-[12.5px]">{shown(key, value)}<button type="button" onClick={() => toggleValue(key, value)} aria-label={`Remove ${shown(key, value)}`} className="cursor-pointer border-0 bg-transparent p-0 text-gray-400 hover:text-red-500"><X size={12} aria-hidden="true"/></button></span>)}
          </div>)}
          {!expanded && <div className="flex flex-wrap items-center gap-2">
            <span className="w-[60px] rounded-lg bg-[#2DA771] py-1.5 text-center text-[12.5px] font-medium text-white">{filterCount ? 'And' : 'Where'}</span>
            <label className="sr-only" htmlFor="gs-q-field">Field</label>
            <span className="relative">
              <select id="gs-q-field" value={draftField} onChange={event => { setDraftKey(event.target.value as FilterKey); setDraftValue(null); }} className="h-9 min-w-[230px] cursor-pointer appearance-none rounded-[10px] border-0 bg-[#F2F2F2] pl-3 pr-8 text-[12.5px] text-[#14171B] outline-none focus-visible:ring-2 focus-visible:ring-[#2DA771]">
                {FILTER_KEYS.map(key => <option key={key} value={key}>{FILTER_META[key].panel.split(':')[0]} › {FILTER_META[key].label}</option>)}
              </select><ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5B5D60]" aria-hidden="true"/>
            </span>
            <span className="text-[12.5px] text-[#5B5D60]">{draftField === 'founded' ? 'is at least' : 'is'}</span>
            <label className="sr-only" htmlFor="gs-q-value">Value</label>
            <span className="relative">
              <select id="gs-q-value" value={draftPick} onChange={event => setDraftValue(event.target.value)} disabled={!draftFree.length} className="h-9 min-w-[200px] cursor-pointer appearance-none rounded-[10px] border-0 bg-[#F2F2F2] pl-3 pr-8 text-[12.5px] text-[#14171B] outline-none focus-visible:ring-2 focus-visible:ring-[#2DA771] disabled:cursor-not-allowed disabled:opacity-50">
                {draftFree.length ? draftFree.map(option => <option key={option} value={option}>{shown(draftField, option)}</option>) : <option value="">All values chosen</option>}
              </select><ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5B5D60]" aria-hidden="true"/>
            </span>
            <button type="button" onClick={addCondition} disabled={!draftPick} className="flex cursor-pointer items-center gap-1 rounded-lg border-0 bg-transparent px-2 py-1.5 text-[12.5px] font-medium text-[#2DA771] hover:text-[#259660] disabled:cursor-not-allowed disabled:opacity-50"><Plus size={14} aria-hidden="true"/>Add condition</button>
          </div>}
        </div>}

        {tab === 'filters' && <div className="mt-3 flex min-h-[33px] shrink-0 items-center">{pills}</div>}

        <div className="relative mt-[18px] flex shrink-0 flex-col items-center">
          <div className="h-px w-full bg-[#E8E8E8]"/>
          <button type="button" onClick={() => { setExpanded(value => !value); setPanel(null); }} aria-label={expanded ? 'Show filter groups' : 'Expand the table'} aria-expanded={expanded}
            className="-mt-[16px] grid size-8 cursor-pointer place-items-center rounded-full border border-[#E8E8E8] bg-white shadow-[0_4px_10px_rgba(0,0,0,.08)] transition-all hover:bg-[#2DA7710D]">{expanded ? <ChevronDown size={18} className="text-[#2DA771]" aria-hidden="true"/> : <ChevronUp size={18} className="text-[#2DA771]" aria-hidden="true"/>}</button>
        </div>

        <div className="mb-2.5 mt-1 flex shrink-0 items-center justify-between gap-3">
          {counts}
          <div className="flex items-center gap-2">
            <label className="relative" htmlFor="gs-table-search"><span className="sr-only">Search results</span><Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-500" aria-hidden="true"/>
              <input id="gs-table-search" value={tableSearch} onChange={event => { setTableSearch(event.target.value.slice(0, 60)); setPage(0); }} disabled={!result?.total} placeholder="Search" className="h-[34px] w-[140px] rounded-lg border border-[#E2E5E9] bg-white pl-8 pr-2 text-[12.5px] text-[#14171B] outline-none focus:ring-2 focus:ring-[#2DA771] disabled:opacity-50"/></label>
            {actions}
          </div>
        </div>

        {table}
      </main>

      <aside data-spot="backend" className="flex min-h-0 flex-col overflow-hidden rounded-[16px] border border-[#E2E5E9] bg-white shadow-[0_12px_32px_rgba(20,23,27,.07)]" aria-label="What the backend understood (demo annotation)">
        <header className="border-b border-[#EAEAEA] px-4 py-3">
          <h3 className="flex items-center gap-2 text-[14px] font-semibold"><span className="size-2 rounded-full bg-[#2DA771] shadow-[0_0_0_3px_rgba(45,167,113,.15)]"/>What the backend understood</h3>
          <p className="mt-0.5 text-[12px] text-[#918EA4]">Python · FastAPI · LangGraph · ClickHouse</p>
        </header>
        <div ref={traceBox} className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-4 [mask-image:linear-gradient(to_bottom,transparent,#000_16px)] [scrollbar-width:thin]">{traceBody}</div>
        <footer className="flex items-center gap-2 border-t border-[#EAEAEA] px-4 py-2.5">{sqlToggle}<span data-demo="rest" className="h-6 flex-1" aria-hidden="true"/><span className="text-[12px] text-[#918EA4]">Demo annotation</span></footer>
      </aside>
    </div>
    {toastBox}{dialogs}
  </div>;
}
