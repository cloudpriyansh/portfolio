'use client';

// MyPDFChat (listed on the portfolio as MyChatPDF), rebuilt from the source frontend (mychatpdf/frontend/src): the
// App shell sidebar (logo, New upload, Workspace nav, Chats, Folders, Recent PDFs), the DashboardPage hero with the
// upload dropzone and supported-flow panel, the DocumentLibrary table, ChatHistory, BillingPage (plan, usage and the
// plans grid), and the DocumentWorkspace split view (PDF viewer with page and zoom controls, cited source banner,
// processing progress, grounded chat with citation chips, Stop, and the Fast / Quality toggle). PDF pages are
// rendered as HTML from invented sample documents in ./data; answers come from ./engine. No network.
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import {
  ArrowLeft, ArrowRight, BadgeCheck, Check, ChevronLeft, ChevronRight, Columns2, CreditCard, FilePlus2, FileQuestion, FileText, FileX2, Folder, FolderOpen,
  FolderPlus, GripVertical, Library, Loader2, Menu, MessageCircle, MessagesSquare, Minus, Pencil, Plus, RotateCcw, ScanLine, SendHorizontal, Sparkles, Square,
  Trash2, TriangleAlert, UploadCloud, X, Zap,
} from 'lucide-react';
import { useStageLayout, useStagePaused } from '../../stage/stage';
import { AGREEMENT, HANDBOOK, SCANNED, docSpec, type DocSpec, type DocStatus } from './data';
import { FALLBACK, PROCESSING, PROMPTS, SCANNED_ERROR, answer, chunkCount, progressOf, segments, statusLabel, titleFrom, tokens } from './engine';
import { fastForward } from '../../stage/autopilot';

const FONT = "font-['Inter','Segoe_UI',system-ui,sans-serif]";
const SANS = "font-['Inter','Segoe_UI',system-ui,sans-serif]";
const GRADIENT = 'bg-[linear-gradient(135deg,#2068f8,#8040f0)]';
const SOFT = 'bg-[linear-gradient(135deg,rgba(32,104,248,.08),rgba(128,64,240,.08)),linear-gradient(#fff,#fff)]';
const PANEL_SHADOW = 'shadow-[0_18px_45px_rgba(23,33,43,0.08)]';
const EYEBROW = 'text-[12px] font-semibold uppercase tracking-[0.16em] text-[#2068f8]';
const BUTTON_PRIMARY = `inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-md border-0 px-4 text-sm font-semibold text-white shadow-sm transition hover:shadow-[0_12px_24px_rgba(32,104,248,0.22)] ${GRADIENT}`;
const BUTTON_OUTLINE = 'inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-md border border-solid border-[#dbe8ff] bg-white px-3.5 text-sm font-semibold text-[#17212b] transition hover:border-[#2068f8] hover:bg-[#eef4ff]';
const reducedMotion = () => typeof window !== 'undefined' && (fastForward.on || matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'paused');

type Doc = { id: string; name: string; size: string; pages: number; status: DocStatus; folder: string | null; added: string };
type Msg = { id: string; role: 'user' | 'assistant'; text: string; status?: 'thinking' | 'streaming' | 'done' | 'stopped'; stop?: boolean; mode?: Mode };
type Chat = { id: string; docId: string; title: string; topic: string | null; updated: number; when: string; messages: Msg[] };
type View = 'home' | 'workspace' | 'conversations' | 'billing';
type Mode = 'fast' | 'quality';
type Source = { page: number; block: string | null; n: number };

const INITIAL_DOCS: Doc[] = [
  { id: HANDBOOK.id, name: HANDBOOK.name, size: HANDBOOK.size, pages: HANDBOOK.pages.length, status: 'ready', folder: 'HR policies', added: 'Nov 24, 2026' },
  { id: SCANNED.id, name: SCANNED.name, size: SCANNED.size, pages: SCANNED.pages, status: 'failed', folder: null, added: 'Dec 2, 2026' },
];
// Earlier sample conversations on the handbook, each a real question and the answer the engine gives for it.
const handbookReply = (id: string) => HANDBOOK.answers.find(item => item.id === id)?.text ?? FALLBACK;
const qa = (key: string, question: string, answerId: string): Msg[] => [
  { id: `${key}-q`, role: 'user', text: question },
  { id: `${key}-a`, role: 'assistant', text: handbookReply(answerId), status: 'done', mode: 'fast' },
];
const INITIAL_CHATS: Chat[] = [
  { id: 'chat-remote', docId: HANDBOOK.id, title: 'Remote work policy', topic: 'remote', updated: 5, when: '2 h ago', messages: qa('r', 'How many days can I work remotely?', 'remote') },
  { id: 'chat-leave', docId: HANDBOOK.id, title: 'Annual leave carry-over', topic: 'leave', updated: 4, when: 'Yesterday', messages: [...qa('l1', 'How much annual leave do I get?', 'leave'), ...qa('l2', 'Can I carry unused days over?', 'carry')] },
  { id: 'chat-expenses', docId: HANDBOOK.id, title: 'Expense deadlines', topic: 'expenses', updated: 3, when: 'Dec 4', messages: qa('e', 'When do I need to submit expenses?', 'expenses') },
  { id: 'chat-device', docId: HANDBOOK.id, title: 'Lost laptop procedure', topic: 'security', updated: 2, when: 'Nov 28', messages: qa('d', 'What should I do if my laptop is lost?', 'security') },
  { id: 'chat-hours', docId: HANDBOOK.id, title: 'Core hours and meetings', topic: 'hours', updated: 1, when: 'Nov 25', messages: qa('h', 'What are the core hours?', 'hours') },
  { id: 'chat-sick', docId: HANDBOOK.id, title: 'Sick days and doctor’s notes', topic: 'sick', updated: 0, when: 'Nov 24', messages: qa('s', 'When do I need a doctor’s note?', 'sick') },
];
// Plans as the source seeds them (backend PLAN_SEEDS) and as BillingPage prices them. Sample data in this preview.
const PLANS = [
  { id: 'free', name: 'Free', interval: 'Free forever', price: null, save: false, limits: ['25 AI messages per period', '3 uploads per period', '50 MB storage', 'Up to 1 document per conversation'] },
  { id: 'pro_monthly', name: 'Pro (monthly)', interval: 'Billed monthly', price: '$19.99', save: false, limits: ['1,000 AI messages per period', '100 uploads per period', '2,048 MB storage', 'Up to 10 documents per conversation'] },
  { id: 'pro_yearly', name: 'Pro (yearly)', interval: 'Billed yearly', price: '$9.99', save: true, limits: ['1,000 AI messages per period', '100 uploads per period', '2,048 MB storage', 'Up to 10 documents per conversation'] },
] as const;
const LIMITS = { messages: 25, uploads: 3, storage: 50 };
const sizeMb = (size: string) => size.endsWith('MB') ? parseFloat(size) : parseFloat(size) / 1024;
const statusChip = (status: DocStatus) => status === 'ready' ? ['Ready', 'bg-emerald-50 text-emerald-700 ring-emerald-100']
  : status === 'failed' ? ['Failed', 'bg-red-50 text-red-700 ring-red-100']
    : status === 'uploaded' ? ['Uploading', 'bg-[#eef4ff] text-[#1d4ed8] ring-[#dbe8ff]'] : ['Processing', 'bg-amber-50 text-amber-800 ring-amber-100'];

// ------------------------------------------------------------------ pieces

function Brand({ height = 40 }: { height?: number }) {
  return <img src="/demos/mychatpdf/mypdfchat-logo.webp" alt="MyPDFChat" width={Math.round(height * 4.37)} height={height} style={{ height, width: 'auto' }} className="block"/>;
}

function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return <div className="mb-1 mt-2.5 flex h-6 items-center justify-between px-2"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">{children}</p>{action}</div>;
}

/** A page of the scanned invoice: illegible print on a slightly skewed scan, clearly an image, not a loading state. */
function ScannedPage({ number }: { number: number }) {
  return <div role="img" aria-label={`Scanned page ${number}, no text layer`} className="relative flex flex-1 flex-col">
    <span className={`absolute right-0 top-0 z-[1] inline-flex items-center gap-1 rounded-full border border-solid border-slate-200 bg-white px-2 py-0.5 text-[12px] font-medium leading-5 text-slate-600 shadow-sm ${SANS}`}><ScanLine size={12} aria-hidden="true"/>Scanned image · no text layer</span>
    <div className="mt-[2.6em] flex flex-1 rotate-[-0.7deg] flex-col gap-[0.75em] bg-[#efece4] p-[1.5em] opacity-40 blur-[0.5px]">
      <div className="flex items-start justify-between gap-[1em]">
        <div className="size-[3.2em] bg-slate-700"/>
        <div className="flex w-[42%] flex-col items-end gap-[0.45em]"><div className="h-[1.2em] w-full bg-slate-700"/><div className="h-[0.5em] w-[72%] bg-slate-500"/><div className="h-[0.5em] w-[58%] bg-slate-500"/></div>
      </div>
      <div className="mt-[0.8em] flex flex-col gap-[0.55em]">{[64, 48, 56].map((w, row) => <div key={row} className="h-[0.5em] bg-slate-500" style={{ width: `${w - number * 3}%` }}/>)}</div>
      <div className="mt-[1em] border-0 border-t-2 border-solid border-slate-700">
        {Array.from({ length: 7 }, (_, row) => <div key={row} className="grid grid-cols-[3fr_1fr_1fr] gap-[1em] border-0 border-b border-solid border-slate-400 py-[0.6em]">
          <div className="h-[0.5em] bg-slate-600" style={{ width: `${52 + ((row + number) * 17) % 40}%` }}/><div className="ml-auto h-[0.5em] w-[55%] bg-slate-600"/><div className="ml-auto h-[0.5em] w-[78%] bg-slate-600"/>
        </div>)}
        <div className="ml-auto mt-[0.9em] h-[1em] w-[32%] bg-slate-700"/>
      </div>
      <div className="mt-auto flex flex-col gap-[0.5em]"><div className="h-[0.45em] w-[70%] bg-slate-500"/><div className="h-[0.45em] w-[45%] bg-slate-500"/></div>
    </div>
  </div>;
}

/** HTML stand-in for the PDF canvas: one paper per page. Like a fit-to-width PDF, type scales with the page. */
const Viewer = memo(function Viewer({ spec, pages, first = 1, total, zoom, base, highlight, request, onPage, demo, scanned }: {
  spec: DocSpec | undefined; pages: number; first?: number; total?: number; zoom: number; base: number; highlight: { page: number; block: string | null } | null;
  request: Source | null; onPage?: (page: number) => void; demo: boolean; scanned?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  // The passage the viewer keeps in view until the reader scrolls it themselves.
  const pinned = useRef<Source | null>(null);
  const width = Math.round(base * zoom / 100);
  const font = Math.max(12, base * 12.5 / 440) * zoom / 100;
  const reveal = useCallback((target: Source, smooth: boolean) => {
    const container = box.current;
    if (!container) return;
    const element = container.querySelector<HTMLElement>(target.block ? `[data-block="${target.block.split('+')[0]}"][data-page="${target.page}"]` : `[data-paper="${target.page}"]`);
    if (!element) return;
    const top = target.block ? element.offsetTop - container.clientHeight * .25 : element.offsetTop - 14;
    container.scrollTo({ top: Math.max(0, top), behavior: smooth && !reducedMotion() ? 'smooth' : 'auto' });
  }, []);
  // Zoom or a new page width moves every passage: put the pinned one back before paint.
  useLayoutEffect(() => { if (pinned.current) reveal(pinned.current, false); }, [zoom, base, reveal]);
  useEffect(() => { if (!request) return; pinned.current = request; reveal(request, true); }, [request, reveal]);
  useEffect(() => {
    const container = box.current;
    if (!container) return;
    let lastWidth = container.clientWidth, frame = 0;
    // The pane can change width without the page width changing (split, PDF only, resize handle): re-run after layout.
    const size = new ResizeObserver(() => {
      if (container.clientWidth === lastWidth) return;
      lastWidth = container.clientWidth;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => { if (pinned.current) reveal(pinned.current, false); });
    });
    size.observe(container);
    const release = () => { pinned.current = null; };
    const options = { passive: true } as const;
    container.addEventListener('wheel', release, options);
    container.addEventListener('touchstart', release, options);
    container.addEventListener('pointerdown', release);
    container.addEventListener('keydown', release);
    return () => {
      size.disconnect(); cancelAnimationFrame(frame);
      container.removeEventListener('wheel', release); container.removeEventListener('touchstart', release);
      container.removeEventListener('pointerdown', release); container.removeEventListener('keydown', release);
    };
  }, [reveal]);
  const onScroll = () => {
    const container = box.current;
    if (!container || !onPage) return;
    const line = container.scrollTop + container.clientHeight * .35;
    const papers = [...container.querySelectorAll<HTMLElement>('[data-paper]')];
    const current = papers.filter(paper => paper.offsetTop <= line).pop();
    if (current) onPage(Number(current.dataset.paper));
  };
  return <div ref={box} onScroll={onScroll} className="relative min-h-0 flex-1 overflow-auto bg-slate-100 px-4 py-4 [scrollbar-width:thin]" data-demo={demo ? 'viewer' : undefined}>
    <div className="mx-auto flex flex-col gap-4" style={{ width }}>
      {Array.from({ length: pages }, (_, index) => index + 1).map(number => {
        const current = highlight?.page === number;
        return <div key={number} data-paper={number} className={`rounded-md border border-solid bg-white p-3 ${PANEL_SHADOW} ${current ? 'border-[#2068f8] ring-1 ring-[#2068f8]/20' : 'border-slate-200'}`}>
          <div className="flex flex-col font-['Georgia','Times_New_Roman',serif] text-[#1f2933]" style={{ minHeight: width * 1.2, padding: `${font * 2.4}px ${font * 2.6}px ${font * 1.4}px`, fontSize: font, lineHeight: 1.55 }}>
            {scanned || !spec ? <ScannedPage number={number}/> : spec.pages[number - 1].blocks.map(block => {
              const marked = current && highlight?.block ? highlight.block.split('+') : [];
              const on = marked.includes(block.id);
              const mark = `rounded-[3px] transition-[background-color,box-shadow] duration-500 ${on ? 'bg-[rgba(32,104,248,0.14)] shadow-[inset_0_0_0_1px_rgba(32,104,248,.22),0_0_0_3px_rgba(32,104,248,.06)]' : ''}`;
              const common = { 'data-block': block.id, 'data-page': number, 'data-demo': on && demo && marked[0] === block.id ? 'source-active' : undefined };
              if (block.kind === 'title') return <p key={block.id} {...common} className={`${mark} text-center text-[1.55em] font-bold uppercase leading-tight tracking-[0.04em]`}>{block.text}</p>;
              if (block.kind === 'meta') return <p key={block.id} {...common} className={`${mark} mb-[1.4em] mt-[0.4em] text-center text-[0.96em] text-slate-500`}>{block.text}</p>;
              if (block.kind === 'h') return <p key={block.id} {...common} className={`${mark} mb-[0.35em] mt-[0.9em] text-[1.06em] font-bold first:mt-0`}>{block.text}</p>;
              if (block.kind === 'sign') return <div key={block.id} {...common} className={`${mark} mt-[2em] grid grid-cols-2 gap-[2em] px-[0.2em] py-[0.3em] text-[0.96em]`}>
                {block.text.split(/\s{4,}/).map(line => <div key={line}><div className="mb-[0.4em] h-[1.6em] border-0 border-b border-solid border-slate-400"/><span>{line}</span></div>)}
              </div>;
              return <p key={block.id} {...common} className={`${mark} mb-[0.5em] px-[0.25em] py-[0.1em]`}>{block.text}</p>;
            })}
            <p className={`mt-auto pt-[1.4em] text-center text-[0.96em] text-slate-500 ${SANS}`}>Page {first + number - 1} of {total ?? pages}</p>
          </div>
        </div>;
      })}
    </div>
  </div>;
});

/** Reveals an answer a few tokens at a time; owns its own timer and holds it while the stage is paused. */
function Streamer({ text, stop, onDone, onTick, render }: { text: string; stop: boolean; onDone: (shown: string) => void; onTick: () => void; render: (text: string) => ReactNode }) {
  const paused = useStagePaused();
  const list = useMemo(() => tokens(text), [text]);
  const [shown, setShown] = useState(() => reducedMotion() ? list.length : 0);
  const done = useRef(onDone); done.current = onDone;
  const tick = useRef(onTick); tick.current = onTick;
  useEffect(() => {
    if (stop || shown >= list.length) { done.current(list.slice(0, shown).join('')); return; }
    if (paused) return;
    const id = window.setTimeout(() => { setShown(count => Math.min(list.length, count + 2)); tick.current(); }, 26);
    return () => clearTimeout(id);
  }, [shown, stop, list, paused]);
  return <>{render(list.slice(0, shown).join(''))}</>;
}

const HINTS: Record<Mode, string> = { fast: 'Quick answers from the top passages.', quality: 'Slower, reads more passages first.' };

/** The composer keeps its own text so typing re-renders only this form. */
const Composer = memo(function Composer({ state, busy, compact, mode, onMode, onSend, onStop }: {
  state: 'ready' | 'processing' | 'failed'; busy: boolean; compact: boolean; mode: Mode; onMode: (mode: Mode) => void; onSend: (text: string) => void; onStop: () => void;
}) {
  const [value, setValue] = useState('');
  const area = useRef<HTMLTextAreaElement>(null);
  const ready = state === 'ready';
  // On the phone the box starts one line tall and grows to three as the question gets longer.
  useLayoutEffect(() => {
    const element = area.current;
    if (!element || !compact) return;
    element.style.height = 'auto';
    element.style.height = `${Math.min(90, Math.max(44, element.scrollHeight + 2))}px`;
  }, [value, compact]);
  const submit = () => { if (!ready || busy || !value.trim()) return; onSend(value); setValue(''); };
  const onKey = (event: KeyboardEvent<HTMLTextAreaElement>) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); submit(); } };
  const placeholder = ready ? 'Ask this document...' : state === 'failed' ? 'Chat unavailable for this document' : 'Waiting for processing to finish...';
  return <form onSubmit={event => { event.preventDefault(); submit(); }} className={`shrink-0 border-0 border-t border-solid border-slate-200 bg-white ${compact ? 'px-3 pb-3 pt-2.5' : 'p-4'}`}>
    <label htmlFor="mcp-composer" className="sr-only">Ask this document</label>
    <div className="flex items-end gap-2">
      <textarea ref={area} id="mcp-composer" data-demo="composer" value={value} onChange={event => setValue(event.target.value.slice(0, 400))} onKeyDown={onKey} disabled={!ready}
        placeholder={placeholder} rows={compact ? 1 : 3}
        className={`min-w-0 flex-1 resize-none rounded-md border border-solid border-slate-300 bg-white px-3 py-2 text-sm leading-6 text-[#17212b] outline-none placeholder:text-slate-500 focus:border-[#2068f8] focus:ring-4 focus:ring-[#dbe8ff] disabled:cursor-not-allowed disabled:bg-slate-100 ${compact ? 'h-11' : 'min-h-24'}`}/>
      {busy
        ? <button type="button" onClick={onStop} aria-label="Stop generating" className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-md border border-solid border-slate-300 bg-white p-0 text-[#17212b] hover:bg-slate-50"><Square size={16} fill="currentColor" aria-hidden="true"/></button>
        : <button type="submit" data-demo="send" disabled={!ready || !value.trim()} aria-label="Send message" className={`grid size-11 shrink-0 cursor-pointer place-items-center rounded-md border-0 p-0 text-white shadow-sm transition hover:shadow-[0_12px_24px_rgba(32,104,248,0.22)] disabled:cursor-not-allowed disabled:bg-none disabled:bg-slate-300 disabled:shadow-none ${GRADIENT}`}><SendHorizontal size={18} aria-hidden="true"/></button>}
    </div>
    <div className="mt-2 flex items-center gap-2">
      <div role="group" aria-label="Answer mode" className={`inline-flex rounded-full border border-solid border-slate-200 bg-slate-50 p-0.5 ${ready ? '' : 'opacity-50'}`}>
        {(['fast', 'quality'] as const).map(key => <button key={key} type="button" aria-pressed={mode === key} onClick={() => onMode(key)} disabled={!ready} title={HINTS[key]}
          className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-full border-0 px-2.5 text-xs font-semibold transition disabled:cursor-not-allowed ${mode === key ? 'bg-white text-[#2068f8] shadow-sm ring-1 ring-[#dbe8ff]' : 'bg-transparent text-slate-500 hover:text-[#17212b]'}`}>
          {key === 'fast' ? <Zap size={12} aria-hidden="true"/> : <Sparkles size={12} aria-hidden="true"/>}{key === 'fast' ? 'Fast' : 'Quality'}</button>)}
      </div>
      {ready && !compact && <span className="truncate text-xs text-slate-500">{HINTS[mode]}</span>}
    </div>
  </form>;
});

function Progress({ status, compact = false }: { status: DocStatus; compact?: boolean }) {
  const active = PROCESSING.findIndex(step => step.status === status);
  // Phone: a 5-column stepper (mark above label) so the row never wraps as checks appear.
  return <div aria-label="Processing progress" className="mt-3">
    <div className="h-1.5 overflow-hidden rounded-full bg-slate-200"><div className={`h-full rounded-full transition-all duration-500 ${GRADIENT}`} style={{ width: `${progressOf(status)}%` }}/></div>
    <ol data-demo="processing-steps" className={`text-[12px] font-medium text-slate-500 ${compact ? 'mt-2.5 grid grid-cols-5 gap-1 text-center' : 'mt-2 flex flex-wrap justify-between gap-x-2 gap-y-1'}`}>
      {PROCESSING.map((step, index) => <li key={step.status} className={`flex items-center gap-1 ${compact ? 'flex-col' : ''} ${index <= active ? 'text-[#2068f8]' : ''}`}>{index < active ? <Check size={12} aria-hidden="true"/> : index === active ? <Loader2 size={12} className="animate-spin" aria-hidden="true"/> : compact ? <span aria-hidden="true" className="grid size-3 place-items-center"><span className="size-1.5 rounded-full bg-slate-300"/></span> : null}{step.label}</li>)}
    </ol>
  </div>;
}

// ------------------------------------------------------------------ app

export default function MyChatPdfApp() {
  const { compact } = useStageLayout();
  const paused = useStagePaused();
  const [docs, setDocs] = useState<Doc[]>(INITIAL_DOCS);
  const [folders, setFolders] = useState<string[]>(['HR policies', 'Contracts']);
  const [chats, setChats] = useState<Chat[]>(INITIAL_CHATS);
  const [view, setView] = useState<View>('home');
  const [activeDoc, setActiveDoc] = useState<string | null>(null);
  const [activeChat, setActiveChat] = useState<string | null>(null);
  const [folderFilter, setFolderFilter] = useState<string | null>(null);
  const [uploadFolder, setUploadFolder] = useState('');
  const [uploading, setUploading] = useState<{ id: string; pct: number } | null>(null);
  const [viewMode, setViewMode] = useState<'pdf' | 'split' | 'chat'>('split');
  const [chatWidth, setChatWidth] = useState(430);
  const [zoom, setZoom] = useState(100);
  const [page, setPage] = useState(1);
  const [source, setSource] = useState<Source | null>(null);
  const [scrollReq, setScrollReq] = useState<Source | null>(null);
  const [mode, setMode] = useState<Mode>('fast');
  const [mtab, setMtab] = useState<'pdf' | 'chat'>('chat');
  const [drawer, setDrawer] = useState(false);
  const [peek, setPeek] = useState(false);
  const [newFolder, setNewFolder] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmChat, setConfirmChat] = useState<string | null>(null);
  const [usage, setUsage] = useState(4);
  const [uploads, setUploads] = useState(1);
  const [billingNote, setBillingNote] = useState<string | null>(null);
  const messagesBox = useRef<HTMLDivElement>(null);
  const homeBox = useRef<HTMLDivElement>(null);
  const libraryBox = useRef<HTMLDivElement>(null);
  const counter = useRef(10);
  const uid = (prefix: string) => `${prefix}-${++counter.current}`;

  // Pausable clock for uploads, processing and thinking delays: holds while the stage is paused.
  type Job = { fn: () => void; left: number; start: number; handle: number };
  const jobs = useRef(new Set<Job>());
  const pausedRef = useRef(paused);
  const arm = (job: Job) => { job.start = performance.now(); job.handle = window.setTimeout(() => { jobs.current.delete(job); job.fn(); }, job.left); };
  const later = (ms: number, fn: () => void) => { const job: Job = { fn, left: ms, start: 0, handle: 0 }; jobs.current.add(job); if (!pausedRef.current) arm(job); };
  useEffect(() => {
    pausedRef.current = paused;
    jobs.current.forEach(job => {
      if (paused && job.handle) { clearTimeout(job.handle); job.handle = 0; job.left = Math.max(0, job.left - (performance.now() - job.start)); }
      else if (!paused && !job.handle) { job.start = performance.now(); job.handle = window.setTimeout(() => { jobs.current.delete(job); job.fn(); }, job.left); }
    });
  }, [paused]);
  useEffect(() => { const list = jobs.current; return () => { list.forEach(job => clearTimeout(job.handle)); list.clear(); }; }, []);

  const doc = docs.find(item => item.id === activeDoc) ?? null;
  const spec = doc ? docSpec(doc.id) : undefined;
  const chat = chats.find(item => item.id === activeChat) ?? null;
  const busyMsg = chat?.messages.find(message => message.status === 'thinking' || message.status === 'streaming') ?? null;
  const ready = doc?.status === 'ready';
  const failed = doc?.status === 'failed';
  const processing = !!doc && !ready && !failed;
  const sortedChats = useMemo(() => [...chats].sort((a, b) => b.updated - a.updated), [chats]);

  // ------- navigation -------
  const settle = () => setChats(list => list.map(item => item.messages.some(message => message.status === 'thinking' || message.status === 'streaming')
    ? { ...item, messages: item.messages.map(message => message.status === 'thinking' || message.status === 'streaming' ? { ...message, status: 'done' } : message) } : item));
  const closeEditors = () => { setNewFolder(null); setRenaming(null); setConfirmChat(null); setConfirmDelete(null); setBillingNote(null); };
  const go = (next: View) => { settle(); closeEditors(); setView(next); setDrawer(false); setPeek(false); };
  const openDoc = (id: string, chatId?: string | null) => {
    settle(); closeEditors();
    const latest = chats.filter(item => item.docId === id).sort((a, b) => b.updated - a.updated)[0];
    setActiveDoc(id); setActiveChat(chatId === undefined ? latest?.id ?? null : chatId); setView('workspace');
    setSource(null); setScrollReq(null); setPage(1); setPeek(false); setDrawer(false); setMtab('chat');
  };
  const [revealLibrary, setRevealLibrary] = useState(0);
  const showFolder = (name: string | null) => { setFolderFilter(name); go('home'); if (name) setRevealLibrary(count => count + 1); };

  // ------- upload and processing -------
  const runProcessing = (id: string, final: DocStatus = 'ready') => {
    const setStatus = (status: DocStatus) => setDocs(list => list.map(item => item.id === id ? { ...item, status } : item));
    if (reducedMotion()) { setStatus(final); return; }
    if (final === 'failed') { setStatus('extracting'); later(1400, () => setStatus('failed')); return; }
    let at = 0;
    PROCESSING.slice(1).forEach(step => { later(at, () => setStatus(step.status)); at += step.ms; });
    later(at, () => setStatus(final));
  };
  const uploadSample = (sample: DocSpec) => {
    if (docs.some(item => item.id === sample.id)) { openDoc(sample.id); return; }
    if (uploading) return;
    setDocs(list => [{ id: sample.id, name: sample.name, size: sample.size, pages: sample.pages.length, status: 'uploaded', folder: uploadFolder || null, added: 'Today' }, ...list]);
    setUploads(count => count + 1);
    const finish = () => { setUploading(null); openDoc(sample.id); runProcessing(sample.id); };
    if (reducedMotion()) { finish(); return; }
    setUploading({ id: sample.id, pct: 0 });
    for (let step = 1; step <= 8; step++) later(step * 95, () => setUploading({ id: sample.id, pct: Math.round(step * 12.5) }));
    later(900, finish);
  };
  const retry = (id: string) => runProcessing(id, 'failed');
  const remove = (id: string) => {
    setDocs(list => list.filter(item => item.id !== id)); setChats(list => list.filter(item => item.docId !== id)); setConfirmDelete(null);
    if (activeDoc === id) { setActiveDoc(null); setActiveChat(null); setView('home'); }
  };
  const moveDoc = (id: string, folder: string) => setDocs(list => list.map(item => item.id === id ? { ...item, folder: folder || null } : item));
  const addFolder = () => {
    const name = (newFolder ?? '').trim().slice(0, 28);
    if (name && !folders.includes(name)) setFolders(list => [...list, name]);
    setNewFolder(null);
  };

  // ------- conversations -------
  const startRename = (item: Chat) => { setConfirmChat(null); setRenaming(item.id); setRenameDraft(item.title); };
  const commitRename = (id: string) => {
    if (renaming !== id) return;
    const title = renameDraft.trim().slice(0, 60);
    if (title) setChats(list => list.map(item => item.id === id ? { ...item, title } : item));
    setRenaming(null);
  };
  const deleteChat = (id: string) => { setChats(list => list.filter(item => item.id !== id)); setConfirmChat(null); if (activeChat === id) setActiveChat(null); };
  const newConversation = () => {
    // A fresh chat on the document used most recently, or the first ready one.
    const recent = sortedChats.map(item => docs.find(entry => entry.id === item.docId)).find(entry => entry?.status === 'ready');
    const target = recent ?? docs.find(item => item.status === 'ready');
    if (target) openDoc(target.id, null); else showFolder(null);
  };

  // ------- chat -------
  const send = (raw: string) => {
    const text = raw.trim().slice(0, 400);
    if (!doc || !ready || !text || busyMsg) return;
    const reply = answer(doc.id, text, chat?.topic ?? null);
    const botId = uid('m');
    const messages: Msg[] = [{ id: uid('m'), role: 'user', text }, { id: botId, role: 'assistant', text: reply.text, status: 'thinking', mode }];
    let chatId = chat?.id;
    if (!chatId) {
      chatId = uid('chat');
      const fresh: Chat = { id: chatId, docId: doc.id, title: titleFrom(text), topic: reply.topic, updated: Date.now(), when: 'Just now', messages };
      setChats(list => [fresh, ...list]); setActiveChat(chatId);
    } else {
      const id = chatId;
      setChats(list => list.map(item => item.id === id ? { ...item, topic: reply.topic, updated: Date.now(), when: 'Just now', messages: [...item.messages, ...messages] } : item));
    }
    setUsage(count => count + 1); setPeek(false);
    const id = chatId;
    later(reducedMotion() ? 0 : mode === 'quality' ? 1500 : 850, () => setChats(list => list.map(item => item.id === id
      ? { ...item, messages: item.messages.map(message => message.id === botId && message.status === 'thinking' ? { ...message, status: message.stop ? 'stopped' : 'streaming', text: message.stop ? '' : message.text } : message) } : item)));
  };
  const finishMessage = (chatId: string, msgId: string, shown: string, stopped: boolean) => setChats(list => list.map(item => item.id === chatId
    ? { ...item, messages: item.messages.map(message => message.id === msgId && message.status === 'streaming' ? { ...message, status: stopped ? 'stopped' : 'done', text: stopped ? shown : message.text } : message) } : item));
  const stop = () => {
    if (!chat || !busyMsg) return;
    const id = chat.id;
    setChats(list => list.map(item => item.id === id ? { ...item, messages: item.messages.map(message => message.id === busyMsg.id ? { ...message, stop: true, ...(message.status === 'thinking' ? { status: 'stopped' as const, text: '' } : {}) } : message) } : item));
  };
  const newChat = () => { settle(); setActiveChat(null); setSource(null); setPeek(false); };

  // Stable callbacks for the memoised composer.
  const sendRef = useRef(send); sendRef.current = send;
  const stopRef = useRef(stop); stopRef.current = stop;
  const onSend = useCallback((text: string) => sendRef.current(text), []);
  const onStop = useCallback(() => stopRef.current(), []);
  const onMode = useCallback((next: Mode) => setMode(next), []);
  const onPage = useCallback((next: number) => setPage(next), []);

  // A folder picked in the sidebar scrolls Documents down to the filtered library.
  useEffect(() => {
    const box = homeBox.current, target = libraryBox.current;
    if (!revealLibrary || !box || !target) return;
    box.scrollTo({ top: Math.max(0, target.offsetTop - 20), behavior: reducedMotion() ? 'auto' : 'smooth' });
  }, [revealLibrary]);

  const scrollChat = useCallback(() => { const box = messagesBox.current; if (box) box.scrollTo({ top: box.scrollHeight }); }, []);
  useEffect(() => { scrollChat(); }, [chat?.messages.length, busyMsg?.status, activeChat, mtab, view, scrollChat]);

  const openSource = (pageNumber: number, block: string) => {
    const next = { page: pageNumber, block, n: Date.now() };
    setSource(next); setScrollReq(next); setPage(pageNumber);
    if (compact) setPeek(true);
    else if (viewMode === 'chat') setViewMode('split');
  };
  const gotoPage = (pageNumber: number) => { if (!doc) return; const target = Math.min(doc.pages, Math.max(1, pageNumber)); setPage(target); setScrollReq({ page: target, block: null, n: Date.now() }); };

  // ------- resize handle (desktop split) -------
  const drag = useRef<{ x: number; width: number } | null>(null);
  const onHandleDown = (event: ReactPointerEvent<HTMLDivElement>) => { drag.current = { x: event.clientX, width: chatWidth }; event.currentTarget.setPointerCapture(event.pointerId); };
  const onHandleMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    const scale = event.currentTarget.getBoundingClientRect().width / event.currentTarget.offsetWidth || 1;
    setChatWidth(Math.min(560, Math.max(340, drag.current.width - (event.clientX - drag.current.x) / scale)));
  };
  const onHandleKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft') { event.preventDefault(); setChatWidth(width => Math.min(560, width + 20)); }
    if (event.key === 'ArrowRight') { event.preventDefault(); setChatWidth(width => Math.max(340, width - 20)); }
  };

  // ------- message rendering -------
  /** "p. 2 · 3.2, 3.4": the page plus the clause numbers of the cited passages, so two chips never read the same. */
  const chipLabel = (pageNumber: number, block: string) => {
    const blocks = spec?.pages[pageNumber - 1]?.blocks ?? [];
    const clauses = block.split('+').map(id => /^(\d+\.\d+)\s/.exec(blocks.find(item => item.id === id)?.text ?? '')?.[1]).filter(Boolean);
    return clauses.length ? `p. ${pageNumber} · ${clauses.join(', ')}` : `p. ${pageNumber}`;
  };
  const renderAnswer = (text: string, latest: boolean) => {
    let chip = 0;
    const line = (content: string, key: string) => {
      const out: ReactNode[] = [];
      let pending: { text: string; bold: boolean }[] = [];
      let n = 0;
      const run = (item: { text: string; bold: boolean }) => item.bold ? <strong key={`${key}-${n++}`} className="font-semibold">{item.text}</strong> : <span key={`${key}-${n++}`}>{item.text}</span>;
      const flush = () => { pending.forEach(item => out.push(run(item))); pending = []; };
      const parts = segments(content);
      for (let index = 0; index < parts.length; index++) {
        const part = parts[index];
        if (part.kind === 'text') { pending.push({ text: part.text, bold: part.bold }); continue; }
        // The word before a chip, the chip and the punctuation after it stay on one line, so no line starts with a chip.
        const glue: { text: string; bold: boolean }[] = [];
        while (pending.length) {
          const last = pending[pending.length - 1];
          const match = /(\S*)(\s*)$/.exec(last.text) ?? ['', '', ''];
          glue.unshift({ text: match[0], bold: last.bold });
          const rest = last.text.slice(0, last.text.length - match[0].length);
          if (rest) last.text = rest; else pending.pop();
          if (match[1]) break;
        }
        flush();
        const active = source?.page === part.page && source.block === part.block;
        const id = chip++;
        const label = chipLabel(part.page, part.block);
        const next = parts[index + 1];
        let punct = '';
        if (next?.kind === 'text' && !next.bold) {
          punct = /^[.,;:)]+/.exec(next.text)?.[0] ?? '';
          if (punct) parts[index + 1] = { ...next, text: next.text.slice(punct.length) };
        }
        out.push(<span key={`${key}-c${id}`} className="whitespace-nowrap">{glue.map(run)}<button type="button" data-demo={latest ? `cite-${id}` : undefined} onClick={() => openSource(part.page, part.block)} aria-label={`Open ${label.replace('·', 'clause')} in the document preview`} title={`Open ${label}`}
          className={`ml-0.5 mr-px inline-flex h-[22px] cursor-pointer items-center rounded-full border-0 px-2 align-baseline text-[12px] font-semibold leading-none transition ${active ? `${GRADIENT} text-white` : 'bg-blue-50 text-blue-700 ring-1 ring-blue-100 hover:bg-blue-100'}`}>{label}</button>{punct}</span>);
      }
      flush();
      return out;
    };
    const lines = text.split('\n');
    const blocks: ReactNode[] = [];
    let bullets: ReactNode[] = [];
    const flushList = (key: string) => { if (bullets.length) { blocks.push(<ul key={key} className="m-0 list-disc space-y-1 pl-5">{bullets}</ul>); bullets = []; } };
    lines.forEach((content, index) => {
      if (content.startsWith('- ')) bullets.push(<li key={index}>{line(content.slice(2), `l${index}`)}</li>);
      else { flushList(`u${index}`); if (content.trim()) blocks.push(<p key={index}>{line(content, `p${index}`)}</p>); }
    });
    flushList('end');
    return <div className="space-y-2 break-words text-sm leading-6">{blocks}</div>;
  };

  const lastAssistant = chat ? [...chat.messages].reverse().find(message => message.role === 'assistant') : undefined;
  const messageList = chat && chat.messages.map(message => {
    const latest = message.id === lastAssistant?.id;
    if (message.role === 'user') return <article key={message.id} className={`ml-auto w-fit max-w-[88%] animate-demo-in rounded-lg border border-solid border-transparent px-4 py-3 text-sm leading-6 text-white shadow-sm ${GRADIENT}`}>{message.text}</article>;
    if (message.status === 'thinking') return <article key={message.id} role="status" className="mr-auto inline-flex w-fit animate-demo-in items-center gap-2 rounded-md border border-solid border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
      <Loader2 size={16} className="animate-spin text-[#2068f8]" aria-hidden="true"/>{message.mode === 'quality' ? 'Reading more passages for a quality answer...' : 'Generating grounded answer...'}
    </article>;
    const done = message.status === 'done' || message.status === 'stopped';
    const fallback = message.text.startsWith(FALLBACK);
    return <article key={message.id} data-demo={latest && done ? 'answer-done' : undefined} className={`mr-auto max-w-[92%] animate-demo-in rounded-lg border border-solid px-4 py-3 text-[#17212b] ${fallback ? 'border-amber-200 bg-amber-50/60' : 'border-slate-200 bg-white'}`}>
      {fallback && <p className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2 py-0.5 text-[12px] font-medium text-amber-800"><FileQuestion size={13} aria-hidden="true"/>Not in this document</p>}
      {message.status === 'streaming'
        ? <Streamer text={message.text} stop={!!message.stop} onTick={scrollChat} onDone={shown => finishMessage(chat.id, message.id, shown, !!message.stop)} render={value => <>{renderAnswer(value, latest)}<span className="ml-0.5 inline-block h-4 w-1 animate-pulse rounded bg-[#2068f8] align-[-2px]" aria-hidden="true"/></>}/>
        : message.text ? renderAnswer(message.text, latest) : <p className="text-sm text-slate-500">Stopped before the answer started.</p>}
      {done && <p className="mt-2 flex items-center gap-1.5 text-[12px] text-slate-500">
        {message.status === 'stopped' ? <span className="font-medium text-amber-700">Stopped</span> : fallback ? <span>Searched {doc?.name ?? 'this document'}</span> : message.text.includes('{{') ? <span className="truncate">Grounded in {doc?.name ?? 'this document'}</span> : <span>No citations needed</span>}
        <span aria-hidden="true">·</span><span>{message.mode === 'quality' ? 'Quality' : 'Fast'}</span>
      </p>}
    </article>;
  });

  // ------- sidebar (desktop column, phone drawer) -------
  const navActive = (key: View) => key === 'home' ? (view === 'home' && !folderFilter) || view === 'workspace' : view === key;
  const navItem = (key: View, label: string, Icon: typeof Library, onClick: () => void) => <button key={key} type="button" onClick={onClick} aria-current={navActive(key) ? 'page' : undefined}
    className={`flex min-h-9 w-full cursor-pointer items-center gap-2.5 rounded-lg border-0 px-2 text-left text-sm font-medium transition ${navActive(key) ? 'bg-[#eef4ff] text-[#17212b] ring-1 ring-[#dbe8ff]' : 'bg-transparent text-slate-600 hover:bg-slate-50 hover:text-[#17212b]'}`}><Icon size={17} className={navActive(key) ? 'text-[#2068f8]' : ''} aria-hidden="true"/>{label}</button>;
  // The folder name field is always in the page (collapsed while closed) so the "+" label focuses it natively.
  const folderOpen = newFolder !== null;
  const folderForm = <form onSubmit={event => { event.preventDefault(); addFolder(); }} className={folderOpen ? 'mb-1 flex items-center gap-1 px-1' : 'pointer-events-none absolute left-2 top-0 size-px overflow-hidden opacity-0'}>
    <label htmlFor="mcp-folder" className="sr-only">Folder name</label>
    <input id="mcp-folder" value={newFolder ?? ''} tabIndex={folderOpen ? 0 : -1} aria-hidden={folderOpen ? undefined : true} onFocus={() => setNewFolder(value => value ?? '')}
      onChange={event => setNewFolder(event.target.value)} onBlur={() => { if (!(newFolder ?? '').trim()) setNewFolder(null); }}
      onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); setNewFolder(null); event.currentTarget.blur(); } }}
      placeholder="Folder name" autoComplete="off" className="h-8 min-w-0 flex-1 rounded-md border border-solid border-slate-300 bg-white px-2 text-[13px] text-[#17212b] outline-none placeholder:text-slate-500 focus:border-[#2068f8] focus:ring-2 focus:ring-[#dbe8ff]"/>
    {folderOpen && <>
      <button type="submit" aria-label="Create folder" className="grid size-8 cursor-pointer place-items-center rounded-md border-0 bg-[#eef4ff] p-0 text-[#2068f8] hover:bg-[#dbe8ff]"><Check size={15} aria-hidden="true"/></button>
      <button type="button" onMouseDown={event => event.preventDefault()} onClick={() => setNewFolder(null)} aria-label="Cancel" className="grid size-8 cursor-pointer place-items-center rounded-md border-0 bg-transparent p-0 text-slate-500 hover:bg-slate-100"><X size={15} aria-hidden="true"/></button>
    </>}
  </form>;
  const sidebar = <div className="flex h-full min-h-0 flex-col bg-white px-4 pt-4">
    <div className="flex h-11 items-center px-1"><button type="button" onClick={() => showFolder(null)} className="cursor-pointer border-0 bg-transparent p-0" aria-label="MyPDFChat home"><Brand height={36}/></button></div>
    <button type="button" onClick={() => showFolder(null)} className={`mt-3 flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border-0 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(32,104,248,0.22)] transition hover:brightness-105 ${GRADIENT}`}><FilePlus2 size={18} aria-hidden="true"/>New upload</button>
    <div className="relative mt-1 min-h-0 flex-1 overflow-y-auto pb-5 [mask-image:linear-gradient(180deg,#000_calc(100%_-_20px),transparent)] [scrollbar-width:thin]">
      <SectionTitle>Workspace</SectionTitle>
      <div className="space-y-0.5">
        {navItem('home', 'Documents', Library, () => showFolder(null))}
        {navItem('conversations', 'Conversations', MessagesSquare, () => go('conversations'))}
        {navItem('billing', 'Billing', CreditCard, () => go('billing'))}
      </div>
      <SectionTitle>Chats</SectionTitle>
      <div className="space-y-0.5">
        {sortedChats.length ? sortedChats.slice(0, 3).map(item => <button key={item.id} type="button" onClick={() => openDoc(item.docId, item.id)}
          className={`flex w-full cursor-pointer items-center gap-2 rounded-lg border-0 px-2 py-1 text-left transition ${view === 'workspace' && activeChat === item.id ? 'bg-[#eef4ff] ring-1 ring-[#dbe8ff]' : 'bg-transparent hover:bg-slate-50'}`}>
          <MessageCircle size={15} className="shrink-0 text-slate-400" aria-hidden="true"/><span className="min-w-0"><span className="block truncate text-[13px] font-medium text-[#17212b]">{item.title}</span><span className="block truncate text-[12px] text-slate-500">{docs.find(entry => entry.id === item.docId)?.name}</span></span>
        </button>) : <p className="px-2 text-xs text-slate-500">No chats yet.</p>}
      </div>
      <SectionTitle action={<label htmlFor="mcp-folder" role="button" tabIndex={0} aria-label="New folder" title="New folder" onClick={() => setNewFolder(value => value ?? '')}
        onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setNewFolder(value => value ?? ''); } }}
        className="grid size-7 cursor-pointer place-items-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-[#2068f8]"><FolderPlus size={15} aria-hidden="true"/></label>}>Folders</SectionTitle>
      <div className="relative space-y-0.5">
        {folderForm}
        {folders.map(name => { const count = docs.filter(item => item.folder === name).length; const active = view === 'home' && folderFilter === name; return <button key={name} type="button" onClick={() => showFolder(name)} aria-current={active ? 'page' : undefined}
          className={`flex min-h-8 w-full cursor-pointer items-center gap-2 rounded-lg border-0 px-2 text-left text-sm transition ${active ? 'bg-[#eef4ff] font-medium text-[#17212b] ring-1 ring-[#dbe8ff]' : 'bg-transparent text-slate-600 hover:bg-slate-50'}`}>
          <Folder size={15} className={`shrink-0 ${active ? 'text-[#2068f8]' : 'text-slate-400'}`} aria-hidden="true"/><span className="flex-1 truncate">{name}</span><span className="min-w-[20px] rounded-full bg-slate-100 px-1.5 text-center text-[12px] font-semibold text-slate-500">{count}</span></button>; })}
      </div>
      <SectionTitle>Recent PDFs</SectionTitle>
      <div className="space-y-0.5">
        {docs.slice(0, 4).map(item => <button key={item.id} type="button" onClick={() => openDoc(item.id)}
          className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg border-0 px-2 py-1 text-left transition ${view === 'workspace' && activeDoc === item.id ? 'bg-[#eef4ff] ring-1 ring-[#dbe8ff]' : 'bg-transparent hover:bg-slate-50'}`}>
          <span className="grid size-8 shrink-0 place-items-center rounded-md bg-white text-[#2068f8] ring-1 ring-slate-200">{item.status === 'failed' ? <FileX2 size={15} className="text-red-500" aria-hidden="true"/> : <FileText size={15} aria-hidden="true"/>}</span>
          <span className="min-w-0"><span className="block truncate text-[13px] font-medium text-[#17212b]">{item.name}</span><span className={`block text-[12px] ${item.status === 'failed' ? 'text-red-600' : item.status === 'ready' ? 'text-slate-500' : 'text-amber-700'}`}>{statusChip(item.status)[0]}</span></span>
        </button>)}
      </div>
    </div>
    <div className="flex items-center gap-2.5 border-0 border-t border-solid border-slate-200 px-1 py-3">
      <span className={`grid size-9 shrink-0 place-items-center rounded-full text-[12px] font-semibold text-white ${GRADIENT}`}>AK</span>
      <span className="min-w-0"><span className="block truncate text-[13px] font-semibold text-[#17212b]">Alex Kim</span><span className="block truncate text-[12px] text-slate-500">Free plan · sample account</span></span>
    </div>
  </div>;

  // ------- home: hero, upload panel, library -------
  const samples = [AGREEMENT, HANDBOOK];
  const dropzone = <div className={`flex flex-col justify-center rounded-xl border-2 border-dashed border-slate-300 bg-white ${compact ? 'p-4' : 'min-h-[280px] p-6 text-center'}`}>
    <div className={`flex items-center gap-4 ${compact ? '' : 'flex-col gap-0'}`}>
      <span className={`grid shrink-0 place-items-center rounded-xl text-white shadow-[0_12px_28px_rgba(32,104,248,0.25)] ${GRADIENT} ${compact ? 'size-12' : 'size-16'}`}><UploadCloud size={compact ? 22 : 26} aria-hidden="true"/></span>
      <div className="min-w-0"><p className={`font-semibold text-[#17212b] ${compact ? 'text-base' : 'mt-4 text-[20px] leading-7'}`}>Drop your document here</p>
        <p className={`text-pretty text-[13px] leading-5 text-slate-600 ${compact ? 'mt-0.5' : 'mx-auto mt-1.5 max-w-[380px]'}`}>PDF, up to 20 MB. This preview runs on bundled sample files, so nothing leaves your browser.</p></div>
    </div>
    {uploading ? <div className="mt-5 text-left" role="status">
      <div className="mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500"><span className="inline-flex items-center gap-1.5"><Loader2 size={14} className="animate-spin text-[#2068f8]" aria-hidden="true"/>Uploading file...</span><span>{uploading.pct}%</span></div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-200"><div className={`h-full rounded-full transition-all ${GRADIENT}`} style={{ width: `${uploading.pct}%` }}/></div>
      <p className="mt-3 text-pretty text-[13px] leading-5 text-slate-600"><span className="font-semibold text-[#17212b]">{docs.find(item => item.id === uploading.id)?.name}</span> opens in the workspace when the upload finishes.</p>
    </div> : <>
      <div className="mt-5 grid gap-2 text-left">
        {samples.map(sample => { const there = docs.some(item => item.id === sample.id); return <button key={sample.id} type="button" data-demo={sample.id === AGREEMENT.id ? 'sample-agreement' : `sample-${sample.id}`} onClick={() => uploadSample(sample)}
          className="flex cursor-pointer items-center gap-3 rounded-lg border border-solid border-slate-200 bg-slate-50 px-3 py-2.5 text-left transition hover:border-[#2068f8] hover:bg-white">
          <span className="grid size-9 shrink-0 place-items-center rounded-md bg-white text-[#2068f8] ring-1 ring-slate-200"><FileText size={17} aria-hidden="true"/></span>
          <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-semibold text-[#17212b]">{sample.name}</span><span className="block text-[12px] text-slate-500">{sample.pages.length} pages · {sample.size} · sample</span></span>
          <span className={`shrink-0 text-[12px] font-semibold ${there ? 'text-slate-500' : 'text-[#2068f8]'}`}>{there ? 'Open' : 'Upload'}</span>
        </button>; })}
      </div>
      <div className={`mt-3 flex items-center gap-2 text-[13px] text-slate-600 ${compact ? '' : 'justify-center'}`}>
        <label htmlFor="mcp-upload-folder">Save to folder</label>
        <select id="mcp-upload-folder" value={uploadFolder} onChange={event => setUploadFolder(event.target.value)} className="h-8 cursor-pointer rounded-md border border-solid border-slate-300 bg-white px-2 text-[13px] text-[#17212b] outline-none focus:border-[#2068f8]">
          <option value="">No folder</option>{folders.map(name => <option key={name} value={name}>{name}</option>)}
        </select>
      </div>
    </>}
  </div>;
  const flowCard = <div className={`flex flex-col rounded-xl border border-solid border-[#dbe8ff] p-5 ${SOFT}`}>
    <p className={EYEBROW}>Supported flow</p>
    <p className="mt-1 text-[22px] font-semibold leading-7 tracking-[-0.01em] text-[#17212b]">Upload once, chat with citations</p>
    <p className="mt-2 text-pretty text-[13px] leading-5 text-slate-600">Grounded chat with source-linked citations, and the PDF preview built in.</p>
    <div className="mt-4 grid gap-2.5">{([[FileText, 'Preview the PDF', 'Open the uploaded file inside the workspace.'], [MessageCircle, 'Ask grounded questions', 'Chat answers use retrieved text from this document.'], [ArrowRight, 'Jump to cited pages', 'Inline page links take you back to the source page.']] as const).map(([Icon, title, text]) =>
      <div key={title} className="flex gap-3 rounded-lg border border-solid border-[#dbe8ff] bg-white p-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#eef4ff] text-[#2068f8]"><Icon size={17} aria-hidden="true"/></span>
        <span className="min-w-0"><span className="block text-[13.5px] font-semibold text-[#17212b]">{title}</span><span className="mt-0.5 block text-pretty text-[13px] leading-5 text-slate-600">{text}</span></span>
      </div>)}</div>
  </div>;
  const shownDocs = folderFilter ? docs.filter(item => item.folder === folderFilter) : docs;
  const COLS = 'grid-cols-[minmax(0,1.6fr)_140px_110px_100px_150px]';
  const library = <section className={`overflow-hidden rounded-xl border border-solid border-slate-200 bg-white ${PANEL_SHADOW}`}>
    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
      <h3 className="text-[15px] font-semibold text-[#17212b]">{folderFilter ? `Folder · ${folderFilter}` : 'Document library'}</h3>
      <div className="flex flex-wrap gap-1.5">{[null, ...folders].map(name => <button key={name ?? 'all'} type="button" onClick={() => { setFolderFilter(name); if (name) setRevealLibrary(count => count + 1); }} aria-pressed={folderFilter === name}
        className={`h-7 cursor-pointer rounded-full border border-solid px-2.5 text-xs font-medium transition ${folderFilter === name ? 'border-[#dbe8ff] bg-[#eef4ff] text-[#2068f8]' : 'border-slate-200 bg-white text-slate-600 hover:border-[#2068f8]'}`}>{name ?? 'All'}</button>)}</div>
    </div>
    {!compact && shownDocs.length > 0 && <div className={`grid ${COLS} gap-3 border-0 border-y border-solid border-slate-200 bg-[#eef4ff] px-4 py-2 text-[12px] font-semibold uppercase tracking-[0.12em] text-[#1e3a8a]`}><span>Name</span><span>Folder</span><span>Status</span><span>Added</span><span className="text-right">Actions</span></div>}
    {shownDocs.length ? <ul className="m-0 list-none p-0">{shownDocs.map(item => { const [label, tone] = statusChip(item.status); return <li key={item.id} className={`border-0 border-t border-solid border-slate-100 px-4 py-2.5 first:border-t-0 ${compact ? 'flex flex-col gap-2' : `grid ${COLS} items-center gap-3`}`}>
      <button type="button" onClick={() => openDoc(item.id)} className="flex min-w-0 cursor-pointer items-center gap-2.5 border-0 bg-transparent p-0 text-left">
        <span className="grid size-8 shrink-0 place-items-center rounded-md bg-[#eef4ff] text-[#2068f8]">{item.status === 'failed' ? <FileX2 size={15} className="text-red-500" aria-hidden="true"/> : <FileText size={15} aria-hidden="true"/>}</span>
        <span className="min-w-0"><span className="block truncate text-[13px] font-semibold text-[#17212b] hover:text-[#2068f8]">{item.name}</span><span className="block text-[12px] text-slate-500">{item.pages} pages · {item.size}{compact ? ` · ${item.added}` : ''}</span></span>
      </button>
      <div className={compact ? 'flex flex-wrap items-center gap-2' : 'contents'}>
        <select value={item.folder ?? ''} onChange={event => moveDoc(item.id, event.target.value)} aria-label={`Folder for ${item.name}`} className="h-8 w-full max-w-[140px] cursor-pointer rounded-md border border-solid border-slate-200 bg-white px-2 text-[12px] text-slate-700 outline-none focus:border-[#2068f8]">
          <option value="">No folder</option>{folders.map(name => <option key={name} value={name}>{name}</option>)}
        </select>
        <span className={`w-fit rounded-full px-2 py-0.5 text-[12px] font-semibold ring-1 ${tone}`}>{label}</span>
        {!compact && <span className="text-[12px] text-slate-500">{item.added}</span>}
        <span className={`flex items-center gap-1 ${compact ? 'ml-auto' : 'justify-end'}`}>
          {confirmDelete === item.id ? <>
            <span className="text-[12px] text-slate-600">Delete?</span>
            <button type="button" onClick={() => remove(item.id)} className="h-7 cursor-pointer rounded-md border-0 bg-red-600 px-2 text-[12px] font-semibold text-white hover:bg-red-700">Yes</button>
            <button type="button" onClick={() => setConfirmDelete(null)} className="h-7 cursor-pointer rounded-md border border-solid border-slate-200 bg-white px-2 text-[12px] text-slate-600 hover:bg-slate-50">No</button>
          </> : <>
            {item.status === 'failed'
              ? <button type="button" onClick={() => retry(item.id)} className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-solid border-slate-200 bg-white px-2 text-[12px] font-medium text-[#17212b] hover:bg-slate-50"><RotateCcw size={13} aria-hidden="true"/>Retry</button>
              : <button type="button" onClick={() => openDoc(item.id)} className="h-7 cursor-pointer rounded-md border border-solid border-slate-200 bg-white px-2.5 text-[12px] font-medium text-[#17212b] hover:bg-slate-50">Open</button>}
            <button type="button" onClick={() => setConfirmDelete(item.id)} aria-label={`Delete ${item.name}`} className="grid size-7 cursor-pointer place-items-center rounded-md border-0 bg-transparent p-0 text-slate-500 hover:bg-red-50 hover:text-red-600"><Trash2 size={14} aria-hidden="true"/></button>
          </>}
        </span>
      </div>
    </li>; })}</ul> : <div className="flex flex-col items-center border-0 border-t border-solid border-slate-100 px-6 py-9 text-center">
      <span className="grid size-10 place-items-center rounded-full bg-[#eef4ff] text-[#2068f8]"><FolderOpen size={18} aria-hidden="true"/></span>
      <p className="mt-3 text-[14px] font-semibold text-[#17212b]">{folderFilter ? `No documents in ${folderFilter} yet` : 'No documents yet'}</p>
      <p className="mt-1 max-w-[380px] text-balance text-[13px] leading-5 text-slate-500">{folderFilter ? 'Choose this folder when you upload, or move a document here from All.' : 'Upload one of the sample PDFs above to get started.'}</p>
      <button type="button" onClick={() => { if (folderFilter) setUploadFolder(folderFilter); homeBox.current?.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' }); }}
        className="mt-4 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-solid border-[#dbe8ff] bg-white px-3 text-[13px] font-semibold text-[#2068f8] hover:bg-[#eef4ff]"><UploadCloud size={15} aria-hidden="true"/>{folderFilter ? 'Upload to this folder' : 'Upload a sample'}</button>
    </div>}
  </section>;
  const page_ = compact ? 'px-3 py-5' : 'px-8 py-8';
  const home = <div ref={homeBox} className={`relative h-full overflow-y-auto bg-[linear-gradient(180deg,#ffffff_0%,#f8fbff_52%,#f6f8fb_100%)] [scrollbar-width:thin] ${page_}`}>
    <section className="mx-auto max-w-[760px] text-center">
      <p className={EYEBROW}>Workspace</p>
      <h3 className={`mt-2 font-semibold leading-tight tracking-[-0.02em] text-[#17212b] ${compact ? 'text-[26px]' : 'text-[34px]'}`}>Chat with any <span className="text-[#2068f8]">document</span></h3>
      <p className={`mx-auto mt-2 max-w-[620px] text-balance leading-6 text-slate-600 ${compact ? 'text-sm' : 'text-[15px]'}`}>Upload a PDF, ask questions, and jump back to the cited page from any answer.</p>
    </section>
    <section className={`mx-auto max-w-[1024px] rounded-2xl border border-solid border-[#dbe8ff] bg-white ${compact ? 'mt-5 p-2.5' : 'mt-6 p-5'} ${PANEL_SHADOW}`}>
      <div className={`grid gap-5 ${compact ? '' : 'grid-cols-[minmax(0,1fr)_minmax(320px,0.86fr)]'}`}>{dropzone}{!compact && flowCard}</div>
    </section>
    <div ref={libraryBox} className={`mx-auto max-w-[1024px] ${compact ? 'mt-5' : 'mt-6'}`}>{library}</div>
  </div>;

  // ------- conversations -------
  const CHAT_COLS = 'grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)_96px_196px]';
  const smallButton = 'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-solid px-3 text-[13px] font-medium transition';
  const conversations = <div className={`h-full overflow-y-auto [scrollbar-width:thin] ${page_}`}>
    <div className="mx-auto max-w-[1024px]">
      <div className={`mb-6 flex gap-3 ${compact ? 'flex-col' : 'items-end justify-between'}`}>
        <div><p className={EYEBROW}>History</p><h3 className="mt-1 text-[26px] font-semibold leading-tight tracking-[-0.01em] text-[#17212b]">Conversations</h3><p className="mt-1 text-sm text-slate-600">Pick up any conversation where you left off.</p></div>
        <button type="button" onClick={newConversation} className={`${BUTTON_PRIMARY} shrink-0 ${compact ? 'w-full' : ''}`}><Plus size={17} aria-hidden="true"/>New conversation</button>
      </div>
      {sortedChats.length ? <div className={`overflow-hidden rounded-xl border border-solid border-[#dbe8ff] bg-white ${PANEL_SHADOW}`}>
        {!compact && <div className={`grid ${CHAT_COLS} gap-4 border-0 border-b border-solid border-[#dbe8ff] bg-[#eef4ff] px-5 py-2.5 text-[12px] font-semibold uppercase tracking-[0.12em] text-[#1e3a8a]`}><span>Conversation</span><span>Document</span><span>Updated</span><span className="text-right">Actions</span></div>}
        <ul className="m-0 list-none p-0">{sortedChats.map(item => {
          const editing = renaming === item.id, name = docs.find(entry => entry.id === item.docId)?.name ?? 'Deleted document';
          const count = item.messages.length;
          const confirming = confirmChat === item.id;
          const actions = confirming ? <>
            <button type="button" onClick={() => deleteChat(item.id)} className={`${smallButton} border-red-200 bg-red-50 text-red-700 hover:bg-red-100`}>Confirm delete</button>
            <button type="button" onClick={() => setConfirmChat(null)} className={`${smallButton} border-slate-200 bg-white text-[#17212b] hover:bg-slate-50`}>Cancel</button>
          </> : <>
            <label htmlFor={`mcp-rename-${item.id}`} role="button" tabIndex={0} aria-label={`Rename ${item.title}`} title={compact ? 'Rename' : undefined} onClick={() => startRename(item)}
              onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); startRename(item); } }}
              className={`${smallButton} ${compact ? 'w-9 justify-center px-0' : ''} border-[#dbe8ff] bg-white text-[#17212b] hover:border-[#2068f8] hover:bg-[#eef4ff]`}><Pencil size={14} aria-hidden="true"/>{!compact && 'Rename'}</label>
            <button type="button" onClick={() => { setRenaming(null); setConfirmChat(item.id); }} aria-label={`Delete ${item.title}`} title={compact ? 'Delete' : undefined} className={`${smallButton} ${compact ? 'w-9 justify-center px-0' : ''} border-red-200 bg-white text-red-700 hover:bg-red-50`}><Trash2 size={14} aria-hidden="true"/>{!compact && 'Delete'}</button>
          </>;
          return <li key={item.id} className={`border-0 border-t border-solid border-slate-200 first:border-t-0 ${compact ? 'flex flex-col gap-2.5 px-4 py-3' : `grid ${CHAT_COLS} items-center gap-4 px-5 py-3.5`}`}>
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-md bg-[#eef4ff] text-[#2068f8]"><MessagesSquare size={19} aria-hidden="true"/></span>
              <div className="relative min-w-0 flex-1">
                <label htmlFor={`mcp-rename-${item.id}`} className="sr-only">Conversation title</label>
                <input id={`mcp-rename-${item.id}`} value={editing ? renameDraft : item.title} tabIndex={editing ? 0 : -1} aria-hidden={editing ? undefined : true} autoComplete="off"
                  onFocus={() => { if (!editing) startRename(item); }} onChange={event => setRenameDraft(event.target.value)} onBlur={() => commitRename(item.id)}
                  onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); commitRename(item.id); event.currentTarget.blur(); } if (event.key === 'Escape') { event.preventDefault(); setRenaming(null); event.currentTarget.blur(); } }}
                  className={editing ? 'h-8 w-full rounded-md border border-solid border-slate-300 bg-white px-2 text-sm font-medium text-[#17212b] outline-none focus:border-[#2068f8] focus:ring-2 focus:ring-[#dbe8ff]' : 'pointer-events-none absolute left-0 top-0 size-px opacity-0'}/>
                {!editing && <button type="button" onClick={() => openDoc(item.docId, item.id)} className="block w-full cursor-pointer truncate border-0 bg-transparent p-0 text-left text-[14px] font-semibold text-[#17212b] hover:text-[#2068f8]">{item.title}</button>}
                <p className="mt-0.5 truncate text-[13px] text-slate-500">{count} {count === 1 ? 'message' : 'messages'}{compact ? ` · ${item.when}` : ''}</p>
                {compact && <p className="mt-0.5 flex min-w-0 items-center gap-1 text-[12px] text-slate-500"><FileText size={13} className="shrink-0 text-slate-400" aria-hidden="true"/><span className="truncate">{name}</span></p>}
              </div>
              {compact && !confirming && <div className="flex shrink-0 gap-1.5 self-start">{actions}</div>}
            </div>
            {!compact && <p className="flex min-w-0 items-center gap-1.5 text-sm text-slate-600"><FileText size={15} className="shrink-0 text-slate-400" aria-hidden="true"/><span className="truncate">{name}</span></p>}
            {!compact && <p className="text-sm text-slate-600">{item.when}</p>}
            {(!compact || confirming) && <div className={`flex gap-2 ${compact ? 'pl-[52px]' : 'justify-end'}`}>{actions}</div>}
          </li>;
        })}</ul>
      </div> : <div className={`rounded-xl border border-dashed border-[#bfd6ff] p-8 text-center ${SOFT} ${PANEL_SHADOW}`}>
        <p className="text-xl font-semibold text-[#17212b]">No conversations yet</p>
        <p className="mt-2 text-sm text-slate-600">Open a document and ask a question to start one.</p>
      </div>}
    </div>
  </div>;

  // ------- billing -------
  const storage = docs.reduce((sum, item) => sum + sizeMb(item.size), 0);
  const meter = (label: string, used: number, limit: number, unit = '') => { const percent = Math.min(100, Math.round(used / limit * 100)); return <div key={label}>
    <div className="mb-1.5 flex items-center justify-between gap-3 text-sm"><span className="font-medium text-[#17212b]">{label}</span><span className="text-slate-600">{used}{unit} / {limit}{unit}</span></div>
    <div role="progressbar" aria-label={`${label} usage`} aria-valuemin={0} aria-valuemax={limit} aria-valuenow={used} className="h-2 overflow-hidden rounded-full bg-slate-200"><div className={`h-full rounded-full ${percent >= 100 ? 'bg-red-500' : GRADIENT}`} style={{ width: `${percent}%` }}/></div>
  </div>; };
  const note = (id: string, text: string) => billingNote === id && <p role="status" className="mt-3 rounded-md border border-solid border-[#dbe8ff] bg-[#eef4ff] px-3 py-2 text-[13px] leading-5 text-[#1e3a8a]">{text}</p>;
  const card = `rounded-2xl border border-solid border-[#dbe8ff] bg-white p-5 ${PANEL_SHADOW}`;
  const billing = <div className={`h-full overflow-y-auto [scrollbar-width:thin] ${page_}`}>
    <div className="mx-auto max-w-[1024px]">
      <div className="mb-5"><p className={EYEBROW}>Account</p><h3 className="mt-1 text-[26px] font-semibold leading-tight tracking-[-0.01em] text-[#17212b]">Billing</h3><p className="mt-1 text-sm text-slate-600">Manage your plan, payment details, and usage.</p></div>
      <div className={`grid gap-5 ${compact ? '' : 'grid-cols-2'}`}>
        <section className={`flex flex-col ${card}`}>
          <p className={EYEBROW}>Your plan</p>
          <p className="mt-1 text-[24px] font-semibold leading-8 text-[#17212b]">Free</p>
          <p className="mt-1 text-sm text-slate-600">No paid subscription.</p>
          <p className="mt-1 text-sm text-slate-600">PDF uploads up to 20 MB each.</p>
          <div className="mt-auto pt-4"><button type="button" onClick={() => setBillingNote('portal')} className={BUTTON_OUTLINE}><CreditCard size={17} aria-hidden="true"/>Manage billing</button></div>
          {note('portal', 'The billing portal is switched off in this preview, so nothing opens and nothing is charged.')}
        </section>
        <section className={card}>
          <p className={EYEBROW}>Usage this period</p>
          <p className="mt-1 text-sm text-slate-600">Dec 1, 2026 to Dec 31, 2026</p>
          <div className="mt-4 grid gap-4">{meter('AI messages', usage, LIMITS.messages)}{meter('Uploads', uploads, LIMITS.uploads)}{meter('Storage', Math.round(storage * 10) / 10, LIMITS.storage, ' MB')}</div>
        </section>
      </div>
      <section className="mt-6">
        <div className="flex items-baseline justify-between gap-3"><h3 className="text-xl font-semibold text-[#17212b]">Plans</h3><p className="text-[12px] text-slate-500">Sample plans and prices in this preview</p></div>
        <div className={`mt-3 grid gap-5 ${compact ? '' : 'grid-cols-3'}`}>
          {PLANS.map(plan => { const current = plan.id === 'free'; return <article key={plan.id} className={`flex flex-col rounded-2xl border border-solid bg-white p-5 ${PANEL_SHADOW} ${current ? 'border-[#2068f8] ring-4 ring-[#dbe8ff]' : 'border-[#dbe8ff]'}`}>
            <div className="flex items-start justify-between gap-3">
              <div><p className="text-lg font-semibold leading-7 text-[#17212b]">{plan.name}</p><p className="text-sm text-slate-600">{plan.interval}</p></div>
              {current && <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-solid border-[#bfd6ff] bg-[#eef4ff] px-2.5 py-1 text-xs font-semibold text-[#2068f8]"><BadgeCheck size={14} aria-hidden="true"/>Current plan</span>}
            </div>
            <div className="mt-3 flex items-baseline gap-1">
              <span className="text-[30px] font-bold leading-9 text-[#17212b]">{plan.price ?? '$0'}</span><span className="text-sm text-slate-500">/mo</span>
              {plan.save && <span className="ml-2 rounded-full border border-solid border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">Save 50%</span>}
            </div>
            <ul className="mt-4 flex-1 space-y-1.5 text-sm text-slate-600">{plan.limits.map(limit => <li key={limit} className="flex gap-2"><Check size={15} className="mt-[3px] shrink-0 text-[#2068f8]" aria-hidden="true"/>{limit}</li>)}</ul>
            {current ? <p className="mt-4 flex min-h-10 items-center text-sm text-slate-500">You are on this plan.</p>
              : billingNote === plan.id ? <p role="status" className="mt-4 flex min-h-10 items-center rounded-md border border-solid border-[#dbe8ff] bg-[#eef4ff] px-3 py-1.5 text-[13px] leading-5 text-[#1e3a8a]">Checkout is off in this preview. Nothing was charged.</p>
                : <button type="button" onClick={() => setBillingNote(plan.id)} className={`${BUTTON_PRIMARY} mt-4`}>Choose this plan</button>}
          </article>; })}
        </div>
      </section>
    </div>
  </div>;

  // ------- workspace -------
  const sheetSpec = useMemo(() => spec && source ? { ...spec, pages: [spec.pages[source.page - 1]] } : undefined, [spec, source]);
  const sheetFocus = useMemo(() => source ? { page: 1, block: source.block, n: source.n } : null, [source]);
  const iconButton = 'grid size-9 cursor-pointer place-items-center rounded-md border border-solid border-slate-200 bg-white p-0 text-[#17212b] transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40';
  const viewerHeader = doc && <header className={`flex shrink-0 items-center justify-between gap-2 border-0 border-b border-solid border-slate-200 bg-white ${compact ? 'px-3 py-2' : 'px-4 py-2.5'}`}>
    <p className="text-sm font-semibold text-[#17212b]">Page {page} of {doc.pages}</p>
    <div className="flex items-center gap-1.5">
      <button type="button" onClick={() => gotoPage(page - 1)} disabled={page <= 1} aria-label="Previous page" className={iconButton}><ChevronLeft size={16} aria-hidden="true"/></button>
      <button type="button" onClick={() => gotoPage(page + 1)} disabled={page >= doc.pages} aria-label="Next page" className={iconButton}><ChevronRight size={16} aria-hidden="true"/></button>
      <span className="mx-1 h-5 w-px bg-slate-200"/>
      <button type="button" onClick={() => setZoom(value => Math.max(40, value - 10))} disabled={zoom <= 40} aria-label="Zoom out" className={iconButton}><Minus size={16} aria-hidden="true"/></button>
      <span className="w-12 text-center text-sm font-medium text-slate-600">{zoom}%</span>
      <button type="button" onClick={() => setZoom(value => Math.min(175, value + 10))} disabled={zoom >= 175} aria-label="Zoom in" className={iconButton}><Plus size={16} aria-hidden="true"/></button>
    </div>
  </header>;
  const sourceBanner = source && doc && <div className="flex shrink-0 items-center justify-between gap-2 border-0 border-b border-solid border-[#dbe8ff] bg-[#eef4ff] px-4 py-2 text-xs text-[#1e3a8a]">
    <span>Viewing cited source on page {source.page}.</span>
    <button type="button" onClick={() => setSource(null)} className="cursor-pointer rounded border-0 bg-transparent p-0 text-xs font-semibold text-[#1d4ed8] hover:underline">Clear</button>
  </div>;
  const retryButton = <button type="button" onClick={() => doc && retry(doc.id)} className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-solid border-slate-200 bg-white px-3 py-2 text-[13px] font-medium text-[#17212b] hover:bg-slate-50"><RotateCcw size={14} aria-hidden="true"/>Retry</button>;
  const deleteButton = <button type="button" onClick={() => doc && remove(doc.id)} className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border-0 bg-red-600 px-3 py-2 text-[13px] font-medium text-white hover:bg-red-700"><Trash2 size={14} aria-hidden="true"/>Delete</button>;
  // The one place a failed document explains itself: over its scanned pages, with Retry and Delete.
  const failedPane = (base: number) => doc && <div className="relative h-full min-h-0">
    <div className="flex h-full min-h-0 flex-col"><Viewer spec={undefined} pages={doc.pages} zoom={100} base={base} highlight={null} request={null} demo={false} scanned/></div>
    <div className="absolute inset-0 grid place-items-center bg-slate-100/75 p-5">
      <div role="alert" className={`w-full max-w-[360px] rounded-xl border border-solid border-slate-200 bg-white p-6 text-center ${PANEL_SHADOW}`}>
        <span className="mx-auto grid size-12 place-items-center rounded-xl bg-red-50 text-red-600"><TriangleAlert size={22} aria-hidden="true"/></span>
        <p className="mt-3 truncate text-[15px] font-semibold text-[#17212b]">{doc.name}</p>
        <p className="mt-2 text-pretty text-sm leading-6 text-slate-600">{SCANNED_ERROR}</p>
        <div className="mt-5 flex justify-center gap-2">{retryButton}{deleteButton}</div>
      </div>
    </div>
  </div>;
  const viewerPane = (base: number, demo: boolean) => doc && (failed ? failedPane(base) : <div className="flex h-full min-h-0 flex-col">
    {viewerHeader}{sourceBanner}
    <Viewer spec={spec} pages={doc.pages} zoom={zoom} base={base} highlight={source} request={scrollReq} onPage={onPage} demo={demo}/>
  </div>);

  const statusLine = (small: boolean) => doc && <p className={`inline-flex min-w-0 max-w-full items-center ${small ? 'gap-1.5 text-[12px] leading-4' : 'mt-1.5 gap-2 text-sm'} ${failed ? 'font-medium text-red-700' : 'text-slate-600'}`} data-demo={ready ? 'doc-ready' : undefined}>
    {ready ? <span className="size-2 shrink-0 rounded-full bg-emerald-500"/> : failed ? <span className="size-2 shrink-0 rounded-full bg-red-500"/> : <Loader2 size={small ? 12 : 14} className="shrink-0 animate-spin text-[#2068f8]" aria-hidden="true"/>}
    <span className="truncate">{failed ? 'Processing failed' : statusLabel(doc.status)}{ready && spec && <span className="text-slate-500"> · {spec.pages.length} pages{small ? '' : ` · ${chunkCount(spec)} chunks indexed`}</span>}</span>
  </p>;
  const newChatButton = chat && ready && <button type="button" onClick={newChat} className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-solid border-slate-200 bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#17212b] hover:bg-slate-50"><Plus size={13} aria-hidden="true"/>New chat</button>;
  const chatHeader = doc && !compact && <header className="shrink-0 border-0 border-b border-solid border-slate-200 px-5 py-4">
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#2068f8]">Document chat</p>
        <h3 className="mt-1 truncate text-xl font-semibold leading-7 text-[#17212b]">{doc.name}</h3>
        {statusLine(false)}
      </div>
      {newChatButton}
    </div>
    {processing && <Progress status={doc.status}/>}
    {processing && <p className="mt-3 rounded-md border border-solid border-amber-200 bg-amber-50 px-3 py-2 text-[13px] leading-5 text-amber-800">Questions unlock when processing finishes. You can preview the PDF meanwhile.</p>}
  </header>;
  const asked = new Set(chat?.messages.filter(message => message.role === 'user').map(message => message.text));
  const followUps = PROMPTS.filter(prompt => !asked.has(prompt)).slice(0, 3);
  const promptRow = !compact && ready && !!chat?.messages.length && !busyMsg && followUps.length > 0 && <div className="shrink-0 bg-white px-4 pt-3">
    {/* One row only: chips that do not fit wrap onto a clipped second line instead of being cut mid-word. */}
    <div role="group" className="flex h-8 flex-wrap gap-1.5 overflow-clip" aria-label="Suggested questions">
      {followUps.map(prompt => <button key={prompt} type="button" onClick={() => onSend(prompt)} className="h-8 shrink-0 cursor-pointer rounded-full border border-solid border-slate-200 bg-white px-3 text-[12px] font-medium text-slate-700 hover:border-[#2068f8] hover:text-[#2068f8]">{prompt}</button>)}
    </div>
  </div>;
  const failedChat = compact || viewMode === 'chat'
    ? <div role="alert" className="rounded-lg border border-solid border-red-200 bg-white p-4">
      <div className="flex gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-red-50 text-red-600"><TriangleAlert size={18} aria-hidden="true"/></span>
        <div className="min-w-0"><p className="text-sm font-semibold text-[#17212b]">Chat is off for this PDF</p><p className="mt-1 text-sm leading-6 text-slate-600">{SCANNED_ERROR}</p><div className="mt-3 flex gap-2">{retryButton}{deleteButton}</div></div></div>
    </div>
    : <div className="flex items-start gap-2.5 rounded-lg border border-solid border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-600"><FileX2 size={17} className="mt-[3px] shrink-0 text-slate-400" aria-hidden="true"/>Chat is off for this PDF because it has no text layer.</div>;
  const processingChat = doc && (compact
    // The wrapper's extra height gives the autopilot cursor a resting spot just under the card, off its text.
    ? <div data-demo="processing-card" className="min-h-[240px]"><div className="rounded-lg border border-solid border-[#dbe8ff] bg-white p-4 shadow-sm">
      <p className="text-sm font-semibold text-[#17212b]">Preparing your document</p>
      <Progress status={doc.status} compact/>
      <p className="mt-3 text-[13px] leading-5 text-slate-600">Questions unlock when processing finishes. You can preview the PDF meanwhile.</p>
    </div></div>
    : <div data-demo="processing-card" className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-5 text-sm leading-6 text-slate-600">Reading pages, splitting them into chunks and indexing them for search. The chat opens as soon as that finishes.</div>);
  const chatBody = doc && <div ref={messagesBox} className={`relative min-h-0 flex-1 overflow-y-auto overscroll-contain [mask-image:linear-gradient(180deg,transparent,#000_14px)] [scrollbar-width:thin] ${compact ? 'px-3 py-3' : 'px-5 py-4'}`}>
    {!chat?.messages.length ? (ready ? <div className="mr-auto max-w-[92%] animate-demo-in rounded-lg border border-solid border-[#dbe8ff] bg-white px-4 py-4 text-[#17212b] shadow-sm">
      <div className="flex gap-3"><span className={`grid size-9 shrink-0 place-items-center rounded-lg text-white ${GRADIENT}`}><MessageCircle size={18} aria-hidden="true"/></span>
        <div className="min-w-0"><p className="text-sm font-semibold">Your document is ready.</p><p className="mt-1 text-sm leading-6 text-slate-600">Ask anything about <span className="font-medium text-[#17212b]">{doc.name}</span>. I will answer from the document and link cited pages inline when the answer references them.</p></div></div>
      <div className={`mt-4 grid gap-2 ${compact ? '' : 'grid-cols-2'}`}>
        {PROMPTS.map(prompt => <button key={prompt} type="button" onClick={() => onSend(prompt)} disabled={!!busyMsg} className="min-h-11 cursor-pointer rounded-md border border-solid border-slate-200 bg-slate-50 px-3 py-2 text-left text-sm font-medium text-[#17212b] hover:border-[#2068f8] hover:bg-white disabled:cursor-not-allowed disabled:opacity-50">{prompt}</button>)}
      </div>
    </div> : failed ? failedChat : processingChat)
      : <div className="space-y-4">{messageList}</div>}
  </div>;
  const sheet = compact && peek && source && sheetSpec && <div className="absolute inset-x-0 bottom-0 top-[6%] z-20 flex animate-demo-in flex-col overflow-hidden rounded-t-2xl border border-solid border-slate-200 bg-white shadow-[0_-18px_45px_rgba(23,33,43,0.18)]" role="dialog" aria-label={`Cited source, page ${source.page}`}>
    <div className="flex shrink-0 items-center gap-2 border-0 border-b border-solid border-slate-200 px-3 py-2">
      <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#2068f8]">Source</span><span className="text-[13px] font-medium">Page {source.page} of {spec?.pages.length}</span>
      <button type="button" onClick={() => { setMtab('pdf'); setPeek(false); setScrollReq({ ...source, n: Date.now() }); }} className="ml-auto cursor-pointer rounded-md border border-solid border-slate-200 bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#17212b] hover:bg-slate-50">Open in PDF</button>
      <button type="button" onClick={() => setPeek(false)} aria-label="Close source" className="grid size-8 cursor-pointer place-items-center rounded-md border-0 bg-transparent p-0 text-slate-500 hover:bg-slate-100"><X size={16} aria-hidden="true"/></button>
    </div>
    <Viewer spec={sheetSpec} pages={1} first={source.page} total={spec?.pages.length} zoom={100} base={340} highlight={sheetFocus} request={sheetFocus} demo/>
  </div>;
  const composerState = ready ? 'ready' : failed ? 'failed' : 'processing';
  const chatPane = doc && <div className="flex h-full min-h-0 flex-col bg-white">
    {chatHeader}<div className="relative flex min-h-0 flex-1 flex-col">{chatBody}{sheet}</div>
    {promptRow}
    <Composer state={composerState} busy={!!busyMsg} compact={compact} mode={mode} onMode={onMode} onSend={onSend} onStop={onStop}/>
  </div>;

  const workspaceTop = doc && <div className="flex shrink-0 items-center justify-between gap-3 border-0 border-b border-solid border-slate-200 bg-white px-4 py-2">
    <div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#2068f8]">Workspace</p><p className="truncate text-sm font-medium text-slate-600">{doc.name}</p></div>
    <div role="group" aria-label="Workspace view" className="inline-flex rounded-md border border-solid border-slate-200 bg-slate-50 p-1">
      {([['pdf', FileText, 'PDF only'], ['split', Columns2, 'PDF and chat'], ['chat', MessageCircle, 'Chat only']] as const).map(([key, Icon, label]) => <button key={key} type="button" onClick={() => setViewMode(key)} aria-pressed={viewMode === key} aria-label={label} title={label}
        className={`grid h-9 w-10 cursor-pointer place-items-center rounded border-0 p-0 text-sm transition ${viewMode === key ? 'bg-[#eef4ff] text-[#2068f8] ring-1 ring-[#dbe8ff]' : 'bg-transparent text-slate-500 hover:text-[#17212b]'}`}><Icon size={17} aria-hidden="true"/></button>)}
    </div>
  </div>;

  const ROOT = `text-[#17212b] ${FONT} [:where(&)_h3]:m-0 [:where(&)_h4]:m-0 [:where(&)_p]:m-0 [:where(&)_ul]:m-0 [:where(&)_ol]:m-0 [:where(&)_ul]:list-none [:where(&)_ol]:list-none [:where(&)_ul]:p-0 [:where(&)_ol]:p-0 [&_:is(button,select,[role=button]):focus-visible]:outline [&_:is(button,select,[role=button]):focus-visible]:outline-2 [&_:is(button,select,[role=button]):focus-visible]:outline-offset-2 [&_:is(button,select,[role=button]):focus-visible]:outline-[#2068f8]`;

  // ------- phone layout -------
  if (compact) {
    return <div lang="en" className={`relative flex h-full flex-col overflow-hidden bg-[#f6f8fb] ${ROOT}`}>
      <header className="flex h-14 shrink-0 items-center gap-2 border-0 border-b border-solid border-slate-200 bg-white px-3">
        <button type="button" onClick={() => setDrawer(true)} aria-label="Open navigation" className="grid size-10 cursor-pointer place-items-center rounded-lg border border-solid border-slate-200 bg-white p-0 text-[#17212b]"><Menu size={18} aria-hidden="true"/></button>
        <Brand height={28}/>
        <button type="button" onClick={() => showFolder(null)} aria-label="New upload" className={`ml-auto grid size-10 cursor-pointer place-items-center rounded-lg border-0 p-0 text-white ${GRADIENT}`}><FilePlus2 size={18} aria-hidden="true"/></button>
      </header>
      <main className="relative min-h-0 flex-1">
        {view === 'home' && home}{view === 'conversations' && conversations}{view === 'billing' && billing}
        {view === 'workspace' && doc && <div className="flex h-full flex-col">
          {/* Doc bar: file name with its status underneath, New chat and the PDF / Chat switch, in one row. */}
          <div className="flex shrink-0 items-center gap-2 border-0 border-b border-solid border-slate-200 bg-white py-2 pl-1.5 pr-3">
            <button type="button" onClick={() => showFolder(null)} aria-label="Back to documents" className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-md border-0 bg-transparent p-0 text-slate-600 hover:bg-slate-100"><ArrowLeft size={17} aria-hidden="true"/></button>
            <div className="flex min-w-0 flex-1 flex-col"><p className="truncate text-[13.5px] font-semibold leading-5">{doc.name}</p>{statusLine(true)}</div>
            {chat && ready && mtab === 'chat' && <button type="button" onClick={newChat} aria-label="New chat" title="New chat" className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-md border border-solid border-slate-200 bg-white p-0 text-[#17212b] hover:bg-slate-50"><Plus size={16} aria-hidden="true"/></button>}
            <div role="tablist" aria-label="Document workspace panes" className="grid shrink-0 grid-cols-2 rounded-md bg-slate-100 p-1">
              {(['pdf', 'chat'] as const).map(key => <button key={key} type="button" role="tab" aria-selected={mtab === key} onClick={() => { setMtab(key); setPeek(false); }}
                className={`min-h-8 cursor-pointer rounded border-0 px-3 text-[13px] font-semibold ${mtab === key ? 'bg-white text-[#17212b] shadow-sm' : 'bg-transparent text-slate-600'}`}>{key === 'pdf' ? 'PDF' : 'Chat'}</button>)}
            </div>
          </div>
          <div className="relative min-h-0 flex-1">
            {mtab === 'pdf' ? viewerPane(330, true) : chatPane}
          </div>
        </div>}
      </main>
      {drawer && <div className="absolute inset-0 z-40" role="dialog" aria-modal="true" aria-label="Navigation">
        <div className="absolute inset-0 bg-[#17212b]/40" onClick={() => setDrawer(false)}/>
        <div className="absolute inset-y-0 left-0 w-80 max-w-[85%] animate-demo-in shadow-2xl">
          {sidebar}
          <button type="button" onClick={() => setDrawer(false)} aria-label="Close navigation" className="absolute right-3 top-3 grid size-9 cursor-pointer place-items-center rounded-lg border border-solid border-slate-200 bg-white p-0 text-slate-600"><X size={17} aria-hidden="true"/></button>
        </div>
      </div>}
    </div>;
  }

  // ------- desktop layout -------
  return <div lang="en" className={`grid h-full grid-cols-[272px_minmax(0,1fr)] overflow-hidden bg-[#f6f8fb] ${ROOT}`}>
    <aside className="min-h-0 border-0 border-r border-solid border-slate-200">{sidebar}</aside>
    <main className="relative min-h-0 min-w-0">
      {view === 'home' && home}{view === 'conversations' && conversations}{view === 'billing' && billing}
      {view === 'workspace' && doc && <section className="flex h-full min-h-0 flex-col">
        {workspaceTop}
        <div className="flex min-h-0 flex-1">
          {viewMode !== 'chat' && <div className="min-w-0 flex-1">{viewerPane(viewMode === 'pdf' ? 620 : 440, true)}</div>}
          {viewMode === 'split' && <div role="separator" aria-orientation="vertical" aria-label="Resize chat panel" aria-valuenow={Math.round(chatWidth)} aria-valuemin={340} aria-valuemax={560} tabIndex={0}
            onPointerDown={onHandleDown} onPointerMove={onHandleMove} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} onKeyDown={onHandleKey}
            className="group relative z-10 w-[14px] shrink-0 cursor-col-resize touch-none bg-white outline-none">
            <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-slate-200 transition group-hover:bg-[#2068f8]/40 group-focus-visible:bg-[#2068f8]"/>
            <span className="absolute left-1/2 top-1/2 grid h-11 w-6 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-solid border-slate-200 bg-white text-slate-500 shadow-sm transition group-hover:border-[#2068f8]/40 group-hover:text-[#2068f8] group-focus-visible:border-[#2068f8] group-focus-visible:text-[#2068f8]"><GripVertical size={14} aria-hidden="true"/></span>
          </div>}
          {viewMode !== 'pdf' && <div className={`min-h-0 border-0 border-l border-solid border-slate-200 ${viewMode === 'chat' ? 'mx-auto w-full max-w-[760px] border-r' : 'shrink-0'}`} style={viewMode === 'split' ? { width: chatWidth } : undefined}>{chatPane}</div>}
        </div>
      </section>}
    </main>
  </div>;
}
